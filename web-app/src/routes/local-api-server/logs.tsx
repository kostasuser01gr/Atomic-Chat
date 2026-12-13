import { createFileRoute } from '@tanstack/react-router'
import { route } from '@/constants/routes'

import { useEffect, useMemo, useState, useRef } from 'react'
import { useServiceHub } from '@/hooks/useServiceHub'
import { compactLocalLogRows } from '@/utils/compactLocalLogRows'
import { triageLocalLogs } from '@/utils/localLogTriage'
import type { LogEntry } from '@/services/app/types'
import { useTranslation } from '@/i18n/react-i18next-compat'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = createFileRoute(route.localApiServerlogs as any)({
  component: LogsViewer,
})

const SERVER_LOG_TARGET = 'app_lib::core::server::proxy'
const LOG_EVENT_NAME = 'log://log'

function LogsViewer() {
  const { t } = useTranslation()
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [compact, setCompact] = useState(false)
  const [problemsOnly, setProblemsOnly] = useState(false)
  const triage = useMemo(() => triageLocalLogs(logs, problemsOnly), [logs, problemsOnly])
  const rows = useMemo(() => compactLocalLogRows(triage.visible, compact), [triage, compact])
  const logsContainerRef = useRef<HTMLDivElement>(null)
  const serviceHub = useServiceHub()

  useEffect(() => {
    serviceHub.app().readLogs().then((logData) => {
      const logs = logData
        .filter((log) => log?.target === SERVER_LOG_TARGET)
        .filter(Boolean) as LogEntry[]
      setLogs(logs)

      // Scroll to bottom after initial logs are loaded
      setTimeout(() => {
        scrollToBottom()
      }, 100)
    })
    let cancelled = false
    let unsubscribe = () => {}
    serviceHub.events().listen(LOG_EVENT_NAME, (event) => {
      const { message } = event.payload as { message: string }
      const log: LogEntry | undefined = serviceHub.app().parseLogLine(message)
      if (log?.target === SERVER_LOG_TARGET) {
        setLogs((prevLogs) => {
          const newLogs = [...prevLogs, log]
          // Schedule scroll to bottom after state update
          setTimeout(() => {
            scrollToBottom()
          }, 0)
          return newLogs
        })
      }
    }).then((unsub) => {
      // The subscription resolves after the effect may already have been torn
      // down (StrictMode double-invoke, fast navigation). Detach right away in
      // that case instead of leaking the listener.
      if (cancelled) unsub()
      else unsubscribe = unsub
    })
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [serviceHub])

  // Function to scroll to the bottom of the logs container
  const scrollToBottom = () => {
    if (logsContainerRef.current) {
      const { scrollHeight, clientHeight } = logsContainerRef.current
      logsContainerRef.current.scrollTop = scrollHeight - clientHeight
    }
  }

  // Function to get appropriate color for log level
  const getLogLevelColor = (level: string) => {
    switch (level) {
      case 'error':
        return 'text-red-500'
      case 'warn':
        return 'text-yellow-500'
      case 'info':
        return 'text-blue-500'
      case 'debug':
        return 'text-gray-500'
      default:
        return 'text-gray-500'
    }
  }

  // Format timestamp to be more readable
  const formatTimestamp = (timestamp: string | number) => {
    const date = new Date(timestamp)
    return date.toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <label className="flex shrink-0 items-center gap-2 border-b px-3 py-2 text-sm">
        <input type="checkbox" checked={compact} onChange={(event) => setCompact(event.currentTarget.checked)} />
        {t('logs:compactRepeated')}
      </label>
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b px-3 py-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={problemsOnly} onChange={(event) => setProblemsOnly(event.currentTarget.checked)} />
          {t('logs:problemsOnly')}
        </label>
        <span className="text-muted-foreground">{t('logs:problemCounts', { errors: triage.errors, warnings: triage.warnings })}</span>
      </div>
      <div className="flex-1 overflow-auto" ref={logsContainerRef}>
        <div className="font-mono p-2">
          {rows.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              {t(logs.length === 0 ? 'logs:noLogs' : 'logs:noProblems')}
            </div>
          ) : (
            rows.map(({ log, count, lastTimestamp }, index) => (
              <div key={index} className="mb-1 flex">
                <span className="text-muted-foreground mr-2">
                  [{formatTimestamp(log.timestamp)}{count > 1 ? ` – ${formatTimestamp(lastTimestamp)}` : ''}]
                </span>
                <span
                  className={`mr-2 font-semibold ${getLogLevelColor(log.level)}`}
                >
                  {log.level.toUpperCase()}
                </span>
                <span>{log.message}</span>
                {count > 1 && <span className="ml-2 shrink-0 text-muted-foreground" aria-label={t('logs:repeatCount', { count })}>×{count}</span>}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
