import type { MemorySnapshot } from './project-memory.mjs'
export type AdaptivePolicy = { learning: 'off' | 'review' | 'auto'; searchRecovery: 'off' | 'lexical'; refreshAfterConflict: boolean }
export type AdaptiveRule = { id: string; text: string; state: 'pending' | 'active' | 'paused' }
export type ProjectAdaptation = { policy: AdaptivePolicy; rules: AdaptiveRule[] }
export type AdaptiveAction =
  | { type: 'adaptive-settings'; policy: AdaptivePolicy }
  | { type: 'adaptive-feedback'; text: string }
  | { type: 'adaptive-edit'; id: string; text: string }
  | { type: 'adaptive-rule-state'; id: string; status: AdaptiveRule['state'] }
  | { type: 'adaptive-remove'; id: string }
export const defaultAdaptivePolicy: Readonly<AdaptivePolicy>
export function adaptivePolicy(state: MemorySnapshot): Readonly<AdaptivePolicy>
export function activeAdaptiveRules(state: MemorySnapshot): { id: string; text: string }[]
export function validateAdaptation(input: unknown): ProjectAdaptation
export function changeAdaptation(state: MemorySnapshot, action: AdaptiveAction, id: string): ProjectAdaptation
export function canRecoverSearch(state: MemorySnapshot, signal?: AbortSignal): boolean
export function canRefreshConflict(state: MemorySnapshot, error: unknown): boolean
