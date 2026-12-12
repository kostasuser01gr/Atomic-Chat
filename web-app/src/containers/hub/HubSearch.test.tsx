import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { HubSearchInput } from './HubSearch'

vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

describe('HubSearchInput accessibility', () => {
  it('updates one mounted status without moving focus during search', () => {
    const props = { value: 'qwen', onChange: vi.fn(), placeholder: 'Search models' }
    const { rerender } = render(<HubSearchInput {...props} />)
    const input = screen.getByRole('textbox', { name: 'Search models' })
    const status = screen.getByRole('status')
    input.focus()
    expect(status).toBeEmptyDOMElement()
    rerender(<HubSearchInput {...props} busy />)
    expect(screen.getByRole('status')).toBe(status)
    expect(status).toHaveTextContent('hub:loadingModels')
    expect(input).toHaveFocus()
    rerender(<HubSearchInput {...props} />)
    expect(status).toBeEmptyDOMElement()
  })

  it('keeps graphics decorative and the clear button named and functional', () => {
    const onChange = vi.fn()
    const { container, rerender } = render(
      <HubSearchInput value="qwen" placeholder="Search models" onChange={onChange} />
    )
    expect(container.querySelectorAll('svg[aria-hidden="true"][focusable="false"]')).toHaveLength(2)
    const clear = screen.getByRole('button', { name: 'hub:clearSearch' })
    fireEvent.click(clear)
    expect(onChange).toHaveBeenCalledWith('')
    expect(screen.getByRole('textbox')).toHaveFocus()
    rerender(<HubSearchInput value="" placeholder="Search models" onChange={onChange} busy />)
    expect(container.querySelectorAll('svg[aria-hidden="true"][focusable="false"]')).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'hub:clearSearch' })).toBeNull()
  })
})
