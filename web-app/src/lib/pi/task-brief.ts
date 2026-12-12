export const TASK_BRIEF_FIELD_LIMIT = 800

export type TaskBriefFields = {
  scope: string
  verification: string
}

export function prepareTaskRequest(
  request: string,
  fields?: TaskBriefFields
): string | null {
  if (!fields) return request
  const scope = fields.scope.trim()
  const verification = fields.verification.trim()
  if (
    !scope ||
    !verification ||
    fields.scope.length > TASK_BRIEF_FIELD_LIMIT ||
    fields.verification.length > TASK_BRIEF_FIELD_LIMIT
  ) {
    return null
  }
  return [
    request,
    'Task scope (provided by the user):',
    scope,
    'Verification criteria (provided by the user):',
    verification,
    'Report planned work, completed changes, and checks actually run separately. State explicitly when a check was not run.',
  ].join('\n\n')
}
