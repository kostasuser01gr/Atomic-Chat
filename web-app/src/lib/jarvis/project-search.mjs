export const PROJECT_SEARCH_KINDS=Object.freeze(['note','source','task','canvas','checkpoint'])
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/ς/g,'σ')
const MAX_NOTE_ROWS=500,MAX_FIELD=32768,MAX_RESULTS=40
function compact(s){return s.replace(/\s+/gu,' ').trim()}
function searchFields(row){
  const title=row.title.slice(0,MAX_FIELD)
  const detail=row.detail.slice(0,MAX_FIELD)
  return [title,detail]
}
export function searchProject(snapshot,query,kind='all'){
  if(!snapshot||snapshot.deleted)throw Error('Project search unavailable')
  if(typeof query!=='string'||query.length>160||(kind!=='all'&&!PROJECT_SEARCH_KINDS.includes(kind)))throw Error('Invalid project search request')
  const terms=[...new Set(norm(query).match(/[\p{L}\p{N}]+/gu)??[])]
  if(!terms.length)return {hits:[],matched:0,cappedNotes:false}
  const notes=snapshot.notes.slice(-MAX_NOTE_ROWS)
  const rows=notes.map(n=>({key:n.id,kind:n.review?'source':'note',title:n.title,detail:n.review?`${n.body}\n${n.review.expected}\n${n.review.url}`:n.body,at:n.updatedAt}))
  for(const t of snapshot.tasks??[])rows.push({key:t.id,kind:'task',title:t.title,detail:`${t.criterion}\n${t.origin?.brief??''}\n${t.receipt}`,at:t.updatedAt})
  for(const d of snapshot.canvas??[]){
    const head=d.versions.at(-1)
    if(head)rows.push({key:d.id,kind:'canvas',title:d.title,detail:head.body,at:head.at})
  }
  const c=snapshot.checkpoint
  if(c)rows.push({key:'checkpoint',kind:'checkpoint',title:c.goal,detail:`${c.completed}\n${c.blockers}\n${c.next}\n${c.repository}\n${c.commit}\n${c.evidence}`,at:c.updatedAt})
  const matches=[]
  for(const row of rows){
    if(kind!=='all'&&kind!==row.kind)continue
    const [title,detail]=searchFields(row),t=norm(title),d=norm(detail)
    if(!terms.every(term=>t.includes(term)||d.includes(term)))continue
    let window=detail.slice(0,220)
    for(const line of detail.split('\n')){
      const index=norm(line).indexOf(terms[0])
      if(index<0)continue
      // Search indices use normalized characters; a neighborhood, not an exact highlight.
      const offset=Math.min(line.length,Math.max(0,index-45))
      window=(offset?'…':'')+line.slice(offset,offset+208)+(line.length>offset+208?'…':'')
      break
    }
    const label=compact(title)
    matches.push({key:row.key,kind:row.kind,title:label.length>160?label.slice(0,159)+'…':label,
      excerpt:compact(window),at:row.at,score:terms.filter(term=>t.includes(term)).length*3+terms.filter(term=>d.includes(term)).length})
  }
  matches.sort((a,b)=>b.score-a.score||b.at-a.at||(a.key<b.key?-1:a.key>b.key?1:0))
  return {hits:matches.slice(0,MAX_RESULTS).map(({at,score,...hit})=>hit),matched:matches.length,cappedNotes:snapshot.notes.length>MAX_NOTE_ROWS}
}
