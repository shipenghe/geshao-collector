;(() => {
  if (globalThis.GeshaoQQMusic) return

  const PLAYER_PATH = /^\/n\/ryqq(?:_v2)?\/player\/?$/
  const SONG_PATH = /^\/n\/ryqq(?:_v2)?\/songDetail\/([A-Za-z0-9_-]+)\/?$/
  const SONG_LINK = '.player_music__info a[href*="/songDetail/"]'
  const SINGER_LINK = 'a[href*="/singer/"], a[href*="/singerDetail/"]'
  const NATIVE_AUDIO =
    'audio:not([data-geshao-qq-audio]):not([data-media-saver-qq-audio]):not([data-forge-qq-audio])'
  const LYRICS_LOADING =
    /^(?:正在)?(?:歌词加载中|加载歌词中?|加载中|loading(?: lyrics)?)[\s.…。！!]*$/i
  const LYRICS_EMPTY =
    /^(?:暂无歌词|暂无可用歌词|无歌词|纯音乐[，,]?请欣赏|此歌曲为没有填词的纯音乐[，,]?请您欣赏|no lyrics(?: available)?)[\s.…。！!]*$/i
  let lastLyrics = null

  function singleLine(value) {
    return typeof value === 'string'
      ? value.replace(/\s+/g, ' ').trim().slice(0, 240)
      : ''
  }

  function parseSongLink(link) {
    if (!link) return null
    try {
      const url = new URL(link.href, location.href)
      const id = SONG_PATH.exec(url.pathname)?.[1]
      if (url.origin !== 'https://y.qq.com' || !id) return null
      return { id, path: url.pathname, url: url.origin + url.pathname }
    } catch {
      return null
    }
  }

  function listedDuration(footer) {
    const time = footer
      ?.querySelector('.player_music__time')
      ?.textContent?.match(/\/\s*(\d{1,3}(?::[0-5]\d){1,2})\s*$/)?.[1]
    if (!time) return null
    return (
      time.split(':').reduce((value, part) => value * 60 + Number(part), 0) ||
      null
    )
  }

  function readTrack(footer, native) {
    const link = footer?.querySelector(SONG_LINK)
    const song = parseSongLink(link)
    const title = singleLine(link?.textContent) || singleLine(link?.title)
    const session = globalThis.navigator?.mediaSession?.metadata
    const sessionTitle = singleLine(session?.title)
    const sessionArtist = singleLine(session?.artist)
    if (song && title) {
      const artistNames = [
        ...(footer
          .querySelector('.player_music__info')
          ?.querySelectorAll(SINGER_LINK) || []),
      ]
        .map((artist) => singleLine(artist.textContent))
        .filter(Boolean)
      return {
        song,
        track: {
          id: song.id,
          title,
          artist:
            [...new Set(artistNames)].join(' / ') ||
            (sessionTitle === title ? sessionArtist : ''),
          url: song.url,
          duration: listedDuration(footer),
        },
      }
    }
    if (!sessionTitle || native.length !== 1) return null
    const key = JSON.stringify([
      sessionTitle,
      sessionArtist,
      singleLine(session.album),
    ])
    return {
      song: null,
      track: {
        id: `media-session:${key}`,
        title: sessionTitle,
        artist: sessionArtist,
        url: location.origin + location.pathname,
        duration: listedDuration(footer),
      },
    }
  }

  function nativeCandidates(footer) {
    const elements = new Set([
      ...document.querySelectorAll(`body > ${NATIVE_AUDIO}`),
      ...(footer?.querySelectorAll(NATIVE_AUDIO) || []),
    ])
    const candidates = [...elements].filter(
      (element) => !element.ended && !element.error
    )
    const playing = candidates.filter((element) => !element.paused)
    return playing.length
      ? playing
      : candidates.filter(
          (element) => element.readyState > 0 || element.mediaKeys
        )
  }

  function usableSource(element) {
    try {
      const url = new URL(element.currentSrc || element.src)
      return (
        url.protocol === 'https:' ||
        (url.protocol === 'blob:' && url.origin === location.origin)
      )
    } catch {
      return false
    }
  }

  function completedAudio(song, scope, expectedDuration) {
    if (!song) return { reason: 'AUDIO_NOT_READY' }
    const captured = [
      ...document.querySelectorAll(
        'audio[data-geshao-qq-audio][data-geshao-qq-song]'
      ),
    ]
      .filter(
        (element) => element.getAttribute('data-geshao-qq-song') === song.path
      )
      .filter(
        (element) =>
          element.hasAttribute('data-geshao-qq-trial') === (scope === 'preview')
      )
    if (captured.length > 1) return { reason: 'AUDIO_AMBIGUOUS' }
    const [element] = captured
    if (element?.mediaKeys) return { reason: 'AUDIO_PROTECTED' }
    if (!element?.src?.startsWith('blob:') || !usableSource(element))
      return { reason: 'AUDIO_NOT_READY' }
    const listed = Number(element.getAttribute('data-geshao-qq-duration'))
    return {
      element,
      scope,
      expectedDuration:
        expectedDuration ||
        (Number.isFinite(listed) && listed > 0 ? listed : undefined),
    }
  }

  function readAudio(footer, song, native, track) {
    const trial = footer?.querySelector('.player_music__try')
    const isPreview =
      !!trial &&
      !trial.hidden &&
      trial.getAttribute('aria-hidden') !== 'true' &&
      /试听|preview/i.test(trial.textContent || '')
    if (native.length > 1) return { reason: 'AUDIO_AMBIGUOUS' }
    const [current] = native
    if (current?.mediaKeys) return { reason: 'AUDIO_PROTECTED' }
    const scope = isPreview ? 'preview' : 'unknown'
    const expectedDuration = track.duration || undefined

    // The observer marks completed public audio only after identifying the
    // current song and distinguishing trial audio from the full file.
    const completed = completedAudio(song, scope, expectedDuration)
    if (current && usableSource(current)) {
      return {
        element: current,
        scope,
        expectedDuration,
        ...(completed.element ? { alternate: completed } : {}),
      }
    }
    if (completed.reason !== 'AUDIO_NOT_READY') return completed
    return current?.currentSrc || current?.src
      ? { reason: 'AUDIO_UNAVAILABLE' }
      : completed
  }

  function clock(value) {
    const match = /^(\d{1,3}):([0-5]\d)(?:[.:](\d{1,3}))?$/.exec(
      value?.trim() || ''
    )
    if (!match) return undefined
    return (
      Number(match[1]) * 60 +
      Number(match[2]) +
      Number((match[3] || '').padEnd(3, '0')) / 1000
    )
  }

  function rowTime(row) {
    for (const [attribute, scale] of [
      ['data-start-ms', 1000],
      ['data-start-seconds', 1],
    ]) {
      const value = row.getAttribute(attribute)?.trim()
      if (!value || !/^\d+(?:\.\d+)?$/.test(value)) continue
      const seconds = Number(value) / scale
      if (Number.isFinite(seconds)) return seconds
    }
    // Legacy player versions can expose clock strings. A bare number on an
    // unqualified attribute has no reliable unit, so keep that line untimed.
    return clock(
      row.getAttribute('data-time') || row.getAttribute('data-start')
    )
  }

  function splitText(value) {
    return (value || '')
      .split(/\r\n|\n|\r/)
      .map((line) => line.trim())
      .filter(Boolean)
  }

  function parseLine(line, fallbackTime) {
    if (/^\[(?:ti|ar|al|by|re|ve|length):[^\]]*\]$/i.test(line)) return []
    const times = []
    let text = line
    while (text.startsWith('[')) {
      const close = text.indexOf(']')
      if (close === -1) break
      const time = clock(text.slice(1, close))
      if (time === undefined) break
      times.push(time)
      text = text.slice(close + 1).trim()
    }
    if (!text) return []
    if (times.length) return times.map((time) => ({ text, time }))
    return fallbackTime === undefined
      ? [{ text }]
      : [{ text, time: fallbackTime }]
  }

  function textRows(region) {
    const rows = [...region.querySelectorAll('p, li, .lrc__item')]
    if (!rows.length)
      return splitText(region.innerText || region.textContent).flatMap((line) =>
        parseLine(line)
      )
    return rows
      .filter(
        (row) => !rows.some((parent) => parent !== row && parent.contains(row))
      )
      .filter(
        (row) => !row.hidden && row.getAttribute('aria-hidden') !== 'true'
      )
      .flatMap((row) =>
        splitText(row.innerText || row.textContent).flatMap((line) =>
          parseLine(line, rowTime(row))
        )
      )
  }

  function trackLyrics(element) {
    const tracks = [...(element?.textTracks || [])]
      .filter((track) => /^(?:歌词|lyrics)$/i.test(track.label?.trim() || ''))
      .filter((track) => track.cues?.length)
    if (tracks.length !== 1) return []
    return [...tracks[0].cues].flatMap((cue) => {
      if (!Number.isFinite(cue.startTime) || cue.startTime < 0) return []
      const text = cue.getCueAsHTML?.().textContent || cue.text
      return splitText(text).map((line) => ({
        text: line,
        time: cue.startTime,
      }))
    })
  }

  function resultLyrics(lines) {
    const timed = lines.every((line) => Number.isFinite(line.time))
    if (timed) lines.sort((left, right) => left.time - right.time)
    return { status: 'ready', lines, timed }
  }

  function unavailableLyrics(reason = 'LYRICS_UNAVAILABLE') {
    return { status: 'unavailable', reason }
  }

  function playerTimeline(track, lines) {
    let timeline
    const receive = ({ detail }) => {
      if (typeof detail !== 'string' || detail.length > 256_000) return
      let result
      try {
        result = JSON.parse(detail)
      } catch {
        return
      }
      const rows = result?.lines
      if (
        result?.id !== track.id ||
        !Array.isArray(rows) ||
        rows.length !== lines.length
      )
        return
      const limit = track.duration ? track.duration + 2 : 86_400
      if (
        rows.every((row, index) => {
          return (
            row?.text === lines[index].text &&
            Number.isFinite(row.time) &&
            row.time >= 0 &&
            row.time <= limit &&
            (index === 0 || row.time >= rows[index - 1].time)
          )
        })
      )
        timeline = rows.map(({ text, time }) => ({ text, time }))
    }
    document.addEventListener('geshao:qq-lyrics-result', receive)
    try {
      document.dispatchEvent(
        new CustomEvent('geshao:qq-lyrics-query', { detail: track.id })
      )
    } finally {
      document.removeEventListener('geshao:qq-lyrics-result', receive)
    }
    return timeline
  }

  function readLyrics(track, element) {
    const cues = trackLyrics(element)
    if (cues.length) return resultLyrics(cues)
    const qqRegion = document.querySelector('#qrc_ctn')
    const region =
      qqRegion ||
      document.querySelector('#lrc_content') ||
      document.querySelector('#js_lrc_content') ||
      document.querySelector('.song_info__lyric .song_info__box')
    if (!region) return unavailableLyrics()

    const owner = region
      .closest('[data-song-mid]')
      ?.getAttribute('data-song-mid')
    const heading = parseSongLink(
      document.querySelector('.song_info__name a[href*="/songDetail/"]')
    )
    if ((owner && owner !== track.id) || (heading && heading.id !== track.id))
      return unavailableLyrics('LYRICS_LOADING')
    const lines = textRows(region)
    if (lines.length === 1 && LYRICS_LOADING.test(lines[0].text))
      return unavailableLyrics('LYRICS_LOADING')
    if (
      !lines.length ||
      (lines.length === 1 && LYRICS_EMPTY.test(lines[0].text))
    )
      return unavailableLyrics()

    const fingerprint = JSON.stringify(lines)
    if (
      !owner &&
      !heading &&
      lastLyrics &&
      lastLyrics.id !== track.id &&
      lastLyrics.fingerprint === fingerprint
    )
      return unavailableLyrics('LYRICS_LOADING')
    lastLyrics = { id: track.id, fingerprint }
    if (qqRegion && lines.some((line) => !Number.isFinite(line.time))) {
      const timeline = playerTimeline(track, lines)
      if (timeline) return resultLyrics(timeline)
    }
    return resultLyrics(lines)
  }

  function loginRequired() {
    return [...document.querySelectorAll('.yqq-dialog-wrap')].some((dialog) => {
      if (
        dialog.hidden ||
        dialog.getAttribute('aria-hidden') === 'true' ||
        !dialog.getClientRects().length
      )
        return false
      const style = globalThis.getComputedStyle?.(dialog)
      if (style?.visibility === 'hidden' || style?.opacity === '0') return false
      return [...dialog.querySelectorAll('.login-box-tit__item')].some((item) =>
        /^(?:QQ|微信)\s*登录$/i.test(singleLine(item.textContent))
      )
    })
  }

  function inspect() {
    if (
      location.origin !== 'https://y.qq.com' ||
      !PLAYER_PATH.test(location.pathname)
    )
      return {
        track: null,
        pageIssue: 'OPEN_PLAYER',
        lyrics: unavailableLyrics(),
        audio: { reason: 'AUDIO_NOT_READY' },
      }

    const footer = document.querySelector('.player__ft')
    const native = nativeCandidates(footer)
    const current = readTrack(footer, native)
    const awaitingLogin = loginRequired()
    if (!current)
      return {
        track: null,
        pageIssue: awaitingLogin ? 'LOGIN_REQUIRED' : 'TRACK_UNAVAILABLE',
        lyrics: unavailableLyrics(awaitingLogin ? 'LOGIN_REQUIRED' : undefined),
        audio: { reason: awaitingLogin ? 'LOGIN_REQUIRED' : 'AUDIO_NOT_READY' },
      }

    const { track, song } = current
    const audio = readAudio(footer, song, native, track)
    const lyrics = readLyrics(track, audio.element)
    return {
      track,
      lyrics:
        awaitingLogin && lyrics.reason === 'LYRICS_UNAVAILABLE'
          ? unavailableLyrics('LOGIN_REQUIRED')
          : lyrics,
      audio:
        awaitingLogin &&
        ['AUDIO_NOT_READY', 'AUDIO_UNAVAILABLE'].includes(audio.reason)
          ? { reason: 'LOGIN_REQUIRED' }
          : audio,
    }
  }

  globalThis.GeshaoQQMusic = { inspect }
})()
