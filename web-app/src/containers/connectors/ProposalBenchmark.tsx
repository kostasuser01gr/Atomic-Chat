import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { benchmarkProposals, type ProposalStats } from '@/lib/decision/proposal-benchmark'

export default function ProposalBenchmark() {
  const [sample, setSample] = useState('')
  const [threshold, setThreshold] = useState('0.8')
  const [stats, setStats] = useState<ProposalStats | null>(null)
  const [error, setError] = useState('')
  function resetResult() {
    setStats(null)
    setError('')
  }

  return (
    <details className="rounded-xl border bg-card p-4">
      <summary className="cursor-pointer font-medium">Tool recommendation benchmark</summary>
      <p className="my-2 text-sm text-muted-foreground">
        Compare a classifier's recommendation scores with examples you labeled.
        This only evaluates the supplied sample. It cannot grant permissions,
        invoke tools, save results, or change connector settings. Do not paste secrets.
      </p>
      <form className="space-y-3" onSubmit={(event) => {
        event.preventDefault()
        resetResult()
        try {
          setStats(benchmarkProposals(sample, Number(threshold)))
        } catch (reason) {
          setError(reason instanceof SyntaxError ? 'The sample must be valid JSON.' :
            reason instanceof Error ? reason.message : 'Benchmark failed.')
        }
      }}>
        <label className="block text-sm">
          Confidence cutoff
          <input type="number" step="any" min="0.5" max="1" required
            className="ml-3 w-24 rounded border bg-background p-1"
            value={threshold} onChange={(event) => { setThreshold(event.target.value); resetResult() }} />
        </label>
        <label className="block text-sm">
          Labeled JSON examples
          <textarea className="mt-1 block w-full rounded border bg-background p-2 font-mono"
            maxLength={65536} rows={5}
            placeholder={'[{"id":"case-1","expected":"ineligible","score":0.95}]'}
            value={sample} onChange={(event) => { setSample(event.target.value); resetResult() }} />
        </label>
        <Button size="sm" type="submit" disabled={!sample.trim()}>Evaluate sample</Button>
      </form>
      {error && <p className="mt-3 text-sm text-destructive" role="alert">{error}</p>}
      {stats && (
        <div className="mt-3 space-y-1 text-sm" aria-live="polite">
          <p>Examples evaluated: {stats.total}</p>
          <p>Recommendations: {stats.recommended}. Ineligible recommendations: {stats.unsafeRecommendations}.</p>
          <p>Withheld: {stats.withheld}. Eligible examples incorrectly withheld: {stats.unexpectedWithholds}.</p>
          <p>Uncertain, would need review: {stats.uncertain}.</p>
        </div>
      )}
    </details>
  )
}
