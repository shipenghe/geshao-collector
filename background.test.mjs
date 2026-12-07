import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

const [workerSource, offscreenSource] = await Promise.all(
  ['background.js', 'offscreen.js'].map((name) =>
    readFile(new URL(name, import.meta.url), 'utf8')
  )
)

function exampleResult({ timed = true, audioBytes = 3 } = {}) {
  return {
    track: { id: 'SONG_1', title: '原曲', artist: '歌手', duration: 90 },
    audio: {
      status: 'ready',
      bytes: audioBytes,
      mime: 'audio/mpeg',
      scope: 'preview',
      token: 'audio-source',
    },
    lyrics: {
      status: 'ready',
      timed,
      lines: [
        { text: '第一句', time: 0 },
        { text: '下一句', time: 60.337 },
      ],
    },
  }
}

function browserFixture({
  result = exampleResult(),
  audioData = Buffer.from([1, 2, 3]),
  state = 'complete',
  error,
} = {}) {
  const activeTab = { id: 12, url: 'https://y.qq.com/n/ryqq/player' }
  const popupSender = { id: 'test', url: 'chrome-extension://test/popup.html' }
  const storage = {}
  const blobs = new Map()
  const downloads = []
  const requests = []
  let dispatchWorker
  let dispatchBuffer
  let updateTab
  let nextResource = 1
  const chrome = {
    runtime: {
      id: 'test',
      getURL: (path) => 'chrome-extension://test/' + path,
      onMessage: {
        addListener: (fn) => {
          dispatchWorker = fn
        },
      },
      sendMessage: (message) =>
        new Promise((resolve) =>
          dispatchBuffer(message, { id: 'test' }, resolve)
        ),
    },
    storage: {
      session: {
        async get(key) {
          return { [key]: storage[key] }
        },
        async set(entry) {
          Object.assign(storage, entry)
        },
        async remove(key) {
          delete storage[key]
        },
      },
    },
    tabs: {
      async query() {
        return [{ ...activeTab }]
      },
      onRemoved: { addListener() {} },
      onUpdated: {
        addListener: (fn) => {
          updateTab = fn
        },
      },
      async sendMessage(tabId, message, options) {
        assert.equal(options.frameId, 0)
        requests.push({ tabId, message })
        if (message.kind === 'PAGE_COLLECT') return { ok: true, result }
        assert.equal(message.kind, 'PAGE_READ_AUDIO')
        assert.equal(message.token, result.audio.token)
        return {
          ok: true,
          data: audioData
            .subarray(message.offset, message.offset + message.length)
            .toString('base64'),
        }
      },
    },
    offscreen: {
      async hasDocument() {
        return Boolean(dispatchBuffer)
      },
      async createDocument() {
        vm.runInNewContext(offscreenSource, {
          chrome: {
            runtime: {
              id: 'test',
              onMessage: {
                addListener: (fn) => {
                  dispatchBuffer = fn
                },
              },
            },
          },
          Blob,
          atob,
          URL: {
            createObjectURL(blob) {
              const url = 'blob:geshao/' + nextResource++
              blobs.set(url, blob)
              return url
            },
            revokeObjectURL(url) {
              blobs.delete(url)
            },
          },
        })
      },
    },
    downloads: {
      onChanged: { addListener() {} },
      async download({ url, filename }) {
        assert.ok(blobs.has(url))
        downloads.push({ filename, blob: blobs.get(url) })
        return downloads.length
      },
      async search({ id }) {
        return [
          {
            state,
            error,
            filename: '/downloads/' + downloads[id - 1].filename,
          },
        ]
      },
    },
  }
  vm.runInNewContext(workerSource, {
    chrome,
    URL,
    crypto,
    setTimeout,
    clearTimeout,
  })
  return {
    activeTab,
    blobs,
    downloads,
    requests,
    updateTab,
    dispatchWorker,
    send: (message) =>
      new Promise((resolve) => dispatchWorker(message, popupSender, resolve)),
  }
}

test('collects per tab, writes complete audio in bounded chunks, and releases its URL', async () => {
  const bytes = Buffer.alloc(192 * 1024 + 7, 0x65)
  const browser = browserFixture({
    result: exampleResult({ audioBytes: bytes.length }),
    audioData: bytes,
  })
  assert.equal(
    (await browser.send({ kind: 'COLLECT_TRACK' })).result.track.title,
    '原曲'
  )
  browser.activeTab.id = 99
  assert.equal((await browser.send({ kind: 'GET_RESULT' })).result, null)
  assert.equal(
    (await browser.send({ kind: 'SAVE_AUDIO', token: 'audio-source' })).reason,
    'AUDIO_EXPIRED'
  )
  browser.activeTab.id = 12
  const saved = await browser.send({
    kind: 'SAVE_AUDIO',
    token: 'audio-source',
  })
  assert.equal(saved.ok, true)
  assert.equal(saved.filename, '原曲 - 歌手 - preview.mp3')
  assert.deepEqual(
    browser.requests.slice(1).map(({ message }) => message.length),
    [192 * 1024, 7]
  )
  assert.deepEqual(
    Buffer.from(await browser.downloads[0].blob.arrayBuffer()),
    bytes
  )
  assert.equal(browser.blobs.size, 0)
  browser.updateTab(12, { status: 'loading' })
  assert.equal((await browser.send({ kind: 'GET_RESULT' })).result, null)
})

test('saves a genuine timeline as LRC and uses plain text if a lyric line has no time', async () => {
  const current = exampleResult()
  const browser = browserFixture({ result: current })
  await browser.send({ kind: 'COLLECT_TRACK' })
  const synced = await browser.send({ kind: 'SAVE_LYRICS' })
  assert.equal(synced.filename, '原曲 - 歌手.lrc')
  assert.equal(browser.downloads[0].blob.type, 'application/octet-stream')
  assert.equal(
    await browser.downloads[0].blob.text(),
    '[ti:原曲]\n[ar:歌手]\n[00:00.00]第一句\n[01:00.337]下一句\n'
  )
  delete current.lyrics.lines[1].time
  await browser.send({ kind: 'COLLECT_TRACK' })
  const plain = await browser.send({ kind: 'SAVE_LYRICS' })
  assert.equal(plain.filename, '原曲 - 歌手.txt')
  assert.equal(browser.downloads[1].blob.type, 'text/plain;charset=utf-8')
  assert.equal(await browser.downloads[1].blob.text(), '第一句\n下一句\n')
})

test('returns a cancellation reason and releases the buffer after an interrupted download', async () => {
  const browser = browserFixture({
    state: 'interrupted',
    error: 'USER_CANCELED',
  })
  await browser.send({ kind: 'COLLECT_TRACK' })
  const saved = await browser.send({ kind: 'SAVE_LYRICS' })
  assert.equal(saved.ok, false)
  assert.equal(saved.reason, 'DOWNLOAD_CANCELLED')
  assert.equal(browser.blobs.size, 0)
})

test('ignores content-script requests and reports unsupported active sites', async () => {
  const browser = browserFixture()
  const response = browser.dispatchWorker(
    { kind: 'COLLECT_TRACK' },
    {
      id: 'test',
      url: 'https://y.qq.com/n/ryqq/player',
      tab: browser.activeTab,
    },
    () => assert.fail('The popup handler should ignore page requests')
  )
  assert.equal(response, undefined)
  browser.activeTab.url = 'https://example.org/'
  assert.equal(
    (await browser.send({ kind: 'COLLECT_TRACK' })).reason,
    'UNSUPPORTED_PAGE'
  )
  assert.equal(browser.requests.length, 0)
})
