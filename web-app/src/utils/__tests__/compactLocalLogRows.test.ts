import { describe, expect, it } from 'vitest'
import type { LogEntry } from '@/services/app/types'
import { compactLocalLogRows } from '../compactLocalLogRows'

const row = (timestamp: string | number, message = 'Request ended', level: LogEntry['level'] = 'warn', target = 'server'): LogEntry =>
  ({ timestamp, message, level, target })

describe('compact local API log view', () => {
  it('only collapses adjacent exact repeats without mutating raw records', () => {
    const logs = [row(100), row(500), row(600, 'Other'), row(700)]
    const before = structuredClone(logs)
    expect(compactLocalLogRows(logs, true).map(x => [x.count, x.lastTimestamp])).toEqual([[2, 500], [1, 600], [1, 700]])
    expect(compactLocalLogRows(logs, false).map(x => x.log)).toEqual(before)
    expect(logs).toEqual(before)
  })
  it('preserves differing levels and targets, invalid timestamps, old and out-of-order rows', () => {
    const logs = [row(10), row(15, 'Request ended', 'error'), row(20, 'Request ended', 'error', 'worker'),
      row(10_021, 'Request ended', 'error', 'worker'), row('broken', 'Request ended', 'error', 'worker'),
      row(200), row(100)]
    expect(compactLocalLogRows(logs, true).map(x => x.count)).toEqual(logs.map(() => 1))
  })
  it('limits groups to the window from their first entry, not a chain of intervals', () => {
    expect(compactLocalLogRows([row(0), row(9_000), row(18_000)], true).map(x => x.count)).toEqual([2, 1])
  })
})
