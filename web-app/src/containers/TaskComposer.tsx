import { useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import ChatInput from '@/containers/ChatInput'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { useTools } from '@/hooks/useTools'
import { useThreads } from '@/hooks/useThreads'
import {
  useInitialMessage,
  type InitialMessageFile,
} from '@/hooks/useInitialMessage'
import { usePrompt } from '@/hooks/usePrompt'
import { useAgentMode } from '@/hooks/useAgentMode'
import { resolveAgentWorkspaceRoot } from '@/services/agent/tauri'
import { servedModel } from '@/utils/servedModel'
import { useModelProvider } from '@/hooks/useModelProvider'

import { useComposerSecureEnvironment } from '@/hooks/useSecureEnvironments'
import type { ThreadFolder } from '@/services/projects/types'
import { useAssistant } from '@/hooks/useAssistant'
import { assistantForNewChat } from '@/lib/samplingParams'
import { taskDraftKey } from '@/lib/pi/navigation'
import {
  prepareTaskRequest,
  TASK_BRIEF_FIELD_LIMIT,
  type TaskBriefFields,
} from '@/lib/pi/task-brief'

export function TaskComposer({
  project,
  containerClassName,
}: {
  project?: ThreadFolder
  containerClassName?: string
}) {
  const composer = taskDraftKey(project?.id)
  useTools()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [error, setError] = useState('')
  const [briefDraft, setBriefDraft] = useState<
    (TaskBriefFields & { composer: string }) | null
  >(null)
  const brief = project && briefDraft?.composer === composer ? briefDraft : null
  const creating = useRef(false)
  const [submitting, setSubmitting] = useState(false)
  const environment = useComposerSecureEnvironment(true, project?.id)
  const secureFolder =
    environment?.folders.find((folder) => folder.canEdit) ??
    environment?.folders[0]
  async function submit(text: string, files?: InitialMessageFile[]) {
    if (creating.current) return
    const request = prepareTaskRequest(text, brief ?? undefined)
    if (request === null) {
      setError(t('chat:taskBrief.incomplete'))
      return
    }
    creating.current = true
    setSubmitting(true)
    setError('')
    const modes = useAgentMode.getState()
    const workspace = modes.workspaces[composer]
    const approvalMode = modes.getApprovalMode(composer)
    try {
      const folder = environment
        ? secureFolder && {
            ...(await resolveAgentWorkspaceRoot(secureFolder.path)),
            canEdit: secureFolder.canEdit,
          }
        : (workspace?.primaryRoot ??
          (project
            ? { ...(await resolveAgentWorkspaceRoot()), canEdit: true }
            : undefined))
      const served = servedModel()
      const { selectedModel, selectedProvider } = useModelProvider.getState()
      const model = selectedModel
        ? { id: selectedModel.id, provider: selectedProvider }
        : served && { id: served.model, provider: served.provider }
      if (!model) throw new Error(t('chat:pi.modelRequired'))
      const assistant = assistantForNewChat(project?.assistantId)
      const thread = await useThreads.getState().createThread(
        model,
        text.slice(0, 80),
        assistant,
        project && {
          id: project.id,
          name: project.name,
          updated_at: project.updated_at,
        },
        false,
        {
          kind: 'agent',
          ...(useAssistant.getState().pendingAssistant === null && {
            agentAssistantOverride: true,
          }),
          agent: { cwd: environment ? '' : (folder?.path ?? '') },
        }
      )
      await useThreads.getState().awaitThreadPersistence(thread.id)
      useAssistant.getState().setPendingAssistant(undefined)
      if (folder) modes.setPrimaryRoot(thread.id, folder)
      for (const root of workspace?.externalRoots ?? []) {
        modes.addExternalRoot(thread.id, root)
      }
      modes.setApprovalMode(thread.id, approvalMode)
      useInitialMessage.getState().set(thread.id, { text: request, files })
      await navigate({
        to: '/agent/$threadId',
        params: { threadId: thread.id },
      })
      setBriefDraft((current) => (current === brief ? null : current))
    } catch (e) {
      usePrompt.getState().setDraft(composer, text)
      setError(String(e))
    } finally {
      creating.current = false
      setSubmitting(false)
    }
  }
  return (
    <>
      {submitting && (
        <p role="status" className="mb-2 text-sm text-muted-foreground">
          {t('chat:activity.working')}
        </p>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {project && (
        <fieldset disabled={submitting} className="mb-3 space-y-2 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={brief !== null}
              onChange={(event) => {
                setError('')
                setBriefDraft(
                  event.target.checked
                    ? { composer, scope: '', verification: '' }
                    : null
                )
              }}
            />
            {t('chat:taskBrief.enable')}
          </label>
          {brief && (
            <>
              <p className="text-muted-foreground">{t('chat:taskBrief.hint')}</p>
              <label className="block">
                {t('chat:taskBrief.scope')}
                <textarea
                  className="mt-1 block w-full rounded-md border bg-background p-2"
                  rows={2}
                  maxLength={TASK_BRIEF_FIELD_LIMIT}
                  value={brief.scope}
                  onChange={(event) =>
                    setBriefDraft({ ...brief, scope: event.target.value })
                  }
                />
              </label>
              <label className="block">
                {t('chat:taskBrief.verification')}
                <textarea
                  className="mt-1 block w-full rounded-md border bg-background p-2"
                  rows={2}
                  maxLength={TASK_BRIEF_FIELD_LIMIT}
                  value={brief.verification}
                  onChange={(event) =>
                    setBriefDraft({ ...brief, verification: event.target.value })
                  }
                />
              </label>
            </>
          )}
        </fieldset>
      )}
      <ChatInput
        mode="agent"
        composerKey={composer}
        projectId={project?.id}
        containerClassName={containerClassName}
        onSubmit={submit}
      />
    </>
  )
}
