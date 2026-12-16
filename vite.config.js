import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { handleApi } from './worker/index.js'

/** Serve the Worker's /api routes in dev and preview so the app matches production. */
function apiRoutes() {
  const middleware = (server) => {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url || !req.url.startsWith('/api/')) return next()
      try {
        const response = await handleApi(new Request(`http://localhost${req.url}`))
        res.statusCode = response.status
        response.headers.forEach((value, key) => res.setHeader(key, value))
        res.end(Buffer.from(await response.arrayBuffer()))
      } catch (err) {
        res.statusCode = 500
        res.setHeader('content-type', 'application/json; charset=utf-8')
        res.end(JSON.stringify({ error: String(err?.message || err) }))
      }
    })
  }
  return {
    name: 'cpb-api-routes',
    configureServer: middleware,
    configurePreviewServer: middleware,
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), apiRoutes()],
  server: {
    host: '0.0.0.0',
    port: 3000,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
  },
})
