import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { taskTransitions, type ProjectTask, type TaskStatus } from '@/lib/jarvis/project-tasks.mjs'
import type { MemoryAction, MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'

type Write=(action:MemoryAction)=>Promise<boolean>
type PrepareAgentDraft=(task:ProjectTask)=>Promise<void>
const input='block w-full rounded border bg-background p-2 text-sm'
const labels={ready:'Ready',active:'In progress',blocked:'Blocked',done:'Done'}
export default function ProjectTasksPanel({snapshot,busy,onChange,onPrepareAgentDraft}:{snapshot:MemorySnapshot;busy:boolean;onChange:Write;onPrepareAgentDraft?:PrepareAgentDraft}){
  const [title,setTitle]=useState('')
  const [criterion,setCriterion]=useState('')
  const tasks=snapshot.tasks??[]
  return <section aria-label="Project tasks" className="space-y-2 rounded-md border p-3">
    <h3 className="text-sm font-medium">Project tasks</h3>
    <p className="text-xs">Track local work with a checkable finish criterion. When the Agent composer is open, load a task as an unsent draft. Nothing runs until you send it. Evidence is user-entered.</p>
    <form className="space-y-2" onSubmit={async e=>{
      e.preventDefault()
      if(!busy&&await onChange({type:'task-create',title,criterion})){setTitle('');setCriterion('')}
    }}>
      <label className="block text-sm">Task title<input className={input} value={title} onChange={e=>setTitle(e.target.value)} maxLength={160} required disabled={busy}/></label>
      <label className="block text-sm">Acceptance criterion<textarea className={input} value={criterion} onChange={e=>setCriterion(e.target.value)} maxLength={800} required disabled={busy}/></label>
      <Button size="sm" type="submit" disabled={busy||!title.trim()||!criterion.trim()}>Create task</Button>
    </form>
    <ul className="space-y-2">{tasks.map(task=><Task key={task.id+':'+task.version} task={task} busy={busy} onChange={onChange} onPrepareAgentDraft={onPrepareAgentDraft}/>)}</ul>
  </section>
}

function Task({task,busy,onChange,onPrepareAgentDraft}:{task:ProjectTask;busy:boolean;onChange:Write;onPrepareAgentDraft?:PrepareAgentDraft}){
  const [drafting,setDrafting]=useState(false)
  const [draftStatus,setDraftStatus]=useState('')
  const [next,setNext]=useState<TaskStatus|''>('')
  const [receipt,setReceipt]=useState('')
  const needs=next==='blocked'||next==='done'
  return <li className="min-w-0 space-y-1 break-words rounded border p-2 text-sm">
    <h4>{task.title} · {labels[task.status]}</h4>
    <p>Accept when: {task.criterion}</p>
    {task.origin&&<p className="whitespace-pre-wrap">{task.origin.brief}</p>}
    {task.origin&&<p className="text-xs">
      <a className="underline" href={task.origin.url} target="_blank" rel="noopener noreferrer">Original source</a> · {task.origin.decision} when created
    </p>}
    {task.receipt&&<p>{task.status==='done'?'Recorded evidence: ':'Blocker: '}{task.receipt}</p>}
    {onPrepareAgentDraft&&task.status!=='done'&&<div className="space-y-1">
      <Button type="button" size="sm" variant="outline" disabled={busy||drafting} onClick={async()=>{
        setDrafting(true);setDraftStatus('')
        try{await onPrepareAgentDraft(task);setDraftStatus('Draft is ready for review in the Agent composer.')}
        catch(error){setDraftStatus(error instanceof Error?error.message:'Could not prepare the Agent draft.')}
        finally{setDrafting(false)}
      }}>Load into Agent composer</Button>
      {draftStatus&&<p role="status">{draftStatus}</p>}
    </div>}
    <form className="space-y-1" onSubmit={e=>{
      e.preventDefault()
      if(next&&!busy)void onChange({type:'task-transition',id:task.id,base:task.version,status:next,receipt:needs?receipt:''})
    }}>
      <label className="block">Next status<select className={input} value={next} disabled={busy} onChange={e=>{setNext(e.target.value as TaskStatus|'');setReceipt('')}}>
        <option value="">Select a transition</option>
        {taskTransitions(task.status).map(s=><option key={s} value={s}>{labels[s]}</option>)}
      </select></label>
      {needs&&<label className="block">{next==='done'?'Evidence of acceptance':'Blocker details'}<textarea className={input} value={receipt} onChange={e=>setReceipt(e.target.value)} maxLength={1200} required disabled={busy}/></label>}
      <Button type="submit" size="sm" disabled={busy||!next||(needs&&!receipt.trim())}>Save task status</Button>
    </form>
  </li>
}
