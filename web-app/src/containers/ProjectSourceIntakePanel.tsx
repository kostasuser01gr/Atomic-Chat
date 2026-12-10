import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { candidateAssessment, classifySource, normalizeSourceReview, SOURCE_DECISIONS, type SourceDecision } from '@/lib/jarvis/source-intake.mjs'
import type { MemoryAction, MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'

const statusText={ 'over-limit':'Exceeds 8 GB', 'needs-evidence':'Needs an exact commit, single GGUF file and declared size', 'declared-size-fits':'Declared size fits 8 GB; runtime and RAM not verified' }
export default function ProjectSourceIntakePanel({snapshot,busy,onChange}:{
  snapshot:MemorySnapshot;busy:boolean;onChange:(action:MemoryAction)=>Promise<boolean>
}){
  const [url,setUrl]=useState('')
  const [title,setTitle]=useState('')
  const [idea,setIdea]=useState('')
  const [expected,setExpected]=useState('')
  const [decision,setDecision]=useState<SourceDecision>('investigate')
  const [bytes,setBytes]=useState('')
  const [license,setLicense]=useState('')
  const [feedback,setFeedback]=useState('')
  const [editing,setEditing]=useState<string|null>(null)
  const [saving,setSaving]=useState(false)
  const blocked=busy||saving
  let source
  try {source=classifySource(url)} catch { /* Wait for a complete explicit link. */ }
  function clear(){setEditing(null);setUrl('');setTitle('');setIdea('');setExpected('');setBytes('');setLicense('');setDecision('investigate')}
  async function save(){
    if(blocked)return
    setFeedback('')
    let review
    try {
      if(!title.trim()||!idea.trim())throw Error('A title and an idea are required')
      review=normalizeSourceReview({url,decision,expected,bytes:source?.kind==='hf-model'&&bytes.trim()?Number(bytes):null,license})
    }catch(error){setFeedback(error instanceof Error?error.message:'Invalid source review');return}
    setSaving(true)
    try{
      if(await onChange(editing?{type:'edit-source-idea',id:editing,title,body:idea,review}:{type:'save-source-idea',title,body:idea,review})){
        clear();setFeedback('Source idea saved locally.')
      }
    }finally{setSaving(false)}
  }
  return <section aria-label="Project source inbox" className="space-y-2 rounded-md border p-3">
    <h3 className="text-sm font-medium">Project source inbox</h3>
    <p className="text-xs text-muted-foreground">Save a GitHub, Hugging Face or individual social post link, an idea and the test it must pass. Nothing is fetched, downloaded, executed or sent. Your review is not an independent verification.</p>
    <form className="space-y-2" onSubmit={e=>{e.preventDefault();void save()}}>
      <label className="block text-sm">Source URL<input className="block w-full rounded border bg-background p-2" value={url} onChange={e=>{setUrl(e.target.value);setBytes('')}} disabled={blocked} required /></label>
      {source && <p className="text-xs break-all">{source.kind} · {source.project} · {source.revision||(source.kind==='social-post'?'reference only':'mutable reference')}</p>}
      <label className="block text-sm">Idea title<input className="block w-full rounded border bg-background p-2" value={title} onChange={e=>setTitle(e.target.value)} disabled={blocked} required /></label>
      <label className="block text-sm">What to try<textarea className="block w-full rounded border bg-background p-2" value={idea} onChange={e=>setIdea(e.target.value)} disabled={blocked} required /></label>
      <label className="block text-sm">Acceptance criterion<input className="block w-full rounded border bg-background p-2" value={expected} onChange={e=>setExpected(e.target.value)} disabled={blocked} required /></label>
      <label className="block text-sm">Review decision
        <select className="ml-2 rounded border bg-background p-1" value={decision} onChange={e=>setDecision(e.target.value as SourceDecision)} disabled={blocked}>
          {SOURCE_DECISIONS.map(x=><option key={x} value={x}>{x}</option>)}
        </select>
      </label>
      <label className="block text-sm">License as reported by source<input className="block w-full rounded border bg-background p-2" value={license} onChange={e=>setLicense(e.target.value)} disabled={blocked} /></label>
      {source?.kind==='hf-model' && <label className="block text-sm">Exact file bytes as reported (optional)<input inputMode="numeric" className="block w-full rounded border bg-background p-2" value={bytes} onChange={e=>setBytes(e.target.value)} disabled={blocked} /></label>}
      <Button size="sm" type="submit" disabled={blocked}>{editing?'Save source review':'Save source idea'}</Button>
      {editing&&<Button size="sm" variant="outline" type="button" disabled={blocked} onClick={clear}>Cancel edit</Button>}
    </form>
    {feedback&&<p role="status" className="text-xs">{feedback}</p>}
    <ul className="space-y-2">
      {snapshot.notes.filter(n=>n.review).map(n=>{
        const review=n.review!
        const {source,fit}=candidateAssessment(review)
        return <li key={n.id} className="break-words rounded border p-2 text-sm">
          <a className="underline" href={source.url} target="_blank" rel="noopener noreferrer">{n.title}</a>
          <p className="text-xs">{review.decision} · {source.kind} · {source.revision?'commit-pinned':'mutable reference'} · {review.license||'license not recorded'}</p>
          <p>Accept when: {review.expected}</p>
          {fit&&<p className="text-xs">{statusText[fit]}</p>}
          <Button size="sm" type="button" variant="outline" disabled={blocked} onClick={()=>{
            setEditing(n.id);setTitle(n.title);setIdea(n.body);setUrl(review.url);setExpected(review.expected)
            setBytes(review.bytes===null?'':String(review.bytes));setLicense(review.license);setDecision(review.decision);setFeedback('Editing saved source review.')
          }}>Edit source review</Button>
        </li>
      })}
    </ul>
  </section>
}
