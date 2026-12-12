import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { reviewArchitecture, type ArchitectureReview } from '@/lib/architecture/review'

export default function ProjectArchitectureReview() {
  const [input, setInput] = useState('')
  const [result, setResult] = useState<ArchitectureReview | null>(null)
  const [selected, setSelected] = useState('')
  const [error, setError] = useState('')

  const review = () => {
    try {
      setResult(reviewArchitecture(input))
      setSelected('')
      setError('')
    } catch (reason) {
      setResult(null)
      setError(reason instanceof SyntaxError ? 'The input is not valid JSON.' :
        reason instanceof Error ? reason.message : 'The review could not be completed.')
    }
  }

  const includes = ({ from, to }: { from: string; to: string }) =>
    !selected || from === selected || to === selected
  const label = (id: string) => result?.nodes.find((node) => node.id === id)?.label ?? id

  return (
    <details className="mb-6 rounded-xl border bg-card p-4">
      <summary className="cursor-pointer font-medium">Architecture review</summary>
      <p className="my-2 text-sm text-muted-foreground">
        Paste a version 1 JSON map and its observed dependencies. Comparison uses
        only your input. It does not scan files, verify evidence, or send data.
      </p>
      <label className="block text-sm">
        Architecture JSON
        <textarea
          className="mt-1 block w-full rounded-md border bg-background p-2 font-mono"
          rows={7}
          maxLength={65536}
          value={input}
          placeholder={'{"version":1,"nodes":[{"id":"api","label":"API"}],"declared":[],"observed":[]}'}
          onChange={(event) => {
            setInput(event.target.value)
            setResult(null)
            setError('')
          }}
        />
      </label>
      <Button className="mt-2" size="sm" onClick={review} disabled={!input.trim()}>
        Compare dependencies
      </Button>
      {error && <p className="mt-3 text-sm text-destructive" role="alert">{error}</p>}
      {result && (
        <div className="mt-4 space-y-3 break-words text-sm">
          <label>
            Focus component{' '}
            <select className="max-w-full rounded border bg-background" value={selected}
              onChange={(event) => setSelected(event.target.value)}>
              <option value="">All components</option>
              {result.nodes.map((node) => <option key={node.id} value={node.id}>{node.label}</option>)}
            </select>
          </label>
          <div>
            <h4 className="font-medium">Declared request flows</h4>
            <ul>{result.declared.filter(includes).map(({ from, to }) => (
              <li key={from + ':' + to}>{label(from)} → {label(to)}</li>
            ))}</ul>
            {!result.declared.some(includes) && <p>No declared connections in this view.</p>}
          </div>
          <div>
            <h4 className="font-medium">Observed connections missing from the map</h4>
            <ul>{result.missing.filter(includes).map(({ from, to, file, line }) => (
              <li key={[from, to, file, line].join(':')}>
                {label(from)} → {label(to)} · <code>{file}:{line}</code>
              </li>
            ))}</ul>
            {!result.missing.some(includes) && <p>No missing connections in the supplied evidence.</p>}
          </div>
          <div>
            <h4 className="font-medium">Declared connections without supplied evidence</h4>
            <ul>{result.unconfirmed.filter(includes).map(({ from, to }) => (
              <li key={from + ':' + to}>{label(from)} → {label(to)}</li>
            ))}</ul>
            {!result.unconfirmed.some(includes) && <p>No unconfirmed connections in this view.</p>}
          </div>
        </div>
      )}
    </details>
  )
}
