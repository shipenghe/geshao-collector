;(() => {
  if (
    location.origin !== 'https://y.qq.com' ||
    !/^\/n\/ryqq(?:_v2)?\/player\/?$/.test(location.pathname)
  )
    return

  const MAX_LINES = 1024
  const MAX_LINE_LENGTH = 4096
  const MAX_TEXT_LENGTH = 160_000
  const SONG_PATH = /^\/n\/ryqq(?:_v2)?\/songDetail\/([A-Za-z0-9_-]+)\/?$/
  const normalizeText = (text) => text.replace(/\s+/g, ' ').trim()

  function linkMid(link) {
    if (!link) return
    const url = new URL(link.href, location.href)
    if (url.origin === location.origin) return SONG_PATH.exec(url.pathname)?.[1]
  }

  function currentLyricList(region, id) {
    const key = Object.keys(region).find((property) =>
      /^__react(?:Fiber|InternalInstance)\$/.test(property)
    )
    let fiber = key && region[key]
    for (let depth = 0; fiber && depth < 24; depth++, fiber = fiber.return) {
      const component = fiber.stateNode
      const state = component?.state
      const data = component?.lyricData
      if (!state) continue
      const selectedMid =
        state.currentMid === null &&
        Array.isArray(state.songList) &&
        Number.isInteger(state.currentIndex) &&
        state.currentIndex >= 0
          ? state.songList[state.currentIndex]?.mid
          : state.currentMid
      if (
        selectedMid === id &&
        Array.isArray(state.lyric) &&
        (state.lyric === data?.lyricList || state.lyric === data?.transList)
      )
        return state.lyric
    }
  }

  function readLines(id) {
    const region = document.querySelector('#qrc_ctn')
    const current = document.querySelector(
      '.player__ft .player_music__info a[href*="/songDetail/"]'
    )
    if (!region || linkMid(current) !== id) return
    const heading = document.querySelector(
      '.song_info__name a[href*="/songDetail/"]'
    )
    if (heading && linkMid(heading) !== id) return

    const list = currentLyricList(region, id)
    if (!list?.length || list.length > MAX_LINES) return
    const rows = [...region.children].filter(
      (row) => row.tagName === 'P' && row.getAttribute('data-id') !== 'line_null'
    )
    if (rows.length !== list.length) return

    // React's spans contain HTML entities. Parse into a detached inert template
    // only for text comparison, and export text from the verified rendered rows.
    const template = document.createElement('template')
    const lines = []
    let previousTime = -1
    let total = 0
    for (let index = 0; index < rows.length; index++) {
      const row = rows[index]
      const entry = list[index]
      const time = entry?.interval
      const html = entry?.context?.props?.dangerouslySetInnerHTML?.__html
      const visible = row.innerText ?? row.textContent
      if (
        !Number.isFinite(time) ||
        time < 0 ||
        time < previousTime ||
        typeof html !== 'string' ||
        html.length > MAX_LINE_LENGTH ||
        typeof visible !== 'string' ||
        visible.length > MAX_LINE_LENGTH ||
        row.hidden ||
        row.getAttribute('aria-hidden') === 'true'
      )
        return
      previousTime = time
      total += visible.length
      if (total > MAX_TEXT_LENGTH) return
      template.innerHTML = html
      if (normalizeText(visible) !== normalizeText(template.content.textContent))
        return
      for (const segment of visible.split(/\r\n|\n|\r/)) {
        const text = segment.trim()
        if (text) lines.push({ text, time })
      }
    }
    if (lines.length) return lines
  }

  document.addEventListener('geshao:qq-lyrics-query', ({ detail: id }) => {
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return
    try {
      const lines = readLines(id)
      if (lines)
        document.dispatchEvent(
          new CustomEvent('geshao:qq-lyrics-result', {
            detail: JSON.stringify({ id, lines }),
          })
        )
    } catch {
      // QQ can change its renderer. The isolated content script still has TXT.
    }
  })
})()
