import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import AgentEngineeringReview from '../AgentEngineeringReview'
import { REVIEW_DIFF_COMMAND } from '@/lib/pi/engineering-review'

vi.mock('@/lib/utils', () => ({cn: (...parts: unknown[]) => parts.filter(Boolean).join(' ')}))

it('offers a human-reviewed draft and disables the action during a run', () => {
  const stage = vi.fn(() => true)
  const { rerender } = render(<AgentEngineeringReview messages={[]} busy={false} onPrepare={stage} />)
  fireEvent.click(screen.getByText('Engineering review'))
  expect(screen.getByText(/No edit, test or tracked diff result/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Prepare review draft' }))
  expect(stage).toHaveBeenCalledWith(expect.stringContaining(REVIEW_DIFF_COMMAND))
  expect(screen.getByRole('status')).toHaveTextContent('Nothing was sent or run.')
  rerender(<AgentEngineeringReview messages={[]} busy={true} onPrepare={stage} />)
  expect(screen.getByRole('button', { name: 'Prepare review draft' })).toBeDisabled()
})
