import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { reviewArchitecture, type ArchitectureReview } from '@/lib/architecture/review'
import { impactOf } from '@/lib/architecture/impact'

export function ConversationImpactReview() {
  const [input, setInput] = useState('')
  const [review, setReview] = useState<ArchitectureReview | null>(null)
  const [target, setTarget] = useState('')
  const [error, setError] = useState(false)
  const rows = review ? impactOf(review, target) : []

  function reset() {
    setInput(''); setReview(null); setTarget(''); setError(false)
  }

  return (
    <Dialog onOpenChange={(open) => { if (!open) reset() }}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="shrink-0">Impact</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-auto">
        <DialogHeader>
          <DialogTitle>Project dependency impact</DialogTitle>
          <DialogDescription>Paste the project’s Architecture Review v1 JSON. This checks only the supplied spec, without scanning or uploading files.</DialogDescription>
        </DialogHeader>
        <label className="block text-sm">
          Architecture spec
          <textarea maxLength={65536} rows={4} value={input} spellCheck={false} autoComplete="off"
            className="mt-1 block w-full rounded border bg-background p-2 font-mono"
            onChange={(e) => { setInput(e.target.value); setReview(null); setError(false) }} />
        </label>
        <Button type="button" onClick={() => {
          try {
            const result = reviewArchitecture(input)
            setReview(result); setTarget(result.nodes[0]?.id ?? ''); setError(false); setInput('')
          } catch {
            setReview(null); setTarget(''); setError(true)
          }
        }}>Analyze supplied graph</Button>
        {error && <p role="alert">Use valid Architecture Review v1 JSON within its size limits.</p>}
        {review && <div className="space-y-2 text-sm" aria-live="polite">
          <label className="block">
            Changed component
            <select className="ml-2 rounded border bg-background p-1" value={target} onChange={(e) => setTarget(e.target.value)}>
              {review.nodes.map(({ id, label }) => <option key={id} value={id}>{label} ({id})</option>)}
            </select>
          </label>
          {rows.length ? <ul className="space-y-1">
            {rows.map(({ id, label, hops, observedHops }) => <li key={id}>
              <strong>{label}</strong> · {hops} hop(s) · {observedHops === null ? 'Declared path only' : 'Observed path: ' + observedHops + ' hop(s)'}
            </li>)}
          </ul> : <p>No dependents in the supplied graph.</p>}
        </div>}
      </DialogContent>
    </Dialog>
  )
}
