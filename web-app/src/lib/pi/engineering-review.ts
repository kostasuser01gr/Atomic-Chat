import type { UIMessage } from 'ai'

export const REVIEW_DIFF_COMMAND =
  'git --no-pager diff --no-ext-diff --no-textconv --no-color HEAD --'

export const REVIEW_DRAFT = [
  'Prepare a review of the current task in the selected workspace.',
  'Do not make more edits, commit, push or deploy. Do not fetch anything or install dependencies.',
  'If a relevant local test is already available, run it under the existing tool approval policy and report its observed outcome. Do not describe a test as passing if it was not run.',
  `If this is a Git checkout with a HEAD, run this exact read-only command as its own tool call: ${REVIEW_DIFF_COMMAND}`,
  'Review only the tracked diff shown. Clearly separate untracked files, missing or truncated output, and anything you have not verified.',
].join('\n\n')

type EngineeringKind = 'edit' | 'test' | 'diff'
type EngineeringState = 'tool-completed' | 'tool-error' | 'no-final-result'
export type EngineeringRecord = {
  id: string
  kind: EngineeringKind
  state: EngineeringState
  label: string
  output: string
  clipped: boolean
}

const MAX_RECORDS = 20
const MAX_OUTPUT = 8000
// An exact command or a simple test argv only. A compound shell command is
// still available in the transcript, but never classified here as test evidence.
const testCommand = /^(?:(?:node\s+--test)|(?:npm\s+(?:run\s+)?test(?::[A-Za-z0-9_-]+)?)|(?:(?:corepack\s+)?(?:pnpm|yarn|bun)(?:\s+workspace\s+[A-Za-z0-9_@/.-]+)?\s+(?:run\s+)?test(?::[A-Za-z0-9_-]+)?)|(?:cargo\s+test)|(?:uv\s+run\s+pytest)|(?:(?:python3?\s+-m\s+)?(?:pytest|unittest))|(?:go\s+test)|(?:vitest\s+run)|(?:playwright\s+test)|(?:make\s+(?:test|check|verify|verify-fast)))(?:\s+[A-Za-z0-9_./:=@,+-]+)*$/

function displayText(raw: unknown) {
  // Plain text only. Remove terminal controls and do not render links, HTML,
  // Markdown or arbitrary tool payload shapes in the review surface.
  const source = typeof raw === 'string' ? raw : ''
  const clean = source
    .slice(0, MAX_OUTPUT * 2)
    // eslint-disable-next-line no-control-regex -- Strip terminal escape sequences from plain text.
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    // eslint-disable-next-line no-control-regex -- Remove terminal control characters while retaining tabs and newlines.
    .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '')
  return { output: clean.slice(0, MAX_OUTPUT), clipped: source.length > MAX_OUTPUT || clean.length > MAX_OUTPUT }
}

export function reviewLatestAgentTurn(messages: readonly UIMessage[]) {
  const turn = messages.findLastIndex(message => message.role === 'user')
  const rows = new Map<string, EngineeringRecord>()
  let limitReached = false
  if (turn < 0) return { records: [], limitReached }
  for (const message of messages.slice(turn + 1)) {
    if (message.role !== 'assistant') continue
    for (const part of message.parts) {
      if (!('toolCallId' in part) || !('state' in part)) continue
      const input = part.input && typeof part.input === 'object'
        ? part.input as Record<string, unknown> : {}
      const command = typeof input.command === 'string' && input.command.length <= 512
        ? input.command.trim() : ''
      const path = typeof input.path === 'string' && input.path.length <= 512 ? input.path : ''
      const kind = part.type === 'tool-edit' || part.type === 'tool-write' ? 'edit'
        : part.type === 'tool-bash' && command === REVIEW_DIFF_COMMAND ? 'diff'
        : part.type === 'tool-bash' && testCommand.test(command) ? 'test' : null
      if (!kind || !part.toolCallId) continue
      const state = part.state === 'output-available' ? 'tool-completed'
        : part.state === 'output-error' ? 'tool-error' : 'no-final-result'
      // The persisted result is stronger than a partial or replayed input.
      if (rows.get(part.toolCallId)?.state !== undefined && state === 'no-final-result') continue
      if (rows.size >= MAX_RECORDS && !rows.has(part.toolCallId)) {
        const first = rows.keys().next()
        if (!first.done) rows.delete(first.value)
        limitReached = true
      }
      const result = 'output' in part && state === 'tool-completed' ? part.output
        : 'errorText' in part && state === 'tool-error' ? part.errorText : ''
      const label = displayText(kind === 'edit' ? (path || part.type) : command).output
      rows.set(part.toolCallId, { id: part.toolCallId, kind, state, label, ...displayText(result) })
    }
  }
  return { records: [...rows.values()], limitReached }
}
