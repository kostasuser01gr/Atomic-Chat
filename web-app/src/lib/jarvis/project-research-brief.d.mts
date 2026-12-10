import type { MemorySnapshot } from './project-memory.mjs'
import type { CanvasAction } from './project-canvas.mjs'
export const MAX_BRIEF_SOURCES: number
export function createResearchBrief(snapshot: MemorySnapshot, selectedIds: readonly string[]): Extract<CanvasAction, { type: 'canvas-create' }>
