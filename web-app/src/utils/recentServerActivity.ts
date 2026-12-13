import type { ApiLogEntry } from '@/types/apiServerLog'

// Filter before truncating so recent failures aren't hidden by routine traffic.
export function recentServerActivity(
  entries: readonly ApiLogEntry[],
  errorsOnly: boolean,
  limit: number
): ApiLogEntry[] {
  return (errorsOnly
    ? entries.filter((entry) =>
        entry.kind === 'event' ? entry.level === 'error' : entry.status === 'error'
      )
    : entries
  ).slice(0, limit)
}
