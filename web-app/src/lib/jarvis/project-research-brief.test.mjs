import test from 'node:test'
import assert from 'node:assert/strict'
import { createResearchBrief } from './project-research-brief.mjs'
import { changeCanvas } from './project-canvas.mjs'

const source = { id: 'public', title: 'Σημείωμα\nNot a heading', review: {
  url: 'https://github.com/example/project', expected: 'Αλλάζει μόνο το απόσπασμα', decision: 'investigate',
} }
const task = { id: 'task', title: 'Snapshot', status: 'done', criterion: 'Original criterion', receipt: 'Owner said done',
  origin: { noteId: 'public', url: 'https://github.com/example/old-reference' } }
const fixture = { revision: 12, deleted: false, notes: [source, { id: 'private', title: 'Never include me' }],
  tasks: [task, { ...task, origin: { noteId: 'outside' }, receipt: 'outside data' }] }

test('selected sources form a plain Canvas with original task provenance and unverified status', () => {
  const action = createResearchBrief(fixture, ['public'])
  assert.equal(action.format, 'text')
  assert.match(action.body, /Σημείωμα Not a heading/)
  assert.match(action.body, /github\.com\/example\/old-reference/)
  assert.match(action.body, /not independently verified\): Owner said done/)
  assert.doesNotMatch(action.body, /Never include me|outside data/)
  assert.equal(changeCanvas([], action, 1, 'brief')[0].versions[0].body, action.body)
})

test('deleted scope, unreviewed sources, duplicates and over-selection fail closed', () => {
  for (const [snapshot, ids] of [[fixture, ['private']], [fixture, ['alien']], [fixture, []],
    [fixture, ['public', 'public']], [{ ...fixture, deleted: true }, ['public']],
    [fixture, Array.from({ length: 11 }, (_, i) => String(i))]]) {
    assert.throws(() => createResearchBrief(snapshot, ids))
  }
})

test('UTF-8 overflow is rejected rather than silently truncating evidence', () => {
  const notes = Array.from({ length: 10 }, (_, i) => ({ ...source, id: String(i),
    review: { ...source.review, expected: 'Ω'.repeat(1700) } }))
  assert.throws(() => createResearchBrief({ ...fixture, notes }, notes.map(n => n.id)), /too large/)
})
