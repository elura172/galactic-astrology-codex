import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { runStage2Alchemist } from './server/ai-alchemist.js'
import { createSynthesizeMiddleware } from './server/local-request-guard.js'

function codexHybridApiPlugin() {
  return {
    name: 'codex-hybrid-api',
    configureServer(server) {
      server.middlewares.use(createSynthesizeMiddleware(runStage2Alchemist))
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
