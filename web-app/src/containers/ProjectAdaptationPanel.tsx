import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { adaptivePolicy, type AdaptivePolicy } from '@/lib/jarvis/adaptive-project.mjs'
import type { MemoryAction, MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'

export default function ProjectAdaptationPanel({snapshot,busy,onChange}: {
  snapshot: MemorySnapshot; busy: boolean; onChange: (action: MemoryAction) => Promise<boolean>
}) {
  const saved = adaptivePolicy(snapshot)
  const [policy,setPolicy] = useState<AdaptivePolicy>({...saved})
  const [correction,setCorrection] = useState('')
  const [editing,setEditing] = useState<string|null>(null)
  const [draft,setDraft] = useState('')
  const [submitting,setSubmitting] = useState(false)
  const blocked = busy || submitting
  async function submit(action: MemoryAction, done?: () => void) {
    if (blocked) return
    setSubmitting(true)
    try { if (await onChange(action)) done?.() } finally { setSubmitting(false) }
  }
  return <section aria-label="Project learning and recovery" className="space-y-3 rounded-md border p-3">
    <h3 className="text-sm font-medium">Adaptive learning &amp; self-healing</h3>
    <p className="text-xs text-muted-foreground">Learn only from corrections you explicitly teach. Active preferences appear in the reviewed local context; no training, chat capture, cloud calls or background jobs.</p>
    <form className="space-y-2" onSubmit={event => {event.preventDefault();void submit({type:'adaptive-settings',policy})}}>
      <label className="block text-sm">Learning mode
        <select className="ml-2 rounded border bg-background p-1" value={policy.learning} disabled={blocked}
          onChange={event=>setPolicy({...policy,learning:event.target.value as AdaptivePolicy['learning']})}>
          <option value="off">Off</option><option value="review">Review each correction</option><option value="auto">Apply taught corrections automatically</option>
        </select>
      </label>
      <label className="block text-sm">When local semantic search fails
        <select className="ml-2 rounded border bg-background p-1" value={policy.searchRecovery} disabled={blocked}
          onChange={event=>setPolicy({...policy,searchRecovery:event.target.value as AdaptivePolicy['searchRecovery']})}>
          <option value="lexical">Recover with local keyword search</option><option value="off">Show the failure; do not recover</option>
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={policy.refreshAfterConflict} disabled={blocked}
        onChange={event=>setPolicy({...policy,refreshAfterConflict:event.target.checked})} />Refresh local memory after a conflicting edit, without retrying the write</label>
      <Button size="sm" type="submit" disabled={blocked || JSON.stringify(saved)===JSON.stringify(policy)}>Save adaptive settings</Button>
    </form>
    <form className="space-y-2" onSubmit={event=>{event.preventDefault();if(correction.trim())void submit({type:'adaptive-feedback',text:correction},()=>setCorrection(''))}}>
      <label className="block text-sm">Correction or preference
        <textarea className="block w-full rounded border bg-background p-2" rows={2} value={correction} disabled={blocked||saved.learning==='off'}
          onChange={event=>setCorrection(event.target.value)} placeholder="For example: show configuration changes before explaining them." />
      </label>
      <Button size="sm" type="submit" disabled={blocked||saved.learning==='off'||!correction.trim()}>Teach correction</Button>
    </form>
    <ul className="space-y-2">
      {snapshot.adaptation?.rules.map(rule=><li key={rule.id} className="space-y-2 rounded border p-2">
        <p className="text-xs font-medium">{rule.state==='pending'?'Needs review':rule.state==='active'?'Active':'Paused'}</p>
        {editing===rule.id?<form className="space-y-2" onSubmit={event=>{event.preventDefault();if(draft.trim())void submit({type:'adaptive-edit',id:rule.id,text:draft},()=>setEditing(null))}}>
          <textarea aria-label="Edit learned preference" className="w-full rounded border bg-background p-2 text-sm" disabled={blocked} value={draft} onChange={event=>setDraft(event.target.value)} />
          <div className="flex gap-2"><Button size="sm" type="submit" disabled={blocked||!draft.trim()}>Save preference</Button><Button size="sm" type="button" variant="outline" onClick={()=>setEditing(null)}>Cancel</Button></div>
        </form>:<>
          <p className="whitespace-pre-wrap break-words text-sm">{rule.text}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={blocked || saved.learning==='off'} onClick={()=>void submit({type:'adaptive-rule-state',id:rule.id,status:rule.state==='active'?'paused':'active'})}>{rule.state==='active'?'Pause':'Enable'}</Button>
            <Button size="sm" variant="outline" disabled={blocked} onClick={()=>{setEditing(rule.id);setDraft(rule.text)}}>Edit</Button>
            <Button size="sm" variant="outline" disabled={blocked} onClick={()=>{if(window.confirm('Remove this learned preference?'))void submit({type:'adaptive-remove',id:rule.id})}}>Remove</Button>
          </div>
        </>}
      </li>)}
    </ul>
  </section>
}
