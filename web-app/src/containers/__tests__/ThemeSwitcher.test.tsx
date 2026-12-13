import type { ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeSwitcher } from '../ThemeSwitcher'

const mocks = vi.hoisted(() => ({
  copy: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  setTheme: vi.fn(),
}))

vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))
vi.mock('@/lib/clipboard', () => ({ copyToClipboard: mocks.copy }))
vi.mock('sonner', () => ({ toast: { success: mocks.success, error: mocks.error } }))
vi.mock('@/hooks/useTheme', () => ({
  useTheme: Object.assign(() => ({ activeTheme: 'auto', setTheme: mocks.setTheme }), {
    getState: () => ({ isDark: true }),
  }),
}))
vi.mock('@/hooks/useInterfaceSettings', () => ({
  ACCENT_COLORS: [{ value: 'primary', sidebar: { light: '#f5f5f5', dark: '#2c2c2c' } }],
  useInterfaceSettings: { getState: () => ({ fontSize: '13px', accentColor: 'primary' }) },
}))
vi.mock('@/components/ui/dropdown-menu', () => {
  const Pass = ({ children }: { children: ReactNode }) => <>{children}</>
  return {
    DropdownMenu: Pass,
    DropdownMenuContent: Pass,
    DropdownMenuTrigger: Pass,
    DropdownMenuSeparator: () => null,
    DropdownMenuItem: ({ children, onSelect }: { children: ReactNode; onSelect?: () => void }) =>
      <button onClick={onSelect}>{children}</button>,
  }
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Appearance token copy', () => {
  it.each([true, false])('reports the clipboard result (%s) and never changes the theme', async (success) => {
    mocks.copy.mockResolvedValue(success)
    render(<ThemeSwitcher />)
    expect(mocks.copy).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'common:copyInterfaceTokens' }))
    await waitFor(() => expect(success ? mocks.success : mocks.error).toHaveBeenCalledTimes(1))
    expect(success ? mocks.error : mocks.success).not.toHaveBeenCalled()
    expect(JSON.parse(mocks.copy.mock.calls[0][0]).atomic.color.sidebar.$value.components)
      .toEqual([44 / 255, 44 / 255, 44 / 255])
    expect(mocks.setTheme).not.toHaveBeenCalled()
  })
})
