import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { Readable } from 'node:stream'
import { ClientError, toSafeErrorResponse } from '../server/http-errors.js'
import synthesizeHandler from '../api/synthesize.js'
import geocodeHandler from '../api/geocode.js'
import ephemerisHandler from '../api/ephemeris.js'

function createMockResponse() {
  const headers = {}
  const res = {
    statusCode: 200,
    headers,
    body: null,
    setHeader(key, value) {
      headers[key.toLowerCase()] = value
    },
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
    end(payload) {
      this.body = payload
      return this
    },
  }
  return res
}

test('ClientError and toSafeErrorResponse preserve client errors and sanitize internal errors', () => {
  const clientErr = new ClientError('Invalid timestamp.', 400)
  assert.equal(clientErr.name, 'ClientError')
  assert.equal(clientErr.status, 400)
  assert.deepEqual(toSafeErrorResponse(clientErr, 'Fallback.', 502), {
    status: 400,
    message: 'Invalid timestamp.',
  })

  const internalErr = new Error('ENOENT: open /secret/server/path/cache.json')
  assert.deepEqual(toSafeErrorResponse(internalErr, 'Service unavailable.', 502), {
    status: 502,
    message: 'Service unavailable.',
  })
})

test('api/synthesize sanitizes upstream AI failures while logging diagnostics', async () => {
  const originalFetch = globalThis.fetch
  const originalGemini = process.env.GEMINI_API_KEY
  const originalOpenRouter = process.env.OPENROUTER_API_KEY
  const originalVercel = process.env.VERCEL
  const originalConsoleError = console.error
  const logged = []

  process.env.GEMINI_API_KEY = 'dummy-test-key'
  delete process.env.OPENROUTER_API_KEY
  process.env.VERCEL = '1'
  console.error = (...args) => logged.push(args.map(String).join(' '))
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ error: { message: 'UPSTREAM_INTERNAL_CANARY_cwe209_9f3a' } }),
      { status: 500, headers: { 'content-type': 'application/json' } }
    )

  try {
    const req = {
      method: 'POST',
      headers: { 'x-forwarded-for': '198.51.100.10' },
      body: {
        packet: { perspective: 'geocentric', synthesizedCourts: [], eclipticLattice: [] },
        bypassCache: true,
      },
    }
    const res = createMockResponse()
    await synthesizeHandler(req, res)

    assert.equal(res.statusCode, 502)
    assert.equal(res.headers['cache-control'], 'no-store')
    assert.equal(res.body.ok, false)
    const errText = String(res.body.error || '')
    assert.equal(errText.includes('UPSTREAM_INTERNAL_CANARY_cwe209_9f3a'), false)
    assert.equal(errText.includes('gemini-3-flash-preview'), false)
    assert.equal(errText.includes('All Stage-2 AI engines failed'), false)
    assert.equal(errText, 'AI synthesis is temporarily unavailable.')

    // Detailed diagnostics must still be logged server-side
    const combinedLogs = logged.join('\n')
    assert.equal(combinedLogs.includes('UPSTREAM_INTERNAL_CANARY_cwe209_9f3a'), true)
    assert.equal(combinedLogs.includes('gemini-3-flash-preview'), true)
  } finally {
    globalThis.fetch = originalFetch
    console.error = originalConsoleError
    if (originalGemini === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = originalGemini
    if (originalOpenRouter === undefined) delete process.env.OPENROUTER_API_KEY
    else process.env.OPENROUTER_API_KEY = originalOpenRouter
    if (originalVercel === undefined) delete process.env.VERCEL
    else process.env.VERCEL = originalVercel
  }
})

test('api/synthesize returns explicit 400 and 413 validation errors', async () => {
  const resBadJson = createMockResponse()
  await synthesizeHandler(
    { method: 'POST', headers: { 'x-forwarded-for': '198.51.100.11' }, body: '{bad json' },
    resBadJson
  )
  assert.equal(resBadJson.statusCode, 400)
  assert.equal(resBadJson.body.error, 'A JSON synthesis packet is required.')

  const resLarge = createMockResponse()
  await synthesizeHandler(
    {
      method: 'POST',
      headers: { 'x-forwarded-for': '198.51.100.12' },
      body: { packet: { data: 'x'.repeat(260_000) } },
    },
    resLarge
  )
  assert.equal(resLarge.statusCode, 413)
  assert.equal(resLarge.body.error, 'The synthesis packet is too large.')
})

test('api/geocode sanitizes errors and sets cache-control: no-store on failures', async () => {
  const originalFetch = globalThis.fetch
  const originalConsoleError = console.error
  const logged = []
  console.error = (...args) => logged.push(args.map(String).join(' '))

  try {
    // Query too long -> 400 + no-store
    const resTooLong = createMockResponse()
    await geocodeHandler(
      { method: 'GET', headers: { 'x-forwarded-for': '198.51.100.20' }, query: { q: 'a'.repeat(101) } },
      resTooLong
    )
    assert.equal(resTooLong.statusCode, 400)
    assert.equal(resTooLong.headers['cache-control'], 'no-store')
    assert.equal(resTooLong.body.error, 'Query is too long.')

    // Upstream network failure -> 502 + no-store + no raw exception text
    globalThis.fetch = async () => {
      throw new Error('ECONNREFUSED /internal/socket/geocode-canary')
    }
    const resFail = createMockResponse()
    await geocodeHandler(
      { method: 'GET', headers: { 'x-forwarded-for': '198.51.100.21' }, query: { q: 'AtlantisFailTest' } },
      resFail
    )
    assert.equal(resFail.statusCode, 502)
    assert.equal(resFail.headers['cache-control'], 'no-store')
    assert.equal(String(resFail.body.error).includes('geocode-canary'), false)
    assert.equal(String(resFail.body.error).includes('ECONNREFUSED'), false)
    assert.equal(logged.join('\n').includes('geocode-canary'), true)

    // Success -> 200 + public cache header
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ results: [{ id: 1, name: 'Kyoto', country: 'Japan', latitude: 35.01, longitude: 135.76 }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    const resOk = createMockResponse()
    await geocodeHandler(
      { method: 'GET', headers: { 'x-forwarded-for': '198.51.100.22' }, query: { q: 'KyotoCacheTest' } },
      resOk
    )
    assert.equal(resOk.statusCode, 200)
    assert.equal(resOk.headers['cache-control'], 'public, s-maxage=3600, stale-while-revalidate=86400')
    assert.equal(resOk.body.results.length, 1)
  } finally {
    globalThis.fetch = originalFetch
    console.error = originalConsoleError
  }
})

test('api/ephemeris returns 400 for validation failures and sanitized 502 for upstream failures', async () => {
  const originalFetch = globalThis.fetch
  const originalConsoleError = console.error
  const logged = []
  console.error = (...args) => logged.push(args.map(String).join(' '))

  try {
    const resInvalidCmd = createMockResponse()
    await ephemerisHandler(
      {
        method: 'POST',
        body: { timestamp: '2026-01-01T00:00:00Z', bodies: [{ command: 'not-a-number' }] },
      },
      resInvalidCmd
    )
    assert.equal(resInvalidCmd.statusCode, 400)
    assert.equal(resInvalidCmd.headers['cache-control'], 'no-store')
    assert.equal(resInvalidCmd.body.error, 'Every body requires a numeric Horizons command.')

    globalThis.fetch = async () => {
      throw new Error('ENOTFOUND /var/internal/horizons-canary')
    }
    const resUpstreamFail = createMockResponse()
    await ephemerisHandler(
      {
        method: 'POST',
        body: { timestamp: '2026-01-01T00:00:00Z', bodies: [{ command: '499' }] },
      },
      resUpstreamFail
    )
    assert.equal(resUpstreamFail.statusCode, 502)
    assert.equal(resUpstreamFail.headers['cache-control'], 'no-store')
    assert.equal(String(resUpstreamFail.body.error).includes('horizons-canary'), false)
    assert.equal(resUpstreamFail.body.error, 'Ephemeris service is temporarily unavailable.')
    assert.equal(logged.join('\n').includes('horizons-canary'), true)
  } finally {
    globalThis.fetch = originalFetch
    console.error = originalConsoleError
  }
})

test('server/server.js sanitizes upstream AI failures and preserves 400/413 validation errors', async () => {
  // Start local mock upstream returning HTTP 500 with canary body
  const mockUpstream = createServer((req, res) => {
    res.writeHead(500, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ error: { message: 'UPSTREAM_INTERNAL_CANARY_cwe209_9f3a' } }))
  })
  await new Promise(resolve => mockUpstream.listen(0, '127.0.0.1', resolve))
  const mockPort = mockUpstream.address().port

  // Pick a free port for server/server.js
  const probe = createServer()
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve))
  const serverPort = probe.address().port
  await new Promise(resolve => probe.close(resolve))

  const serverStderr = []
  const child = spawn(process.execPath, ['server/server.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      SKY_PORT: String(serverPort),
      LM_STUDIO_URL: `http://127.0.0.1:${mockPort}/v1`,
      GEMINI_API_KEY: '',
      OPENROUTER_API_KEY: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  child.stderr.on('data', chunk => serverStderr.push(chunk.toString('utf8')))

  try {
    // Wait for server to start listening
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('server/server.js failed to start')), 5000)
      child.stdout.on('data', chunk => {
        if (chunk.toString('utf8').includes('listening on')) {
          clearTimeout(timeout)
          resolve()
        }
      })
      child.once('exit', code => {
        clearTimeout(timeout)
        reject(new Error(`server/server.js exited early with code ${code}`))
      })
    })

    // 1. POST /api/synthesize with failing upstream
    const synthRes = await fetch(`http://127.0.0.1:${serverPort}/api/synthesize`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        packet: { perspective: 'geocentric', synthesizedCourts: [], eclipticLattice: [] },
        bypassCache: true,
      }),
    })
    const synthJson = await synthRes.json()
    assert.equal(synthRes.status, 502)
    const serverErr = String(synthJson?.error || '')
    assert.equal(serverErr.includes('UPSTREAM_INTERNAL_CANARY_cwe209_9f3a'), false)
    assert.equal(serverErr.includes('lm-studio-local'), false)
    assert.equal(serverErr.includes('All Stage-2 AI engines failed'), false)
    assert.equal(serverErr, 'AI synthesis is temporarily unavailable.')

    // Verify server stderr logged the detailed upstream error
    assert.equal(serverStderr.join('').includes('UPSTREAM_INTERNAL_CANARY_cwe209_9f3a'), true)

    // 2. POST /api/ephemeris with invalid Horizons command -> 400
    const badCmdRes = await fetch(`http://127.0.0.1:${serverPort}/api/ephemeris`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        timestamp: '2026-01-01T00:00:00Z',
        bodies: [{ command: 'bad-cmd' }],
      }),
    })
    const badCmdJson = await badCmdRes.json()
    assert.equal(badCmdRes.status, 400)
    assert.equal(badCmdJson.error, 'Every body requires a numeric Horizons command.')

    // 3. POST /api/synthesize with oversized body -> 413
    const largeRes = await fetch(`http://127.0.0.1:${serverPort}/api/synthesize`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ packet: { pad: 'x'.repeat(260_000) } }),
    })
    const largeJson = await largeRes.json()
    assert.equal(largeRes.status, 413)
    assert.equal(largeJson.error, 'Request body is too large.')
  } finally {
    child.kill('SIGTERM')
    await new Promise(resolve => mockUpstream.close(resolve))
  }
})

test('vite.config.js middleware sanitizes upstream AI failures and enforces 413 body limit', async t => {
  let viteConfig
  try {
    ;({ default: viteConfig } = await import('../vite.config.js'))
  } catch (err) {
    if (err?.code === 'ERR_MODULE_NOT_FOUND') {
      t.skip('vite is not installed in this environment')
      return
    }
    throw err
  }
  const plugin = viteConfig.plugins.find(p => p && p.name === 'codex-hybrid-api')
  assert.ok(plugin, 'codex-hybrid-api plugin should exist in vite.config.js')

  let middleware
  plugin.configureServer({
    middlewares: {
      use(fn) {
        middleware = fn
      },
    },
  })
  assert.equal(typeof middleware, 'function')

  const originalFetch = globalThis.fetch
  const originalVercel = process.env.VERCEL
  const originalConsoleError = console.error
  const logged = []
  delete process.env.VERCEL
  console.error = (...args) => logged.push(args.map(String).join(' '))
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ error: { message: 'UPSTREAM_INTERNAL_CANARY_cwe209_9f3a' } }),
      { status: 500, headers: { 'content-type': 'application/json' } }
    )

  try {
    // 1. Upstream failure
    const req = Readable.from([
      Buffer.from(JSON.stringify({ packet: { perspective: 'geocentric' }, bypassCache: true })),
    ])
    req.url = '/api/synthesize'
    req.method = 'POST'

    let statusCode
    let headers
    let rawBody
    const res = {
      writeHead(status, hdrs) {
        statusCode = status
        headers = hdrs
      },
      end(body) {
        rawBody = body
      },
    }

    await middleware(req, res, () => {})
    const parsed = JSON.parse(rawBody)
    assert.equal(statusCode, 502)
    assert.equal(headers['Cache-Control'], 'no-store')
    assert.equal(parsed.ok, false)
    assert.equal(String(parsed.error).includes('UPSTREAM_INTERNAL_CANARY_cwe209_9f3a'), false)
    assert.equal(String(parsed.error).includes('lm-studio-local'), false)
    assert.equal(parsed.error, 'AI synthesis is temporarily unavailable.')
    assert.equal(logged.join('\n').includes('UPSTREAM_INTERNAL_CANARY_cwe209_9f3a'), true)

    // 2. Oversized body -> 413
    const largeReq = Readable.from([Buffer.from('x'.repeat(260_000))])
    largeReq.url = '/api/synthesize'
    largeReq.method = 'POST'
    await middleware(largeReq, res, () => {})
    const largeParsed = JSON.parse(rawBody)
    assert.equal(statusCode, 413)
    assert.equal(largeParsed.error, 'Request body is too large.')
  } finally {
    globalThis.fetch = originalFetch
    console.error = originalConsoleError
    if (originalVercel === undefined) delete process.env.VERCEL
    else process.env.VERCEL = originalVercel
  }
})
