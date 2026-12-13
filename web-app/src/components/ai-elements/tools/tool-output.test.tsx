import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { ToolOutput } from './tool'

vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

describe('ToolOutput', () => {
  beforeAll(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    )
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('renders multiline result fields as real text blocks', () => {
    const { container } = render(
      <ToolOutput
        output={{
          status: 'ok',
          summary: 'dir\tqwe\nfile\t.DS_Store\nfile\tplanets.md',
        }}
        resolver={(value) => Promise.resolve(value)}
      />
    )

    expect(screen.getByText('summary')).toBeInTheDocument()
    expect(container.textContent).toContain(
      'dir\tqwe\nfile\t.DS_Store\nfile\tplanets.md'
    )
    expect(container.textContent).not.toContain('\\n')
  })

  it('keeps text visible and reveals typed result fields only in the disclosure', () => {
    render(<ToolOutput
      output={{
        content: [{ type: 'text', text: 'Readable result' }],
        structuredContent: { count: 0, accepted: false },
      }}
      resolver={(value) => Promise.resolve(value)}
    />)
    expect(screen.getByText('Readable result')).toBeInTheDocument()
    expect(screen.queryByText(/"count": 0/)).not.toBeInTheDocument()
    const disclosure = screen.getByText('tools:structuredResult.title').closest('details')!
    disclosure.open = true
    fireEvent(disclosure, new Event('toggle'))
    expect(within(disclosure).getByText(/"count": 0.*"accepted": false/)).toBeInTheDocument()
  })

  it('offers the disclosure for an empty content array without changing legacy arrays', () => {
    const { rerender } = render(<ToolOutput
      output={{ content: [], structuredContent: {} }}
      resolver={(value) => Promise.resolve(value)}
    />)
    expect(screen.getByText('tools:structuredResult.title')).toBeInTheDocument()
    rerender(<ToolOutput
      output={{ content: [{ type: 'text', text: 'Legacy result' }], structuredContent: [] }}
      resolver={(value) => Promise.resolve(value)}
    />)
    expect(screen.queryByText('tools:structuredResult.title')).not.toBeInTheDocument()
    expect(screen.getByText('Legacy result')).toBeInTheDocument()
  })

  it('reports an oversized preview without hiding the original text', () => {
    render(<ToolOutput
      output={{ content: [{ type: 'text', text: 'Still visible' }], structuredContent: { large: 'x'.repeat(17000) } }}
      resolver={(value) => Promise.resolve(value)}
    />)
    const disclosure = screen.getByText('tools:structuredResult.title').closest('details')!
    disclosure.open = true
    fireEvent(disclosure, new Event('toggle'))
    expect(within(disclosure).getByRole('status')).toHaveTextContent('tools:structuredResult.unavailable')
    expect(screen.getByText('Still visible')).toBeInTheDocument()
  })
})
