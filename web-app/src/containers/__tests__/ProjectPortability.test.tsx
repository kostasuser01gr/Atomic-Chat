import type { ComponentProps } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import ProjectBackupPanel from '../ProjectBackupPanel'
import ProjectTasksPanel from '../ProjectTasksPanel'
import ProjectEvidencePanel from '../ProjectEvidencePanel'
import { type MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'

const fixtures = vi.hoisted(() => ({
  restore: vi.fn(),
  inspect: vi.fn(),
  messages: vi.fn(),
  policies: vi.fn(),
  threads: {} as Record<string, { id: string; metadata: { project: { id: string } } }>,
}))
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, variant: _variant, size: _size, ...props }: ComponentProps<'button'> & { variant?: string; size?: string }) => <button {...props}>{children}</button>,
}))
vi.mock('@/lib/jarvis/project-memory.mjs', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/jarvis/project-memory.mjs')>(),
  inspectProjectBackup: fixtures.inspect,
  restoreProjectBackup: fixtures.restore,
}))
vi.mock('@/hooks/useServiceHub', () => ({
  getServiceHub: () => ({
    chatExec: () => ({ secureEnvironments: fixtures.policies }),
    messages: () => ({ fetchMessages: fixtures.messages }),
  }),
}))
vi.mock('@/hooks/useThreadManagement', () => ({
  useThreadManagementStore: { getState: () => ({ getFolderById: (id: string) => ({ id, name: id }) }) },
}))
vi.mock('@/hooks/useThreads', () => ({
  useThreads: { getState: () => ({ threads: fixtures.threads }) },
}))
vi.mock('@/hooks/useSecureEnvironments', () => ({ useSecureEnvironments: () => ({ secret: {} }) }))

const memory: MemorySnapshot = { projectId: 'target', revision: 0, deleted: false, notes: [], links: [] }

it('previews the file before restore and never submits to a populated project', async () => {
  const authorize = vi.fn(async () => {})
  const onRestored = vi.fn()
  const restored = { ...memory, revision: 1 }
  fixtures.inspect.mockResolvedValue(memory)
  fixtures.restore.mockImplementation(async (_project, _text, check) => {
    await check()
    return restored
  })
  const { rerender } = render(<ProjectBackupPanel projectId="target" snapshot={memory} busy={false} authorize={authorize} onRestored={onRestored} />)
  const input = screen.getByLabelText('Choose a memory backup to restore')
  const file = Object.assign(new File(['fixture'], 'backup.json', { type: 'application/json' }), { text: async () => 'fixture' })
  fireEvent.change(input, { target: { files: [file] } })
  expect(await screen.findByText(/0 Canvas versions/)).toBeInTheDocument()
  expect(fixtures.restore).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Restore into this project' }))
  await waitFor(() => expect(onRestored).toHaveBeenCalledWith(restored))
  expect(fixtures.restore).toHaveBeenCalledWith('target', 'fixture', expect.any(Function))
  expect(authorize).toHaveBeenCalledTimes(2)
  rerender(<ProjectBackupPanel projectId="target" snapshot={restored} busy={false} authorize={authorize} onRestored={onRestored} />)
  expect(input).toBeDisabled()
})

it('stages an Agent draft only after an explicit click without changing the task status', async () => {
  const task = { id: '1', version: 1, title: 'Review tests', criterion: 'All pass', receipt: '', status: 'ready' as const, createdAt: 1, updatedAt: 1 }
  const writes = vi.fn(async () => true)
  const prepare = vi.fn(async () => {})
  render(<ProjectTasksPanel snapshot={{ ...memory, tasks: [task] }} busy={false} onChange={writes} onPrepareAgentDraft={prepare} />)
  expect(prepare).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Load into Agent composer' }))
  expect(await screen.findByText(/Draft is ready for review/)).toBeInTheDocument()
  expect(prepare).toHaveBeenCalledWith(task)
  expect(writes).not.toHaveBeenCalled()
})

it('requires explicit cross-project selection and never fetches secure conversations', async () => {
  const thread = (id: string, project: string) => ({ id, metadata: { project: { id: project } } })
  const threads = [thread('local', 'target'), thread('other', 'ordinary'), thread('secret-thread', 'secret')]
  fixtures.threads = Object.fromEntries(threads.map(t => [t.id, t]))
  fixtures.policies.mockResolvedValue({ secret: {} })
  fixtures.messages.mockImplementation(async id => [{ id: 'm', thread_id: id, role: 'user', status: 'ready', content: [{ type: 'text', text: { value: 'Βάση Μνήμης' } }] }])
  render(<ProjectEvidencePanel projectId="target" threads={threads} />)
  fireEvent.click(screen.getByLabelText('Include other ordinary projects'))
  fireEvent.change(screen.getByLabelText('Search project conversations'), { target: { value: 'μνημης' } })
  fireEvent.click(screen.getByRole('button', { name: 'Search', exact: true }))
  expect(await screen.findByText(/2\/2 conversations read/)).toBeInTheDocument()
  expect(fixtures.messages.mock.calls.map(call => call[0]).sort()).toEqual(['local','other'])
})
