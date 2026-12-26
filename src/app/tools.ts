import type { Tool } from './tool'

const found = import.meta.glob<Tool>('../tools/*/tool.ts', { eager: true, import: 'default' })

/** Every tool in the app, in menu order. `path` is its page, relative to the home page. */
export const tools = Object.entries(found)
  .map(([file, tool]) => ({ tool, path: `${file.split('/').at(-2)}/index.html` }))
  .sort((a, b) => a.tool.order - b.tool.order)
