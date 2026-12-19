import test from 'node:test'
import assert from 'node:assert/strict'
import handler, { allowedOrigin } from '../api/synthesize.js'

let ipCounter = 1

function createMockResponse() {
  const headers = {}
  const res = {
    statusCode: null,
    body: null,
    headers,
    setHeader(name, value) {
      headers[String(name).toLowerCase()] = value
    },
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
  }
  return res
}

function createRequest(headers, body = { packet: { test: 'inert' } }) {
  return {
    method: 'POST',
    headers: {
      'x-forwarded-for': `198.51.100.${ipCounter++}`,
      ...headers,
    },
    body,
  }
}

async function withEnv(overrides, fn) {
  const keys = Object.keys(overrides)
  const previous = {}
  for (const key of keys) {
    previous[key] = process.env[key]
    if (overrides[key] === undefined) delete process.env[key]
    else process.env[key] = overrides[key]
  }
  try {
    return await fn()
  } finally {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key]
      else process.env[key] = previous[key]
    }
  }
}

test('rejects POST /api/synthesize when Origin header is missing', async () => {
  await withEnv({ ALLOWED_ORIGINS: undefined, GEMINI_API_KEY: undefined, OPENROUTER_API_KEY: undefined }, async () => {
    const req = createRequest({ host: 'codex.example' })
    const res = createMockResponse()
    await handler(req, res)
    assert.equal(res.statusCode, 403)
    assert.equal(res.body?.ok, false)
  })
})

test('rejects cross-origin request even when x-forwarded-host is spoofed to match Origin', async () => {
  await withEnv({ ALLOWED_ORIGINS: undefined, GEMINI_API_KEY: undefined, OPENROUTER_API_KEY: undefined }, async () => {
    const req = createRequest({
      host: 'codex.example',
      origin: 'https://untrusted.example',
      'x-forwarded-host': 'untrusted.example',
    })
    const res = createMockResponse()
    await handler(req, res)
    assert.equal(res.statusCode, 403)
    assert.equal(res.body?.ok, false)
  })
})

test('rejects HTTP scheme downgrade for non-localhost host even with x-forwarded-proto: https', async () => {
  await withEnv({ ALLOWED_ORIGINS: undefined, GEMINI_API_KEY: undefined, OPENROUTER_API_KEY: undefined }, async () => {
    const req = createRequest({
      host: 'codex.example',
      origin: 'http://codex.example',
      'x-forwarded-proto': 'https',
    })
    const res = createMockResponse()
    await handler(req, res)
    assert.equal(res.statusCode, 403)
    assert.equal(res.body?.ok, false)
  })
})

test('allows same-origin HTTPS request to pass origin check', async () => {
  await withEnv({ ALLOWED_ORIGINS: undefined, GEMINI_API_KEY: undefined, OPENROUTER_API_KEY: undefined }, async () => {
    const req = createRequest({
      host: 'codex.example',
      origin: 'https://codex.example',
    })
    const res = createMockResponse()
    await handler(req, res)
    assert.equal(res.statusCode, 503)
    assert.equal(res.body?.ok, false)
  })
})

test('allows HTTP on localhost and 127.0.0.1 when matching host and port', async () => {
  await withEnv({ ALLOWED_ORIGINS: undefined, GEMINI_API_KEY: undefined, OPENROUTER_API_KEY: undefined }, async () => {
    for (const host of ['localhost:5173', '127.0.0.1:3000']) {
      const req = createRequest({
        host,
        origin: `http://${host}`,
      })
      const res = createMockResponse()
      await handler(req, res)
      assert.equal(res.statusCode, 503, `expected ${host} to pass origin check`)
    }
  })
})

test('rejects localhost port mismatch and spoofed localhost suffix over HTTP', async () => {
  await withEnv({ ALLOWED_ORIGINS: undefined }, async () => {
    assert.equal(allowedOrigin({ headers: { host: 'localhost:5173', origin: 'http://localhost:3000' } }), false)
    assert.equal(allowedOrigin({ headers: { host: 'localhost.evil.example', origin: 'http://localhost.evil.example' } }), false)
    assert.equal(allowedOrigin({ headers: { host: '127.0.0.1.evil.example', origin: 'http://127.0.0.1.evil.example' } }), false)
  })
})

test('rejects malformed, opaque, and non-HTTP(S) Origin headers', async () => {
  await withEnv({ ALLOWED_ORIGINS: undefined }, async () => {
    for (const origin of ['null', '', '   ', 'not-a-url', 'javascript:alert(1)', 'https://codex.example/path', 'https://user@codex.example']) {
      assert.equal(allowedOrigin({ headers: { host: 'codex.example', origin } }), false, `expected ${JSON.stringify(origin)} to be rejected`)
    }
  })
})

test('enforces ALLOWED_ORIGINS allowlist when configured and fails closed on invalid allowlist', async () => {
  await withEnv({
    ALLOWED_ORIGINS: 'https://codex.example, https://preview.codex.example',
    GEMINI_API_KEY: undefined,
    OPENROUTER_API_KEY: undefined,
  }, async () => {
    const allowedReq = createRequest({
      host: 'internal-edge.vercel.app',
      origin: 'https://preview.codex.example',
    })
    const allowedRes = createMockResponse()
    await handler(allowedReq, allowedRes)
    assert.equal(allowedRes.statusCode, 503)

    const wrongSchemeReq = createRequest({
      host: 'codex.example',
      origin: 'http://codex.example',
    })
    const wrongSchemeRes = createMockResponse()
    await handler(wrongSchemeReq, wrongSchemeRes)
    assert.equal(wrongSchemeRes.statusCode, 403)

    const unlistedReq = createRequest({
      host: 'internal-edge.vercel.app',
      origin: 'https://internal-edge.vercel.app',
    })
    const unlistedRes = createMockResponse()
    await handler(unlistedReq, unlistedRes)
    assert.equal(unlistedRes.statusCode, 403)
  })

  await withEnv({
    ALLOWED_ORIGINS: 'not-a-valid-origin',
    GEMINI_API_KEY: undefined,
    OPENROUTER_API_KEY: undefined,
  }, async () => {
    const req = createRequest({
      host: 'codex.example',
      origin: 'https://codex.example',
    })
    const res = createMockResponse()
    await handler(req, res)
    assert.equal(res.statusCode, 403)
  })
})
