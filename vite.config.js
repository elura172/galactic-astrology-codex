import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { runStage2Alchemist } from './server/ai-alchemist.js'

function phoneRedirectMiddleware(req, res, next) {
  const url = req.url || ''
  if (url === '/phone' || url === '/phone/' || url.startsWith('/phone?') || url.startsWith('/phone/?')) {
    const queryIndex = url.indexOf('?')
    const destination = queryIndex >= 0 ? `/${url.slice(queryIndex)}` : '/'
    res.writeHead(302, { Location: destination })
    res.end()
    return
  }
  next()
}

function codexHybridApiPlugin() {
  return {
    name: 'codex-hybrid-api',
    configureServer(server) {
      server.middlewares.use(phoneRedirectMiddleware)
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/synthesize')) {
          return next()
        }

        if (req.method !== 'POST') {
          res.writeHead(405, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Method not allowed' }))
          return
        }

        try {
          const chunks = []
          for await (const chunk of req) {
            chunks.push(chunk)
          }
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
          const result = await runStage2Alchemist({
            packet: body.packet || body,
            preferredEngine: body.preferredEngine || 'auto',
            bypassCache: Boolean(body.bypassCache),
          })
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          })
          res.end(JSON.stringify(result))
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
          res.end(JSON.stringify({ ok: false, error: err.message }))
        }
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use(phoneRedirectMiddleware)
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
