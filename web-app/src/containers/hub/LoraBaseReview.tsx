import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { reviewLoraBase, type BaseReview } from '@/lib/lora-base-review'

export default function LoraBaseReview() {
  const [recorded, setRecorded] = useState('')
  const [candidate, setCandidate] = useState('')
  const [result, setResult] = useState<BaseReview | null>(null)
  const [error, setError] = useState('')
  const invalidate = () => { setResult(null); setError('') }

  return (
    <details className="rounded-xl border bg-card p-4">
      <summary className="cursor-pointer font-medium">Compare LoRA base fingerprints</summary>
      <p className="my-2 text-sm text-muted-foreground">
        Compare the base GGUF hashes saved with a training run against hashes
        obtained independently from the base you plan to use. Put each shard on
        its own line, in shard order. Uses only the supplied text and does not
        inspect, install or load files. A match does not prove runtime compatibility.
      </p>
      <form className="space-y-3" onSubmit={(event) => {
        event.preventDefault()
        invalidate()
        try { setResult(reviewLoraBase(recorded, candidate)) }
        catch (reason) { setError(reason instanceof Error ? reason.message : 'Comparison failed.') }
      }}>
        <label className="block text-sm">
          Training record (SHA-256)
          <textarea className="mt-1 block w-full rounded border bg-background p-2 font-mono"
            rows={3} maxLength={2300} value={recorded}
            onChange={(event) => { setRecorded(event.target.value); invalidate() }} />
        </label>
        <label className="block text-sm">
          Candidate base (SHA-256)
          <textarea className="mt-1 block w-full rounded border bg-background p-2 font-mono"
            rows={3} maxLength={2300} value={candidate}
            onChange={(event) => { setCandidate(event.target.value); invalidate() }} />
        </label>
        <Button size="sm" type="submit" disabled={!recorded.trim() || !candidate.trim()}>
          Compare fingerprints
        </Button>
      </form>
      {error && <p className="mt-3 text-sm text-destructive" role="alert">{error}</p>}
      {result && <p className="mt-3 text-sm" role="status">
        {result.kind === 'matching-hashes' ? 'Supplied hashes match for ' + result.count + ' shard(s).' :
         result.kind === 'different-count' ? 'Shard counts differ: ' + result.expected + ' recorded, ' + result.actual + ' supplied.' :
         'Hashes differ for shard(s): ' + result.shardNumbers.join(', ') + '.'}
      </p>}
    </details>
  )
}
