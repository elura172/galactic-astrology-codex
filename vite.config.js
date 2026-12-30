import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { runStage2Alchemist } from './server/ai-alchemist.js'

const MAX_BODY_BYTES = 250_000

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  })
  res.end(JSON.stringify(payload))
}

function codexHybridApiPlugin() {
  return {
    name: 'codex-hybrid-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/synthesize')) {
          return next()
        }

        if (req.method !== 'POST') {
          sendJson(res, 405, { ok: false, error: 'Method not allowed' })
          return
        }

        const contentLength = Number(req.headers['content-length'])
        if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
          sendJson(res, 413, { ok: false, error: 'The synthesis packet is too large.' }, { Connection: 'close' })
          return
        }

        const chunks = []
        let totalBytes = 0
        try {
          for await (const chunk of req) {
            const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk
            totalBytes += buf.length
            if (totalBytes > MAX_BODY_BYTES) {
              sendJson(res, 413, { ok: false, error: 'The synthesis packet is too large.' }, { Connection: 'close' })
              return
            }
            chunks.push(buf)
          }
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err.message || 'Unable to read request body.' })
          return
        }

        let body
        try {
          body = JSON.parse(Buffer.concat(chunks, totalBytes).toString('utf8'))
        } catch {
          sendJson(res, 400, { ok: false, error: 'A JSON synthesis packet is required.' })
          return
        }

        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          sendJson(res, 400, { ok: false, error: 'A JSON synthesis packet is required.' })
          return
        }

        const packet = body.packet || body
        if (!packet || typeof packet !== 'object' || Array.isArray(packet)) {
          sendJson(res, 400, { ok: false, error: 'A valid synthesis packet is required.' })
          return
        }

        try {
          const result = await runStage2Alchemist({
            packet,
            preferredEngine: body.preferredEngine || 'auto',
            bypassCache: Boolean(body.bypassCache),
          })
          sendJson(res, 200, result)
        } catch (err) {
          sendJson(res, 500, { ok: false, error: err.message })
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    codexHybridApiPlugin(),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
            },
            {
              name: 'ephemeris-historical',
              test: /src[\\/](historical-skies|backtest-cohort)\.js$/,
            },
            {
              name: 'ephemeris-elements',
              test: /src[\\/](asteroid-elements|ephemeris-anchors|instant-ephemeris)\.js$/,
            },
            {
              name: 'codex-synthesis',
              test: /src[\\/](deep-synthesis|codex|synthesis|reading|gates)\.js$/,
            },
          ],
        },
      },
    },
  },
  server: {
    proxy: {
      '/api/ephemeris': 'http://127.0.0.1:8787',
      '/api/geocode': 'http://127.0.0.1:8787',
    },
  },
})
