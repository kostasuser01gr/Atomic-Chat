const PER_PROVIDER = 6
const BYTE_LIMIT = 256 * 1024
const QUERY_LIMIT = 120
const TIMEOUT_MS = 8_000
const ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}\/[A-Za-z0-9][A-Za-z0-9_.-]{0,94}$/
const SHA = /^[a-f0-9]{40}$/i
const providerSpecs = Object.freeze([
  ['GitHub', 'https://api.github.com/search/repositories', 'q'],
  ['Hugging Face models', 'https://huggingface.co/api/models', 'search'],
  ['Hugging Face Spaces', 'https://huggingface.co/api/spaces', 'search'],
])

export const PUBLIC_RESEARCH_QUERY_LIMIT = QUERY_LIMIT

function clean(value, maxLength) {
  return typeof value === 'string'
    ? value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').replace(/\s+/gu, ' ').trim().slice(0, maxLength)
    : ''
}

function queryText(value) {
  const cleanValue = clean(value, QUERY_LIMIT + 1)
  if (cleanValue.length < 2 || cleanValue.length > QUERY_LIMIT ||
      !/^[\p{L}\p{M}\p{N} ._'\-]+$/u.test(cleanValue)) {
    throw new Error('Enter 2–120 characters of public search terms, not a URL or advanced query.')
  }
  return cleanValue
}

async function boundedJSON(response) {
  if (!/^application\/(?:[A-Za-z0-9.+-]+\+)?json(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) {
    throw new Error('protocol')
  }
  if (Number(response.headers.get('content-length')) > BYTE_LIMIT || !response.body) {
    throw new Error('protocol')
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0
  let body = ''
  let done = false
  try {
    while (!done) {
      const chunk = await reader.read()
      done = chunk.done
      if (done) break
      bytes += chunk.value.byteLength
      if (bytes > BYTE_LIMIT) throw new Error('protocol')
      body += decoder.decode(chunk.value, { stream: true })
    }
    return JSON.parse(body + decoder.decode())
  } finally {
    if (!done) void reader.cancel().catch(() => undefined)
    reader.releaseLock()
  }
}

function normalize(provider, payload) {
  const github = provider === 'GitHub'
  const rows = github ? payload?.items : payload
  if (!Array.isArray(rows)) throw new Error('protocol')
  const seen = new Set()
  const hits = []
  for (const row of rows.slice(0, PER_PROVIDER * 2)) {
    const id = github ? row?.full_name : (row?.id ?? row?.modelId)
    if (row?.private !== false || row.gated || row.disabled || typeof id !== 'string' || !ID.test(id)) continue
    const key = github ? id.toLowerCase() : id
    if (seen.has(key)) continue
    seen.add(key)
    const pinned = !github && typeof row.sha === 'string' && SHA.test(row.sha) ? row.sha.toLowerCase() : ''
    const origin = github ? 'https://github.com/' : provider === 'Hugging Face Spaces'
      ? 'https://huggingface.co/spaces/'
      : 'https://huggingface.co/'
    const description = clean(row.description, 240)
    const category = clean(github ? row.language : row.pipeline_tag ?? row.sdk, 40)
    const license = github ? clean(row.license?.spdx_id, 64) : clean(row.cardData?.license, 64)
    hits.push({
      provider, id, url: origin + id + (pinned ? '/tree/' + pinned : ''),
      description, category, revision: pinned, license: license === 'NOASSERTION' ? '' : license,
    })
    if (hits.length === PER_PROVIDER) break
  }
  return { hits, incomplete: github && payload.incomplete_results === true }
}

function providerError(status) {
  if (status === 403 || status === 429) return 'Rate limited or access denied; retry later.'
  if (status >= 500) return 'Provider unavailable; retry later.'
  return 'Provider did not accept the search.'
}

/** One unauthenticated, bounded catalog GET per provider; never opens result links. */
export async function discoverPublicSources(query, { signal, transport = globalThis.fetch } = {}) {
  const terms = queryText(query)
  signal?.throwIfAborted()
  const batches = await Promise.all(providerSpecs.map(async ([provider, host, parameter]) => {
    const url = new URL(host)
    url.searchParams.set(parameter, provider === 'GitHub' ? terms + ' is:public' : terms)
    url.searchParams.set(provider === 'GitHub' ? 'per_page' : 'limit', String(PER_PROVIDER))
    const localSignal = AbortSignal.timeout(TIMEOUT_MS)
    const combined = signal ? AbortSignal.any([signal, localSignal]) : localSignal
    const empty = { provider, hits: [], incomplete: false }
    try {
      const response = await transport(url.href, {
        method: 'GET', headers: { Accept: 'application/json' }, signal: combined,
        credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store', mode: 'cors',
      })
      combined.throwIfAborted()
      if (response.redirected || (response.url && response.url !== url.href)) {
        void response.body?.cancel().catch(() => undefined)
        return { ...empty, error: 'Unexpected redirect; response ignored.' }
      }
      if (!response.ok) {
        void response.body?.cancel().catch(() => undefined)
        return { ...empty, error: providerError(response.status) }
      }
      let batch
      try {
        batch = normalize(provider, await boundedJSON(response))
      } catch {
        void response.body?.cancel().catch(() => undefined)
        combined.throwIfAborted()
        return { ...empty, error: 'Unsupported provider response; results ignored.' }
      }
      return { provider, ...batch, error: null }
    } catch {
      signal?.throwIfAborted()
      return { ...empty, error: localSignal.aborted ? 'Search timed out.' : 'Network or provider access failed.' }
    }
  }))
  signal?.throwIfAborted()
  return { batches, checkedAt: new Date().toISOString() }
}
