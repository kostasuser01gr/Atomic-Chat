import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import ProjectResearchBriefPanel from '../ProjectResearchBriefPanel'
import type { MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'

vi.mock('@/lib/utils', () => ({ cn: (...parts: unknown[]) => parts.filter(Boolean).join(' ') }))

const project: MemorySnapshot = {
  projectId: 'fixture', revision: 1, deleted: false, links: [],
  notes: [{ id: 'public', title: 'Σημείωμα παραλαβής', kind: 'fact', body: 'Idea', source: 'manual', createdAt: 0, updatedAt: 0,
    review: { url: 'https://github.com/example/project', expected: 'Preserve the version', decision: 'investigate', bytes: null, license: '' } }],
}

it('previews locally and writes the reviewed payload only on explicit save', async () => {
  const write = vi.fn(async () => true)
  render(<ProjectResearchBriefPanel snapshot={project} busy={false} onChange={write} />)
  const preview = screen.getByRole('button', { name: 'Preview research brief' })
  expect(preview).toBeDisabled()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Σημείωμα παραλαβής' }))
  fireEvent.click(preview)
  expect(screen.getByText(/Reference \(not fetched\):/)).toBeInTheDocument()
  expect(write).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Save as new Canvas' }))
  await waitFor(() => expect(write).toHaveBeenCalledTimes(1))
  expect(write).toHaveBeenCalledWith(expect.objectContaining({ type: 'canvas-create', format: 'text', body: expect.stringContaining('Preserve the version') }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Save as new Canvas' })).not.toBeInTheDocument())
})

it('preserves the reviewed preview if the store rejects the write', async () => {
  const write = vi.fn(async () => false)
  render(<ProjectResearchBriefPanel snapshot={project} busy={false} onChange={write} />)
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(screen.getByRole('button', { name: 'Preview research brief' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save as new Canvas' }))
  expect(await screen.findByText(/Brief was not saved/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Save as new Canvas' })).toBeInTheDocument()
})
