import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const configFile = fileURLToPath(new URL('../vite.config.js', import.meta.url))

async function startViteServer() {
  const server = await createServer({
    configFile,
    logLevel: 'silent',
    server: {
      host: '127.0.0.1',
      port: 0,
      strictPort: false,
    },
  })
  await server.listen()
  const address = server.httpServer.address()
  return {
    server,
    port: address.port,
    baseUrl: `http://127.0.0.1:${address.port}`,
  }
}

function sendChunkedPost(port, path, chunks) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Transfer-Encoding': 'chunked',
      },
    }, res => {
      const bodyChunks = []
      res.on('data', chunk => bodyChunks.push(chunk))
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          body: JSON.parse(Buffer.concat(bodyChunks).toString('utf8')),
        })
      })
    })

    req.on('error', err => {
      // Ignore write-after-close errors if the server already rejected with 413
      if (err.code !== 'ECONNRESET' && err.code !== 'EPIPE') {
        reject(err)
      }
    })

    for (const chunk of chunks) {
      if (req.destroyed) break
      req.write(chunk)
    }
    if (!req.destroyed) req.end()
  })
}

test('Vite /api/synthesize middleware enforces 250 KB limit and validates JSON', async t => {
  const { server, port, baseUrl } = await startViteServer()
  t.after(async () => {
    await server.close()
  })

  await t.test('rejects oversized payload with Content-Length using HTTP 413', async () => {
    const largePayload = JSON.stringify({
      packet: { perspective: 'geocentric', skyMode: 'birth', padding: 'A'.repeat(512_000) },
      bypassCache: true,
    })
    const res = await fetch(`${baseUrl}/api/synthesize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: largePayload,
    })
    assert.equal(res.status, 413)
    const data = await res.json()
    assert.deepEqual(data, { ok: false, error: 'The synthesis packet is too large.' })
  })

  await t.test('rejects oversized chunked payload without Content-Length using HTTP 413', async () => {
    const chunk = 'B'.repeat(64_000)
    const chunks = [
      '{"packet":{"padding":"',
      chunk,
      chunk,
      chunk,
      chunk,
      chunk,
      '"}}',
    ]
    const res = await sendChunkedPost(port, '/api/synthesize', chunks)
    assert.equal(res.status, 413)
    assert.deepEqual(res.body, { ok: false, error: 'The synthesis packet is too large.' })
  })

  await t.test('returns HTTP 400 for malformed JSON and non-object bodies', async () => {
    for (const rawBody of ['{not-valid-json', '[]', 'null', '"hello"', '']) {
      const res = await fetch(`${baseUrl}/api/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: rawBody,
      })
      assert.equal(res.status, 400, `expected 400 for body ${JSON.stringify(rawBody)}`)
      const data = await res.json()
      assert.equal(data.ok, false)
    }

    const invalidPacketRes = await fetch(`${baseUrl}/api/synthesize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ packet: 'not-an-object' }),
    })
    assert.equal(invalidPacketRes.status, 400)
    assert.deepEqual(await invalidPacketRes.json(), { ok: false, error: 'A valid synthesis packet is required.' })
  })

  await t.test('accepts a valid small payload and forwards it past body validation', async () => {
    const smallPayload = JSON.stringify({
      packet: { perspective: 'geocentric', skyMode: 'birth' },
      bypassCache: true,
    })
    const res = await fetch(`${baseUrl}/api/synthesize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: smallPayload,
    })
    assert.notEqual(res.status, 413)
    assert.notEqual(res.status, 400)
    assert.ok(res.status === 200 || res.status === 500, `unexpected status ${res.status}`)
  })
})
