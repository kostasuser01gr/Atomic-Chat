import { describe, expect, it } from 'vitest'
import { threadMessagePreviews, THREAD_PREVIEW_LIMIT } from '@/lib/thread-message-preview'

describe('threadMessagePreviews', () => {
  it('only indexes displayed text from user or assistant messages', () => {
    const rows = [{ id: 'a', role: 'assistant', parts: [
      { type: 'reasoning', text: 'private' }, { type: 'tool-call', text: 'payload' }, { type: 'text', text: ' Visible   text ' }
    ] }, { id: 'b', role: 'system', parts: [{ type: 'text', text: 'visible policy' }] }]
    expect(threadMessagePreviews(rows, 'VISIBLE TEXT')).toEqual([{ id: 'a', role: 'assistant', label: 'Visible text' }])
    expect(threadMessagePreviews(rows, 'private')).toEqual([])
    expect(threadMessagePreviews(rows, 'payload')).toEqual([])
  })

  it('bounds the number of turns and displayed characters', () => {
    const rows = Array.from({ length: THREAD_PREVIEW_LIMIT + 1 }, (_, index) => ({
      id: String(index), role: 'user', parts: [{ type: 'text', text: 'X'.repeat(1600) }],
    }))
    const previews = threadMessagePreviews(rows)
    expect(previews).toHaveLength(THREAD_PREVIEW_LIMIT)
    expect(previews[0]).toMatchObject({ id: '1' })
    expect(previews[0].label).toHaveLength(120)
  })
})
