const maxDocuments=20,maxVersions=20,maxTitle=120,maxText=32_768,maxTotal=1_048_576
export const CANVAS_FORMATS=Object.freeze(['text','markdown','code'])
export const CANVAS_MAX_TEXT=maxText
const measure=value=>new TextEncoder().encode(value).length
const must=(v,message)=>{if(!v)throw Error('Canvas: '+message)}
const titleOk=value=>typeof value==='string'&&value.trim()===value&&value.length>0&&value.length<=maxTitle
const bodyOk=value=>typeof value==='string'&&value.trim()&&value.length<=maxText&&measure(value)<=maxText
export function validateCanvas(items){
  must(Array.isArray(items)&&items.length<=maxDocuments,'invalid document list')
  const ids=new Set()
  let total=0
  for(const item of items){
    must(item&&typeof item.id==='string'&&item.id.length>0&&item.id.length<=200&&!ids.has(item.id)&&
      titleOk(item.title)&&CANVAS_FORMATS.includes(item.format)&&
      Array.isArray(item.versions)&&item.versions.length>0&&item.versions.length<=maxVersions,'invalid document')
    ids.add(item.id)
    for(const [i,v] of item.versions.entries()){
      must(v&&v.number===i+1&&bodyOk(v.body)&&Number.isFinite(v.at),'invalid saved version')
      total+=measure(v.body)
      must(total<=maxTotal,'version storage limit reached')
    }
  }
  return items
}
export function changeCanvas(items,action,now,newId){
  validateCanvas(items)
  const {type,id,base}=action
  if(type==='canvas-create'){
    const title=typeof action.title==='string'?action.title.trim():''
    must(!items.some(x=>x.title===title),'document title already exists')
    return validateCanvas([...items,{id:newId,title,format:action.format,versions:[{number:1,body:action.body,at:now}]}])
  }
  const doc=items.find(x=>x.id===id)
  must(doc,'document not found')
  const head=doc.versions.at(-1)
  must(head.number===base,'document version changed; reload before saving')
  let updated
  if(type==='canvas-save')updated=action.body
  else if(type==='canvas-restore'){
    const selected=doc.versions.find(v=>v.number===action.version)
    must(selected,'version not found')
    updated=selected.body
  }else if(type==='canvas-delete')return items.filter(x=>x.id!==id)
  else throw Error('Canvas: unknown change')
  must(updated!==head.body,'no change to save')
  must(doc.versions.length<maxVersions,'version limit reached')
  const next={...doc,versions:[...doc.versions,{number:head.number+1,body:updated,at:now}]}
  return validateCanvas(items.map(x=>x.id===id?next:x))
}

// A bounded line comparison. Exact LCS within budget; above it show the full
// changed block, not a guessed matching sequence.
export function compareCanvas(before,after){
  must(bodyOk(before)&&bodyOk(after),'invalid comparison text')
  const a=before.split('\n'),b=after.split('\n')
  let start=0,end=0
  while(start<Math.min(a.length,b.length)&&a[start]===b[start])start++
  while(end<Math.min(a.length,b.length)-start&&a[a.length-1-end]===b[b.length-1-end])end++
  const x=a.slice(start,a.length-end),y=b.slice(start,b.length-end)
  const rows=[]
  const coarse=!!x.length&&!!y.length&&(x.length+1)*(y.length+1)>200_000
  if(coarse||!x.length||!y.length){
    x.forEach(text=>rows.push({kind:'remove',text}))
    y.forEach(text=>rows.push({kind:'add',text}))
  }else{
    const w=y.length+1,dp=new Uint16Array((x.length+1)*w)
    for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)
      dp[i*w+j]=x[i]===y[j]?1+dp[(i+1)*w+j+1]:Math.max(dp[(i+1)*w+j],dp[i*w+j+1])
    let i=0,j=0
    while(i<x.length||j<y.length){
      if(i<x.length&&j<y.length&&x[i]===y[j]){rows.push({kind:'same',text:x[i++]});j++}
      else if(i<x.length&&(j===y.length||dp[(i+1)*w+j]>=dp[i*w+j+1]))rows.push({kind:'remove',text:x[i++]})
      else rows.push({kind:'add',text:y[j++]})
    }
  }
  return {prefix:start,suffix:end,rows,coarse,added:rows.filter(r=>r.kind==='add').length,removed:rows.filter(r=>r.kind==='remove').length}
}
export function pinCanvasSelection(doc,start,end){
  const head=doc?.versions?.at(-1)
  must(head&&Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&end>start&&end<=head.body.length,'select an excerpt from the saved version')
  const split=i=>i>0&&i<head.body.length&&/[\uD800-\uDBFF]/.test(head.body[i-1])&&/[\uDC00-\uDFFF]/.test(head.body[i])
  must(!split(start)&&!split(end),'selection splits a Unicode character')
  const excerpt=head.body.slice(start,end)
  must(excerpt.trim()&&measure(excerpt)<=8192,'select up to 8 KiB of nonempty text')
  return {id:doc.id,base:head.number,start,end,excerpt}
}
export function makeCanvasRewriteContext(snapshot,pin,instruction){
  must(snapshot&&!snapshot.deleted&&typeof instruction==='string'&&instruction.trim()&&measure(instruction)<=1024,'provide a rewrite instruction up to 1 KiB')
  const actual=pinCanvasSelection(snapshot.canvas?.find(d=>d.id===pin.id),pin.start,pin.end)
  must(actual.base===pin.base&&actual.excerpt===pin.excerpt,'saved selection changed')
  return {
    question:'Rewrite only the selected excerpt according to this request: '+instruction.trim()+'\nReturn only a JSON object with one string field named "replacement". Do not add a code fence, explanations, or actions.',
    context:JSON.stringify({type:'project-memory-data',projectId:snapshot.projectId,revision:snapshot.revision,notes:[{title:'Selected excerpt',body:actual.excerpt}],links:[]}),
  }
}
export function parseCanvasReplacement(reply){
  must(reply?.finish_reason==='stop'&&typeof reply.text==='string'&&reply.text.length<=65_536&&measure(reply.text)<=65_536,'complete structured response required')
  let result
  try{result=JSON.parse(reply.text)}catch{throw Error('Canvas: model did not return valid replacement JSON')}
  must(result&&Object.keys(result).length===1&&Object.hasOwn(result,'replacement')&&bodyOk(result.replacement),'invalid replacement')
  return result.replacement
}
export function applyCanvasReplacement(doc,pin,replacement){
  const actual=pinCanvasSelection(doc,pin.start,pin.end)
  must(actual.id===pin.id&&actual.base===pin.base&&actual.excerpt===pin.excerpt,'saved selection changed')
  must(bodyOk(replacement)&&replacement!==actual.excerpt,'no valid replacement to apply')
  const original=doc.versions.at(-1).body
  const body=original.slice(0,pin.start)+replacement+original.slice(pin.end)
  must(bodyOk(body),'result exceeds document limit')
  return body
}
