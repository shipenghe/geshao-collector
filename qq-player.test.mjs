import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

const code = await readFile(new URL('./qq-player.js', import.meta.url), 'utf8')

class LyricEvent extends Event {
  constructor(type, { detail }) {
    super(type)
    this.detail = detail
  }
}

function node(textContent, attrs = {}, overrides = {}) {
  return {
    textContent,
    getAttribute: (name) => attrs[name] ?? null,
    hasAttribute: (name) => Object.hasOwn(attrs, name),
    closest: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    contains: () => false,
    ...overrides,
  }
}

function nativeAudio(overrides = {}) {
  return {
    readyState: 4,
    paused: false,
    currentSrc: 'https://cdn.example/song.mp3',
    ...overrides,
  }
}

function fixture(overrides = {}) {
  const state = {
    location: new URL('https://y.qq.com/n/ryqq_v2/player/?example=1'),
    activePath: '/n/ryqq_v2/songDetail/sample',
    title: ' 一首歌 ',
    artists: ['歌手甲', '歌手乙', '歌手甲'],
    duration: '00:04 / 03:27',
    native: [nativeAudio()],
    captured: [],
    rows: [],
    lyricSelector: '#lrc_content',
    trial: null,
    owner: null,
    headingId: null,
    session: null,
    dialogs: [],
    timeline: null,
    ...overrides,
  }
  const songLink = (path, title = '') => node(title, {}, { href: path })
  const footer = {
    querySelector(selector) {
      if (selector.includes('/songDetail/')) {
        return (
          state.activePath &&
          songLink(state.activePath + '?foo=secret#fragment', state.title)
        )
      }
      if (selector === '.player_music__info')
        return node(
          '',
          {},
          {
            querySelectorAll: () => state.artists.map((artist) => node(artist)),
          }
        )
      if (selector === '.player_music__time') return node(state.duration)
      if (selector === '.player_music__try') return state.trial
      return null
    },
    querySelectorAll: () => [],
  }
  const lyricRegion = node(
    '',
    {},
    {
      querySelectorAll: () => state.rows,
      closest: (selector) =>
        selector === '[data-song-mid]' && state.owner
          ? node('', { 'data-song-mid': state.owner })
          : null,
    }
  )
  const events = new EventTarget()
  events.addEventListener('geshao:qq-lyrics-query', () => {
    if (state.timeline) {
      events.dispatchEvent(
        new LyricEvent('geshao:qq-lyrics-result', {
          detail: JSON.stringify(state.timeline),
        })
      )
    }
  })
  const document = {
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
    querySelector(selector) {
      if (selector === '.player__ft') return footer
      if (selector === state.lyricSelector) return lyricRegion
      if (selector.startsWith('.song_info__name') && state.headingId)
        return songLink('/n/ryqq_v2/songDetail/' + state.headingId)
      return null
    },
    querySelectorAll(selector) {
      if (selector === '.yqq-dialog-wrap') return state.dialogs
      return selector.startsWith('body > audio') ? state.native : state.captured
    },
  }
  const context = vm.createContext({
    URL,
    CustomEvent: LyricEvent,
    location: state.location,
    document,
    navigator: {
      mediaSession: {
        get metadata() {
          return state.session
        },
      },
    },
  })
  vm.runInContext(code, context)
  return { state, inspect: context.GeshaoQQMusic.inspect }
}

const plain = (value) => JSON.parse(JSON.stringify(value))

test('matches original player times to the current song and rendered text', () => {
  const timeline = {
    id: 'sample',
    lines: [
      { text: '第一句', time: 2.025 },
      { text: '第二句', time: 9.01 },
    ],
  }
  const { inspect } = fixture({
    lyricSelector: '#qrc_ctn',
    rows: [node('第一句'), node('第二句')],
    timeline,
  })
  assert.deepEqual(plain(inspect().lyrics), {
    status: 'ready',
    timed: true,
    lines: timeline.lines,
  })
  timeline.id = 'another-song'
  assert.equal(inspect().lyrics.timed, false)
  timeline.id = 'sample'
  timeline.lines[1].text = '另一句'
  assert.equal(inspect().lyrics.timed, false)
  timeline.lines[1].text = '第二句'
  timeline.lines[1].time = 300
  assert.equal(inspect().lyrics.timed, false)
})

test('collects current footer track, deduped artists, and complete visible lyric text', () => {
  const { inspect } = fixture({ rows: [node('第一句'), node('第二句\n译文')] })
  const { track, lyrics, audio } = inspect()
  assert.deepEqual(plain(track), {
    id: 'sample',
    title: '一首歌',
    artist: '歌手甲 / 歌手乙',
    url: 'https://y.qq.com/n/ryqq_v2/songDetail/sample',
    duration: 207,
  })
  assert.deepEqual(plain(lyrics), {
    status: 'ready',
    lines: [{ text: '第一句' }, { text: '第二句' }, { text: '译文' }],
    timed: false,
  })
  assert.equal(audio.expectedDuration, 207)
  assert.equal(audio.scope, 'unknown')
})

test('only collects on both known player paths, not song detail or lookalike host', () => {
  for (const path of ['/n/ryqq/player', '/n/ryqq_v2/player']) {
    const { inspect } = fixture({
      location: new URL('https://y.qq.com' + path),
    })
    assert.equal(inspect().track.id, 'sample')
  }
  for (const url of [
    'https://y.qq.com/n/ryqq/songDetail/sample',
    'https://y.qq.com.example/n/ryqq/player',
    'https://y.qq.com/n/ryqq/player-intermediate',
  ]) {
    const { inspect } = fixture({ location: new URL(url) })
    assert.equal(inspect().pageIssue, 'OPEN_PLAYER')
    assert.equal(inspect().track, null)
  }
})

test('uses titled Media Session metadata only with an unambiguous native source', () => {
  const { state, inspect } = fixture({
    activePath: null,
    session: { title: 'Live version', artist: 'Singer', album: 'Live show' },
  })
  const { track, audio } = inspect()
  assert.equal(track.title, 'Live version')
  assert.equal(track.artist, 'Singer')
  assert.equal(track.url, 'https://y.qq.com/n/ryqq_v2/player/')
  assert.equal(audio.element, state.native[0])
  assert.equal(track.id, inspect().track.id)
  state.session = { ...state.session, album: 'Other live show' }
  assert.notEqual(track.id, inspect().track.id)
  state.native.push(
    nativeAudio({ currentSrc: 'https://cdn.example/other.mp3' })
  )
  assert.equal(inspect().pageIssue, 'TRACK_UNAVAILABLE')
})

test('distinguishes loading and absent lyric states and guards against newly switched tracks with stale lyrics', () => {
  const { state, inspect } = fixture({ rows: [node('旧歌词')] })
  assert.equal(inspect().lyrics.status, 'ready')
  state.activePath = '/n/ryqq_v2/songDetail/new'
  assert.equal(inspect().lyrics.reason, 'LYRICS_LOADING')
  state.rows = [node('新歌词')]
  state.owner = 'sample'
  assert.equal(inspect().lyrics.reason, 'LYRICS_LOADING')
  state.owner = 'new'
  state.headingId = 'sample'
  assert.equal(inspect().lyrics.reason, 'LYRICS_LOADING')
  state.headingId = null
  assert.equal(inspect().lyrics.lines[0].text, '新歌词')
  state.rows = [node('加载歌词中…')]
  assert.equal(inspect().lyrics.reason, 'LYRICS_LOADING')
  state.rows = [node('暂无歌词')]
  assert.equal(inspect().lyrics.reason, 'LYRICS_UNAVAILABLE')
})

test('uses exact explicit timings and never treats ambiguous numeric attributes as seconds', () => {
  const { state, inspect } = fixture({
    rows: [
      node('[ar:测试歌手]'),
      node('[00:02.50][00:03.120]有时间的句子'),
      node('明确的毫秒', { 'data-start-ms': '625' }),
      node('明确的秒', { 'data-start-seconds': '7.5' }),
      node('时间格式', { 'data-time': '00:04.20' }),
    ],
  })
  assert.deepEqual(plain(inspect().lyrics), {
    status: 'ready',
    timed: true,
    lines: [
      { text: '明确的毫秒', time: 0.625 },
      { text: '有时间的句子', time: 2.5 },
      { text: '有时间的句子', time: 3.12 },
      { text: '时间格式', time: 4.2 },
      { text: '明确的秒', time: 7.5 },
    ],
  })
  state.rows = [node('单位未知', { 'data-time': '2200' })]
  assert.deepEqual(plain(inspect().lyrics), {
    status: 'ready',
    timed: false,
    lines: [{ text: '单位未知' }],
  })
})

test('uses real media lyric cues when present, ignores other text tracks and does not activate them', () => {
  const lyricTrack = {
    label: 'Lyrics',
    mode: 'hidden',
    cues: [{ text: 'First verse', startTime: 1.127 }],
  }
  const captions = {
    label: 'Captions',
    cues: [{ text: 'Not lyrics', startTime: 0 }],
  }
  const { inspect } = fixture({
    native: [nativeAudio({ textTracks: [captions, lyricTrack] })],
  })
  assert.deepEqual(plain(inspect().lyrics), {
    status: 'ready',
    timed: true,
    lines: [{ text: 'First verse', time: 1.127 }],
  })
  assert.equal(lyricTrack.mode, 'hidden')
})

test('rejects protected and ambiguous native audio and keeps explicit trial status', () => {
  const valid = nativeAudio()
  const { state, inspect } = fixture({
    native: [valid, nativeAudio({ paused: true })],
    trial: node('会员试听'),
  })
  assert.equal(inspect().audio.element, valid)
  assert.equal(inspect().audio.scope, 'preview')
  state.native[1].paused = false
  assert.equal(inspect().audio.reason, 'AUDIO_AMBIGUOUS')
  state.native = [nativeAudio({ mediaKeys: {} })]
  assert.equal(inspect().audio.reason, 'AUDIO_PROTECTED')
  state.native = [nativeAudio({ mediaKeys: {}, readyState: 0, paused: true })]
  assert.equal(inspect().audio.reason, 'AUDIO_PROTECTED')
  state.native = [
    nativeAudio({ currentSrc: 'file:///tmp/not-a-web-source.mp3' }),
  ]
  assert.equal(inspect().audio.reason, 'AUDIO_UNAVAILABLE')
  state.native = []
  assert.equal(inspect().audio.reason, 'AUDIO_NOT_READY')
})

test('only accepts cached audio for the current song and matching trial state', () => {
  const path = '/n/ryqq_v2/songDetail/sample'
  const captured = (song, trial) =>
    node(
      '',
      {
        'data-geshao-qq-audio': '',
        'data-geshao-qq-song': song,
        ...(trial ? { 'data-geshao-qq-trial': '' } : {}),
      },
      { src: 'blob:https://y.qq.com/captured' }
    )
  const { state, inspect } = fixture({
    native: [],
    captured: [
      captured('/n/ryqq_v2/songDetail/stale', false),
      captured(path, false),
    ],
  })
  assert.equal(inspect().audio.element, state.captured[1])
  state.trial = node('试听中')
  assert.equal(inspect().audio.reason, 'AUDIO_NOT_READY')
  state.captured.push(captured(path, true))
  assert.equal(inspect().audio.element, state.captured[2])
  assert.equal(inspect().audio.scope, 'preview')
  state.captured.push(captured(path, true))
  assert.equal(inspect().audio.reason, 'AUDIO_AMBIGUOUS')
})

test('reports a visible QQ login dialog for unavailable parts only', () => {
  const loginDialog = node(
    '',
    {},
    {
      getClientRects: () => [{}],
      querySelectorAll: () => [node('QQ登录'), node('微信登录')],
    }
  )
  const { state, inspect } = fixture({ native: [], dialogs: [loginDialog] })
  assert.equal(inspect().lyrics.reason, 'LOGIN_REQUIRED')
  assert.equal(inspect().audio.reason, 'LOGIN_REQUIRED')
  state.rows = [node('可读取的歌词')]
  assert.equal(inspect().lyrics.status, 'ready')
  assert.equal(inspect().audio.reason, 'LOGIN_REQUIRED')
  state.native = [nativeAudio()]
  assert.equal(inspect().audio.element, state.native[0])
  assert.equal(inspect().lyrics.status, 'ready')
  state.activePath = null
  assert.equal(inspect().pageIssue, 'LOGIN_REQUIRED')
  state.activePath = '/n/ryqq_v2/songDetail/sample'
  state.native = []
  state.rows = []
  loginDialog.getClientRects = () => []
  assert.equal(inspect().audio.reason, 'AUDIO_NOT_READY')
  assert.equal(inspect().lyrics.reason, 'LYRICS_UNAVAILABLE')
})

test('reads the current QQ lyric container while audio requires login', () => {
  const { state, inspect } = fixture({
    lyricSelector: '#qrc_ctn',
    headingId: 'sample',
    native: [],
    dialogs: [
      node(
        '',
        {},
        {
          getClientRects: () => [{}],
          querySelectorAll: () => [node('QQ登录')],
        }
      ),
    ],
    rows: [node('第一句'), node('第二句')],
  })
  const { lyrics, audio } = inspect()
  assert.deepEqual(plain(lyrics), {
    status: 'ready',
    lines: [{ text: '第一句' }, { text: '第二句' }],
    timed: false,
  })
  assert.equal(audio.reason, 'LOGIN_REQUIRED')

  state.activePath = '/n/ryqq_v2/songDetail/new'
  assert.equal(inspect().lyrics.reason, 'LYRICS_LOADING')
})

test('offers a secondary completed file only when song, preview scope, and source are unambiguous', () => {
  const native = nativeAudio()
  const current = node(
    '',
    {
      'data-geshao-qq-audio': '',
      'data-geshao-qq-song': '/n/ryqq_v2/songDetail/sample',
      'data-geshao-qq-duration': '207',
    },
    { src: 'blob:https://y.qq.com/captured' }
  )
  const { state, inspect } = fixture({
    native: [native],
    captured: [current],
    duration: null,
  })
  assert.equal(inspect().audio.element, native)
  assert.equal(inspect().audio.alternate.element, current)
  assert.equal(inspect().audio.alternate.expectedDuration, 207)
  state.trial = node('试听中')
  assert.equal(inspect().audio.alternate, undefined)
  state.trial = null
  state.captured.push({ ...current })
  assert.equal(inspect().audio.element, native)
  assert.equal(inspect().audio.alternate, undefined)
  state.captured.pop()
  native.mediaKeys = {}
  assert.equal(inspect().audio.reason, 'AUDIO_PROTECTED')
  assert.equal(inspect().audio.alternate, undefined)
})
