import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

import { DeleteMessageDialog } from '../DeleteMessageDialog'
import { RemoveProjectFileDialog } from '../RemoveProjectFileDialog'

describe('destructive confirmations use cancel-first focus', () => {
  it('opens message deletion on Cancel and deletes only on explicit activation', async () => {
    const onDelete = vi.fn()
    render(<DeleteMessageDialog onDelete={onDelete} />)
    const trigger = screen.getByRole('button', { name: 'common:deleteMessage' })
    fireEvent.keyDown(trigger, { key: 'Enter' })
    const dialog = await screen.findByRole('dialog')
    const cancel = within(dialog).getByRole('button', { name: 'common:cancel' })
    await waitFor(() => expect(document.activeElement).toBe(cancel))
    expect(onDelete).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'common:deleteMessage' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
  })

  it('allows cancellation of file removal without touching the project index', async () => {
    const onConfirm = vi.fn(), onOpenChange = vi.fn()
    render(<RemoveProjectFileDialog fileName="notes.txt" onOpenChange={onOpenChange} onConfirm={onConfirm} />)
    const dialog = await screen.findByRole('dialog')
    const cancel = within(dialog).getByRole('button', { name: 'common:cancel' })
    await waitFor(() => expect(document.activeElement).toBe(cancel))
    fireEvent.click(cancel)
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onConfirm).not.toHaveBeenCalled()
  })
})
