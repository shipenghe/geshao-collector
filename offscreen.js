// This document owns object URLs while Chrome reads their bytes.
const buffers = new Map()
const MAX_AUDIO_BYTES = 32 * 1024 * 1024
const CHUNK_BYTES = 192 * 1024
const AUDIO_TYPES = new Set([
  'audio/mpeg',
  'audio/wav',
  'audio/mp4',
  'audio/aac',
  'audio/ogg',
  'audio/flac',
])

function bufferMessage({
  kind,
  transferId,
  mime,
  size,
  offset,
  length,
  data,
  text,
}) {
  const failure = { ok: false }
  if (typeof transferId !== 'string' || !transferId) return failure
  const current = buffers.get(transferId)
  if (kind === 'BUFFER_RELEASE') {
    if (current?.url) URL.revokeObjectURL(current.url)
    buffers.delete(transferId)
    return { ok: true }
  }
  if (kind === 'BUFFER_OPEN') {
    if (
      current ||
      !AUDIO_TYPES.has(mime) ||
      !Number.isSafeInteger(size) ||
      size <= 0 ||
      size > MAX_AUDIO_BYTES
    )
      return failure
    buffers.set(transferId, { mime, size, received: 0, parts: [] })
    return { ok: true }
  }
  if (kind === 'BUFFER_TEXT') {
    if (
      current ||
      typeof text !== 'string' ||
      text.length > 256_000 ||
      (mime !== 'application/octet-stream' &&
        mime !== 'text/plain;charset=utf-8')
    )
      return failure
    const blob = new Blob([text], { type: mime })
    buffers.set(transferId, { blob })
    return { ok: true }
  }
  if (!current || current.url) return failure
  if (kind === 'BUFFER_APPEND') {
    if (
      !current.parts ||
      offset !== current.received ||
      !Number.isSafeInteger(length) ||
      length <= 0 ||
      length > CHUNK_BYTES ||
      offset + length > current.size ||
      typeof data !== 'string' ||
      data.length !== 4 * Math.ceil(length / 3)
    )
      return failure
    const binary = atob(data)
    if (binary.length !== length) return failure
    current.parts.push(
      Uint8Array.from(binary, (character) => character.charCodeAt(0))
    )
    current.received += length
    return { ok: true }
  }
  if (kind === 'BUFFER_URL') {
    if (!current.blob && current.received !== current.size) return failure
    const blob = current.blob || new Blob(current.parts, { type: current.mime })
    const url = URL.createObjectURL(blob)
    buffers.set(transferId, { url })
    return { ok: true, url }
  }
  return failure
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (
    sender.id !== chrome.runtime.id ||
    sender.tab ||
    typeof message?.kind !== 'string' ||
    !message.kind.startsWith('BUFFER_')
  )
    return
  try {
    respond(bufferMessage(message))
  } catch {
    respond({ ok: false })
  }
})
