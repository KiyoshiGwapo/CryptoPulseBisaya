// Netlify Function entry: reuses the same handler as the Cloudflare Worker (worker/index.js).
import { handleApi } from '../../worker/index.js'

export default async (request) => {
  const res = await handleApi(request)
  const headers = new Headers(res.headers)
  const m = /max-age=(\d+)/.exec(headers.get('cache-control') || '')
  if (m && res.status === 200) {
    // Netlify's CDN caches the response, then serves stale while it refreshes.
    headers.set('cache-control', 'public, max-age=0, must-revalidate')
    headers.set('netlify-cdn-cache-control', `public, s-maxage=${m[1]}, stale-while-revalidate=300`)
  }
  return new Response(res.body, { status: res.status, headers })
}

export const config = { path: '/api/*' }
