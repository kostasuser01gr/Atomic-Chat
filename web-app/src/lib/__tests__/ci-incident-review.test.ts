import { describe, expect, it } from 'vitest'
import { CI_LOG_LIMIT, reviewCiLog } from '@/lib/ci-incident-review'

describe('reviewCiLog', () => {
  it('preserves line numbers and reports multiple candidates without echoing the log', () => {
    const result = reviewCiLog('starting\r\n403 Forbidden; tests failed; secret=DO-NOT-ECHO\r\nENOSPC')
    expect(result).toEqual({ ok: true, lines: 3, skipped: 0, findings: [
      { line: 2, signals: ['auth', 'test'] }, { line: 3, signals: ['capacity'] },
    ] })
  })
  it('distinguishes no matches, empty input, and skipped lines', () => {
    expect(reviewCiLog('healthy')).toEqual({ ok: true, lines: 1, skipped: 0, findings: [] })
    expect(reviewCiLog('  ')).toEqual({ ok: false, reason: 'empty' })
    expect(reviewCiLog('x'.repeat(2001) + '\nENOTFOUND')).toEqual({
      ok: true, lines: 2, skipped: 1, findings: [{ line: 2, signals: ['network'] }],
    })
  })
  it('refuses oversized inputs rather than silently truncating the report', () => {
    expect(reviewCiLog('x'.repeat(CI_LOG_LIMIT + 1))).toEqual({ ok: false, reason: 'limit' })
    expect(reviewCiLog('x\n'.repeat(400) + 'x')).toEqual({ ok: false, reason: 'limit' })
  })
})
