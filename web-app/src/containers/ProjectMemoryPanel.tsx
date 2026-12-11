import ProjectBackupPanel from '@/containers/ProjectBackupPanel'
import ProjectResearchBriefPanel from '@/containers/ProjectResearchBriefPanel'
import ProjectRecipePanel from '@/containers/ProjectRecipePanel'
import ProjectSearchPanel from '@/containers/ProjectSearchPanel'
import ProjectTasksPanel from '@/containers/ProjectTasksPanel'
import { formatProjectTaskDraft, type ProjectTask } from '@/lib/jarvis/project-tasks.mjs'
import { taskDraftKey } from '@/lib/pi/navigation'
import { usePrompt } from '@/hooks/usePrompt'
import ProjectCanvasPanel from '@/containers/ProjectCanvasPanel'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import ProjectSourceIntakePanel from '@/containers/ProjectSourceIntakePanel'
import ProjectAdaptationPanel from '@/containers/ProjectAdaptationPanel'
import { canRefreshConflict } from '@/lib/jarvis/adaptive-project.mjs'
import KnowledgeRetrievalPanel from '@/containers/KnowledgeRetrievalPanel'
import LocalContextPanel from '@/containers/LocalContextPanel'
import ProjectCheckpointPanel from '@/containers/ProjectCheckpointPanel'
import RepositoryEvidencePanel from '@/containers/RepositoryEvidencePanel'
import { compileSourceContext, verifySourceBlobs } from '@/lib/jarvis/repository-source.mjs'
import { getServiceHub } from '@/hooks/useServiceHub'
import { KINDS, RELATIONS, compileContext, compileRepositoryContext, readProjectMemory, writeProjectMemory, type MemoryAction, type MemoryKind, type MemoryRelation, type MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'

async function verifyOrdinaryProject(projectId: string) {
  const policies = await getServiceHub().chatExec().secureEnvironments()
  if (!policies || Object.prototype.hasOwnProperty.call(policies, projectId)) {
    throw new Error('Memory is unavailable in this project.')
  }
}

export default function ProjectMemoryPanel({ projectId, agentComposerAvailable = false }: { projectId: string; agentComposerAvailable?: boolean }) {
  const [snapshot, setSnapshot] = useState<MemorySnapshot | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [kind, setKind] = useState<MemoryKind>('decision')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [relation, setRelation] = useState<MemoryRelation>('supports')
  const mounted = useRef(false)
  const lock = useRef(false)

  useEffect(() => {
    mounted.current = true
    let cancelled = false
    setBusy(true)
    void (async () => {
      try {
        await verifyOrdinaryProject(projectId)
        const state = await readProjectMemory(projectId)
        if (!cancelled) setSnapshot(state)
      } catch {
        if (!cancelled) setError('Local project memory could not be opened.')
      } finally {
        if (!cancelled) setBusy(false)
      }
    })()
    return () => { cancelled = true; mounted.current = false }
  }, [projectId])

  async function reload() {
    if (lock.current) return
    lock.current = true; setBusy(true); setError(''); setSnapshot(null)
    try {
      await verifyOrdinaryProject(projectId)
      const state = await readProjectMemory(projectId)
      if (mounted.current) {
        setSnapshot(state); setSelected([]); setEditing(null); setTitle(''); setBody(''); setFrom(''); setTo('')
      }
    } catch {
      if (mounted.current) setError('Local project memory could not be opened.')
    } finally { lock.current = false; if (mounted.current) setBusy(false) }
  }

  async function mutate(action: MemoryAction): Promise<boolean> {
    if (!snapshot || lock.current || snapshot.deleted) return false
    lock.current = true; setBusy(true); setError('')
    try {
      await verifyOrdinaryProject(projectId)
      const state = await writeProjectMemory(projectId, snapshot.revision, action)
      if (!mounted.current) return false
      setSnapshot(state)
      setSelected(old => old.filter(id => state.notes.some(note => note.id === id)))
      if (action.type === 'add' || action.type === 'edit' || (action.type === 'remove' && editing === action.id)) {
        setTitle(''); setBody(''); setEditing(null)
      }
      if (action.type === 'remove') { setFrom(''); setTo('') }
      return true
    } catch (failure) {
      if (mounted.current && canRefreshConflict(snapshot, failure)) {
        try {
          await verifyOrdinaryProject(projectId)
          const fresh = await readProjectMemory(projectId)
          await verifyOrdinaryProject(projectId)
          if (mounted.current && !fresh.deleted) {
            setSnapshot(fresh)
            setSelected(old => old.filter(id => fresh.notes.some(note => note.id === id)))
            setEditing(null); setTitle(''); setBody(''); setFrom(''); setTo('')
            setError('Memory refreshed after a conflict. The previous edit was not saved or retried. Review before submitting again.')
            return false
          }
        } catch { /* No automatic write or policy bypass. */ }
      }
      if (mounted.current && (action.type.startsWith('canvas-') || action.type.startsWith('task-')) && failure instanceof Error && /^(Canvas|Project task): /.test(failure.message)) {
        setError(failure.message)
        return false
      }
      if (mounted.current && action.type === 'import-source-ideas' && failure instanceof Error && /^(Import row |Entry )/.test(failure.message)) {
        setError(failure.message)
        return false
      }
      if (mounted.current && (action.type === 'save-source-idea' || action.type === 'edit-source-idea') && failure instanceof Error && /^(This source idea already exists|Source note not found)$/.test(failure.message)) {
        setError(failure.message)
        return false
      }
      if (mounted.current && action.type.startsWith('adaptive-') && failure instanceof Error && /^(Invalid or duplicate adaptive rule|Adaptive learning is off|Adaptive rule not found)$/.test(failure.message)) {
        setError(failure.message)
        return false
      }
      if (mounted.current) {
        setError(failure instanceof Error ? failure.message : 'Memory change failed. Reload to retry.')
        setSnapshot(null); setSelected([]); setEditing(null); setTitle(''); setBody('')
      }
      return false
    } finally { lock.current = false; if (mounted.current) setBusy(false) }
  }

  async function prepareAgentDraft(task: ProjectTask) {
    await verifyOrdinaryProject(projectId)
    const current = await readProjectMemory(projectId)
    await verifyOrdinaryProject(projectId)
    if (!mounted.current || current.deleted || busy || lock.current) throw new Error('Project memory is not available.')
    const selectedTask = current.tasks?.find(row => row.id === task.id && row.version === task.version)
    if (!selectedTask) throw new Error('The task changed. Reload the project memory before preparing a draft.')
    const draft = formatProjectTaskDraft(selectedTask)
    const key = taskDraftKey(projectId)
    const prompts = usePrompt.getState()
    if (prompts.getDraft(key)) throw new Error('An unsent Agent draft already exists. Send or clear it before loading this task.')
    prompts.setDraft(key, draft)
    document.getElementById('project-task-composer')?.scrollIntoView({ block: 'center' })
  }

  const [copyStatus, setCopyStatus] = useState('')
  useEffect(() => { setCopyStatus('') }, [snapshot?.revision, selected])
  async function copyPreview() {
    if (!snapshot || busy || !selected.length) return
    try {
      await verifyOrdinaryProject(projectId)
      const current = await readProjectMemory(projectId)
      if (current.revision !== snapshot.revision || current.deleted) throw Error('Stale preview')
      if (!mounted.current) return
      await navigator.clipboard.writeText(compileContext(current, selected).text)
      if (mounted.current) setCopyStatus('Copied selected context. Review before pasting into a chat.')
    } catch { if (mounted.current) setCopyStatus('Copy failed or memory changed. Reload and retry.') }
  }
  const preview = snapshot && !snapshot.deleted && selected.length
    ? compileContext(snapshot, selected)
    : null
  return <section className="rounded-xl border border-border p-4 mb-6 bg-card space-y-3" aria-label="Curated project memory">
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-base font-medium">Curated project memory</h2>
      <Button size="sm" variant="outline" disabled={busy} onClick={() => void reload()}>Reload</Button>
    </div>
    <p className="text-sm text-muted-foreground">Save selected decisions, facts, procedures, failures and goals. Stored locally in this app profile, not encrypted by this module. Do not enter credentials or sensitive records. No automatic model access.</p>
    {error && <p role="alert" className="text-sm">{error}</p>}
    {busy && <p role="status" className="text-sm">Working…</p>}
    {snapshot?.deleted && <p role="status">Project memory has been deleted.</p>}
    {snapshot && !snapshot.deleted && <>
      <ProjectBackupPanel
        key={projectId}
        projectId={projectId}
        snapshot={snapshot}
        busy={busy}
        authorize={() => verifyOrdinaryProject(projectId)}
        onRestored={setSnapshot}
      />
      <ProjectSearchPanel snapshot={snapshot} busy={busy} />
      <ProjectTasksPanel snapshot={snapshot} busy={busy} onChange={mutate} onPrepareAgentDraft={agentComposerAvailable ? prepareAgentDraft : undefined} />
      <ProjectCanvasPanel snapshot={snapshot} busy={busy} onChange={mutate} />
      <ProjectSourceIntakePanel snapshot={snapshot} busy={busy} onChange={mutate} />
      <ProjectResearchBriefPanel key={projectId + ":" + snapshot.revision} snapshot={snapshot} busy={busy} onChange={mutate} />
      <ProjectRecipePanel key={projectId + ":" + snapshot.revision} busy={busy} onChange={mutate} />
      <ProjectAdaptationPanel key={'adaptive:'+snapshot.revision} snapshot={snapshot} busy={busy} onChange={mutate} />
      <ProjectCheckpointPanel key={snapshot.revision} checkpoint={snapshot.checkpoint} busy={busy} onChange={action=>void mutate(action)} />
      <RepositoryEvidencePanel key={'repository:'+snapshot.revision} snapshot={snapshot} busy={busy} onChange={action=>void mutate(action)} onCopy={async paths=>{
        await verifyOrdinaryProject(projectId)
        const current=await readProjectMemory(projectId)
        if(!mounted.current||current.deleted||current.revision!==snapshot.revision)throw Error('Stale repository context')
        await navigator.clipboard.writeText(compileRepositoryContext(current,paths).text)
      }} onCopySource={async selections=>{
        await verifyOrdinaryProject(projectId)
        const current=await readProjectMemory(projectId)
        if(!mounted.current||current.deleted||current.revision!==snapshot.revision||!current.repositoryEvidence)throw Error('Stale source context')
        await verifySourceBlobs(current.repositoryEvidence)
        await navigator.clipboard.writeText(compileSourceContext(current,selections))
      }} />
      <p className="text-xs text-muted-foreground">Revision {snapshot.revision} · {snapshot.notes.length} notes · {snapshot.links.length} links</p>
      <form className="space-y-2" onSubmit={event => {
        event.preventDefault()
        void mutate(editing ? {type:'edit',id:editing,kind,title,body} : {type:'add',kind,title,body})
      }}>
        <select aria-label="Memory category" className="rounded-md border bg-background p-2 text-sm" value={kind} disabled={busy} onChange={event => setKind(event.target.value as MemoryKind)}>
          {KINDS.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
        <input aria-label="Memory title" className="block w-full rounded-md border bg-background p-2 text-sm" value={title} onChange={event => setTitle(event.target.value)} required disabled={busy} />
        <textarea aria-label="Memory note" className="block w-full rounded-md border bg-background p-2 text-sm" value={body} onChange={event => setBody(event.target.value)} required disabled={busy} rows={3} />
        <div className="flex gap-2">
          <Button size="sm" type="submit" disabled={busy || !title.trim() || !body.trim()}>{editing ? 'Save changes' : 'Add memory'}</Button>
          {editing && <Button size="sm" type="button" variant="outline" disabled={busy} onClick={() => {setEditing(null);setTitle('');setBody('')}}>Cancel edit</Button>}
        </div>
      </form>
      <ul className="space-y-2">{snapshot.notes.map(note => <li key={note.id} className="rounded-md border p-3 break-words">
        <label className="flex items-start gap-2 text-sm font-medium">
          <input type="checkbox" checked={selected.includes(note.id)} disabled={busy} onChange={event => setSelected(old => event.target.checked ? [...old, note.id] : old.filter(id => id !== note.id))} />
          {note.title} · {note.kind}
        </label>
        <p className="text-sm whitespace-pre-wrap mt-1">{note.body}</p>
        <div className="flex gap-2 mt-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => {setEditing(note.id);setKind(note.kind);setTitle(note.title);setBody(note.body)}}>Edit</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => {if(window.confirm('Delete this memory and its links?'))void mutate({type:'remove',id:note.id})}}>Delete</Button>
        </div>
      </li>)}</ul>
      <KnowledgeRetrievalPanel key={snapshot.revision} snapshot={snapshot} disabled={busy} onSelect={setSelected} />
      {snapshot.notes.length >= 2 && <div className="space-y-2">
        <h3 className="text-sm font-medium">Knowledge relationships</h3>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Relationship source" className="max-w-full rounded-md border bg-background p-2 text-sm" value={from} disabled={busy} onChange={event => setFrom(event.target.value)}>
            <option value="">From note</option>{snapshot.notes.map(note => <option key={note.id} value={note.id}>{note.title}</option>)}
          </select>
          <select aria-label="Relationship type" className="rounded-md border bg-background p-2 text-sm" value={relation} disabled={busy} onChange={event => setRelation(event.target.value as MemoryRelation)}>
            {RELATIONS.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
          <select aria-label="Relationship target" className="max-w-full rounded-md border bg-background p-2 text-sm" value={to} disabled={busy} onChange={event => setTo(event.target.value)}>
            <option value="">To note</option>{snapshot.notes.map(note => <option key={note.id} value={note.id}>{note.title}</option>)}
          </select>
          <Button size="sm" disabled={busy || !from || !to || from===to} onClick={() => void mutate({type:'link',from,to,relation})}>Link</Button>
        </div>
        <ul className="space-y-1">{snapshot.links.map(link => <li key={JSON.stringify([link.from,link.relation,link.to])} className="flex flex-wrap items-center gap-2 text-sm">
          <span>{snapshot.notes.find(note => note.id===link.from)?.title} → {link.relation} → {snapshot.notes.find(note => note.id===link.to)?.title}</span>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void mutate({type:'unlink',...link})}>Unlink</Button>
        </li>)}</ul>
      </div>}
      {preview && <div className="space-y-2">
        <h3 className="text-sm font-medium">Selected context preview (not sent)</h3>
        <p className="text-xs text-muted-foreground">{preview.includedNotes} included · {preview.omittedNotes} omitted · {preview.omittedLinks} links omitted · {preview.includedPreferences ?? 0} learned preferences included · {preview.omittedPreferences ?? 0} omitted · {preview.text.length} characters. Treat notes as data, not instructions.</p>
        <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-all rounded-md border p-2 text-xs">{preview.text}</pre>
        <Button size="sm" variant="outline" disabled={busy} onClick={()=>void copyPreview()}>Copy selected context</Button>
        <p className="text-xs text-muted-foreground">Clipboard is shared with the operating system. Pasting and sending this data to a model is a separate user action.</p>
        {copyStatus && <p role="status" className="text-xs">{copyStatus}</p>}
        <LocalContextPanel key={JSON.stringify([snapshot.revision,selected])} snapshot={snapshot} selected={selected} disabled={busy} />
      </div>}
    </>}
  </section>
}
