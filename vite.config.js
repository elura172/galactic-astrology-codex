import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { runStage2Alchemist } from './server/ai-alchemist.js'
import { ClientError, toSafeErrorResponse } from './server/http-errors.js'

const MAX_BODY_BYTES = 250_000

function codexHybridApiPlugin() {
  return {
    name: 'codex-hybrid-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/synthesize')) {
          return next()
        }

        if (req.method !== 'POST') {
          res.writeHead(405, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          })
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed.' }))
          return
        }

        try {
          const chunks = []
          let length = 0
          for await (const chunk of req) {
            length += chunk.length
            if (length > MAX_BODY_BYTES) {
              throw new ClientError('Request body is too large.', 413)
            }
            chunks.push(chunk)
          }
          let body
          try {
            body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
          } catch {
            throw new ClientError('Request body must be valid JSON.', 400)
          }
          if (!body || typeof body !== 'object' || Array.isArray(body)) {
            throw new ClientError('A JSON synthesis packet is required.', 400)
          }
          const packet = body.packet !== undefined ? body.packet : body
          if (!packet || typeof packet !== 'object' || Array.isArray(packet)) {
            throw new ClientError('A valid synthesis packet is required.', 400)
          }
          const result = await runStage2Alchemist({
            packet,
            preferredEngine: body.preferredEngine || 'auto',
            bypassCache: Boolean(body.bypassCache),
          })
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          })
          res.end(JSON.stringify(result))
        } catch (err) {
          if (!(err instanceof ClientError)) {
            console.error('[vite /api/synthesize]', err)
          }
          const { status, message } = toSafeErrorResponse(err, 'AI synthesis is temporarily unavailable.', 502)
          res.writeHead(status, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          })
          res.end(JSON.stringify({ ok: false, error: message }))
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
