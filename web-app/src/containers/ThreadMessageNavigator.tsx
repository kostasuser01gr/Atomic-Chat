import { useMemo, useRef, useState } from 'react'
import { THREAD_PREVIEW_LIMIT, threadMessagePreviews, type PreviewMessage } from '@/lib/thread-message-preview'

export function ThreadMessageNavigator({ messages, onJump }: {
  messages: readonly PreviewMessage[]
  onJump: (id: string) => boolean
}) {
  const details = useRef<HTMLDetailsElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const rows = useMemo(() => open ? threadMessagePreviews(messages, query) : [], [messages, query, open])

  return (
    <details ref={details} className="relative mr-2 shrink-0" onToggle={(event) => {
      setOpen(event.currentTarget.open)
      if (!event.currentTarget.open) { setQuery(''); setFailed(false) }
    }}>
      <summary className="cursor-pointer rounded border px-2 py-1 text-xs">Find message</summary>
      {open && <div className="absolute right-0 top-full z-30 mt-2 w-72 max-w-[75vw] rounded-lg border bg-popover p-2 text-popover-foreground shadow-lg">
        <label className="block text-xs">
          Search recent messages
          <input type="search" autoComplete="off" maxLength={120} value={query}
            className="mt-1 w-full rounded border bg-background p-2"
            onChange={(event) => { setQuery(event.target.value); setFailed(false) }} />
        </label>
        <p className="mt-1 text-xs text-muted-foreground">Last {THREAD_PREVIEW_LIMIT} messages in this thread. Text only.</p>
        <ol className="mt-2 max-h-60 overflow-auto">
          {rows.map(({ id, role, label }) => <li key={id}>
            <button type="button" className="block w-full break-words rounded p-2 text-left text-xs hover:bg-accent"
              onClick={() => {
                if (!onJump(id)) { setFailed(true); return }
                if (details.current) details.current.open = false
              }}>
              <span className="mr-1 font-medium">{role === 'user' ? 'You:' : 'Assistant:'}</span>{label}
            </button>
          </li>)}
        </ol>
        {rows.length === 0 && <p className="p-2 text-xs">No matching text in the preview window.</p>}
        {failed && <p role="status" className="p-2 text-xs">This message is no longer visible in the thread.</p>}
      </div>}
    </details>
  )
}
