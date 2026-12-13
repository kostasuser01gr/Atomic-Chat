import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SearchDialog } from './SearchDialog'

const { navigate, threads } = vi.hoisted(() => ({
  navigate: vi.fn(),
  threads: {
    first: { id: 'first', title: 'Alpha project' },
    second: { id: 'second', title: 'Alpine notes' },
  },
}))

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useNavigate: () => navigate,
}))
vi.mock('@/lib/pi/navigation', () => ({
  startNewChat: () => '/',
  threadRoute: () => '/threads/$threadId',
}))
vi.mock('@/hooks/useThreads', () => {
  const state = {
    threads,
    getFilteredThreads: (query: string) =>
      Object.values(threads).filter((thread) =>
        thread.title.toLowerCase().includes(query.toLowerCase())
      ),
  }
  return { useThreads: (selector: (value: typeof state) => unknown) => selector(state) }
})
vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

function showSearch() {
  render(<SearchDialog open onOpenChange={vi.fn()} />)
  return screen.getByRole('textbox', { name: 'common:searchChats' })
}

describe('chat search interactions', () => {
  beforeEach(() => {
    navigate.mockClear()
    localStorage.clear()
  })

  it('starts on the first result of a revised query even when the count stays the same', async () => {
    const input = showSearch()
    const user = userEvent.setup()
    await user.click(input)
    await user.keyboard('a{ArrowDown}l{Enter}')
    expect(navigate).toHaveBeenCalledExactlyOnceWith({
      to: '/threads/$threadId',
      params: { threadId: 'first' },
    })
  })

  it('allows keyboard movement to the second result in an unchanged query', async () => {
    const input = showSearch()
    const user = userEvent.setup()
    await user.click(input)
    await user.keyboard('al{ArrowDown}{Enter}')
    expect(navigate).toHaveBeenCalledExactlyOnceWith({
      to: '/threads/$threadId',
      params: { threadId: 'second' },
    })
  })

  it('does not navigate on composition confirmation or from an empty result set', () => {
    const input = showSearch()
    fireEvent.change(input, { target: { value: 'al' } })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })
    fireEvent.change(input, { target: { value: 'zzz' } })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(navigate).not.toHaveBeenCalled()
  })
})
