import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, normalizePath, runnerImport, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import type { Tool } from './src/app/tool'

const root = import.meta.dirname
/** Every folder in src/tools is a tool. */
const ids = readdirSync(resolve(root, 'src/tools'), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? f.name : []))
const source = (id: string) => resolve(root, 'src/tools', id, 'index.html')
/** Where the build sees each tool's page, so that it is served at /<tool>/ and not /src/tools/<tool>/. */
const served = (id: string) => normalizePath(resolve(root, id, 'index.html'))

function toolPages(): Plugin {
  const pages = new Map(ids.map((id) => [served(id), source(id)]))
  return {
    name: 'tool-pages',
    enforce: 'pre',
    resolveId: (id) => (pages.has(id) ? id : undefined),
    load(id) {
      const file = pages.get(id)
      return file && readFileSync(file, 'utf8')
    },
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const id = req.url?.match(/^\/([^/?]+)\/(index\.html)?(\?|$)/)?.[1]
        if (id && ids.includes(id)) req.url = `/src/tools/${id}/index.html`
        next()
      })
    },
  }
}

/**
 * Each tool is its own HTML page, so each can have its own Content Security
 * Policy. The browser blocks every host that the tool's `tool.ts` does not list.
 */
function csp(hosts: Map<string, string[]>): Plugin {
  return {
    name: 'csp-per-page',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (_html, ctx) => {
        const allowed = hosts.get(ctx.path)
        if (!allowed) throw new Error(`No security policy for ${ctx.path}`)
        return [
          {
            tag: 'meta',
            injectTo: 'head-prepend',
            attrs: {
              'http-equiv': 'Content-Security-Policy',
              content: [
                "default-src 'none'",
                "script-src 'self'",
                "style-src 'self'",
                "font-src 'self'",
                'img-src data:',
                `connect-src ${allowed.join(' ') || "'none'"}`,
                "base-uri 'none'",
                "form-action 'none'",
              ].join('; '),
            },
          },
        ]
      },
    },
  }
}

export default defineConfig(async ({ mode }) => {
  // `--mode single-<page>` packs that page into one file for a private preview,
  // where the previewing site sets its own policy.
  const single = mode.startsWith('single-') ? mode.slice(7) : undefined

  const pages: Record<string, string> = { home: resolve(root, 'index.html') }
  const hosts = new Map<string, string[]>([['/index.html', []]])
  for (const id of ids) {
    const { module } = await runnerImport<{ default: Tool }>(resolve(root, 'src/tools', id, 'tool.ts'))
    pages[id] = served(id)
    hosts.set(`/${id}/index.html`, module.default.hosts)
  }

  return {
    // Relative links, so the build works from any folder on any host.
    base: './',
    plugins: [toolPages(), react(), single ? viteSingleFile() : csp(hosts)],
    build: {
      outDir: single ? 'dist-single' : 'dist',
      // Each single page is its own run into the same folder.
      emptyOutDir: !single,
      rollupOptions: { input: single ? pages[single] : pages },
      // The word lists are one large, separately loaded file.
      chunkSizeWarningLimit: 4000,
    },
  }
})
