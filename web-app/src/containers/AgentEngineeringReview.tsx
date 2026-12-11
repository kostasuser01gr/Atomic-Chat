import { useMemo, useState } from 'react'
import type { UIMessage } from 'ai'
import { Button } from '@/components/ui/button'
import { reviewLatestAgentTurn, REVIEW_DRAFT } from '@/lib/pi/engineering-review'

const kinds = { edit: 'File change tool', test: 'Test command', diff: 'Tracked Git diff' }
const states = {
  'tool-completed': 'Tool completed',
  'tool-error': 'Tool reported an error',
  'no-final-result': 'No final tool result',
}

export default function AgentEngineeringReview({ messages, busy, onPrepare }: {
  messages: readonly UIMessage[]
  busy: boolean
  onPrepare: (draft: string) => boolean
}) {
  const [notice, setNotice] = useState('')
  const review = useMemo(() => reviewLatestAgentTurn(messages), [messages])
  return <details className="mb-2 min-w-0 rounded-md border p-2 text-sm">
    <summary className="cursor-pointer">Engineering review</summary>
    <div className="min-w-0 space-y-2 pt-2">
      <p className="text-muted-foreground">Tool records from the latest turn only. A completed tool is not proof that every test passed.</p>
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => {
        setNotice(onPrepare(REVIEW_DRAFT)
          ? 'Review draft loaded. Nothing was sent or run.'
          : 'An unsent draft already exists. Review or clear it first.')
      }}>Prepare review draft</Button>
      {notice && <p role="status">{notice}</p>}
      {review.limitReached && <p>Showing only the latest 20 matching tool calls.</p>}
      {review.records.length === 0 && <p>No edit, test or tracked diff result found in this turn.</p>}
      <ol className="space-y-2">
        {review.records.map(record => <li key={record.id} className="min-w-0 rounded border p-2">
          <p><strong>{kinds[record.kind]}</strong> · {states[record.state]}</p>
          <p className="break-all font-mono text-xs">{record.label}</p>
          {record.output && <details>
            <summary className="cursor-pointer">Show tool output{record.clipped ? ' (shortened)' : ''}</summary>
            <pre className="max-h-64 max-w-full overflow-auto whitespace-pre-wrap break-all text-xs">{record.output}</pre>
          </details>}
          {record.kind === 'diff' && !record.output && record.state === 'tool-completed' && <p>No tracked diff text was returned. Untracked files are not included.</p>}
        </li>)}
      </ol>
    </div>
  </details>
}
