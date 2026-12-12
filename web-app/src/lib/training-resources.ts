export type Check = {
  resource: 'VRAM' | 'RAM' | 'Disk'
  status: 'unknown' | 'shortfall' | 'within-budget'
  differenceMiB?: number
}

export const dimensions = ['VRAM', 'RAM', 'Disk'] as const
export type Resource = typeof dimensions[number]
export type BudgetInput = Record<Resource, { available: string; required: string }>

function mib(value: string): number | undefined {
  const clean = value.trim()
  if (!clean) return undefined
  if (!/^\d{1,9}$/.test(clean))
    throw new Error('Use whole MiB values between 0 and 999999999.')
  return Number(clean)
}

/** Compares measured free resources with externally documented peak requirements.
 * Never infer training memory from inference capacity or quantized file size.
 */
export function checkTrainingResources(input: BudgetInput): Check[] {
  return dimensions.map((resource) => {
    const available = mib(input[resource].available)
    const required = mib(input[resource].required)
    if (available === undefined || required === undefined)
      return { resource, status: 'unknown' }
    const differenceMiB = available - required
    return { resource, differenceMiB,
      status: differenceMiB < 0 ? 'shortfall' : 'within-budget' }
  })
}
