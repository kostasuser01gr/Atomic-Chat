import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ApiStatTiles } from '../ApiStatTiles'
import { computeApiServerStats } from '@/utils/apiServerStats'

vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

const empty = computeApiServerStats([], 0)

describe('finished request breakdown', () => {
  it('does not present a ratio when no requests have finished', () => {
    const { container } = render(
      <ApiStatTiles stats={{ ...empty, inFlight: 7, windowRequests: 7 }} />
    )
    expect(container.querySelector('details')).toBeNull()
  })

  it.each([[3, 1, 75], [0, 5, 0], [5, 0, 100]])(
    'represents %s completed and %s errors as %s percent completed',
    (completed, errors, percent) => {
      const { container } = render(
        <ApiStatTiles stats={{ ...empty, windowRequests: 30, completed, errors }} />
      )
      const panel = container.querySelector('details')
      expect(panel?.querySelector('summary')).toHaveTextContent(
        'api:stats.completed / api:stats.errors · api:stats.window'
      )
      expect(panel?.querySelector('div[aria-hidden="true"] span')).toHaveStyle({
        width: `${percent}%`,
      })
      expect(Array.from(panel?.querySelectorAll('dd') ?? [], item => item.textContent))
        .toEqual([String(completed), String(errors)])
    }
  )
})
