import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import { createSpecAdminMiddleware } from './scripts/spec-admin.mjs'
import { createAdminAuditMiddleware } from './scripts/admin-audit.mjs'
import { createMobileShareMiddleware } from './scripts/mobile-share-service.mjs'
import { checkoutHeader, checkoutId, pickDevPort, recordDevPort } from './scripts/dev-port.mjs'

// Tag every response with this checkout, and remember the chosen port so
// dev:background and the check scripts reach this checkout's server.
function trackCheckout(server, port) {
  const root = server.config.root
  const id = checkoutId(root)
  server.middlewares.use((req, res, next) => { res.setHeader(checkoutHeader, id); next() })
  server.httpServer?.once('listening', () => {
    const actual = server.httpServer.address()?.port ?? port
    recordDevPort(root, actual).catch(error => console.error('无法记录预览端口:', error.message))
  })
}

export default defineConfig(async ({command}) => {
const port = command === 'serve' ? await pickDevPort() : 4836
return {
  base: './',
  build: {
    target: 'safari16',
    manifest: true,
    license: { fileName: 'licenses/dependencies.md' },
    rolldownOptions: {
      input: {
        device: fileURLToPath(new URL('./index.html', import.meta.url)),
        mobile: fileURLToPath(new URL('./mobile/index.html', import.meta.url)),
        reference: fileURLToPath(new URL('./reference/index.html', import.meta.url)),
        specs: fileURLToPath(new URL('./specs/index.html', import.meta.url))
      }
    }
  },
  plugins: [{
    name: 'bartoo-local-spec-admin',
    configureServer(server) {
      const root = server.config.root
      trackCheckout(server, port)
      server.middlewares.use(createMobileShareMiddleware(root, {port: port + 1}))
      server.middlewares.use(createSpecAdminMiddleware({
        root,
        audit: createAdminAuditMiddleware({root}),
        onWrite({version, sha256}) {
          server.ws.send({type:'custom', event:'bartoo:spec-updated', data:{version, sha256}})
        }
      }))
    },
    configurePreviewServer(server) {
      trackCheckout(server, port)
      server.middlewares.use(createMobileShareMiddleware(server.config.root, {port: port + 1}))
    }
  }],
  server: { host: '127.0.0.1', port, strictPort: true, open: false,
    watch: {ignored:['**/.bartoo/qa/**', '**/.bartoo/mobile-listener.json', '**/.bartoo/dev-port.json']} },
  preview: { host: '127.0.0.1', port, strictPort: true, open: false },
}
})
