import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { page } from '@vitest/browser/context'
import { afterEach, it, vi } from 'vitest'
import ProjectPublicResearchPanel from './ProjectPublicResearchPanel'
import { expectNoHorizontalOverflow, setFontSize, setTheme, settle } from '@/test/layout'

afterEach(async () => { cleanup(); vi.unstubAllGlobals(); await page.viewport(1280, 800) })

it.each([
  [1280, '16px', 'light'],
  [1024, '20px', 'dark'],
  [320, '20px', 'light'],
] as const)('fits catalog results at %spx with %s text in %s mode', async (width, fontSize, theme) => {
  await page.viewport(width, 800)
  setFontSize(fontSize)
  setTheme(theme)
  const longName = 'owner/' + 'long-model-name'.repeat(6)
  vi.stubGlobal('fetch', async (url: string) => new Response(JSON.stringify(
    url.startsWith('https://api.github.com') ? { items: [] }
      : url.includes('/api/models') ? [{ id: longName, private: false, description: 'Repository'.repeat(23) }] : []
  ), { headers: { 'content-type': 'application/json' } }))
  render(<div style={{ marginLeft: width >= 1052 ? 256 : 0, padding: 16 }}>
    <ProjectPublicResearchPanel busy={false} draftOccupied={false} authorize={async () => {}} onStage={vi.fn()} />
  </div>)
  fireEvent.click(screen.getByText('Find public sources'))
  fireEvent.change(screen.getByLabelText('Public search terms'), { target: { value: 'public model' } })
  fireEvent.click(screen.getByRole('button', { name: 'Search public catalogs' }))
  await screen.findByText(longName)
  await settle()
  expectNoHorizontalOverflow(screen.getByLabelText('Public catalog results').closest('details') as HTMLDetailsElement)
})
