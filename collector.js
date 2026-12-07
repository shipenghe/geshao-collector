;(() => {
  const MAX_AUDIO_BYTES = 32 * 1024 * 1024
  const CHUNK_SIZE = 192 * 1024
  let savedAudio = null
  let collecting = null

  const unavailable = (reason) => ({ status: 'unavailable', reason })

  async function readAudio(response) {
    if (response.status === 401 || response.status === 403)
      return unavailable('AUDIO_ACCESS_DENIED')
    if (!response.ok || !response.body) return unavailable('AUDIO_UNREADABLE')
    const declared = Number(response.headers.get('content-length'))
    const range = response.headers.get('content-range')
    let expectedBytes = response.headers.has('content-encoding') ? 0 : declared
    if (response.status === 206 || range) {
      const full = range?.match(/^bytes 0-(\d+)\/(\d+)$/i)
      if (!full || Number(full[1]) + 1 !== Number(full[2]))
        return unavailable('AUDIO_PARTIAL')
      expectedBytes = Number(full[2])
    }
    if (declared > MAX_AUDIO_BYTES || expectedBytes > MAX_AUDIO_BYTES)
      return unavailable('AUDIO_TOO_LARGE')

    const reader = response.body.getReader()
    const chunks = []
    let size = 0
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > MAX_AUDIO_BYTES) {
          await reader.cancel().catch(() => {})
          return unavailable('AUDIO_TOO_LARGE')
        }
        chunks.push(value)
      }
    } finally {
      reader.releaseLock()
    }
    if (!size) return unavailable('AUDIO_UNREADABLE')
    if (expectedBytes > 0 && size !== expectedBytes)
      return unavailable('AUDIO_PARTIAL')
    return new Blob(chunks)
  }

  async function collectAudio(candidate, track) {
    const { element, scope, expectedDuration } = candidate
    if (!element) return unavailable(candidate.reason || 'AUDIO_UNAVAILABLE')
    if (element.mediaKeys) return unavailable('AUDIO_PROTECTED')

    const url = element.currentSrc || element.src
    if (!/^(?:https:|blob:)/i.test(url || ''))
      return unavailable('AUDIO_NOT_READY')

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15_000)
    let blob
    try {
      const response = await fetch(url, { signal: controller.signal })
      blob = await readAudio(response)
    } catch {
      return unavailable(
        controller.signal.aborted ? 'AUDIO_TIMEOUT' : 'AUDIO_UNREADABLE'
      )
    } finally {
      clearTimeout(timer)
      controller.abort()
    }
    if (!(blob instanceof Blob)) return blob
    if (globalThis.GeshaoQQMusic.inspect().track?.id !== track.id)
      return unavailable('TRACK_CHANGED')
    if (element.mediaKeys) return unavailable('AUDIO_PROTECTED')
    if ((element.currentSrc || element.src) !== url)
      return unavailable('AUDIO_MISMATCH')

    const file = await globalThis.GeshaoInspectAudio(blob)
    if (!file) return unavailable('AUDIO_FORMAT')
    if (globalThis.GeshaoQQMusic.inspect().track?.id !== track.id)
      return unavailable('TRACK_CHANGED')
    if (element.mediaKeys) return unavailable('AUDIO_PROTECTED')
    if ((element.currentSrc || element.src) !== url)
      return unavailable('AUDIO_MISMATCH')

    const duration =
      Number.isFinite(file.duration) && file.duration > 0
        ? file.duration
        : undefined
    const expected =
      Number.isFinite(expectedDuration) && expectedDuration > 0
        ? expectedDuration
        : undefined
    const tolerance = expected ? Math.max(1.5, expected * 0.01) : 0
    const difference = duration && expected ? duration - expected : undefined
    if (scope === 'preview') {
      if (difference === undefined || difference >= -tolerance)
        return unavailable('AUDIO_PREVIEW_UNVERIFIED')
    } else if (difference !== undefined) {
      if (difference < -tolerance) return unavailable('AUDIO_PARTIAL')
      if (difference > tolerance) return unavailable('AUDIO_MISMATCH')
    }

    const token = crypto.randomUUID()
    savedAudio = { token, blob }
    return {
      status: 'ready',
      token,
      mime: file.mime,
      bytes: blob.size,
      scope:
        scope === 'preview'
          ? 'preview'
          : difference !== undefined
          ? 'full'
          : 'unknown',
      duration,
    }
  }

  async function collect() {
    savedAudio = null
    const { track, pageIssue, lyrics, audio } =
      globalThis.GeshaoQQMusic.inspect()
    let collected = track
      ? await collectAudio(audio, track)
      : unavailable(audio.reason)
    if (
      track &&
      audio.alternate &&
      [
        'AUDIO_UNREADABLE',
        'AUDIO_PARTIAL',
        'AUDIO_FORMAT',
        'AUDIO_PREVIEW_UNVERIFIED',
      ].includes(collected.reason)
    ) {
      if (globalThis.GeshaoQQMusic.inspect().track?.id !== track.id)
        collected = unavailable('TRACK_CHANGED')
      else if (audio.element.mediaKeys)
        collected = unavailable('AUDIO_PROTECTED')
      else {
        const alternate = await collectAudio(audio.alternate, track)
        if (
          alternate.status === 'ready' ||
          alternate.reason === 'TRACK_CHANGED'
        )
          collected = alternate
      }
    }
    return {
      ok: true,
      result: {
        track,
        pageIssue,
        lyrics,
        audio: collected,
      },
    }
  }

  async function readChunk({ token, offset, length }) {
    if (!savedAudio || savedAudio.token !== token)
      return { ok: false, reason: 'AUDIO_EXPIRED' }
    const { blob } = savedAudio
    if (
      !Number.isSafeInteger(offset) ||
      !Number.isSafeInteger(length) ||
      offset < 0 ||
      length < 1 ||
      length > CHUNK_SIZE ||
      offset + length > blob.size
    )
      return { ok: false, reason: 'DOWNLOAD_FAILED' }
    const bytes = new Uint8Array(
      await blob.slice(offset, offset + length).arrayBuffer()
    )
    let binary = ''
    for (let start = 0; start < bytes.length; start += 0x8000)
      binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000))
    return { ok: true, data: btoa(binary) }
  }

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || sender.tab) return
    let job
    if (message?.kind === 'PAGE_COLLECT') {
      collecting ||= collect().finally(() => {
        collecting = null
      })
      job = collecting
    } else if (message?.kind === 'PAGE_READ_AUDIO') {
      job = readChunk(message)
    } else {
      return
    }
    job.then(respond, () => respond({ ok: false, reason: 'COLLECTION_FAILED' }))
    return true
  })
})()
