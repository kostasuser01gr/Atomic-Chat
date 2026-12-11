import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  discoverPublicSources, PUBLIC_RESEARCH_QUERY_LIMIT, type ResearchHit, type ResearchReport,
} from '@/lib/jarvis/public-research.mjs'

type Props = {
  busy: boolean
  draftOccupied: boolean
  authorize: () => Promise<void>
  onStage: (hit: ResearchHit, checkedAt: string) => void
}

export default function ProjectPublicResearchPanel({ busy, draftOccupied, authorize, onStage }: Props) {
  const [query, setQuery] = useState('')
  const [report, setReport] = useState<ResearchReport | null>(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const current = useRef<AbortController | null>(null)

  useEffect(() => () => {
    current.current?.abort()
    current.current = null
  }, [])

  async function search() {
    if (busy || current.current) return
    const controller = new AbortController()
    current.current = controller
    setLoading(true)
    setReport(null)
    setMessage('')
    try {
      await authorize()
      controller.signal.throwIfAborted()
      const result = await discoverPublicSources(query, { signal: controller.signal })
      if (current.current === controller) setReport(result)
    } catch (error) {
      if (current.current === controller && !controller.signal.aborted) {
        setMessage(error instanceof Error ? error.message : 'Public research failed.')
      }
    } finally {
      if (current.current === controller) {
        current.current = null
        setLoading(false)
      }
    }
  }

  return <details className="min-w-0 space-y-2 rounded border p-2">
    <summary>Find public sources</summary>
    <p className="text-xs">Only your search terms are sent to the public GitHub and Hugging Face APIs when you search. Do not enter private names, data or credentials.</p>
    <p className="text-xs text-muted-foreground">Listings report provider metadata only. No links, code, model files or model cards are opened. Adding a result only fills the review form.</p>
    <form className="space-y-2" onSubmit={event => { event.preventDefault(); void search() }}>
      <label className="block text-sm">Public search terms
        <input type="search" className="block w-full min-w-0 rounded border bg-background p-2" value={query} maxLength={PUBLIC_RESEARCH_QUERY_LIMIT}
          disabled={loading} onChange={event => { setQuery(event.target.value); setReport(null); setMessage('') }} />
      </label>
      <Button size="sm" type="submit" disabled={busy || loading || query.trim().length < 2}>Search public catalogs</Button>
      <Button size="sm" type="button" variant="outline" disabled={!loading} onClick={() => {
        current.current?.abort()
        current.current = null
        setLoading(false)
        setMessage('Search cancelled.')
      }}>Cancel</Button>
    </form>
    <div aria-live="polite" className="min-h-5 text-xs">
      {loading ? 'Searching public catalogs…' : message || (report ? 'Catalog search finished.' : '')}
    </div>
    {report && <div className="space-y-2" aria-label="Public catalog results">
      {draftOccupied && <p className="text-xs">Save or clear the current source review before adding another result.</p>}
      {report.batches.map(batch => <div key={batch.provider} className="min-w-0 space-y-1">
        <h4 className="text-sm font-medium">{batch.provider}</h4>
        {batch.error && <p className="text-xs">{batch.error}</p>}
        {batch.incomplete && <p className="text-xs">Provider flagged the results as incomplete.</p>}
        {!batch.error && !batch.hits.length && <p className="text-xs">No usable public listings found.</p>}
        <ul className="space-y-1">
          {batch.hits.map(hit => <li key={hit.url} className="min-w-0 rounded border p-2 text-sm [overflow-wrap:anywhere]">
            <p className="font-medium">{hit.id}</p>
            {hit.description && <p className="text-xs">{hit.description}</p>}
            {hit.category && <p className="text-xs">Category: {hit.category}</p>}
            <p className="text-xs">{hit.revision ? 'Revision reported by catalog.' : 'Mutable listing.'} {hit.license ? 'Reported license: ' + hit.license : 'License not checked.'}</p>
            <Button size="sm" type="button" variant="outline" disabled={busy || draftOccupied}
              onClick={() => onStage(hit, report.checkedAt)}>Use as review draft</Button>
          </li>)}
        </ul>
      </div>)}
    </div>}
  </details>
}
