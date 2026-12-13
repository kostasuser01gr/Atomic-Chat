import { describe, expect, it } from 'vitest'
import type { ApiLogEntry } from '@/types/apiServerLog'
import { recentServerActivity } from '../recentServerActivity'

describe('recentServerActivity', () => {
  const request = (id: string, status: 'completed' | 'error' | 'cancelled'): ApiLogEntry =>
    ({ id, kind: 'request', status, seq: 1, startedAt: 1, method: 'POST', endpoint: 'fixture', model: null, stream: false })
  const event = (id: string, level: 'warn' | 'error'): ApiLogEntry =>
    ({ id, kind: 'event', level, seq: 1, startedAt: 1, title: 'fixture' })

  it('finds earlier failures within the existing feed without classifying cancellations or warnings as errors', () => {
    const entries = [request('routine', 'completed'), request('cancelled', 'cancelled'), event('warn', 'warn'),
      request('failed', 'error'), event('event-error', 'error')]
    expect(recentServerActivity(entries, true, 2).map((row) => row.id)).toEqual(['failed', 'event-error'])
  })

  it('leaves normal overview ordering unchanged and handles no matched errors', () => {
    const entries = [event('warn', 'warn'), request('routine', 'completed')]
    expect(recentServerActivity(entries, false, 1)).toEqual(entries.slice(0, 1))
    expect(recentServerActivity(entries, true, 8)).toEqual([])
    expect(entries).toHaveLength(2)
  })
})
