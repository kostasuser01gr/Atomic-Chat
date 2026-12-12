import { useState } from 'react'
import { textContrast } from '@/lib/text-contrast'

export function TextContrastCheck() {
  const [foreground, setForeground] = useState('#111111')
  const [background, setBackground] = useState('#ffffff')
  const contrast = textContrast(foreground, background)
  return (
    <details className="space-y-2 rounded-md border p-3 text-sm">
      <summary className="cursor-pointer">Check text contrast</summary>
      <p className="text-muted-foreground">
        Compare two solid colors. This does not inspect or change your theme.
      </p>
      <div className="flex flex-wrap gap-3">
        <label className="grid gap-1">
          Text color (hex)
          <input
            className="rounded border bg-background p-1"
            value={foreground}
            onChange={(event) => setForeground(event.target.value)}
            maxLength={7}
            spellCheck={false}
          />
        </label>
        <label className="grid gap-1">
          Background color (hex)
          <input
            className="rounded border bg-background p-1"
            value={background}
            onChange={(event) => setBackground(event.target.value)}
            maxLength={7}
            spellCheck={false}
          />
        </label>
      </div>
      <p aria-live="polite">
        {contrast
          ? `${contrast.ratio.toFixed(2)}:1. WCAG AA: normal text ${contrast.normalAA ? 'passes' : 'fails'}; large text ${contrast.largeAA ? 'passes' : 'fails'}.`
          : 'Enter an opaque hex color, such as #fff or #223344, in both fields.'}
      </p>
    </details>
  )
}
