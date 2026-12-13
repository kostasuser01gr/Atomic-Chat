import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { page, userEvent } from '@vitest/browser/context'
import { expect, it, vi } from 'vitest'
import { withTranslations } from '@/test/layout'
import { RenameThreadDialog } from './RenameThreadDialog'

function openRename() {
  const onRename = vi.fn()
  function Harness() {
    const [open, setOpen] = useState(true)
    return (
      <RenameThreadDialog
        thread={{ id: 'test-thread' } as Thread}
        plainTitleForRename="Existing title"
        onRename={onRename}
        open={open}
        onOpenChange={setOpen}
        withoutTrigger
      />
    )
  }
  render(withTranslations(<Harness />))
  return { onRename, input: page.getByRole('textbox', { name: 'Chat Title' }) }
}

it.each(['Existing title', '  Existing title  ', '   '])(
  'keeps the dialog open when Enter is pressed with %j',
  async (title) => {
    const { input, onRename } = openRename()
    await input.fill(title)
    await expect.element(page.getByRole('button', { name: 'Rename' })).toBeDisabled()
    await userEvent.keyboard('{Enter}')
    expect(onRename).not.toHaveBeenCalled()
    await expect.element(page.getByRole('dialog')).toBeVisible()
  }
)

it('commits a changed title once and never submits on IME confirmation', async () => {
  const { input, onRename } = openRename()
  await input.fill('  Νέος τίτλος  ')
  const textbox = screen.getByRole('textbox', { name: 'Chat Title' })
  fireEvent.keyDown(textbox, { key: 'Enter', isComposing: true })
  expect(onRename).not.toHaveBeenCalled()
  await userEvent.keyboard('{Enter}')
  expect(onRename).toHaveBeenCalledExactlyOnceWith('test-thread', 'Νέος τίτλος')
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument()
})
