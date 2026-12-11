import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import ProjectSourceIntakePanel from './ProjectSourceIntakePanel'

const policy = vi.hoisted(() => ({ secureEnvironments: vi.fn() }))
vi.mock('@/hooks/useServiceHub', () => ({
  getServiceHub: () => ({ chatExec: () => policy }),
}))

const snapshot = { projectId: 'fixture', revision: 0, deleted: false, notes: [], links: [] }
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

function fillSearch() {
  fireEvent.click(screen.getByText('Find public sources'))
  fireEvent.change(screen.getByLabelText('Public search terms'), { target: { value: 'voice ai' } })
  fireEvent.click(screen.getByRole('button', { name: 'Search public catalogs' }))
}

describe('project public research entry point', () => {
  it('only searches explicitly, does not overwrite drafts, and saves through the existing review form', async () => {
    policy.secureEnvironments.mockResolvedValue({})
    const fetch = vi.fn(async (url: string) => {
      const data = url.startsWith('https://api.github.com')
        ? { items: [{ full_name: 'team/repo', private: false, description: '<script>provider text</script>' }] } : []
      return new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } })
    })
    vi.stubGlobal('fetch', fetch)
    const change = vi.fn().mockResolvedValue(true)
    render(<ProjectSourceIntakePanel snapshot={snapshot} busy={false} onChange={change} />)
    const title = screen.getByLabelText('Idea title') as HTMLInputElement
    fireEvent.change(title, { target: { value: 'Existing draft' } })
    expect(title.value).toBe('Existing draft')
    expect(fetch).not.toHaveBeenCalled()
    fillSearch()
    const result = await screen.findByLabelText('Public catalog results')
    expect(within(result).getByText('<script>provider text</script>')).toBeTruthy()
    expect(result.querySelector('script')).toBeNull()
    const button = within(result).getByRole('button', { name: 'Use as review draft' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Clear review draft' }))
    expect(button.disabled).toBe(false)
    fireEvent.click(button)
    expect(title.value).toBe('team/repo')
    expect((screen.getByLabelText('Acceptance criterion') as HTMLInputElement).value).toBe('')
    expect(change).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Acceptance criterion'), { target: { value: 'Verify the license' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save source idea' }))
    expect(await screen.findByText('Source idea saved locally.')).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('blocks public research in protected projects before any external request', async () => {
    policy.secureEnvironments.mockResolvedValue({ fixture: {} })
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    render(<ProjectSourceIntakePanel snapshot={snapshot} busy={false} onChange={vi.fn()} />)
    fillSearch()
    expect(await screen.findByText('Public research is unavailable in this project.')).toBeTruthy()
    expect(fetch).not.toHaveBeenCalled()
  })
})
