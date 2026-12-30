import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import {
  MAX_BODY_BYTES,
  createSynthesizeMiddleware,
  isAllowedFetchSite,
  isAllowedLocalOrigin,
  isJsonContentType,
  readJsonBody,
  validateLocalPostRequest,
} from '../server/local-request-guard.js'

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject)
      resolve(server.address().port)
    })
  })
}

function closeServer(server) {
  return new Promise(resolve => server.close(() => resolve()))
}

async function getFreePort() {
  const probe = createServer()
  const port = await listen(probe)
  await closeServer(probe)
  return port
}

async function waitForHealth(port, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`)
      if (res.ok) return
    } catch {
      // retry until server is listening
    }
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  throw new Error(`Timed out waiting for server on port ${port}`)
}

test('isAllowedLocalOrigin permits only exact http loopback origins', () => {
  assert.equal(isAllowedLocalOrigin('http://localhost:5173'), true)
  assert.equal(isAllowedLocalOrigin('http://127.0.0.1:8787'), true)
  assert.equal(isAllowedLocalOrigin('http://localhost'), true)
  assert.equal(isAllowedLocalOrigin('http://127.0.0.1'), true)

  assert.equal(isAllowedLocalOrigin('https://untrusted.example'), false)
  assert.equal(isAllowedLocalOrigin('https://localhost:5173'), false)
  assert.equal(isAllowedLocalOrigin('http://localhost.evil.com'), false)
  assert.equal(isAllowedLocalOrigin('http://127.0.0.1.evil.com'), false)
  assert.equal(isAllowedLocalOrigin('http://evil-localhost:5173'), false)
  assert.equal(isAllowedLocalOrigin('http://user@localhost:5173'), false)
  assert.equal(isAllowedLocalOrigin('http://localhost:5173/path'), false)
  assert.equal(isAllowedLocalOrigin('http://localhost:5173/'), false)
  assert.equal(isAllowedLocalOrigin('null'), false)
  assert.equal(isAllowedLocalOrigin(''), false)
  assert.equal(isAllowedLocalOrigin(null), false)
})

test('isAllowedFetchSite permits only same-origin and none', () => {
  assert.equal(isAllowedFetchSite('same-origin'), true)
  assert.equal(isAllowedFetchSite('none'), true)
  assert.equal(isAllowedFetchSite('Same-Origin'), true)
  assert.equal(isAllowedFetchSite('cross-site'), false)
  assert.equal(isAllowedFetchSite('same-site'), false)
  assert.equal(isAllowedFetchSite(''), false)
})

test('isJsonContentType requires application/json media type', () => {
  assert.equal(isJsonContentType('application/json'), true)
  assert.equal(isJsonContentType('application/json; charset=utf-8'), true)
  assert.equal(isJsonContentType('APPLICATION/JSON; charset=UTF-8'), true)
  assert.equal(isJsonContentType('text/plain'), false)
  assert.equal(isJsonContentType('text/plain; charset=utf-8'), false)
  assert.equal(isJsonContentType('application/x-www-form-urlencoded'), false)
  assert.equal(isJsonContentType(''), false)
  assert.equal(isJsonContentType(undefined), false)
})

test('validateLocalPostRequest allows same-origin and CLI JSON requests and rejects CSRF/non-JSON', () => {
  assert.deepEqual(
    validateLocalPostRequest({
      headers: {
        origin: 'http://localhost:5173',
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/json; charset=utf-8',
      },
    }),
    { ok: true },
  )

  assert.deepEqual(
    validateLocalPostRequest({
      headers: { 'content-type': 'application/json' },
    }),
    { ok: true },
  )

  const crossSite = validateLocalPostRequest({
    headers: {
      'sec-fetch-site': 'cross-site',
      'content-type': 'application/json',
    },
  })
  assert.equal(crossSite.ok, false)
  assert.equal(crossSite.status, 403)

  const badOrigin = validateLocalPostRequest({
    headers: {
      origin: 'https://untrusted.example',
      'content-type': 'application/json',
    },
  })
  assert.equal(badOrigin.ok, false)
  assert.equal(badOrigin.status, 403)

  const badContentType = validateLocalPostRequest({
    headers: {
      origin: 'http://127.0.0.1:5173',
      'sec-fetch-site': 'same-origin',
      'content-type': 'text/plain',
    },
  })
  assert.equal(badContentType.ok, false)
  assert.equal(badContentType.status, 415)
})

test('readJsonBody enforces the 250,000-byte limit and rejects invalid JSON', async () => {
  const validStream = Readable.from([Buffer.from(JSON.stringify({ ok: true }))])
  validStream.headers = {}
  assert.deepEqual(await readJsonBody(validStream), { ok: true })

  const oversizedStream = Readable.from([Buffer.alloc(MAX_BODY_BYTES + 1, 'a')])
  oversizedStream.headers = {}
  await assert.rejects(
    () => readJsonBody(oversizedStream),
    err => err.status === 413,
  )

  const invalidJsonStream = Readable.from([Buffer.from('{not valid json')])
  invalidJsonStream.headers = {}
  await assert.rejects(
    () => readJsonBody(invalidJsonStream),
    err => err.status === 400,
  )
})

test('createSynthesizeMiddleware blocks cross-origin, text/plain, and oversized payloads before invoking alchemist', async t => {
  let alchemistCalls = 0
  const middleware = createSynthesizeMiddleware(async args => {
    alchemistCalls += 1
    return { ok: true, stage: 2, provider: 'mock', echo: args.preferredEngine }
  })

  const server = createServer((req, res) => {
    middleware(req, res, () => {
      res.writeHead(404)
      res.end('not found')
    })
  })
  const port = await listen(server)
  t.after(() => closeServer(server))

  const url = `http://127.0.0.1:${port}/api/synthesize`
  const payload = JSON.stringify({
    packet: { perspective: 'geocentric', synthesizedCourts: [], eclipticLattice: [] },
    preferredEngine: 'lmstudio',
    bypassCache: true,
  })

  const csrfRes = await fetch(url, {
    method: 'POST',
    headers: {
      Origin: 'https://untrusted.example',
      'Sec-Fetch-Site': 'cross-site',
      'Content-Type': 'text/plain',
    },
    body: payload,
  })
  assert.ok(csrfRes.status === 403 || csrfRes.status === 415)
  assert.equal(alchemistCalls, 0)

  const badOriginRes = await fetch(url, {
    method: 'POST',
    headers: {
      Origin: 'https://untrusted.example',
      'Content-Type': 'application/json',
    },
    body: payload,
  })
  assert.equal(badOriginRes.status, 403)
  assert.equal(alchemistCalls, 0)

  const badFetchSiteRes = await fetch(url, {
    method: 'POST',
    headers: {
      'Sec-Fetch-Site': 'cross-site',
      'Content-Type': 'application/json',
    },
    body: payload,
  })
  assert.equal(badFetchSiteRes.status, 403)
  assert.equal(alchemistCalls, 0)

  const textPlainRes = await fetch(url, {
    method: 'POST',
    headers: {
      Origin: `http://127.0.0.1:${port}`,
      'Sec-Fetch-Site': 'same-origin',
      'Content-Type': 'text/plain',
    },
    body: payload,
  })
  assert.equal(textPlainRes.status, 415)
  assert.equal(alchemistCalls, 0)

  const oversizedRes = await fetch(url, {
    method: 'POST',
    headers: {
      Origin: `http://127.0.0.1:${port}`,
      'Sec-Fetch-Site': 'same-origin',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ pad: 'x'.repeat(MAX_BODY_BYTES + 100) }),
  })
  assert.equal(oversizedRes.status, 413)
  assert.equal(alchemistCalls, 0)

  const sameOriginRes = await fetch(url, {
    method: 'POST',
    headers: {
      Origin: `http://127.0.0.1:${port}`,
      'Sec-Fetch-Site': 'same-origin',
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: payload,
  })
  assert.equal(sameOriginRes.status, 200)
  const sameOriginData = await sameOriginRes.json()
  assert.equal(sameOriginData.ok, true)
  assert.equal(alchemistCalls, 1)

  const cliRes = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
  })
  assert.equal(cliRes.status, 200)
  assert.equal(alchemistCalls, 2)
})

test('server/server.js enforces origin, fetch-site, and JSON content-type on /api/synthesize and /api/ephemeris', async t => {
  let mockLlmHits = 0
  const mockLlm = createServer((req, res) => {
    mockLlmHits += 1
    req.resume()
    req.on('end', () => {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(
        JSON.stringify({
          model: 'mock-local',
          choices: [
            {
              message: {
                content: JSON.stringify({
                  richFinalSentence: 'Mock synthesis.',
                  alchemicalCrucible: 'Mock crucible.',
                  starlineSeedVow: 'I am a carrier of test.',
                  courts: [],
                  lattice: [],
                  tightConjunctions: [],
                  workingConjunctions: [],
                  dualMirrorBridge: 'Mock bridge.',
                  followUpThreads: [],
                }),
              },
            },
          ],
        }),
      )
    })
  })
  const mockPort = await listen(mockLlm)
  t.after(() => closeServer(mockLlm))

  const skyPort = await getFreePort()
  const serverEntry = fileURLToPath(new URL('../server/server.js', import.meta.url))
  const child = spawn(process.execPath, [serverEntry], {
    env: {
      ...process.env,
      SKY_PORT: String(skyPort),
      LM_STUDIO_URL: `http://127.0.0.1:${mockPort}/v1`,
      GEMINI_API_KEY: '',
      OPENROUTER_API_KEY: '',
    },
    stdio: 'ignore',
  })
  t.after(() => {
    if (!child.killed) child.kill('SIGTERM')
  })

  await waitForHealth(skyPort)

  const synthUrl = `http://127.0.0.1:${skyPort}/api/synthesize`
  const ephemUrl = `http://127.0.0.1:${skyPort}/api/ephemeris`
  const synthPayload = JSON.stringify({
    packet: { perspective: 'geocentric', synthesizedCourts: [], eclipticLattice: [] },
    preferredEngine: 'lmstudio',
    bypassCache: true,
  })
  const ephemPayload = JSON.stringify({
    timestamp: '2026-01-01T00:00:00Z',
    bodies: [{ command: '10' }],
  })

  // Cross-origin & text/plain rejected on /api/synthesize with 0 LLM hits
  const synthBadOrigin = await fetch(synthUrl, {
    method: 'POST',
    headers: { Origin: 'https://untrusted.example', 'Content-Type': 'application/json' },
    body: synthPayload,
  })
  assert.equal(synthBadOrigin.status, 403)

  const synthCrossSite = await fetch(synthUrl, {
    method: 'POST',
    headers: { 'Sec-Fetch-Site': 'cross-site', 'Content-Type': 'application/json' },
    body: synthPayload,
  })
  assert.equal(synthCrossSite.status, 403)

  const synthTextPlain = await fetch(synthUrl, {
    method: 'POST',
    headers: { Origin: `http://127.0.0.1:${skyPort}`, 'Content-Type': 'text/plain' },
    body: synthPayload,
  })
  assert.equal(synthTextPlain.status, 415)

  const synthCsrf = await fetch(synthUrl, {
    method: 'POST',
    headers: {
      Origin: 'https://untrusted.example',
      'Sec-Fetch-Site': 'cross-site',
      'Content-Type': 'text/plain',
    },
    body: synthPayload,
  })
  assert.ok(synthCsrf.status === 403 || synthCsrf.status === 415)
  assert.equal(mockLlmHits, 0)

  // Cross-origin & text/plain rejected on /api/ephemeris
  const ephemBadOrigin = await fetch(ephemUrl, {
    method: 'POST',
    headers: { Origin: 'https://untrusted.example', 'Content-Type': 'application/json' },
    body: ephemPayload,
  })
  assert.equal(ephemBadOrigin.status, 403)

  const ephemCrossSite = await fetch(ephemUrl, {
    method: 'POST',
    headers: { 'Sec-Fetch-Site': 'cross-site', 'Content-Type': 'application/json' },
    body: ephemPayload,
  })
  assert.equal(ephemCrossSite.status, 403)

  const ephemTextPlain = await fetch(ephemUrl, {
    method: 'POST',
    headers: { Origin: `http://127.0.0.1:${skyPort}`, 'Content-Type': 'text/plain' },
    body: ephemPayload,
  })
  assert.equal(ephemTextPlain.status, 415)

  // Same-origin JSON succeeds on /api/synthesize
  const synthOk = await fetch(synthUrl, {
    method: 'POST',
    headers: {
      Origin: 'http://localhost:5173',
      'Sec-Fetch-Site': 'same-origin',
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: synthPayload,
  })
  assert.equal(synthOk.status, 200)
  const synthData = await synthOk.json()
  assert.equal(synthData.ok, true)
  assert.equal(mockLlmHits, 1)

  // CLI JSON without Origin/Sec-Fetch-Site succeeds on /api/synthesize
  const synthCli = await fetch(synthUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: synthPayload,
  })
  assert.equal(synthCli.status, 200)
  assert.equal(mockLlmHits, 2)
})
