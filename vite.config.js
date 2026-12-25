import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { runStage2Alchemist } from './server/ai-alchemist.js'
import { parseCodex } from './src/codex.js'

const VIRTUAL_CODEX_ID = 'virtual:codex-glyphs'
const RESOLVED_VIRTUAL_CODEX_ID = `\0${VIRTUAL_CODEX_ID}`
const CODEX_MARKDOWN_PATH = fileURLToPath(new URL('./codex_of_celestial_glyphs.md', import.meta.url))

export function codexDataPlugin() {
  return {
    name: 'codex-precompiled-data',
    resolveId(id) {
      if (id === VIRTUAL_CODEX_ID) return RESOLVED_VIRTUAL_CODEX_ID
      return null
    },
    load(id) {
      if (id !== RESOLVED_VIRTUAL_CODEX_ID) return null
      this.addWatchFile?.(CODEX_MARKDOWN_PATH)
      const markdown = readFileSync(CODEX_MARKDOWN_PATH, 'utf8')
      const glyphs = parseCodex(markdown)
      return `export default ${JSON.stringify(glyphs)}\n`
    },
  }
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
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    codexDataPlugin(),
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
