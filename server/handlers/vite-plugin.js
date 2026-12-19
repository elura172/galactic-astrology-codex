import { handleSynthesizeRequest } from './synthesize.js'
import { MAX_BODY_BYTES, readJsonBody, sendNodeResponse } from './http.js'

export function codexHybridApiPlugin(options = {}) {
  return {
    name: 'codex-hybrid-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname
        if (pathname !== '/api/synthesize') {
          return next()
        }

        let body = null
        let bodyError = null
        if (req.method === 'POST') {
          try {
            body = await readJsonBody(req, options.maxBodyBytes ?? MAX_BODY_BYTES)
          } catch (error) {
            bodyError = error
          }
        }

        const result = await handleSynthesizeRequest(
          {
            method: req.method,
            headers: req.headers || {},
            body,
            bodyError,
          },
          {
            enforceOrigin: false,
            requireRemoteProvider: false,
            allowLocalEngine: true,
            ...options,
          },
        )
        sendNodeResponse(res, result)
      })
    },
  }
}
