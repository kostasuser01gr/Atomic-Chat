import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const records = vi.hoisted(() => [
  { id: 'a', name: 'Research', instructions: '<b>Show sources</b>' },
  { id: 'b', name: 'Editor', instructions: 'Keep exact quotes' },
  { id: 'blank', name: 'Blank', instructions: '  ' },
])

vi.mock('@/hooks/useAssistant', () => ({
  useAssistant: (select: (state: { assistants: typeof records }) => unknown) =>
    select({ assistants: records }),
}))

vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

import { ProjectAssistantInstructions } from '../ProjectAssistantInstructions'

const label = 'assistants:projectInstructionsPreview'
const button = () => screen.getByRole('button', { name: label })

describe('ProjectAssistantInstructions', () => {
  it('reveals only the assigned assistant instructions as read-only text', () => {
    render(<ProjectAssistantInstructions projectId="one" assistantId="a" />)
    expect(button().getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText('<b>Show sources</b>')).toBeNull()

    fireEvent.click(button())
    const region = screen.getByRole('region', { name: label })
    expect(button().getAttribute('aria-controls')).toBe(region.id)
    expect(region.textContent).toContain('<b>Show sources</b>')
    expect(region.querySelector('b')).toBeNull()
    expect(screen.queryByText('Keep exact quotes')).toBeNull()

    fireEvent.click(button())
    expect(screen.queryByRole('region', { name: label })).toBeNull()
  })

  it('closes on a project or assignment change', () => {
    const { rerender } = render(<ProjectAssistantInstructions projectId="one" assistantId="a" />)
    fireEvent.click(button())

    rerender(<ProjectAssistantInstructions projectId="two" assistantId="a" />)
    expect(button().getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(button())
    rerender(<ProjectAssistantInstructions projectId="two" assistantId="b" />)
    expect(screen.queryByRole('region', { name: label })).toBeNull()
    fireEvent.click(button())
    expect(screen.getByText('Keep exact quotes')).toBeTruthy()
    expect(screen.queryByText('<b>Show sources</b>')).toBeNull()
  })

  it('does not silently fall back to another assistant for missing or empty assignments', () => {
    const { rerender } = render(<ProjectAssistantInstructions projectId="one" assistantId="missing" />)
    expect(screen.queryByRole('button', { name: label })).toBeNull()
    rerender(<ProjectAssistantInstructions projectId="one" assistantId="blank" />)
    expect(screen.queryByRole('button', { name: label })).toBeNull()
  })
})
