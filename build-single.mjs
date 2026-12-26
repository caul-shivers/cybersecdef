// Packs each page into one self-contained file. Each page needs its own build.
import { readdirSync, rmSync } from 'node:fs'
import { build } from 'vite'

rmSync('dist-single', { recursive: true, force: true })
const tools = readdirSync('src/tools', { withFileTypes: true }).filter((f) => f.isDirectory())
for (const page of ['home', ...tools.map((f) => f.name)]) await build({ mode: `single-${page}` })
