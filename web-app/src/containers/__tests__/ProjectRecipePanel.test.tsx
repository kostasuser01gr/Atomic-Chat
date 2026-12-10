import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import ProjectRecipePanel from '../ProjectRecipePanel'

vi.mock('@/lib/utils', () => ({ cn: (...parts: unknown[]) => parts.filter(Boolean).join(' ') }))

it('requires a new preview after changing the template, then saves only the reviewed text', async () => {
  const write = vi.fn(async () => true)
  render(<ProjectRecipePanel busy={false} onChange={write} />)
  const chooser = screen.getByRole('combobox', { name: 'Recipe' })
  const preview = screen.getByRole('button', { name: 'Preview recipe' })
  expect(preview).toBeDisabled()
  fireEvent.change(chooser, { target: { value: 'source-evaluation' } })
  fireEvent.click(preview)
  expect(screen.getByText(/Contradictions or missing evidence/)).toBeInTheDocument()
  fireEvent.change(chooser, { target: { value: 'project-handoff' } })
  expect(screen.queryByRole('button', { name: 'Save recipe as Canvas' })).not.toBeInTheDocument()
  fireEvent.click(preview)
  expect(write).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Save recipe as Canvas' }))
  await waitFor(() => expect(write).toHaveBeenCalledTimes(1))
  expect(write).toHaveBeenCalledWith(expect.objectContaining({ type: 'canvas-create', title: 'Project handoff', body: expect.stringContaining('Verified state') }))
})

it('preserves the reviewed draft when saving fails', async () => {
  const write = vi.fn(async () => false)
  render(<ProjectRecipePanel busy={false} onChange={write} />)
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'implementation-review' } })
  fireEvent.click(screen.getByRole('button', { name: 'Preview recipe' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save recipe as Canvas' }))
  expect(await screen.findByText(/Recipe was not saved/)).toBeInTheDocument()
  expect(screen.getByText(/Observable acceptance checks/)).toBeInTheDocument()
})
