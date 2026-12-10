import { useMemo, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import CanvasRewritePanel from '@/containers/CanvasRewritePanel'
import { Button } from '@/components/ui/button'
import { CANVAS_FORMATS, CANVAS_MAX_TEXT, compareCanvas, pinCanvasSelection, applyCanvasReplacement, type CanvasAction, type CanvasFormat, type CanvasSelection } from '@/lib/jarvis/project-canvas.mjs'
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
    <p className="text-xs">Local, versioned documents. Source and offline Markdown previews never run code or load remote content.</p>
    <label className="block text-sm">Open canvas document
      <select className={input} value={doc?.id??''} disabled={busy} onChange={e=>setSelected(e.target.value)}>
        <option value="">New document</option>
        {docs.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
    </label>
    {doc?<Editor key={doc.id} doc={doc} snapshot={snapshot} busy={busy} onChange={onChange}/>:<form className="space-y-2" onSubmit={async e=>{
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

function Editor({doc,snapshot,busy,onChange}:{snapshot:MemorySnapshot;doc:NonNullable<MemorySnapshot['canvas']>[number];busy:boolean;onChange:Props['onChange']}){
  const [draft,setDraft]=useState<{base:number;body:string}|null>(null)
  const [view,setView]=useState<number|null>(null)
  const [deleteConfirm,setDeleteConfirm]=useState(false)
  const [feedback,setFeedback]=useState('')
  const [preview,setPreview]=useState(false)
  const [showDiff,setShowDiff]=useState(false)
  const [rowCap,setRowCap]=useState(200)
  const [pin,setPin]=useState<(CanvasSelection & {revision:number})|null>(null)
  const editor=useRef<HTMLTextAreaElement>(null)
  const head=doc.versions[doc.versions.length-1]
  const current=doc.versions.find(x=>x.number===view)??head
  const body=draft?.body??head.body
  const stale=draft!==null&&draft.base!==head.number
  const currentPin=pin?.revision===snapshot.revision&&pin.base===head.number&&!draft?pin:null
  const difference=useMemo(()=>{
    if(!showDiff)return null
    try{return compareCanvas(current.body,body)}
    catch{return null}
  },[showDiff,current.body,body])
  return <div className="space-y-2">
    <h4>{doc.title} · {doc.format}</h4>
    <label className="block text-sm">Canvas content<textarea ref={editor} className={input+' min-h-28'} value={body} maxLength={CANVAS_MAX_TEXT} disabled={busy}
      onChange={e=>{setPin(null);setDraft({base:draft?.base??head.number,body:e.target.value})}}/></label>
    <Button size="sm" type="button" disabled={busy||stale||!body.trim()||body===head.body} onClick={async()=>{
      if(await onChange({type:'canvas-save',id:doc.id,base:draft?.base??head.number,body})){setDraft(null);setView(null);setFeedback('Version saved.')}
    }}>Save new version</Button>
    <Button size="sm" type="button" variant="outline" disabled={busy||!!draft} onClick={()=>{
      const node=editor.current
      if(!node||node.value!==head.body)return
      try{
        setPin({...pinCanvasSelection(doc,node.selectionStart,node.selectionEnd),revision:snapshot.revision})
        setFeedback('')
      }catch(error){setPin(null);setFeedback(error instanceof Error?error.message:'Select an excerpt first.')}
    }}>Use selected excerpt</Button>
    {currentPin&&<CanvasRewritePanel key={[currentPin.revision,currentPin.start,currentPin.end].join(':')}
      snapshot={snapshot} pin={currentPin} disabled={busy} onApply={replacement=>{
        try{
          const next=applyCanvasReplacement(doc,currentPin,replacement)
          setDraft({base:currentPin.base,body:next});setPin(null);setShowDiff(true)
          setView(null);setRowCap(200);setFeedback('Applied to draft only. Review and save a new version when ready.')
        }catch(error){setFeedback(error instanceof Error?error.message:'Cannot apply replacement.')}
      }}/>}
    {stale&&<p role="status">A newer version exists. Your draft was not saved.</p>}
    {draft&&<Button size="sm" type="button" variant="outline" disabled={busy} onClick={()=>setDraft(null)}>Discard draft and load current version</Button>}
    <label className="block text-sm">Version preview<select className={input} value={current.number} disabled={busy} onChange={e=>{setView(Number(e.target.value));setRowCap(200)}}>
      {doc.versions.map(v=><option key={v.number} value={v.number}>Version {v.number}{v.number===head.number?' (current)':''}</option>)}
    </select></label>
    {doc.format==='markdown'&&<Button size="sm" type="button" variant="outline" aria-pressed={preview} onClick={()=>setPreview(!preview)}>
      {preview?'Show Markdown source':'Show offline Markdown preview'}
    </Button>}
    {doc.format==='markdown'&&preview?<div aria-label="Offline Markdown preview" className="max-h-48 min-w-0 overflow-auto break-words rounded border p-2 text-sm [&_pre]:whitespace-pre-wrap">
      <Markdown skipHtml allowedElements={['p','br','strong','em','blockquote','ul','ol','li','pre','code','hr','h1','h2','h3','h4','h5','h6']}>{current.body}</Markdown>
    </div>:<pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded border p-2 text-sm">{current.body}</pre>}
    <Button size="sm" type="button" variant="outline" aria-pressed={showDiff} onClick={()=>{setShowDiff(!showDiff);setRowCap(200)}}>Compare with editor</Button>
    {showDiff&&<section aria-label="Canvas comparison" className="min-w-0 space-y-1 rounded border p-2 text-sm">
      {!difference?<p>Select a nonempty editor body within the Canvas limit.</p>:
        <><p>Version {current.number} → {draft?'unsaved draft':`version ${head.number}`}: +{difference.added} / −{difference.removed} lines.</p>
        {difference.coarse&&<p>Large change: showing the entire changed block rather than matching individual lines.</p>}
        {difference.rows.length===0?<p>No changes.</p>:<ul className="max-h-64 overflow-auto font-mono">
          {difference.rows.slice(0,rowCap).map((row,i)=><li className="whitespace-pre-wrap break-all" key={i}>
            <span className="sr-only">{row.kind==='add'?'Added: ':row.kind==='remove'?'Removed: ':'Unchanged: '}</span>
            <span aria-hidden="true">{row.kind==='add'?'+ ':row.kind==='remove'?'− ':'  '}</span>{row.text}
          </li>)}
        </ul>}
        {difference.rows.length>rowCap&&<Button size="sm" type="button" onClick={()=>setRowCap(rowCap+200)}>Show 200 more lines</Button>}</>}
    </section>}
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
