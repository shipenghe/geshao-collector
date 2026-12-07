import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'
import { inspectAudioFile } from './audio-file.mjs'

const source = await readFile(
  new URL('./collector.js', import.meta.url),
  'utf8'
)

function waveFixture(seconds = 2) {
  const rate = 8000
  const samples = rate * seconds * 2
  const wav = Buffer.alloc(44 + samples)
  wav.write('RIFF')
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(samples, 40)
  return wav
}

function fixture({
  bytes = waveFixture(),
  status = 200,
  headers = {},
  scope = 'unknown',
  expectedDuration = 2,
  protectedAudio = false,
  changedTrack = false,
  alternateAudio = false,
} = {}) {
  const track = { id: 'song-01', title: '测试歌曲', artist: '测试歌手' }
  let listener
  let reads = 0
  const context = vm.createContext({
    Blob,
    AbortController,
    crypto: globalThis.crypto,
    setTimeout,
    clearTimeout,
    btoa,
    fetch: async (url) => {
      reads++
      if (alternateAudio && url.startsWith('blob:'))
        return new Response(waveFixture())
      return new Response(bytes, { status, headers })
    },
    GeshaoInspectAudio: inspectAudioFile,
    GeshaoQQMusic: {
      inspect: () => ({
        track: changedTrack && reads ? { ...track, id: 'song-02' } : track,
        lyrics: {
          status: 'ready',
          lines: [{ text: '测试歌词' }],
          timed: false,
        },
        audio: {
          element: {
            currentSrc: 'https://example.test/song.wav',
            mediaKeys: protectedAudio,
          },
          scope,
          expectedDuration,
          ...(alternateAudio
            ? {
                alternate: {
                  element: {
                    currentSrc: 'blob:https://y.qq.com/already-loaded',
                  },
                  scope,
                  expectedDuration,
                },
              }
            : {}),
        },
      }),
    },
    chrome: {
      runtime: {
        id: 'geshao-test',
        onMessage: {
          addListener: (receive) => {
            listener = receive
          },
        },
      },
    },
  })
  vm.runInContext(source, context)
  return {
    get reads() {
      return reads
    },
    send(message) {
      return new Promise((resolve) => {
        assert.equal(listener(message, { id: 'geshao-test' }, resolve), true)
      })
    },
  }
}

test('collects verified audio and returns its exact bytes for a download', async () => {
  const bytes = waveFixture()
  const page = fixture({ bytes })
  const { result } = await page.send({ kind: 'PAGE_COLLECT' })
  assert.equal(result.audio.status, 'ready')
  assert.equal(result.audio.scope, 'full')
  assert.equal(result.audio.mime, 'audio/wav')
  assert.equal(result.audio.duration, 2)
  assert.equal(result.audio.bytes, bytes.length)
  assert.equal(result.lyrics.lines[0].text, '测试歌词')
  const request = {
    kind: 'PAGE_READ_AUDIO',
    token: result.audio.token,
    offset: 0,
    length: bytes.length,
  }
  const read = await page.send(request)
  assert.deepEqual(Buffer.from(read.data, 'base64'), bytes)
  assert.equal(
    (await page.send({ ...request, token: 'expired' })).reason,
    'AUDIO_EXPIRED'
  )
})

test('rejects partial responses and preserves the lyrics result', async () => {
  const page = fixture({
    status: 206,
    headers: { 'content-range': 'bytes 0-32043/64088' },
  })
  const { result } = await page.send({ kind: 'PAGE_COLLECT' })
  assert.equal(result.audio.reason, 'AUDIO_PARTIAL')
  assert.equal(result.lyrics.status, 'ready')
})

test('marks explicit previews, and catches duration mismatch for full tracks', async () => {
  const trial = fixture({ scope: 'preview', expectedDuration: 20 })
  assert.equal(
    (await trial.send({ kind: 'PAGE_COLLECT' })).result.audio.scope,
    'preview'
  )
  const unverified = fixture({ scope: 'preview', expectedDuration: 2 })
  assert.equal(
    (await unverified.send({ kind: 'PAGE_COLLECT' })).result.audio.reason,
    'AUDIO_PREVIEW_UNVERIFIED'
  )
  const short = fixture({ expectedDuration: 20 })
  assert.equal(
    (await short.send({ kind: 'PAGE_COLLECT' })).result.audio.reason,
    'AUDIO_PARTIAL'
  )
  const wrong = fixture({ bytes: waveFixture(10), expectedDuration: 4 })
  assert.equal(
    (await wrong.send({ kind: 'PAGE_COLLECT' })).result.audio.reason,
    'AUDIO_MISMATCH'
  )
})

test('detects a protected source before fetch and a track switch during fetch', async () => {
  const protectedPage = fixture({ protectedAudio: true })
  assert.equal(
    (await protectedPage.send({ kind: 'PAGE_COLLECT' })).result.audio.reason,
    'AUDIO_PROTECTED'
  )
  assert.equal(protectedPage.reads, 0)
  const changed = fixture({ changedTrack: true })
  assert.equal(
    (await changed.send({ kind: 'PAGE_COLLECT' })).result.audio.reason,
    'TRACK_CHANGED'
  )
})

test('reports refused, oversized and unsupported media independently', async () => {
  for (const [options, reason] of [
    [{ status: 403 }, 'AUDIO_ACCESS_DENIED'],
    [
      { headers: { 'content-length': String(33 * 1024 * 1024) } },
      'AUDIO_TOO_LARGE',
    ],
    [{ bytes: 'not audio' }, 'AUDIO_FORMAT'],
  ]) {
    const page = fixture(options)
    assert.equal(
      (await page.send({ kind: 'PAGE_COLLECT' })).result.audio.reason,
      reason
    )
  }
})

test('uses a known loaded alternative after incomplete audio, but not after access denial', async () => {
  const partial = fixture({
    status: 206,
    headers: { 'content-range': 'bytes 0-32043/64088' },
    alternateAudio: true,
  })
  assert.equal(
    (await partial.send({ kind: 'PAGE_COLLECT' })).result.audio.status,
    'ready'
  )
  assert.equal(partial.reads, 2)
  const denied = fixture({ status: 403, alternateAudio: true })
  assert.equal(
    (await denied.send({ kind: 'PAGE_COLLECT' })).result.audio.reason,
    'AUDIO_ACCESS_DENIED'
  )
  assert.equal(denied.reads, 1)
})
