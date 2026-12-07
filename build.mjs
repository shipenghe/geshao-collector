import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
await build({
  absWorkingDir: root,
  entryPoints: ['audio-inspector.mjs'],
  outfile: 'audio-inspector.bundle.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome116'],
  supported: { 'template-literal': false },
  minify: true,
  legalComments: 'none',
  banner: {
    js: '/*! Includes Mediabunny 1.29.1 (MPL-2.0); see MEDIABUNNY-LICENSE.txt. */',
  },
})
