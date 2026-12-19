import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { handleSynthesizeRequest } from '../server/handlers/synthesize.js'
import { createRateLimiter } from '../server/handlers/http.js'
import { createSynthesizeHandler } from '../api/synthesize.js'
import { createCodexServer } from '../server/server.js'
import { codexHybridApiPlugin } from '../server/handlers/vite-plugin.js'

const MOCK_SUCCESS = {
  ok: true,
  stage: 2,
  provider: 'openrouter',
  model: 'openrouter/free',
  generatedAt: '2026-01-01T00:00:00.000Z',
  synthesis: { richFinalSentence: 'Harmonic light.' },
  cached: false,
}

function mockVercelResponse() {
  const headers = {}
  let statusCode = 200
  let jsonBody = null
  const res = {
    setHeader(key, value) {
      headers[key.toLowerCase()] = value
    },
    status(code) {
      statusCode = code
      return res
    },
    json(payload) {
      jsonBody = payload
      return res
    },
    end() {
      return res
    },
    get result() {
      return { status: statusCode, headers, body: jsonBody }
    },
  }
  return res
}

async function listenEphemeral(server) {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise(resolve => server.close(resolve)),
  }
}

function createViteMiddlewareServer(pluginOptions = {}) {
  const middlewares = []
  const plugin = codexHybridApiPlugin(pluginOptions)
  plugin.configureServer({
    middlewares: {
      use(fn) {
        middlewares.push(fn)
      },
    },
  })
  return createServer((req, res) => {
    const mw = middlewares[0]
    mw(req, res, () => {
      res.writeHead(404, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ nextCalled: true }))
    })
  })
}

test('handleSynthesizeRequest enforces origin, rate limit, body cap, packet validation, and status codes', async () => {
  // Cross-origin blocked when enforceOrigin is true
  const originRes = await handleSynthesizeRequest(
    {
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'codex.example' },
      body: { packet: { perspective: 'heliocentric' } },
    },
    { enforceOrigin: true, runAlchemist: async () => MOCK_SUCCESS },
  )
  assert.equal(originRes.status, 403)
  assert.equal(originRes.headers['cache-control'], 'no-store')

  // Rate limit enforced when configured
  const limiter = createRateLimiter({ windowMs: 60_000, limit: 1 })
  const first = await handleSynthesizeRequest(
    {
      method: 'POST',
      headers: { 'x-forwarded-for': '9.8.7.6' },
      body: { packet: { perspective: 'heliocentric' } },
    },
    { rateLimiter: limiter, runAlchemist: async () => MOCK_SUCCESS },
  )
  assert.equal(first.status, 200)
  const limited = await handleSynthesizeRequest(
    {
      method: 'POST',
      headers: { 'x-forwarded-for': '9.8.7.6' },
      body: { packet: { perspective: 'heliocentric' } },
    },
    { rateLimiter: limiter, runAlchemist: async () => MOCK_SUCCESS },
  )
  assert.equal(limited.status, 429)
  assert.ok(Number(limited.headers['retry-after']) > 0)

  // Missing remote provider -> 503
  const unconfigured = await handleSynthesizeRequest(
    {
      method: 'POST',
      body: { packet: { perspective: 'heliocentric' } },
    },
    { requireRemoteProvider: true, env: {}, runAlchemist: async () => MOCK_SUCCESS },
  )
  assert.equal(unconfigured.status, 503)

  // Provider runtime error -> 502
  const providerErr = await handleSynthesizeRequest(
    {
      method: 'POST',
      body: { packet: { perspective: 'heliocentric' } },
    },
    {
      runAlchemist: async () => {
        throw new Error('Upstream AI failed')
      },
    },
  )
  assert.equal(providerErr.status, 502)
})

test('Vercel, Node, and Vite /api/synthesize adapters share 405, 400, 413, 503, 502, and 200 behavior', async () => {
  let behavior = 'ok'
  const runAlchemist = async () => {
    if (behavior === 'not-configured') {
      const err = new Error('AI synthesis is not configured for this deployment.')
      err.code = 'AI_NOT_CONFIGURED'
      err.status = 503
      throw err
    }
    if (behavior === 'provider-error') {
      throw new Error('All Stage-2 AI engines failed')
    }
    return MOCK_SUCCESS
  }

  const vercelHandler = createSynthesizeHandler({
    rateLimiter: null,
    env: { GEMINI_API_KEY: 'test-key' },
    runAlchemist,
  })
  const nodeServer = createCodexServer({
    synthesizeOptions: { runAlchemist },
  })
  const viteServer = createViteMiddlewareServer({ runAlchemist })

  const node = await listenEphemeral(nodeServer)
  const vite = await listenEphemeral(viteServer)

  async function callAll({ method = 'POST', rawBody, headers = {} }) {
    const vRes = mockVercelResponse()
    await vercelHandler(
      {
        method,
        headers: { host: 'codex.example', origin: 'https://codex.example', ...headers },
        body: rawBody,
      },
      vRes,
    )

    const init = { method, headers: { 'content-type': 'application/json', ...headers } }
    if (method !== 'GET' && rawBody !== undefined) init.body = rawBody

    const [nHttp, viHttp] = await Promise.all([
      fetch(`${node.baseUrl}/api/synthesize`, init),
      fetch(`${vite.baseUrl}/api/synthesize`, init),
    ])

    return {
      vercel: { status: vRes.result.status, body: vRes.result.body, cacheControl: vRes.result.headers['cache-control'] },
      node: { status: nHttp.status, body: await nHttp.json(), cacheControl: nHttp.headers.get('cache-control') },
      vite: { status: viHttp.status, body: await viHttp.json(), cacheControl: viHttp.headers.get('cache-control') },
    }
  }

  try {
    // 1. Method not allowed -> 405
    const r405 = await callAll({ method: 'GET' })
    assert.equal(r405.vercel.status, 405)
    assert.equal(r405.node.status, 405)
    assert.equal(r405.vite.status, 405)

    // 2. Malformed JSON -> 400
    const r400Json = await callAll({ rawBody: '{invalid-json' })
    assert.equal(r400Json.vercel.status, 400)
    assert.equal(r400Json.node.status, 400)
    assert.equal(r400Json.vite.status, 400)

    // 3. Invalid packet shape (array) -> 400
    const r400Packet = await callAll({ rawBody: JSON.stringify({ packet: ['not', 'an', 'object'] }) })
    assert.equal(r400Packet.vercel.status, 400)
    assert.equal(r400Packet.node.status, 400)
    assert.equal(r400Packet.vite.status, 400)

    // 4. Oversized payload (> 250 KB) -> 413
    const oversized = JSON.stringify({ packet: { pad: 'a'.repeat(260_000) } })
    const r413 = await callAll({ rawBody: oversized })
    assert.equal(r413.vercel.status, 413)
    assert.equal(r413.node.status, 413)
    assert.equal(r413.vite.status, 413)

    // 5. Unconfigured provider -> 503
    behavior = 'not-configured'
    const validBody = JSON.stringify({ packet: { perspective: 'heliocentric' } })
    const r503 = await callAll({ rawBody: validBody })
    assert.equal(r503.vercel.status, 503)
    assert.equal(r503.node.status, 503)
    assert.equal(r503.vite.status, 503)

    // 6. Provider error -> 502
    behavior = 'provider-error'
    const r502 = await callAll({ rawBody: validBody })
    assert.equal(r502.vercel.status, 502)
    assert.equal(r502.node.status, 502)
    assert.equal(r502.vite.status, 502)

    // 7. Success -> 200 with cache-control: no-store
    behavior = 'ok'
    const r200 = await callAll({ rawBody: validBody })
    assert.equal(r200.vercel.status, 200)
    assert.equal(r200.node.status, 200)
    assert.equal(r200.vite.status, 200)
    assert.deepEqual(r200.vercel.body, MOCK_SUCCESS)
    assert.deepEqual(r200.node.body, MOCK_SUCCESS)
    assert.deepEqual(r200.vite.body, MOCK_SUCCESS)
    assert.equal(r200.vercel.cacheControl, 'no-store')
    assert.equal(r200.node.cacheControl, 'no-store')
    assert.equal(r200.vite.cacheControl, 'no-store')

    // 8. Vite middleware passes through non-/api/synthesize requests to next()
    const passThrough = await fetch(`${vite.baseUrl}/other-route`)
    assert.equal(passThrough.status, 404)
    assert.deepEqual(await passThrough.json(), { nextCalled: true })
  } finally {
    await Promise.all([node.close(), vite.close()])
  }
})
