import { fireEvent, render, screen } from '@testing-library/react'
import { page } from '@vitest/browser/context'
import { expect, it, vi } from 'vitest'

import { AttachmentChip } from './AttachmentChip'
import { settle } from '@/test/layout'

it.each([176, 320])(
  'keeps the attachment and its remove control inside a %ipx chat column',
  async (width) => {
    await page.viewport(1024, 800)
    const name = `${'long-attachment-name-'.repeat(12)}.pdf`
    const onOpen = vi.fn()
    const onRemove = vi.fn()
    render(
      <div data-testid="attachment-column" style={{ width }} className="flex flex-wrap gap-2">
        <AttachmentChip name={name} onOpen={onOpen} onRemove={onRemove} />
      </div>
    )
    await settle()

    const column = screen.getByTestId('attachment-column')
    const chip = screen.getByRole('button', { name })
    const remove = screen.getByRole('button', { name: 'Remove' })
    const outer = column.getBoundingClientRect()
    const item = chip.getBoundingClientRect()
    const action = remove.getBoundingClientRect()

    expect(Math.abs(item.width - Math.min(width, 220))).toBeLessThan(1)
    expect(column.scrollWidth).toBeLessThanOrEqual(column.clientWidth + 1)
    expect(action.left).toBeGreaterThanOrEqual(outer.left)
    expect(action.right).toBeLessThanOrEqual(outer.right)
    fireEvent.keyDown(chip, { key: 'Enter' })
    expect(onOpen).toHaveBeenCalledTimes(1)
    fireEvent.click(remove)
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onOpen).toHaveBeenCalledTimes(1)
  }
)
