const language = /^zh(?:-|$)/i.test(
  chrome.i18n?.getUILanguage?.() || navigator.language
)
  ? 'zh-CN'
  : 'en'
const chinese = language === 'zh-CN'
const text = {
  name: ['歌烧素材助手', 'Geshao Collector'],
  sections: ['页面', 'Sections'],
  collectTab: ['收集', 'Collect'],
  platformsTab: ['找素材', 'Find music'],
  collectHint: [
    '在 QQ 音乐网页播放器里播放一首歌。',
    'Play a track in the QQ Music web player.',
  ],
  collect: ['收集这首', 'Collect this track'],
  collecting: ['正在收集…', 'Collecting…'],
  qqMusic: ['QQ 音乐', 'QQ Music'],
  webPlayer: ['网页播放器', 'Web player'],
  platformDescription: [
    '识别当前曲目，尝试收集播放器已加载的音频和歌词。',
    'Identify the current track and collect audio and lyrics when the player makes them available.',
  ],
  stepOpen: ['打开一首歌，进入网页播放器。', 'Open a track in the web player.'],
  stepPlay: [
    '播放一会儿，让音频和歌词加载。',
    'Play it for a moment to load audio and lyrics.',
  ],
  stepCollect: [
    '点击插件里的「收集这首」，查看结果。',
    'Choose “Collect this track” to see what was collected.',
  ],
  openQQ: ['打开 QQ 音乐', 'Open QQ Music'],
  openPlayer: [
    '已有播放队列？打开播放器',
    'Already have a queue? Open the player',
  ],
  source: ['来源', 'Source'],
  audio: ['音频', 'Audio'],
  lyrics: ['歌词', 'Lyrics'],
  full: ['全曲', 'Full track'],
  preview: ['试听片段', 'Preview clip'],
  unknown: ['已收集', 'Collected'],
  rangeUnknown: ['全曲时长未核实', 'Full duration unverified'],
  timed: ['带时间轴', 'Timed'],
  plainText: ['纯文本', 'Plain text'],
  originalTimeline: [
    '歌词按原曲计时，试听文件可能从中途开始。',
    'Lyric times follow the full track. The preview may start later.',
  ],
  saveAudio: ['下载音频', 'Download audio'],
  copyLyrics: ['复制歌词', 'Copy lyrics'],
  saveLrc: ['保存 LRC', 'Save LRC'],
  saveTxt: ['保存 TXT', 'Save TXT'],
  showLyrics: ['查看全部歌词', 'View all lyrics'],
  hideLyrics: ['收起歌词', 'Collapse lyrics'],
  copied: [
    '歌词已复制，可在歌烧里粘贴。',
    'Lyrics copied. You can paste them into Geshao.',
  ],
  copyFailed: [
    '未能复制歌词，可直接保存为文件。',
    'Couldn’t copy the lyrics. You can save them as a file.',
  ],
  saved: ['下载完成', 'Downloaded'],
  downloadStarted: [
    '下载已发起，请查看浏览器的下载记录。',
    'Download started. Check your browser’s downloads.',
  ],
  UNSUPPORTED_PAGE: [
    '当前页面不是 QQ 音乐。可以从「找素材」打开网页版。',
    'This tab is outside QQ Music. Open QQ Music from “Find music”.',
  ],
  OPEN_PLAYER: [
    '请在 QQ 音乐中开始播放，再到网页播放器标签页收集。',
    'Start playback in QQ Music, then collect from the web player tab.',
  ],
  LOGIN_REQUIRED: [
    'QQ 音乐正在提示登录，这部分素材还没提供。可以在 QQ 音乐登录后重试。',
    'QQ Music is asking you to sign in before providing this material. Sign in on QQ Music and try again.',
  ],
  NO_TRACK: [
    '播放器还没有可识别的歌曲。请先播放一首歌。',
    'No track identified. Start playing a song first.',
  ],
  TRACK_UNAVAILABLE: [
    '暂时读不到当前曲目信息。请确认播放器已开始播放后重试。',
    'Track details are unavailable. Start playback and try again.',
  ],
  LYRICS_NOT_LOADED: [
    '播放器还没加载歌词。等歌词出现后再收集一次。',
    'Lyrics haven’t loaded. Try again when they appear in the player.',
  ],
  LYRICS_LOADING: [
    '播放器还没加载歌词。等歌词出现后再收集一次。',
    'Lyrics haven’t loaded. Try again when they appear in the player.',
  ],
  LYRICS_UNAVAILABLE: [
    '当前播放器没有可读取的歌词。',
    'The player has no readable lyrics for this track.',
  ],
  NO_LYRICS: [
    '播放器未提供可收集的歌词。',
    'The player did not provide lyrics to collect.',
  ],
  AUDIO_PROTECTED: [
    '当前音源受保护，无法作为普通音频文件保存。',
    'This protected audio source cannot be saved as a standard audio file.',
  ],
  AUDIO_UNAVAILABLE: [
    '播放器没有提供可读取的音源。',
    'The player did not provide a readable audio source.',
  ],
  AUDIO_NOT_READY: [
    '播放器还在加载音频。让歌曲继续播放一会儿再试。',
    'Audio is still loading. Let the track play a little longer and retry.',
  ],
  AUDIO_AMBIGUOUS: [
    '页面同时提供了多个音源，暂时无法确认哪个对应这首歌。',
    'Several audio sources are present. The source for this track could not be identified.',
  ],
  AUDIO_FORMAT: [
    '读到了音频数据，但它的格式无法作为普通音频文件导出。',
    'Audio data was found in a format that cannot be exported as a standard audio file.',
  ],
  AUDIO_PARTIAL: [
    '目前只读到未完整加载的音频数据。播放一会儿后可再试。',
    'Only incomplete audio data was available. Let it play longer and try again.',
  ],
  AUDIO_UNREADABLE: [
    '找到了音源，但浏览器或网站没有允许读取文件。',
    'An audio source was found, but the browser or site did not allow its file to be read.',
  ],
  AUDIO_ACCESS_DENIED: [
    '音源服务器拒绝了文件读取请求。',
    'The audio server denied access to the file.',
  ],
  AUDIO_TIMEOUT: [
    '读取音频超时。请检查网络后重试。',
    'The audio request timed out. Check your connection and try again.',
  ],
  AUDIO_MISMATCH: [
    '取得的音频时长与当前曲目不一致，无法确认是同一版本。',
    'The audio duration differs from the current track. The version could not be confirmed.',
  ],
  AUDIO_PREVIEW_UNVERIFIED: [
    '播放器处于试听模式，暂时无法确认可保存的试听片段。',
    'The player is in preview mode, but a downloadable preview could not be verified.',
  ],
  AUDIO_TOO_LARGE: [
    '音频文件超过本次收集的大小上限。',
    'This audio file exceeds the collection size limit.',
  ],
  TRACK_CHANGED: [
    '收集时歌曲切换了。请对当前播放的歌曲再收集一次。',
    'The track changed during collection. Collect the current track again.',
  ],
  AUDIO_EXPIRED: [
    '暂存的音频已失效，请重新收集这首歌。',
    'The temporary audio has expired. Collect this track again.',
  ],
  DOWNLOAD_FAILED: [
    '浏览器未能保存文件。可在下载记录中查看详情。',
    'The browser couldn’t save the file. See its downloads for details.',
  ],
  DOWNLOAD_CANCELLED: ['下载已取消。', 'Download cancelled.'],
  PAGE_UNAVAILABLE: [
    '暂时连不上播放页。请刷新网页，播放后再试。',
    'The player tab is unavailable. Refresh it, start playback, then try again.',
  ],
  COLLECTION_IN_PROGRESS: [
    '已经在收集这首歌，请稍等。',
    'This track is already being collected.',
  ],
  COLLECTION_FAILED: [
    '这次收集没有完成。请确认播放器正在播放，然后重试。',
    'Collection did not finish. Make sure the player is playing and try again.',
  ],
}
const t = (key) => (text[key] || text.COLLECTION_FAILED)[chinese ? 0 : 1]
const formats = {
  'audio/mpeg': 'MP3',
  'audio/wav': 'WAV',
  'audio/mp4': 'M4A',
  'audio/aac': 'AAC',
  'audio/ogg': 'OGG',
  'audio/flac': 'FLAC',
}
const number = new Intl.NumberFormat(language, { maximumFractionDigits: 1 })
const collectTab = document.getElementById('show-collector')
const platformsTab = document.getElementById('show-platforms')
const collector = document.getElementById('collector')
const platforms = document.getElementById('platforms')
const collectButton = document.getElementById('collect-track')
const resultNode = document.getElementById('result')
const notice = document.getElementById('notice')
let requestVersion = 0

document.documentElement.lang = language
document.title = t('name')
document.querySelector('nav').setAttribute('aria-label', t('sections'))
for (const node of document.querySelectorAll('[data-text]'))
  node.textContent = t(node.dataset.text)

function node(tag, className, value) {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (value) element.textContent = value
  return element
}

function showTab(tab) {
  const collecting = tab === collectTab
  collector.hidden = !collecting
  platforms.hidden = collecting
  collectTab.setAttribute('aria-pressed', String(collecting))
  platformsTab.setAttribute('aria-pressed', String(!collecting))
}

collectTab.addEventListener('click', () => showTab(collectTab))
platformsTab.addEventListener('click', () => showTab(platformsTab))

function showNotice(value, tone = '') {
  notice.textContent = value
  notice.dataset.tone = tone
  notice.hidden = !value
}

function durationLabel(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return ''
  const total = Math.floor(seconds)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function sizeLabel(bytes) {
  if (!Number.isSafeInteger(bytes) || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${number.format(bytes / 1024)} KB`
  return `${number.format(bytes / (1024 * 1024))} MB`
}

function joined(values) {
  return values.filter(Boolean).join(' · ')
}

function section(title, status = '') {
  const element = node('section', 'result-section')
  const heading = node('header', 'section-heading')
  heading.append(node('h3', '', t(title)))
  if (status) heading.append(node('span', '', status))
  element.append(heading)
  return element
}

function actions(...buttons) {
  const element = node('div', 'actions')
  element.append(...buttons)
  return element
}

function button(label, onClick) {
  const element = node('button', 'secondary', t(label))
  element.type = 'button'
  element.addEventListener('click', () => onClick(element))
  return element
}

async function download(kind, fields, target) {
  target.disabled = true
  showNotice('')
  try {
    const response = await chrome.runtime.sendMessage({ kind, ...fields })
    if (!response?.ok) {
      showNotice(t(response?.reason || 'DOWNLOAD_FAILED'), 'error')
      return
    }
    const filename = response.filename ? ` · ${response.filename}` : ''
    showNotice(
      response.state === 'pending'
        ? t('downloadStarted')
        : t('saved') + filename
    )
  } catch {
    showNotice(t('DOWNLOAD_FAILED'), 'error')
  } finally {
    target.disabled = false
  }
}

async function copyLyrics(plainText, target) {
  try {
    await navigator.clipboard.writeText(plainText)
    showNotice(t('copied'))
  } catch {
    const input = node('textarea', 'clipboard-source')
    input.value = plainText
    input.readOnly = true
    document.body.append(input)
    input.select()
    let copied = false
    try {
      copied = document.execCommand('copy')
    } catch {
      // Saving the lyric file remains available.
    } finally {
      input.remove()
      target.focus()
    }
    showNotice(t(copied ? 'copied' : 'copyFailed'), copied ? '' : 'error')
  }
}

function renderTrack(track) {
  const header = node('header', 'track')
  const metadata = node('div')
  metadata.append(node('h2', 'track-title', track.title))
  const details = joined([track.artist, durationLabel(track.duration)])
  if (details) metadata.append(node('p', 'detail', details))
  header.append(metadata)
  try {
    const url = new URL(track.url)
    if (url.origin === 'https://y.qq.com' && !url.username && !url.password) {
      const link = node('a', 'text-link', t('source'))
      link.href = url.href
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      header.append(link)
    }
  } catch {
    // Metadata can still be shown when the track URL is unavailable.
  }
  return header
}

function renderAudio(audio) {
  if (audio?.status !== 'ready') {
    const element = section('audio')
    element.append(node('p', 'detail', t(audio?.reason || 'AUDIO_UNAVAILABLE')))
    return element
  }
  const scope = ['full', 'preview'].includes(audio.scope)
    ? audio.scope
    : 'unknown'
  const element = section('audio', t(scope))
  const details = joined([
    formats[audio.mime],
    durationLabel(audio.duration),
    sizeLabel(audio.bytes),
    scope === 'unknown' ? t('rangeUnknown') : '',
  ])
  if (details) element.append(node('p', 'detail', details))
  element.append(
    actions(
      button('saveAudio', (target) =>
        download('SAVE_AUDIO', { token: audio.token }, target)
      )
    )
  )
  return element
}

function lyricPreview(lines) {
  if (lines.length <= 2) {
    const card = node('div', 'lyrics')
    card.append(node('p', 'lyric-excerpt', lines.join('\n')))
    return card
  }

  // Skip leading credit lines in the preview without changing the export.
  const firstLyric = lines.findIndex(
    (line) =>
      !/^(?:词|曲|作词|作曲|演唱|编曲|制作人|混音|歌手)\s*[:：]/.test(line)
  )
  const start = Math.max(0, firstLyric)
  const initial = lines.slice(start, start + 2).join('\n')
  const card = node('details', 'lyrics')
  const summary = node('summary')
  summary.append(
    node('span', 'lyric-excerpt', initial),
    node('span', 'lyrics-expand', t('showLyrics')),
    node('span', 'lyrics-collapse', t('hideLyrics'))
  )
  card.append(summary, node('p', 'lyric-lines', lines.join('\n')))
  return card
}

function renderLyrics(lyrics, audioScope) {
  const lines =
    lyrics?.status === 'ready'
      ? lyrics.lines.map((line) => line.text).filter(Boolean)
      : []
  if (!lines.length) {
    const element = section('lyrics')
    element.append(
      node('p', 'detail', t(lyrics?.reason || 'LYRICS_UNAVAILABLE'))
    )
    return element
  }

  const element = section('lyrics', t(lyrics.timed ? 'timed' : 'plainText'))
  if (lyrics.timed && audioScope === 'preview')
    element.append(node('p', 'detail', t('originalTimeline')))
  element.append(
    actions(
      button('copyLyrics', (target) => copyLyrics(lines.join('\n'), target)),
      button(lyrics.timed ? 'saveLrc' : 'saveTxt', (target) =>
        download('SAVE_LYRICS', {}, target)
      )
    ),
    lyricPreview(lines)
  )
  return element
}

function render(result) {
  if (!result) {
    resultNode.replaceChildren()
    return
  }
  if (!result.track) {
    resultNode.replaceChildren(
      node('p', 'notice', t(result.pageIssue || 'TRACK_UNAVAILABLE'))
    )
    return
  }
  const card = node('article', 'result')
  card.append(
    renderTrack(result.track),
    renderAudio(result.audio),
    renderLyrics(result.lyrics, result.audio?.scope)
  )
  resultNode.replaceChildren(card)
}

collectButton.addEventListener('click', async () => {
  requestVersion += 1
  collectButton.disabled = true
  collectButton.textContent = t('collecting')
  collector.setAttribute('aria-busy', 'true')
  showNotice('')
  resultNode.replaceChildren()
  try {
    const response = await chrome.runtime.sendMessage({ kind: 'COLLECT_TRACK' })
    if (!response?.ok)
      showNotice(t(response?.reason || 'COLLECTION_FAILED'), 'error')
    else render(response.result)
  } catch {
    showNotice(t('PAGE_UNAVAILABLE'), 'error')
  } finally {
    collector.setAttribute('aria-busy', 'false')
    collectButton.disabled = false
    collectButton.textContent = t('collect')
  }
})

async function restore() {
  const version = requestVersion
  try {
    const response = await chrome.runtime.sendMessage({ kind: 'GET_RESULT' })
    if (version === requestVersion && response?.ok) render(response.result)
  } catch {
    // Opening the popup without a previous result is a valid first state.
  }
}
void restore()
