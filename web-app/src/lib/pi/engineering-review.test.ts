import { describe, expect, it } from 'vitest'
import type { UIMessage } from 'ai'
import { historyFromEntries, type Entry } from './protocol'
import { REVIEW_DIFF_COMMAND, reviewLatestAgentTurn } from './engineering-review'

function user(id: string): Entry {
  return { type: 'message', id, message: { role: 'user', timestamp: 1, content: 'Work on this task' } }
}
function call(id: string, name: string, args: object): Entry {
  return { type: 'message', id: 'm-' + id, message: { role: 'assistant', timestamp: 2, content: [
    { type: 'toolCall', id, name, arguments: args },
  ] } }
}
function result(id: string, text: string, isError = false): Entry {
  return { type: 'message', id: 'r-' + id, message: { role: 'toolResult', timestamp: 3, toolCallId: id, isError, content: [{ type: 'text', text }] } }
}
describe('engineering review reads Pi tool receipts', () => {
  it('distinguishes actual edit, test and diff results from earlier turns, model text and compound commands', () => {
    const diff = 'diff --git a/a b/a\n-a\n+b'
    const cards = reviewLatestAgentTurn(historyFromEntries([
      user('old'),call('old-test','bash',{command:'npm test'}),result('old-test','passed'),
      user('current'),
      call('changed','edit',{path:'src/main.ts'}),result('changed','updated'),
      call('test','bash',{command:'corepack yarn workspace @janhq/web-app test tests/a.test.js'}),result('test','Assertion failed',true),
      call('diff','bash',{command:REVIEW_DIFF_COMMAND}),result('diff',diff),
      call('skip','bash',{command:'npm test && echo passed'}),result('skip','passed'),
      {type:'message',id:'claim',message:{role:'assistant',timestamp:4,content:'Everything passed'}},
    ]))
    expect(cards.records.map(row => [row.id, row.kind, row.state])).toEqual([
      ['changed','edit','tool-completed'],['test','test','tool-error'],['diff','diff','tool-completed'],
    ])
    expect(cards.records[2].output).toBe(diff)
    expect(cards.records[1].output).toContain('Assertion failed')
  })
  it('bounds displayed results and ignores partial values and wrong tool names', () => {
    const messages = historyFromEntries([user('current'),
      ...Array.from({ length: 24 }, (_, i) => call(String(i),'write',{path:'src/file.ts'})),
      result('23','\x1b[31m'+'x'.repeat(10_000)),
      call('other','read',{command:'npm test'}),result('other','passed'),
    ])
    messages.push({ role: 'assistant', id: 'replay', parts: [
      { type: 'tool-write', state: 'input-available', toolCallId: '23', input: { path: 'src/file.ts' } },
    ] } as UIMessage)
    const outcome = reviewLatestAgentTurn(messages)
    expect(outcome.limitReached).toBe(true)
    expect(outcome.records).toHaveLength(20)
    const newest = outcome.records.at(-1)!
    expect(newest).toMatchObject({id:'23',state:'tool-completed',clipped:true})
    expect(newest.output).toHaveLength(8000)
    expect(newest.output).not.toContain('\x1b')
  })
})
