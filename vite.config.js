import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import { createSpecAdminMiddleware } from './scripts/spec-admin.mjs'
import { createAdminAuditMiddleware } from './scripts/admin-audit.mjs'
import { createMobileShareMiddleware } from './scripts/mobile-share-service.mjs'

export default defineConfig({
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
      server.middlewares.use(createMobileShareMiddleware(root))
      server.middlewares.use(createSpecAdminMiddleware({
        root,
        audit: createAdminAuditMiddleware({root}),
        onWrite({version, sha256}) {
          server.ws.send({type:'custom', event:'bartoo:spec-updated', data:{version, sha256}})
        }
      }))
    },
    configurePreviewServer(server) {
      server.middlewares.use(createMobileShareMiddleware(server.config.root))
    }
  }],
  server: { host: '127.0.0.1', port: 4836, strictPort: true, open: false,
    watch: {ignored:['**/.bartoo/qa/**', '**/.bartoo/mobile-listener.json']} },
  preview: { host: '127.0.0.1', port: 4836, strictPort: true, open: false },
})
