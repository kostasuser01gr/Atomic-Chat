import { CANVAS_MAX_TEXT } from './project-canvas.mjs'

export const MAX_BRIEF_SOURCES = 10

// All imported values remain text on a single line, including URL and criteria.
const line = value => String(value).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').trim()

export function createResearchBrief(snapshot, selectedIds) {
  if (!snapshot || snapshot.deleted ||
      !Array.isArray(selectedIds) || !selectedIds.length ||
      selectedIds.length > MAX_BRIEF_SOURCES || new Set(selectedIds).size !== selectedIds.length) {
    throw Error('Select between 1 and 10 distinct sources.')
  }
  const sources = new Map(snapshot.notes.filter(n => n.review).map(n => [n.id, n]))
  const tasks = new Map((snapshot.tasks ?? []).filter(t => t.origin).map(t => [t.origin.noteId, t]))
  const blocks = selectedIds.map((id, i) => {
    const source = sources.get(id)
    if (!source) throw Error('A selected source is no longer available in this project.')
    const { review } = source
    const task = tasks.get(id)
    const details = [
      `${i + 1}. ${line(source.title)}`,
      '   Reference (not fetched): ' + line(review.url),
      '   Review decision: ' + review.decision,
      '   Acceptance criterion: ' + line(review.expected),
    ]
    if (task) {
      // The note may have been edited after task creation. Keep the two origins distinct.
      details.push('   Task: ' + line(task.title) + ' (' + task.status + ')',
        '   Task reference at creation: ' + line(task.origin.url),
        '   Task criterion at creation: ' + line(task.criterion))
      if (task.receipt) details.push('   Owner-entered task record (not independently verified): ' + line(task.receipt))
    } else {
      details.push('   Linked task: none')
    }
    return details.join('\n')
  })
  const title = 'Research brief · revision ' + snapshot.revision
  const body = [
    title,
    'Local snapshot of selected project sources. Decisions and task records are not proof that a source or claim was verified.',
    ...blocks,
  ].join('\n\n')
  if (new TextEncoder().encode(body).length > CANVAS_MAX_TEXT) {
    throw Error('The brief is too large for Canvas. Select fewer sources.')
  }
  return { type: 'canvas-create', title, format: 'text', body }
}
