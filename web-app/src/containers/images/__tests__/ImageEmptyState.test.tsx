import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ImageEmptyState } from '../ImageEmptyState'

vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

describe('media gallery empty state', () => {
  it.each([
    ['image', 'images'],
    ['video', 'videos'],
    ['audio', 'audios'],
  ] as const)('names the %s region and provides the no-model next step', (modality, ns) => {
    const openModels = vi.fn()
    const { container } = render(
      <ImageEmptyState modality={modality} modelPicked={false} onDownloadModel={openModels} />
    )
    const region = screen.getByRole('region', { name: `${ns}:gallery.empty.title` })
    expect(within(region).getByRole('heading', { level: 2 })).toBeVisible()
    expect(region).toHaveAccessibleDescription(`${ns}:gallery.emptyNoModel`)
    const action = within(region).getByRole('button', { name: `${ns}:setup.card.downloadModel` })
    expect(action).toHaveAttribute('type', 'button')
    expect(container.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(2)
    expect(openModels).not.toHaveBeenCalled()
    fireEvent.click(action)
    expect(openModels).toHaveBeenCalledTimes(1)
  })

  it('uses separate title and description IDs and hides unavailable actions', () => {
    render(<><ImageEmptyState /><ImageEmptyState /></>)
    const regions = screen.getAllByRole('region', { name: 'images:gallery.empty.title' })
    expect(regions[0].getAttribute('aria-labelledby')).not.toBe(regions[1].getAttribute('aria-labelledby'))
    expect(regions[0].getAttribute('aria-describedby')).not.toBe(regions[1].getAttribute('aria-describedby'))
    for (const region of regions) {
      expect(region).toHaveAccessibleDescription('images:gallery.empty.description')
      expect(within(region).queryByRole('button')).toBeNull()
    }
  })
})
