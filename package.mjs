import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { zipSync } from 'fflate'

const root = new URL('.', import.meta.url)
const read = (file) => readFile(new URL(file, root))
const [manifest, project, lock] = await Promise.all(
  ['manifest.json', 'package.json', 'package-lock.json'].map(async (file) =>
    JSON.parse(await read(file))
  )
)
if (
  [project.version, lock.version, lock.packages[''].version].some(
    (v) => v !== manifest.version
  )
)
  throw new Error('Manifest and package versions must match')

const paths = new Set([
  'manifest.json',
  manifest.action.default_popup,
  'popup.css',
  'popup.js',
  manifest.background.service_worker,
  'offscreen.html',
  'offscreen.js',
  ...Object.values(manifest.icons),
  ...manifest.content_scripts.flatMap((script) => script.js),
  ...['en', 'zh_CN', 'zh_TW'].map(
    (language) => `_locales/${language}/messages.json`
  ),
  'MEDIABUNNY-LICENSE.txt',
  'MEDIABUNNY-NOTICE.md',
  'README.md',
  'README.en.md',
])
const files = Object.fromEntries(
  await Promise.all(
    Array.from(paths, async (file) => [
      `Geshao-Collector/${file}`,
      new Uint8Array(await read(file)),
    ])
  )
)
const path = `dist/Geshao-Collector-v${manifest.version}.zip`
await mkdir(new URL('dist/', root), { recursive: true })
await writeFile(new URL(path, root), zipSync(files, { level: 9 }))
console.log(`${path} (${paths.size} files)`)
