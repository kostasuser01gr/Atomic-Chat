import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { CANVAS_FORMATS, CANVAS_MAX_TEXT, type CanvasAction, type CanvasFormat } from '@/lib/jarvis/project-canvas.mjs'
import type { MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'

type Props={snapshot:MemorySnapshot;busy:boolean;onChange:(action:CanvasAction)=>Promise<boolean>}
const input='block w-full rounded border bg-background p-2'

export default function ProjectCanvasPanel({snapshot,busy,onChange}:Props){
  const [selected,setSelected]=useState('')
  const [newTitle,setNewTitle]=useState('')
  const [newBody,setNewBody]=useState('')
  const [format,setFormat]=useState<CanvasFormat>('markdown')
  const docs=snapshot.canvas??[]
  const doc=docs.find(x=>x.id===selected)
  return <section aria-label="Project canvas" className="space-y-2 rounded-md border p-3">
    <h3 className="text-sm font-medium">Project canvas</h3>
    <p className="text-xs">Local, versioned documents. Preview displays source literally; it never runs code or loads remote content.</p>
    <label className="block text-sm">Open canvas document
      <select className={input} value={doc?.id??''} disabled={busy} onChange={e=>setSelected(e.target.value)}>
        <option value="">New document</option>
        {docs.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
    </label>
    {doc?<Editor key={doc.id} doc={doc} busy={busy} onChange={onChange}/>:<form className="space-y-2" onSubmit={async e=>{
      e.preventDefault()
      if(!busy&&await onChange({type:'canvas-create',title:newTitle,body:newBody,format})){
        setNewTitle('');setNewBody('')
      }
    }}>
      <label className="block text-sm">Document title<input className={input} required maxLength={120} disabled={busy} value={newTitle} onChange={e=>setNewTitle(e.target.value)}/></label>
      <label className="block text-sm">Document format<select className={input} value={format} disabled={busy} onChange={e=>setFormat(e.target.value as CanvasFormat)}>
        {CANVAS_FORMATS.map(f=><option key={f}>{f}</option>)}
      </select></label>
      <label className="block text-sm">New document content<textarea className={input} required maxLength={CANVAS_MAX_TEXT} disabled={busy} value={newBody} onChange={e=>setNewBody(e.target.value)}/></label>
      <Button size="sm" type="submit" disabled={busy||!newTitle.trim()||!newBody.trim()}>Create canvas document</Button>
    </form>}
  </section>
}

function Editor({doc,busy,onChange}:{doc:NonNullable<MemorySnapshot['canvas']>[number];busy:boolean;onChange:Props['onChange']}){
  const [draft,setDraft]=useState<{base:number;body:string}|null>(null)
  const [view,setView]=useState<number|null>(null)
  const [deleteConfirm,setDeleteConfirm]=useState(false)
  const [feedback,setFeedback]=useState('')
  const head=doc.versions[doc.versions.length-1]
  const current=doc.versions.find(x=>x.number===view)??head
  const body=draft?.body??head.body
  const stale=draft!==null&&draft.base!==head.number
  return <div className="space-y-2">
    <h4>{doc.title} · {doc.format}</h4>
    <label className="block text-sm">Canvas content<textarea className={input+' min-h-28'} value={body} maxLength={CANVAS_MAX_TEXT} disabled={busy}
      onChange={e=>setDraft({base:draft?.base??head.number,body:e.target.value})}/></label>
    <Button size="sm" type="button" disabled={busy||stale||!body.trim()||body===head.body} onClick={async()=>{
      if(await onChange({type:'canvas-save',id:doc.id,base:draft?.base??head.number,body})){setDraft(null);setView(null);setFeedback('Version saved.')}
    }}>Save new version</Button>
    {stale&&<p role="status">A newer version exists. Your draft was not saved.</p>}
    {draft&&<Button size="sm" type="button" variant="outline" disabled={busy} onClick={()=>setDraft(null)}>Discard draft and load current version</Button>}
    <label className="block text-sm">Version preview<select className={input} value={current.number} disabled={busy} onChange={e=>setView(Number(e.target.value))}>
      {doc.versions.map(v=><option key={v.number} value={v.number}>Version {v.number}{v.number===head.number?' (current)':''}</option>)}
    </select></label>
    <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded border p-2 text-sm">{current.body}</pre>
    <Button size="sm" type="button" variant="outline" disabled={busy||!!draft||current.body===head.body} onClick={async()=>{
      if(await onChange({type:'canvas-restore',id:doc.id,base:head.number,version:current.number})){setView(null);setFeedback('Restored as a new version.')}
    }}>Restore as new version</Button>
    <Button size="sm" type="button" variant="outline" disabled={busy} onClick={async()=>{
      try{await navigator.clipboard.writeText(current.body);setFeedback('Saved version copied.')}
      catch{setFeedback('Clipboard unavailable. Select and copy the preview manually.')}
    }}>Copy saved version</Button>
    <details onToggle={e=>{if(!e.currentTarget.open)setDeleteConfirm(false)}}>
      <summary>Delete canvas document</summary>
      <label><input type="checkbox" checked={deleteConfirm} disabled={busy} onChange={e=>setDeleteConfirm(e.target.checked)}/> Delete this document and all its versions</label>
      <Button size="sm" type="button" disabled={busy||!deleteConfirm||!!draft} onClick={()=>void onChange({type:'canvas-delete',id:doc.id,base:head.number})}>Confirm deletion</Button>
    </details>
    {feedback&&<p role="status">{feedback}</p>}
  </div>
}
