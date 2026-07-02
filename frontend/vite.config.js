import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {

    proxy: {
      // Main API proxy

      '/api': {
        target: 'http://localhost',
        changeOrigin: true,
      },
      // Agent wildcard proxy (*.agent.localhost -> localhost with Host header)
      // Note: Direct requests to *.agent.localhost and *.preview.localhost
      // are handled via browser DNS. The sandbox containers expose those URLs
      // via ingress/nginx in the k8s cluster, so direct browser access works.

      // '/agent-proxy': {
      
      //   changeOrigin: true,

      //   // configure: (proxy, options) => {
      //   //   // Fires on every proxied request
      //   //   proxy.on('proxyReq', (proxyReq, req, res) => {
      //   //     console.log('[proxy] Request:', req.method, req.url, '→', options.target + req.url);

      //   //     const rewritten = req.url.replace(/^\/agent-proxy\/[^/]+/, '') || '/'
      //   //     console.log('[proxy] rewriting path to:', rewritten)
      //   //     proxyReq.path = rewritten
      //   //   });

      //   //   // Fires on every proxied response
      //   //   proxy.on('proxyRes', (proxyRes, req, res) => {
      //   //     console.log('[proxy] Response:', proxyRes.statusCode, proxyRes.req.host +" "+ req.url);
      //   //   });

      //   //   // Fires on proxy errors
      //   //   proxy.on('error', (err, req, res) => {
      //   //     console.error('[proxy] Error:', err.message, 'for', req.url);
      //   //   });
      //   // },
      //   router: (req) => {

      //     console.log("[proxy]router:", req)
      //      return 'http://google.com'
      //   },
      //     target: 'http://localhost',

      // },
      // // Preview proxy: /preview-proxy/{containerId}/... → http://{containerId}.preview.localhost/...
      // '/preview-proxy': {
      //   target: 'http://localhost',
      //   changeOrigin: true,
      //   router(req) {
      //     const match = req.url.match(/^\/preview-proxy\/([^/]+)(.*)/)
      //     if (match) {
      //       const containerId = match[1]
      //       return `http://${containerId}`
      //     }
      //   },
      //   rewrite: (path) => path.replace(/^\/preview-proxy\/[^/]+/, ''),
      // },
    }
  }
})

