import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { CheckpointInput, MemoryAction, ProjectCheckpoint } from '@/lib/jarvis/project-memory.mjs'

const blank: CheckpointInput = { goal:'', completed:'', blockers:'', next:'', repository:'', commit:'', evidence:'', status:'active' }
const fields = [
  ['goal','Goal',300], ['completed','Completed work',1200], ['blockers','Blockers',600],
  ['next','Next action',600], ['repository','Repository (owner/name)',200],
  ['commit','Full commit SHA',40], ['evidence','Evidence reference',400],
] as const

export default function ProjectCheckpointPanel({ checkpoint, busy, onChange }: {
  checkpoint?: ProjectCheckpoint; busy: boolean; onChange: (action: MemoryAction) => void
}) {
  const [editing,setEditing]=useState(false)
  const [form,setForm]=useState<CheckpointInput>(checkpoint ?? blank)
  return <section className="space-y-2 border rounded-md p-3" aria-label="Project checkpoint">
    <h3 className="text-sm font-medium">Cross-session recovery</h3>
    <p className="text-xs text-muted-foreground">Recover the last explicitly saved project state. Repository and evidence references are user-reported, not independently verified. No task is executed automatically.</p>
    {checkpoint ? <div className="space-y-1 text-sm break-words">
      <p className="font-medium">Saved status: {checkpoint.status} · user-reported</p>
      <p className="text-xs text-muted-foreground">Updated {new Date(checkpoint.updatedAt).toLocaleString()}</p>
      {fields.map(([key,label])=> checkpoint[key] && <p key={key} className="whitespace-pre-wrap"><strong>{label}: </strong>{checkpoint[key]}</p>)}
    </div> : <p className="text-sm">No saved checkpoint.</p>}
    {!editing && <Button size="sm" type="button" disabled={busy} onClick={()=>{setForm(checkpoint??blank);setEditing(true)}}>{checkpoint?'Edit checkpoint':'Create checkpoint'}</Button>}
    {editing && <form className="space-y-2" onSubmit={event=>{event.preventDefault();onChange({type:'save-checkpoint',checkpoint:form})}}>
      <label className="block text-xs">Status
        <select className="block rounded border bg-background p-2 text-sm" aria-label="Checkpoint status" value={form.status} disabled={busy} onChange={event=>setForm(old=>({...old,status:event.target.value as CheckpointInput['status']}))}>
          <option value="active">Active</option><option value="blocked">Blocked</option><option value="complete">Reported complete</option>
        </select>
      </label>
      {fields.map(([key,label,max])=><label key={key} className="block text-xs">{label}
        <textarea className="block w-full rounded border bg-background p-2 text-sm" aria-label={label} value={form[key]} maxLength={max} rows={key==='completed'||key==='next'?3:1} required={key==='goal'||(key==='next'&&form.status!=='complete')||(key==='blockers'&&form.status==='blocked')} disabled={busy} onChange={event=>setForm(old=>({...old,[key]:event.target.value}))}/>
      </label>)}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" type="submit" disabled={busy}>Save checkpoint</Button>
        <Button size="sm" type="button" variant="outline" disabled={busy} onClick={()=>setEditing(false)}>Cancel</Button>
      </div>
    </form>}
    {checkpoint&&!editing&&<Button size="sm" type="button" variant="outline" disabled={busy} onClick={()=>{if(window.confirm('Clear saved project checkpoint?'))onChange({type:'clear-checkpoint'})}}>Clear checkpoint</Button>}
  </section>
}
