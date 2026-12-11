import test from 'node:test'
import assert from 'node:assert/strict'
import { discoverPublicSources } from './public-research.mjs'

const response = (data, init = {}) => new Response(JSON.stringify(data), {
  headers: { 'content-type': 'application/json' }, ...init,
})
const sha = 'a'.repeat(40)
const repo = { full_name: 'example/public', private: false, description: 'Public repository', html_url: 'https://malicious.test/' }

test('looks up only named catalogs, derives safe source links, and strips unsafe rows', async () => {
  const calls = []
  const report = await discoverPublicSources('  γλώσσα  agent  ', {
    transport: async (target, init) => {
      const url = new URL(target)
      calls.push([url, init])
      if (url.hostname === 'api.github.com') {
        return response({ items: [repo, repo, { ...repo, full_name: 'private/x', private: true },
          { ...repo, full_name: 'invalid/../path' }, { ...repo, full_name: 'vendor/private-missing', private: undefined }],
        incomplete_results: true })
      }
      if (url.pathname === '/api/models') {
        return response([{ id: 'vendor/Model', private: false, gated: false, sha, cardData: { license: 'mit' } },
          { id: 'vendor/Gated', private: false, gated: 'auto' }, { id: 'private/data', private: true }])
      }
      return response([{ id: 'team/space', private: false, sdk: 'gradio', description: 'Title\u202e\nOther' }])
    },
  })
  assert.equal(calls.length, 3)
  for (const [url, i] of calls) {
    assert.equal(url.searchParams.get('q') ?? url.searchParams.get('search'),
      url.hostname === 'api.github.com' ? 'γλώσσα agent is:public' : 'γλώσσα agent')
    assert.equal(url.searchParams.get('per_page') ?? url.searchParams.get('limit'), '6')
    assert.deepEqual(i.headers, { Accept: 'application/json' })
    assert.deepEqual([i.method, i.credentials, i.redirect, i.referrerPolicy], ['GET', 'omit', 'error', 'no-referrer'])
  }
  assert.equal(report.batches[0].incomplete, true)
  assert.deepEqual(report.batches.map(batch => batch.hits.map(hit => hit.url)), [
    ['https://github.com/example/public'], ['https://huggingface.co/vendor/Model/tree/' + sha],
    ['https://huggingface.co/spaces/team/space'],
  ])
  assert.equal(report.batches[1].hits[0].license, 'mit')
  assert.equal(report.batches[2].hits[0].description, 'Title Other')
  assert.match(report.checkedAt, /^\d{4}-\d{2}-\d{2}T/)
})

test('provider failures are isolated and HTML, redirects, and oversized streams are rejected', async () => {
  const report = await discoverPublicSources('agent', { transport: async target => {
    const url = new URL(target)
    if (url.hostname === 'api.github.com') return response({}, { status: 429 })
    if (url.pathname === '/api/models') return new Response('<html/>', { headers: { 'content-type': 'text/html' } })
    return new Response(new Uint8Array(256 * 1024 + 1), { headers: { 'content-type': 'application/json' } })
  } })
  assert.match(report.batches[0].error, /Rate limited/)
  assert.match(report.batches[1].error, /Unsupported/)
  assert.match(report.batches[2].error, /Unsupported/)
  const partial = await discoverPublicSources('agent', { transport: async target => {
    if (target.startsWith('https://api.github.com')) return response({ items: [repo] })
    const redirected = response([])
    Object.defineProperty(redirected, 'url', { value: 'https://outside.test/' })
    return redirected
  } })
  assert.equal(partial.batches[0].hits.length, 1)
  assert.deepEqual(partial.batches.slice(1).map(batch => batch.error), [
    'Unexpected redirect; response ignored.', 'Unexpected redirect; response ignored.',
  ])
})

test('invalid input or pre-aborted requests cause no network; mid-search abort reaches all fetches', async () => {
  let count = 0
  const transport = async () => { count++; return response([]) }
  for (const query of ['host:https://example.com', 'a', 'a'.repeat(121)]) {
    await assert.rejects(discoverPublicSources(query, { transport }), /public search terms/)
  }
  const stopped = new AbortController()
  stopped.abort()
  await assert.rejects(discoverPublicSources('agent', { transport, signal: stopped.signal }), { name: 'AbortError' })
  assert.equal(count, 0)
  const running = new AbortController()
  const signals = []
  const pending = discoverPublicSources('agent', {
    signal: running.signal,
    transport: (target, init) => new Promise((resolve, reject) => {
      signals.push(init.signal)
      init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true })
    }),
  })
  running.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  assert.equal(signals.length, 3)
  assert.equal(signals.every(signal => signal.aborted), true)
})
