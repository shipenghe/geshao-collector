import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

const code = await readFile(
  new URL('./qq-lyrics-bridge.js', import.meta.url),
  'utf8'
)

const queryEvent = 'geshao:qq-lyrics-query'
const resultEvent = 'geshao:qq-lyrics-result'
const path = '/n/ryqq_v2/songDetail/'
const id = 'sample-123'

function row(textContent, attrs = {}, overrides = {}) {
  return {
    tagName: 'P',
    textContent,
    getAttribute: (name) => attrs[name] ?? null,
    ...overrides,
  }
}

function entry(interval, __html) {
  return {
    interval,
    context: { props: { dangerouslySetInnerHTML: { __html } } },
  }
}

function fixture({
  player = 'https://y.qq.com/n/ryqq_v2/player',
  currentMid = id,
  indexedMid = id,
  footerMid = id,
  headingMid = id,
  rows = [row('第一句'), row('第二句 & 译文')],
  lyrics = [
    entry(0, '第一句'),
    entry(2.025, '<span>第二句 &amp; 译文</span>'),
  ],
  nativeList = 'lyricList',
  reactKey = '__reactFiber$test',
  depth = 2,
} = {}) {
  class CustomEvent {
    constructor(type, { detail }) {
      this.type = type
      this.detail = detail
    }
  }
  const state = {
    currentMid,
    currentIndex: 0,
    songList: [{ mid: indexedMid }],
    lyric: lyrics,
  }
  const component = { state, lyricData: { [nativeList]: lyrics } }
  let fiber = { stateNode: component }
  for (let index = 0; index < depth; index++) fiber = { return: fiber }
  const region = { children: rows, [reactKey]: fiber }
  const listeners = new Map()
  const results = []
  const document = {
    querySelector(selector) {
      if (selector === '#qrc_ctn') return region
      if (selector.startsWith('.player__ft')) return { href: path + footerMid }
      if (selector.startsWith('.song_info__name') && headingMid != null)
        return { href: path + headingMid }
      return null
    },
    createElement(tag) {
      assert.equal(tag, 'template')
      return {
        content: {},
        set innerHTML(value) {
          this.content.textContent = value
            .replace(/<[^>]*>/g, '')
            .replace(/&amp;/g, '&')
        },
      }
    },
    addEventListener(type, handle) {
      listeners.set(type, handle)
    },
    dispatchEvent(event) {
      if (event.type === resultEvent) results.push(JSON.parse(event.detail))
      listeners.get(event.type)?.(event)
    },
  }
  vm.runInContext(
    code,
    vm.createContext({ document, URL, location: new URL(player), CustomEvent })
  )
  return {
    component,
    state,
    query(requested = id) {
      results.length = 0
      document.dispatchEvent(new CustomEvent(queryEvent, { detail: requested }))
      return results
    },
  }
}

test('returns original times for each verified rendered row, excluding the pure mode sentinel', () => {
  const { query } = fixture({
    nativeList: 'transList',
    reactKey: '__reactInternalInstance$test',
    rows: [
      row('', { 'data-id': 'line_null' }),
      row('第一句'),
      row('第二句 &\u00a0译文'),
    ],
  })
  assert.deepEqual(query(), [
    {
      id,
      lines: [
        { text: '第一句', time: 0 },
        { text: '第二句 &\u00a0译文', time: 2.025 },
      ],
    },
  ])
})

test('validates the paused selected track and rejects contradictory MID or route metadata', () => {
  assert.equal(fixture({ currentMid: null }).query().length, 1)
  assert.equal(fixture({ currentMid: null, headingMid: null }).query().length, 1)
  for (const options of [
    { currentMid: 'previous' },
    { currentMid: null, indexedMid: 'previous' },
    { currentMid: null, footerMid: 'previous' },
    { headingMid: 'previous' },
    { player: 'https://example.com/n/ryqq_v2/player' },
    { player: 'https://y.qq.com/n/ryqq_v2/songDetail/sample-123' },
  ]) {
    assert.deepEqual(fixture(options).query(), [], JSON.stringify(options))
  }
  assert.deepEqual(fixture().query({ id }), [])
})

test('rejects stale, mismatched, oversized, and inconsistent lyric state', () => {
  const stale = fixture()
  stale.component.lyricData.lyricList = stale.state.lyric.slice()
  assert.deepEqual(stale.query(), [])
  for (const options of [
    { rows: [row('第一句')] },
    { rows: [row('第一句'), row('旧歌歌词')] },
    { rows: [row('第一句'), row('第二句 & 译文', {}, { hidden: true })] },
    { lyrics: [entry(3, '第一句'), entry(1, '第二句 &amp; 译文')] },
    { lyrics: [entry(0, '第一句'), entry('2.025', '第二句 &amp; 译文')] },
    { lyrics: [entry(0, '第一句'), entry(2, '第二句'.repeat(2200))] },
    { lyrics: Array.from({ length: 1025 }, () => entry(0, '第一句')) },
    { depth: 24 },
  ]) {
    assert.deepEqual(fixture(options).query(), [])
  }
})
