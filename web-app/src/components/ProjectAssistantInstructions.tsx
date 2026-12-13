import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useAssistant } from '@/hooks/useAssistant'
import { useTranslation } from '@/i18n/react-i18next-compat'

export function ProjectAssistantInstructions({
  projectId,
  assistantId,
}: {
  projectId: string
  assistantId: string
}) {
  const assistant = useAssistant((state) =>
    state.assistants.find((entry) => entry.id === assistantId)
  )
  if (!assistant?.instructions?.trim()) return null

  return (
    <InstructionsDisclosure
      key={JSON.stringify([projectId, assistantId])}
      name={assistant.name}
      instructions={assistant.instructions}
    />
  )
}

function InstructionsDisclosure({
  name,
  instructions,
}: {
  name: string
  instructions: string
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const id = useId()
  const label = t('assistants:projectInstructionsPreview')
  return (
    <div className="mb-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        {label}
      </Button>
      {open && (
        <section id={id} aria-label={label} className="mt-2 rounded-md border p-3">
          <p className="break-words text-sm font-medium">{name}</p>
          <p className="mb-2 text-xs text-muted-foreground">
            {t('assistants:projectInstructionsPreviewNote')}
          </p>
          <pre
            tabIndex={0}
            className="max-h-48 overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] text-xs"
          >
            {instructions}
          </pre>
        </section>
      )}
    </div>
  )
}
