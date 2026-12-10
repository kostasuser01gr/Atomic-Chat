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
