import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { CI_LOG_LIMIT, reviewCiLog, type CiFinding } from '@/lib/ci-incident-review'

const hints = {
  dependency: ['Dependency resolution', 'Compare the lockfile and runtime version with the last passing run.'],
  auth: ['Authorization', 'Check the intended identity and its minimum required permissions. Do not paste credentials.'],
  capacity: ['Runner capacity', 'Review memory or disk pressure at the failing step.'],
  network: ['Network or timeout', 'Check provider status and compare timings with the last passing run.'],
  test: ['Test failure', 'Inspect the first failing assertion and affected fixtures.'],
} satisfies Record<CiFinding['signals'][number], [string, string]>

export function CiIncidentReview() {
  const [log, setLog] = useState('')
  const [report, setReport] = useState<ReturnType<typeof reviewCiLog> | null>(null)
  return (
    <details className="rounded-lg border p-4">
      <summary className="cursor-pointer font-medium">CI incident review</summary>
      <p className="mt-2 text-sm text-muted-foreground">
        Paste a sanitized excerpt from the failing job. Review stays in this panel; no upload or storage.
        Keep the run link, commit and failing step in your incident notes.
      </p>
      <label className="mt-3 block text-sm">
        CI log excerpt
        <textarea
          className="mt-1 block w-full rounded-md border bg-background p-2 font-mono"
          rows={5}
          value={log}
          maxLength={CI_LOG_LIMIT}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            setLog(event.target.value)
            setReport(null)
          }}
        />
      </label>
      <div className="mt-2 flex gap-2">
        <Button type="button" onClick={() => { setReport(reviewCiLog(log)); setLog('') }}>Review and clear input</Button>
        <Button type="button" variant="outline" onClick={() => { setLog(''); setReport(null) }}>Clear</Button>
      </div>
      {report && (
        <div aria-live="polite" className="mt-3 text-sm">
          {!report.ok ? <p>{report.reason === 'empty' ? 'Paste a log excerpt first.' : 'Use at most 400 lines and 48,000 characters.'}</p> : (
            <>
              <p>{report.lines} lines received; {report.skipped} long lines skipped. Signals are not confirmed causes.</p>
              {report.findings.length === 0 && <p>No known signals matched. Review the failing step manually.</p>}
              <ol className="max-h-64 space-y-2 overflow-auto">
                {report.findings.map(({ line, signals }) => (
                  <li key={line}>
                    <strong>Line {line}</strong>
                    <ul>{signals.map((signal) => <li key={signal}>{hints[signal][0]}: {hints[signal][1]}</li>)}</ul>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}
    </details>
  )
}
