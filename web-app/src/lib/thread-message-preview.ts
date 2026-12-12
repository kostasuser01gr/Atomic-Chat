export type PreviewMessage = {
  id: string
  role: string
  parts: ReadonlyArray<{ type: string; text?: string }>
}

export const THREAD_PREVIEW_LIMIT = 80
const TEXT_LIMIT = 1000
const LABEL_LIMIT = 120

/** Caller provides only the current thread. Reasoning and tool payloads never enter previews. */
export function threadMessagePreviews(messages: readonly PreviewMessage[], query = '') {
  const needle = query.trim().slice(0, LABEL_LIMIT).toLowerCase()
  return messages.slice(-THREAD_PREVIEW_LIMIT).flatMap((message) => {
    const { id, role } = message
    if (!id || (role !== 'user' && role !== 'assistant')) return []
    let text = ''
    for (const part of message.parts.slice(0, 40)) {
      if (part.type !== 'text' || typeof part.text !== 'string') continue
      text += ' ' + part.text.slice(0, TEXT_LIMIT - text.length)
      if (text.length >= TEXT_LIMIT) break
    }
    text = text.trim().replace(/\s+/g, ' ')
    if (!text || (needle && !text.toLowerCase().includes(needle))) return []
    const label = text.length > LABEL_LIMIT ? text.slice(0, LABEL_LIMIT - 1) + '…' : text
    return [{ id, role, label }]
  })
}
