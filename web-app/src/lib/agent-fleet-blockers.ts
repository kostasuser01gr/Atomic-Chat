import type { AgentState } from './agent-status'

export type SetupBlocker = 'missing' | 'setup'
type Observation = {
  id: string
  guided: boolean
  detected: boolean | undefined
  state: AgentState
  pending: boolean
}

/** Rank only actionable, observed setup causes, not inferred fleet health. */
export function summarizeSetupBlockers(agents: readonly Observation[]) {
  const byId = new Map<string, SetupBlocker>()
  const counts: Record<SetupBlocker, number> = { missing: 0, setup: 0 }
  for (const agent of agents) {
    if (!agent.guided || agent.pending || byId.has(agent.id)) continue
    const reason = agent.detected === false &&
      (agent.state === 'not_installed' || agent.state === 'app_missing')
      ? 'missing'
      : agent.detected === true && agent.state === 'installed' ? 'setup' : null
    if (!reason) continue
    byId.set(agent.id, reason)
    counts[reason]++
  }
  const order: SetupBlocker[] = ['missing', 'setup']
  const groups = order.map(reason => ({ reason, count: counts[reason] }))
    .filter(group => group.count > 0)
    .sort((a, b) => b.count - a.count)
  return { byId, groups }
}
