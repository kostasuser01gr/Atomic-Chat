import { describe, expect, it } from 'vitest'
import { checkTrainingResources } from '../training-resources'

const input = {
  VRAM: { available: '8192', required: '8192' },
  RAM: { available: '12000', required: '16000' },
  Disk: { available: '64000', required: '' },
}

describe('GGUF training resource check', () => {
  it('distinguishes equal budget, a shortfall, and unknown requirements', () => {
    expect(checkTrainingResources(input)).toEqual([
      { resource: 'VRAM', status: 'within-budget', differenceMiB: 0 },
      { resource: 'RAM', status: 'shortfall', differenceMiB: -4000 },
      { resource: 'Disk', status: 'unknown' },
    ])
  })
  it('does not count missing data as zero; explicit zero is accepted', () => {
    expect(checkTrainingResources({ ...input, Disk: { available: '0', required: '1' } })[2])
      .toMatchObject({ status: 'shortfall', differenceMiB: -1 })
  })
  it.each(['-3', '2.5', '4e9', '9999999999', '0x10'])('rejects invalid units: %s', (required) => {
    expect(() => checkTrainingResources({ ...input, Disk: { available: '1', required } })).toThrow()
  })
})
