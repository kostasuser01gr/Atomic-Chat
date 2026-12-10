import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { createResearchBrief, MAX_BRIEF_SOURCES } from '@/lib/jarvis/project-research-brief.mjs'
import type { MemoryAction, MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'

export default function ProjectResearchBriefPanel({ snapshot, busy, onChange }: {
  snapshot: MemorySnapshot; busy: boolean; onChange: (action: MemoryAction) => Promise<boolean>
}) {
  const [selected, setSelected] = useState<string[]>([])
  const [previewIds, setPreviewIds] = useState<string[] | null>(null)
  const [status, setStatus] = useState('')
  const sources = snapshot.notes.filter(note => note.review)
  const ids = selected.filter(id => sources.some(note => note.id === id))
  let preview: ReturnType<typeof createResearchBrief> | null = null
  let previewError = ''
  if (previewIds) {
    try { preview = createResearchBrief(snapshot, previewIds) }
    catch (error) { previewError = error instanceof Error ? error.message : 'The brief could not be prepared.' }
  }
  if (!sources.length) return null
  return <section aria-label="Project research brief" className="space-y-2 rounded-md border p-3">
    <h3 className="text-sm font-medium">Project research brief</h3>
    <p className="text-xs">Select saved sources to make a local Canvas. Links are not visited, and task records are not verified evidence.</p>
    <div className="max-h-44 overflow-auto">
      {sources.map(note => <label key={note.id} className="block break-words text-sm">
        <input type="checkbox" checked={ids.includes(note.id)}
          disabled={busy || (!ids.includes(note.id) && ids.length >= MAX_BRIEF_SOURCES)}
          onChange={event => {
            const checked = event.target.checked
            setSelected(checked ? [...ids, note.id] : ids.filter(id => id !== note.id))
            setPreviewIds(null)
            setStatus('')
          }} /> {note.title}
      </label>)}
    </div>
    <p className="text-xs">{ids.length} / {MAX_BRIEF_SOURCES} selected</p>
    <Button size="sm" type="button" variant="outline" disabled={busy || !ids.length}
      onClick={() => { setPreviewIds([...ids]); setStatus('') }}>Preview research brief</Button>
    {previewError && <p role="alert" className="text-xs">{previewError}</p>}
    {preview && <div className="space-y-2">
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs">{preview.body}</pre>
      <Button size="sm" type="button" disabled={busy} onClick={async () => {
        if (await onChange(preview)) { setPreviewIds(null); setSelected([]) }
        else setStatus('Brief was not saved. Check project memory before retrying.')
      }}>Save as new Canvas</Button>
    </div>}
    {status && <p role="status" className="text-xs">{status}</p>}
  </section>
}
