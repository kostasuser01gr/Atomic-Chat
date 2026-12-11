import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  exportProjectBackup, inspectProjectBackup, PROJECT_BACKUP_MAX_BYTES, readProjectMemory,
  restoreProjectBackup, type MemorySnapshot,
} from '@/lib/jarvis/project-memory.mjs'

type Props = {
  projectId: string
  snapshot: MemorySnapshot
  busy: boolean
  authorize: () => Promise<void>
  onRestored: (snapshot: MemorySnapshot) => void
}

export default function ProjectBackupPanel({ projectId, snapshot, busy, authorize, onRestored }: Props) {
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState('')
  const [preview, setPreview] = useState<{ raw: string; summary: string } | null>(null)
  const mounted = useRef(false)
  const lock = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  async function act(action: () => Promise<void>) {
    if (busy || lock.current) return
    lock.current = true
    setPending(true)
    setStatus('')
    try {
      await action()
    } catch (error) {
      if (mounted.current) setStatus(error instanceof Error ? error.message : 'Backup operation failed.')
    } finally {
      lock.current = false
      if (mounted.current) setPending(false)
    }
  }

  return <section className="space-y-2 rounded-md border p-3" aria-label="Project memory backup">
    <h3 className="font-medium">Project memory backup</h3>
    <p className="text-sm text-muted-foreground">
      Save notes, source reviews, tasks, Canvas versions, preferences, checkpoints and repository evidence.
      The file is not encrypted. Only restore trusted backups. Chats, attachments, models and account settings are not included.
    </p>
    <Button type="button" variant="outline" disabled={busy || pending} onClick={() => void act(async () => {
      await authorize()
      const current = await readProjectMemory(projectId)
      const raw = await exportProjectBackup(current)
      await authorize()
      if (!mounted.current) return
      const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'jarvis-project-memory-backup.json'
      document.body.append(link)
      try { link.click() } finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1_000) }
      setStatus('Backup download requested.')
    })}>Export memory backup</Button>
    <label className="block text-sm">
      Choose a memory backup to restore
      <input className="block max-w-full" type="file" accept=".json,application/json"
        disabled={busy || pending || snapshot.revision !== 0}
        onChange={event => {
          const selected = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          setPreview(null)
          if (!selected) return
          void act(async () => {
            if (selected.size > PROJECT_BACKUP_MAX_BYTES) throw new Error('Backup exceeds 16 MiB.')
            await authorize()
            const raw = await selected.text()
            const state = await inspectProjectBackup(raw)
            if (mounted.current) setPreview({
              raw,
              summary: `${state.notes.length} notes, ${state.tasks?.length ?? 0} tasks, ${state.canvas?.reduce((count, doc) => count + doc.versions.length, 0) ?? 0} Canvas versions`,
            })
          })
        }}
      />
    </label>
    {snapshot.revision !== 0 && <p className="text-sm">Create a new ordinary project to restore without overwriting existing memory.</p>}
    {preview && <div className="space-y-2">
      <p className="text-sm">{preview.summary}. Restore into this empty project?</p>
      <Button type="button" variant="outline" disabled={busy || pending || snapshot.revision !== 0} onClick={() => void act(async () => {
        const restored = await restoreProjectBackup(projectId, preview.raw, async () => {
          await authorize()
          if (!mounted.current) throw new Error('Project is no longer open.')
        })
        if (!mounted.current) return
        setPreview(null)
        setStatus('Project memory restored.')
        onRestored(restored)
      })}>Restore into this project</Button>
      <Button type="button" variant="ghost" disabled={pending} onClick={() => setPreview(null)}>Cancel</Button>
    </div>}
    {status && <p role="status" className="text-sm">{status}</p>}
  </section>
}
