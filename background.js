const CHUNK_BYTES = 192 * 1024
const MAX_AUDIO_BYTES = 32 * 1024 * 1024
const MIME_EXTENSIONS = {
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
  'audio/flac': 'flac',
}
const popupUrl = chrome.runtime.getURL('popup.html')
const collections = new Map()
const downloadWaiters = new Map()
const settlingDownloads = new Set()
let offscreenReady

function resultKey(tabId) {
  return `collection:${tabId}`
}

function downloadKey(downloadId) {
  return `download:${downloadId}`
}

function qqPage(raw) {
  let url
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.origin !== 'https://y.qq.com') return null
  const player = /^\/n\/ryqq(?:_v2)?\/player\/?$/.test(url.pathname)
  const detail = /^\/n\/ryqq(?:_v2)?\/songDetail\/[^/]+\/?$/.test(url.pathname)
  return player ? 'player' : detail ? 'detail' : null
}

async function collect(tab, page) {
  if (collections.has(tab.id))
    return { ok: false, reason: 'COLLECTION_IN_PROGRESS' }
  const pending = {}
  const key = resultKey(tab.id)
  collections.set(tab.id, pending)
  try {
    await chrome.storage.session.remove(key)
    let response
    try {
      response = await chrome.tabs.sendMessage(
        tab.id,
        { kind: 'PAGE_COLLECT' },
        { frameId: 0 }
      )
    } catch {
      return {
        ok: false,
        reason: page === 'detail' ? 'OPEN_PLAYER' : 'PAGE_UNAVAILABLE',
      }
    }
    if (!response?.ok)
      return { ok: false, reason: response?.reason || 'COLLECTION_FAILED' }
    if (collections.get(tab.id) !== pending)
      return { ok: false, reason: 'PAGE_UNAVAILABLE' }
    if (!response.result) return { ok: false, reason: 'COLLECTION_FAILED' }
    await chrome.storage.session.set({
      [key]: { url: tab.url, result: response.result },
    })
    return { ok: true, result: response.result }
  } finally {
    if (collections.get(tab.id) === pending) collections.delete(tab.id)
  }
}

function fileBase(track) {
  let name = [track?.title, track?.artist]
    .filter(Boolean)
    .join(' - ')
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+|[. ]+$/g, '')
  name = [...name]
    .slice(0, 100)
    .join('')
    .replace(/[. ]+$/g, '')
  if (!name || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))
    return 'QQ Music'
  return name
}

function lyricFile(lyrics, track) {
  const lines = lyrics.lines.filter(
    ({ text }) => typeof text === 'string' && text.trim()
  )
  const timed =
    lyrics.timed &&
    lines.every(({ time }) => Number.isFinite(time) && time >= 0)
  if (!timed)
    return {
      text: lines.map(({ text }) => text).join('\n') + '\n',
      extension: 'txt',
    }

  const tags = []
  for (const [tag, value] of [
    ['ti', track?.title],
    ['ar', track?.artist],
  ]) {
    if (value) tags.push(`[${tag}:${value.replace(/[\[\]\r\n]/g, ' ')}]`)
  }
  const pad = (value) => String(value).padStart(2, '0')
  const synchronized = lines.map(({ text, time }) => {
    const ticks = Math.round(time * 1000)
    const minutes = Math.floor(ticks / 60_000)
    const seconds = Math.floor((ticks % 60_000) / 1000)
    const fraction = String(ticks % 1000)
      .padStart(3, '0')
      .replace(/0$/, '')
    return `[${pad(minutes)}:${pad(seconds)}.${fraction}]${text}`
  })
  return {
    text: [...tags, ...synchronized].join('\n') + '\n',
    extension: 'lrc',
  }
}

function ensureOffscreen() {
  if (!offscreenReady) {
    offscreenReady = (async () => {
      const document = 'offscreen.html'
      const exists = chrome.offscreen.hasDocument
        ? await chrome.offscreen.hasDocument()
        : (
            await chrome.runtime.getContexts({
              contextTypes: ['OFFSCREEN_DOCUMENT'],
              documentUrls: [chrome.runtime.getURL(document)],
            })
          ).length > 0
      if (exists) return
      await chrome.offscreen.createDocument({
        url: document,
        reasons: ['BLOBS'],
        justification:
          'Hold collected song and lyric files while Chrome saves them.',
      })
    })().finally(() => {
      offscreenReady = undefined
    })
  }
  return offscreenReady
}

async function buffer(kind, transferId, fields) {
  const response = await chrome.runtime.sendMessage({
    kind,
    transferId,
    ...fields,
  })
  if (!response?.ok) throw new Error('DOWNLOAD_FAILED')
  return response
}

async function releaseBuffer(transferId) {
  await buffer('BUFFER_RELEASE', transferId).catch(() => {})
}

async function audioBuffer(tabId, transferId, audio) {
  await buffer('BUFFER_OPEN', transferId, {
    mime: audio.mime,
    size: audio.bytes,
  })
  for (let offset = 0; offset < audio.bytes; offset += CHUNK_BYTES) {
    const length = Math.min(CHUNK_BYTES, audio.bytes - offset)
    let part
    try {
      part = await chrome.tabs.sendMessage(
        tabId,
        {
          kind: 'PAGE_READ_AUDIO',
          token: audio.token,
          offset,
          length,
        },
        { frameId: 0 }
      )
    } catch {
      return { ok: false, reason: 'AUDIO_EXPIRED' }
    }
    if (!part?.ok) return { ok: false, reason: part?.reason || 'AUDIO_EXPIRED' }
    await buffer('BUFFER_APPEND', transferId, {
      offset,
      length,
      data: part.data,
    })
  }
  return { ok: true }
}

async function settleDownload(downloadId, state, error) {
  const key = downloadKey(downloadId)
  const record = (await chrome.storage.session.get(key))[key]
  if (!record || settlingDownloads.has(downloadId)) return
  settlingDownloads.add(downloadId)
  try {
    let result = {
      ok: false,
      reason:
        error === 'USER_CANCELED' ? 'DOWNLOAD_CANCELLED' : 'DOWNLOAD_FAILED',
    }
    if (state === 'complete') {
      const [file] = await chrome.downloads
        .search({ id: downloadId })
        .catch(() => [])
      const actualName = file?.filename?.split(/[/\\]/).pop()
      result = { ok: true, filename: actualName || record.filename }
    }
    await chrome.storage.session.remove(key).catch(() => {})
    await releaseBuffer(record.transferId)
    downloadWaiters.get(downloadId)?.(result)
  } finally {
    settlingDownloads.delete(downloadId)
  }
}

async function awaitDownload(downloadId, filename, transferId) {
  let timer
  const completion = new Promise((resolve) =>
    downloadWaiters.set(downloadId, resolve)
  )
  try {
    try {
      await chrome.storage.session.set({
        [downloadKey(downloadId)]: { transferId, filename },
      })
    } catch (error) {
      await chrome.downloads.cancel(downloadId).catch(() => {})
      throw error
    }
    // A save dialog can wait on the user. Keep the buffer alive and report
    // pending rather than treating a download ID as completion.
    const pending = new Promise((resolve) => {
      timer = setTimeout(
        () => resolve({ ok: true, filename, state: 'pending' }),
        20_000
      )
    })
    const [file] = await chrome.downloads
      .search({ id: downloadId })
      .catch(() => [])
    if (file?.state === 'complete' || file?.state === 'interrupted')
      await settleDownload(downloadId, file.state, file.error)
    return await Promise.race([completion, pending])
  } finally {
    clearTimeout(timer)
    downloadWaiters.delete(downloadId)
  }
}

async function saveMedia(tabId, result, message) {
  const audio = result?.audio
  const lyrics = result?.lyrics
  const isAudio = message.kind === 'SAVE_AUDIO'
  if (
    isAudio &&
    (audio?.status !== 'ready' ||
      typeof message.token !== 'string' ||
      !message.token ||
      message.token !== audio.token)
  )
    return { ok: false, reason: 'AUDIO_EXPIRED' }
  if (!isAudio && (lyrics?.status !== 'ready' || !lyrics.lines?.length))
    return { ok: false, reason: 'LYRICS_UNAVAILABLE' }

  const extension = isAudio ? MIME_EXTENSIONS[audio.mime] : null
  if (
    isAudio &&
    (!extension ||
      !Number.isSafeInteger(audio.bytes) ||
      audio.bytes <= 0 ||
      audio.bytes > MAX_AUDIO_BYTES)
  )
    return { ok: false, reason: 'AUDIO_FORMAT' }
  const transferId = crypto.randomUUID()
  let tracked = false
  try {
    await ensureOffscreen()
    let filename = fileBase(result.track)
    if (isAudio) {
      const prepared = await audioBuffer(tabId, transferId, audio)
      if (!prepared.ok) return prepared
      if (audio.scope === 'preview') filename += ' - preview'
      filename += '.' + extension
    } else {
      const file = lyricFile(lyrics, result.track)
      filename += '.' + file.extension
      // Chrome can rename unknown extensions to .txt for text/plain blobs.
      const mime =
        file.extension === 'lrc'
          ? 'application/octet-stream'
          : 'text/plain;charset=utf-8'
      await buffer('BUFFER_TEXT', transferId, { text: file.text, mime })
    }
    const { url } = await buffer('BUFFER_URL', transferId)
    const downloadId = await chrome.downloads.download({
      url,
      filename,
      conflictAction: 'uniquify',
      saveAs: false,
    })
    if (!Number.isInteger(downloadId))
      return { ok: false, reason: 'DOWNLOAD_FAILED' }
    const outcome = await awaitDownload(downloadId, filename, transferId)
    tracked = true
    return outcome
  } catch {
    return { ok: false, reason: 'DOWNLOAD_FAILED' }
  } finally {
    if (!tracked) await releaseBuffer(transferId)
  }
}

async function handle(message) {
  const [tab] = await chrome.tabs.query({
    active: true,
    lastFocusedWindow: true,
  })
  const page = qqPage(tab?.url)
  if (!Number.isInteger(tab?.id) || !page) {
    return message.kind === 'GET_RESULT'
      ? { ok: true, result: null }
      : { ok: false, reason: 'UNSUPPORTED_PAGE' }
  }
  if (message.kind === 'COLLECT_TRACK') return collect(tab, page)

  const key = resultKey(tab.id)
  const cached = (await chrome.storage.session.get(key))[key]
  const result = cached?.url === tab.url ? cached.result : null
  if (message.kind === 'GET_RESULT') return { ok: true, result }
  if (collections.has(tab.id))
    return { ok: false, reason: 'COLLECTION_IN_PROGRESS' }
  return saveMedia(tab.id, result, message)
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (
    sender.id !== chrome.runtime.id ||
    sender.url !== popupUrl ||
    !['GET_RESULT', 'COLLECT_TRACK', 'SAVE_AUDIO', 'SAVE_LYRICS'].includes(
      message?.kind
    )
  )
    return
  handle(message).then(respond, () =>
    respond({ ok: false, reason: 'COLLECTION_FAILED' })
  )
  return true
})

chrome.downloads.onChanged.addListener(({ id, state, error }) => {
  if (state?.current === 'complete' || state?.current === 'interrupted')
    void settleDownload(id, state.current, error?.current).catch(() => {})
})

function forgetTab(tabId) {
  collections.delete(tabId)
  void chrome.storage.session.remove(resultKey(tabId)).catch(() => {})
}

chrome.tabs.onRemoved.addListener(forgetTab)
chrome.tabs.onUpdated.addListener((tabId, changes) => {
  if (changes.status === 'loading' || changes.url) forgetTab(tabId)
})
