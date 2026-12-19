import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createStage2RequestRunner,
  formatStage2Error,
  getFriendlyStage2Error,
  parseStage2Response,
} from '../src/stage2-client.js'

function mockResponse({ ok = true, status = 200, contentType = 'application/json; charset=utf-8', body = { ok: true } } = {}) {
  return {
    ok,
    status,
    headers: {
      get(name) {
        return name.toLowerCase() === 'content-type' ? contentType : null
      },
    },
    async json() {
      if (typeof body === 'string') {
        return JSON.parse(body)
      }
      return body
    },
  }
}

test('overlapping Stage-2 requests abort the first request and ignore its late response or error', async () => {
  const calls = []
  let resolveSecond = null

  const fetchImpl = (url, options) => {
    const entry = { url, signal: options.signal, aborted: false }
    calls.push(entry)
    options.signal.addEventListener('abort', () => {
      entry.aborted = true
    })

    if (calls.length === 1) {
      return new Promise((resolve) => {
        // Deliberately resolves late after being aborted to verify stale guard
        setTimeout(() => {
          resolve(mockResponse({ ok: true, status: 200, body: { ok: true, id: 'stale-first' } }))
        }, 35)
      })
    }

    return new Promise((resolve) => {
      resolveSecond = () => resolve(mockResponse({ ok: true, status: 200, body: { ok: true, id: 'fresh-second' } }))
    })
  }

  const runner = createStage2RequestRunner({ fetchImpl, timeoutMs: 2000 })
  const successes = []
  const errors = []
  let settles = 0

  const firstPromise = runner.run({
    chartKey: 'chart-1',
    packet: { seed: 1 },
    onSuccess: (val) => successes.push(val),
    onError: (msg) => errors.push(msg),
    onSettle: () => { settles += 1 },
  })

  const secondPromise = runner.run({
    chartKey: 'chart-1',
    packet: { seed: 2 },
    onSuccess: (val) => successes.push(val),
    onError: (msg) => errors.push(msg),
    onSettle: () => { settles += 1 },
  })

  assert.equal(calls.length, 2)
  assert.equal(calls[0].aborted, true, 'first request should be aborted immediately when second starts')
  assert.equal(calls[1].aborted, false, 'second request should remain active')

  resolveSecond()
  const [firstResult, secondResult] = await Promise.all([firstPromise, secondPromise])

  assert.equal(firstResult, null)
  assert.deepEqual(secondResult, { ok: true, id: 'fresh-second' })
  assert.equal(errors.length, 0)
  assert.equal(settles, 1, 'only the active request should settle loading state')
  assert.deepEqual(successes, [{ chartKey: 'chart-1', response: { ok: true, id: 'fresh-second' } }])
})

test('non-JSON HTTP 502 and 504 responses do not throw SyntaxError and produce clean user-facing messages', async () => {
  const html502 = mockResponse({
    ok: false,
    status: 502,
    contentType: 'text/html; charset=utf-8',
    body: '<!DOCTYPE html><html><body><h1>502 Bad Gateway</h1></body></html>',
  })
  const parsed502 = await parseStage2Response(html502)
  assert.equal(parsed502.ok, false)
  assert.match(parsed502.errorMessage, /gateway/i)
  assert.doesNotMatch(parsed502.errorMessage, /<html|SyntaxError|Unexpected token/i)

  const html504 = mockResponse({
    ok: false,
    status: 504,
    contentType: 'text/html',
    body: '<html>Gateway Time-out</html>',
  })
  const parsed504 = await parseStage2Response(html504)
  assert.equal(parsed504.ok, false)
  assert.match(parsed504.errorMessage, /gateway/i)
  assert.doesNotMatch(parsed504.errorMessage, /<html|SyntaxError/i)

  const okHtml = mockResponse({
    ok: true,
    status: 200,
    contentType: 'text/html',
    body: '<html>unexpected proxy page</html>',
  })
  const parsedOkHtml = await parseStage2Response(okHtml)
  assert.equal(parsedOkHtml.ok, false)
  assert.match(parsedOkHtml.errorMessage, /unexpected response/i)
})

test('hung Stage-2 request times out on the client, clears loading state, and reports a timeout message', async () => {
  const fetchImpl = (_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => {
      const err = new Error('The operation was aborted.')
      err.name = 'AbortError'
      reject(err)
    })
  })

  const runner = createStage2RequestRunner({ fetchImpl, timeoutMs: 25 })
  let loading = false
  let errorMsg = null

  const result = await runner.run({
    chartKey: 'chart-timeout',
    packet: { seed: 1 },
    onStart: () => { loading = true },
    onError: (msg) => { errorMsg = msg },
    onSettle: () => { loading = false },
  })

  assert.equal(result, null)
  assert.equal(loading, false, 'loading flag should clear after client timeout')
  assert.ok(errorMsg, 'timeout should produce a user-facing error message')
  assert.match(errorMsg, /timed out/i)
})

test('switching active chartKey cancels in-flight request and ignores stale response', async () => {
  let resolveFetch = null
  let aborted = false
  const fetchImpl = (_url, options) => {
    options.signal.addEventListener('abort', () => { aborted = true })
    return new Promise((resolve) => {
      resolveFetch = () => resolve(mockResponse({ ok: true, status: 200, body: { ok: true, stale: true } }))
    })
  }

  const runner = createStage2RequestRunner({ fetchImpl, timeoutMs: 2000 })
  const successes = []
  const errors = []

  const pending = runner.run({
    chartKey: 'chart-A',
    packet: {},
    onSuccess: (val) => successes.push(val),
    onError: (msg) => errors.push(msg),
  })

  runner.setActiveChartKey('chart-B')
  assert.equal(aborted, true)

  resolveFetch()
  const result = await pending
  assert.equal(result, null)
  assert.equal(successes.length, 0)
  assert.equal(errors.length, 0)
})

test('error formatter and UI sanitizer never leak raw HTML, stack traces, or truncated JSON', () => {
  assert.match(formatStage2Error({ status: 503 }), /unavailable/i)
  assert.match(formatStage2Error({ status: 429 }), /limit/i)
  assert.match(formatStage2Error({ status: 502 }), /gateway/i)

  const fromHtml = getFriendlyStage2Error('<!DOCTYPE html><html><body>502 Bad Gateway</body></html>')
  assert.doesNotMatch(fromHtml, /<html|DOCTYPE/i)

  const fromSyntax = getFriendlyStage2Error('Unexpected token < in JSON at position 0')
  assert.match(fromSyntax, /unexpected response/i)
  assert.doesNotMatch(fromSyntax, /Unexpected token/i)

  const fromStack = getFriendlyStage2Error('Error: ECONNREFUSED\n    at TCPConnectWrap.afterConnect (net.js:1141:16)')
  assert.doesNotMatch(fromStack, /ECONNREFUSED|afterConnect|net\.js/i)
})
