/** Exact normalized severity only; messages are never interpreted as signals. */
export function triageLocalLogs<T extends { level: string }>(
  logs: readonly T[], problemsOnly: boolean,
): { visible: T[]; errors: number; warnings: number } {
  const visible: T[] = []
  let errors = 0
  let warnings = 0
  for (const log of logs) {
    const level = log.level.trim().toLowerCase()
    const error = level === 'error'
    const warning = level === 'warn' || level === 'warning'
    if (error) errors += 1
    if (warning) warnings += 1
    if (!problemsOnly || error || warning) visible.push(log)
  }
  return { visible, errors, warnings }
}
