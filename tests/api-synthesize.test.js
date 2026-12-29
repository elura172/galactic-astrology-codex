import test from 'node:test'
import assert from 'node:assert/strict'
import { rm } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

// Run in Vercel mode so ai-alchemist writes opportunistic cache files to
// /tmp/codex-synthesis-cache/ instead of touching the repo's .cache/ directory.
const originalVercel = process.env.VERCEL
process.env.VERCEL = '1'
const { default: handler } = await import('../api/synthesize.js')

test.after(() => {
  if (originalVercel === undefined) delete process.env.VERCEL
  else process.env.VERCEL = originalVercel
})

function createResponse() {
  const headers = new Map()
  const res = {
    statusCode: 200,
    headers,
    body: undefined,
    setHeader(name, value) {
      headers.set(name.toLowerCase(), value)
      return res
    },
    status(code) {
      res.statusCode = code
      return res
    },
    json(payload) {
      res.body = payload
      return res
    },
  }
  return res
}

function cachePathFor(packet, preferredEngine = 'auto', paidMode = false) {
  const fingerprintPayload = JSON.stringify({
    engine: preferredEngine,
    paidMode,
    perspective: packet.perspective,
    courts: (packet.synthesizedCourts || []).map(c => [
      c.planetName,
      c.courtiers.map(m => `${m.name}:${m.orbLabel}`),
    ]),
    lattice: (packet.eclipticLattice || []).map(g => [
      g.family,
      g.aspects.map(a => `${a.pairTitle}:${a.orbLabel}`),
    ]),
  })
  const hash = createHash('sha256').update(fingerprintPayload).digest('hex').slice(0, 20)
  return join('/tmp/codex-synthesis-cache', `stage2_${hash}.json`)
}

function saveProviderEnv() {
  return {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
  }
}

function restoreProviderEnv(saved) {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}

test('returns unlocked false on GET without DB and rejects unsupported methods with 405', async () => {
  const getRes = createResponse()
  await handler({ method: 'GET', headers: {} }, getRes)
  assert.equal(getRes.statusCode, 200)
  assert.deepEqual(getRes.body, { ok: true, reading: null, unlocked: false })
  assert.equal(getRes.headers.get('content-type'), 'application/json; charset=utf-8')
  assert.equal(getRes.headers.get('cache-control'), 'no-store')

  const putRes = createResponse()
  await handler({ method: 'PUT', headers: {} }, putRes)
  assert.equal(putRes.statusCode, 405)
  assert.deepEqual(putRes.body, { ok: false, error: 'Method not allowed.' })
  assert.equal(putRes.headers.get('content-type'), 'application/json; charset=utf-8')
  assert.equal(putRes.headers.get('cache-control'), 'no-store')
})

test('enforces same-origin validation with 403', async () => {
  const crossOriginRes = createResponse()
  await handler({
    method: 'POST',
    headers: {
      origin: 'https://evil.example',
      host: 'codex.example',
      'x-forwarded-for': '198.51.100.20',
    },
    body: { packet: {} },
  }, crossOriginRes)
  assert.equal(crossOriginRes.statusCode, 403)
  assert.deepEqual(crossOriginRes.body, { ok: false, error: 'Cross-origin synthesis requests are not allowed.' })

  const malformedOriginRes = createResponse()
  await handler({
    method: 'POST',
    headers: {
      origin: 'not a valid url',
      host: 'codex.example',
      'x-forwarded-for': '198.51.100.20',
    },
    body: { packet: {} },
  }, malformedOriginRes)
  assert.equal(malformedOriginRes.statusCode, 403)

  // Same-origin via x-forwarded-host passes origin check (and reaches body validation).
  const sameOriginRes = createResponse()
  await handler({
    method: 'POST',
    headers: {
      origin: 'https://codex.example',
      'x-forwarded-host': 'codex.example, internal.proxy',
      'x-forwarded-for': '198.51.100.21',
    },
    body: '{bad-json',
  }, sameOriginRes)
  assert.equal(sameOriginRes.statusCode, 400)
})

test('rejects malformed JSON, non-object bodies, invalid packet shapes, and >250_000-byte payloads', async () => {
  const malformedRes = createResponse()
  await handler({
    method: 'POST',
    headers: { 'x-forwarded-for': '198.51.100.22' },
    body: '{broken',
  }, malformedRes)
  assert.equal(malformedRes.statusCode, 400)
  assert.deepEqual(malformedRes.body, { ok: false, error: 'A JSON synthesis packet is required.' })

  const arrayBodyRes = createResponse()
  await handler({
    method: 'POST',
    headers: { 'x-forwarded-for': '198.51.100.22' },
    body: [],
  }, arrayBodyRes)
  assert.equal(arrayBodyRes.statusCode, 400)

  const invalidPacketRes = createResponse()
  await handler({
    method: 'POST',
    headers: { 'x-forwarded-for': '198.51.100.22' },
    body: { packet: ['not', 'an', 'object'] },
  }, invalidPacketRes)
  assert.equal(invalidPacketRes.statusCode, 400)
  assert.deepEqual(invalidPacketRes.body, { ok: false, error: 'A valid synthesis packet is required.' })

  const oversizedRes = createResponse()
  await handler({
    method: 'POST',
    headers: { 'x-forwarded-for': '198.51.100.22' },
    body: { packet: { padding: 'x'.repeat(250_001) } },
  }, oversizedRes)
  assert.equal(oversizedRes.statusCode, 413)
  assert.deepEqual(oversizedRes.body, { ok: false, error: 'The synthesis packet is too large.' })
})

test('returns 503 when neither GEMINI_API_KEY nor OPENROUTER_API_KEY is configured', async () => {
  const saved = saveProviderEnv()
  delete process.env.GEMINI_API_KEY
  delete process.env.OPENROUTER_API_KEY

  try {
    const res = createResponse()
    await handler({
      method: 'POST',
      headers: { 'x-forwarded-for': '198.51.100.23' },
      body: { packet: { perspective: 'heliocentric' } },
    }, res)
    assert.equal(res.statusCode, 503)
    assert.deepEqual(res.body, { ok: false, error: 'AI synthesis is not configured for this deployment.' })
  } finally {
    restoreProviderEnv(saved)
  }
})

test('delegates valid synthesis packets to runStage2Alchemist and returns 200 JSON', async () => {
  const saved = saveProviderEnv()
  const realFetch = globalThis.fetch
  const packet = {
    perspective: 'synthesize-api-happy-path',
    braidLineageName: 'Sirius',
    echoLineageName: 'Lyra',
    synthesizedCourts: [],
    eclipticLattice: [],
  }
  const expectedCacheFile = cachePathFor(packet, 'openrouter')

  delete process.env.GEMINI_API_KEY
  process.env.OPENROUTER_API_KEY = 'test-openrouter-key'

  globalThis.fetch = async (url) => {
    assert.equal(url, 'https://openrouter.ai/api/v1/chat/completions')
    return {
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              richFinalSentence: 'A crystalline synthesis.',
              alchemicalCrucible: 'Courts align in harmony.',
              starlineSeedVow: 'I am a carrier of clarity.',
              courts: [],
              lattice: [],
            }),
          },
        }],
      }),
    }
  }

  try {
    const res = createResponse()
    await handler({
      method: 'POST',
      headers: {
        origin: 'https://codex.example',
        host: 'codex.example',
        'x-forwarded-for': '198.51.100.24',
      },
      body: JSON.stringify({
        packet,
        preferredEngine: 'openrouter',
        bypassCache: true,
      }),
    }, res)

    assert.equal(res.statusCode, 200)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.equal(res.body.ok, true)
    assert.equal(res.body.stage, 2)
    assert.equal(res.body.provider, 'openrouter')
    assert.equal(res.body.synthesis.richFinalSentence, 'A crystalline synthesis.')
  } finally {
    globalThis.fetch = realFetch
    restoreProviderEnv(saved)
    await rm(expectedCacheFile, { force: true })
  }
})

test('forwards provider failures as 502', async () => {
  const saved = saveProviderEnv()
  const realFetch = globalThis.fetch

  delete process.env.GEMINI_API_KEY
  process.env.OPENROUTER_API_KEY = 'test-openrouter-key'
  globalThis.fetch = async () => ({
    ok: false,
    status: 500,
    text: async () => 'upstream exploded',
  })

  try {
    const res = createResponse()
    await handler({
      method: 'POST',
      headers: { 'x-forwarded-for': '198.51.100.25' },
      body: {
        packet: { perspective: 'synthesize-api-502-path' },
        bypassCache: true,
      },
    }, res)

    assert.equal(res.statusCode, 502)
    assert.equal(res.body.ok, false)
    assert.match(res.body.error, /All Stage-2 AI engines failed/)
    assert.match(res.body.error, /openrouter/)
  } finally {
    globalThis.fetch = realFetch
    restoreProviderEnv(saved)
  }
})

test('enforces per-IP rate limiting with 429 and retry-after header', async () => {
  const saved = saveProviderEnv()
  delete process.env.GEMINI_API_KEY
  delete process.env.OPENROUTER_API_KEY

  try {
    const ip = '198.51.100.77'
    for (let i = 0; i < 10; i += 1) {
      const res = createResponse()
      await handler({
        method: 'POST',
        headers: { 'x-forwarded-for': ip },
        body: { packet: { perspective: 'rate-limit-check' } },
      }, res)
      assert.equal(res.statusCode, 503, `request ${i + 1} should pass rate limit`)
    }

    const limitedRes = createResponse()
    await handler({
      method: 'POST',
      headers: { 'x-forwarded-for': ip },
      body: { packet: { perspective: 'rate-limit-check' } },
    }, limitedRes)

    assert.equal(limitedRes.statusCode, 429)
    assert.deepEqual(limitedRes.body, { ok: false, error: 'Synthesis limit reached. Try again later.' })
    assert.equal(limitedRes.headers.get('retry-after'), '600')
  } finally {
    restoreProviderEnv(saved)
  }
})
