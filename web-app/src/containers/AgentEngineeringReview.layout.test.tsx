import { fireEvent, render, screen } from '@testing-library/react'
import { page } from '@vitest/browser/context'
import { afterEach, it } from 'vitest'
import type { UIMessage } from 'ai'
import AgentEngineeringReview from './AgentEngineeringReview'
import { REVIEW_DIFF_COMMAND } from '@/lib/pi/engineering-review'
import { expectNoHorizontalOverflow, setFontSize, setTheme, settle } from '@/test/layout'

afterEach(async () => { await page.viewport(1280, 800) })

it.each([[1280, '16px', 'light'], [1024, '20px', 'dark'], [320, '20px', 'light']] as const)(
  'contains long tool receipts at %spx with %s text in %s mode',
  async (width, fontSize, theme) => {
    await page.viewport(width, 800)
    setFontSize(fontSize)
    setTheme(theme)
    const messages = [
      { id: 'user', role: 'user', parts: [{ type: 'text', text: 'Review' }] },
      { id: 'assistant', role: 'assistant', parts: [{
        type: 'tool-bash', toolCallId: 'diff', state: 'output-available',
        input: { command: REVIEW_DIFF_COMMAND },
        output: 'diff --git a/b b/b\n+' + 'x'.repeat(1000),
      }] },
    ] as UIMessage[]
    render(<div style={{ marginLeft: width >= 1024 ? 256 : 0, padding: 16 }}>
      <AgentEngineeringReview messages={messages} busy={false} onPrepare={() => true} />
    </div>)
    const toggle = screen.getByText('Engineering review')
    fireEvent.click(toggle)
    fireEvent.click(screen.getByText('Show tool output'))
    await settle()
    const container = toggle.closest('details')
    if (!container) throw Error('Review panel missing')
    expectNoHorizontalOverflow(container)
  }
)
