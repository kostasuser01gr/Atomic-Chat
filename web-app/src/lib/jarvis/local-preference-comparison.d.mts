import type { MemorySnapshot } from './project-memory.mjs'
export type PreferenceComparisonPlan = Readonly<{ baseline: string; treatment: string; includedPreferences: number }>
export function makePreferenceComparison(snapshot: MemorySnapshot, selected: string[]): PreferenceComparisonPlan
export function runPreferenceComparison<T>(plan: PreferenceComparisonPlan, adapter: {
  invokeLocal: (context: string) => Promise<T>
  verify: () => Promise<void>
  signal?: AbortSignal
}): Promise<{baseline:T;treatment:T}>
