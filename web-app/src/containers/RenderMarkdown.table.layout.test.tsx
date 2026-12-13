import { render, screen } from '@testing-library/react'
import { page } from '@vitest/browser/context'
import { expect, it, vi } from 'vitest'

import { settle } from '@/test/layout'
import { RenderMarkdown } from './RenderMarkdown'

function tableContent(rows: number) {
  return [
    '| Month | Total |',
    '| --- | ---: |',
    ...Array.from({ length: rows }, (_, i) => '| Row ' + (i + 1) + ' | ' + i + ' |'),
  ].join('\n')
}

it('keeps the header at the top when a long chat table scrolls', async () => {
  await page.viewport(480, 800)
  const { container } = render(
    <RenderMarkdown content={tableContent(42)} isAnimating={false} />
  )
  const table = await screen.findByRole('table')
  const viewport = table.parentElement!
  const header = screen.getByRole('columnheader', { name: 'Month' })
  const last = screen.getByRole('cell', { name: 'Row 42', exact: true })
  await settle(container)
  expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight)
  expect(last.getBoundingClientRect().bottom).toBeGreaterThan(viewport.getBoundingClientRect().bottom)
  viewport.scrollTop = viewport.scrollHeight
  await vi.waitFor(() => {
    const bounds = viewport.getBoundingClientRect()
    expect(viewport.scrollTop).toBeGreaterThan(0)
    expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(bounds.bottom + 1)
    expect(Math.abs(header.getBoundingClientRect().top - bounds.top)).toBeLessThan(3)
  })
})

it('leaves a short table in normal flow with native header semantics', async () => {
  const { container } = render(
    <RenderMarkdown content={tableContent(2)} isAnimating={false} />
  )
  const table = await screen.findByRole('table')
  await settle(container)
  expect(screen.getAllByRole('columnheader')).toHaveLength(2)
  expect(getComputedStyle(table.querySelector('thead')!).position).not.toBe('sticky')
  expect(table.parentElement!.scrollHeight).toBeLessThanOrEqual(table.parentElement!.clientHeight + 1)
})
