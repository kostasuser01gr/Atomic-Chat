import { describe, expect, it } from 'vitest'
import { triageLocalLogs } from '../localLogTriage'

describe('triageLocalLogs', () => {
  const input = Object.freeze([
    Object.freeze({ level: 'info', message: 'fake error label' }),
    Object.freeze({ level: 'ERROR', message: 'first' }),
    Object.freeze({ level: ' warning ', message: 'second' }),
    Object.freeze({ level: 'debug', message: 'third' }),
    Object.freeze({ level: 'warn', message: 'fourth' }),
    Object.freeze({ level: 'supererror', message: 'unknown level' }),
  ])
  it('keeps all rows and counts only explicit warning/error levels by default', () => {
    expect(triageLocalLogs(input, false)).toEqual({ visible: input, errors: 1, warnings: 2 })
  })
  it('filters only visible rows without editing inputs or changing counts', () => {
    expect(triageLocalLogs(input, true)).toEqual({ visible: [input[1], input[2], input[4]], errors: 1, warnings: 2 })
    expect(input).toHaveLength(6)
  })
  it('distinguishes no problems from a nonempty raw log', () => {
    expect(triageLocalLogs([], true)).toEqual({ visible: [], errors: 0, warnings: 0 })
    expect(triageLocalLogs([input[0]], true).visible).toEqual([])
    expect(triageLocalLogs([input[0]], false).visible).toHaveLength(1)
  })
})
