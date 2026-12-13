import { describe, expect, it } from 'vitest'
import { localServerBindScope } from '../localServerBindScope'

describe('localServerBindScope', () => {
  it('distinguishes the two exact supported bind settings', () => {
    expect(localServerBindScope('127.0.0.1')).toBe('bindLoopback')
    expect(localServerBindScope('0.0.0.0')).toBe('bindAllInterfaces')
  })
  it('does not infer reachability from other addresses, aliases or malformed settings', () => {
    for (const host of ['localhost', '::', 'https://127.0.0.1', 'prefix127.0.0.1', ' 0.0.0.0', undefined, null]) {
      expect(localServerBindScope(host)).toBe('bindUnknown')
    }
  })
})
