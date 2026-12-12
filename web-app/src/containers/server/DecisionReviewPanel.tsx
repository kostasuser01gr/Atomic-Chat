import { useId, useState } from 'react'

import { useTranslation } from '@/i18n/react-i18next-compat'
import {
  DECISION_REVIEW_MAX_CHARS,
  reviewDecisionJson,
  type DecisionReview,
} from '@/lib/decision/review'

export function DecisionReviewPanel() {
  const { t } = useTranslation()
  const id = useId()
  const [raw, setRaw] = useState('')
  const [result, setResult] = useState<DecisionReview | null>(null)
  return (
    <details className="rounded-lg border border-border p-4">
      <summary className="cursor-pointer text-sm font-medium">
        {t('settings:decisionReview.title')}
      </summary>
      <form className="mt-3 flex flex-col gap-2" onSubmit={(event) => {
        event.preventDefault()
        setResult(reviewDecisionJson(raw))
      }}>
        <p className="text-sm text-muted-foreground" id={`${id}-hint`}>
          {t('settings:decisionReview.description')}
        </p>
        <label htmlFor={id} className="text-sm">{t('settings:decisionReview.input')}</label>
        <textarea id={id} aria-describedby={`${id}-hint`}
          className="min-h-24 rounded-md border border-border bg-background p-2 font-mono text-sm"
          spellCheck={false} autoComplete="off" maxLength={DECISION_REVIEW_MAX_CHARS}
          value={raw} onChange={(event) => {
            setRaw(event.target.value)
            setResult(null)
          }} />
        <button type="submit" className="sp-button self-start" disabled={!raw.trim()}>
          {t('settings:decisionReview.review')}
        </button>
        {result && <p role="status" className="break-all text-sm">
          {result.kind === 'recommendation'
            ? t('settings:decisionReview.candidate', {
                answer: result.answer,
                score: new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 })
                  .format(result.lowestScore),
              })
            : t(result.kind === 'invalid' ? 'settings:decisionReview.invalid' : 'settings:decisionReview.abstain')}
        </p>}
      </form>
    </details>
  )
}
