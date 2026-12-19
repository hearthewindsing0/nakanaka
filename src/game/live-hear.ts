// Realtime Scribe: the player's words written down WHILE they hold the talk
// button, instead of after they let go.
//
// Before, the turn was recorded, and only once they let go was the whole
// clip sent off to be written down (worker/hear.ts transcribe, about half a
// second to a second). Here the mic streams to ElevenLabs' realtime Scribe
// over a WebSocket as they talk (16 kHz PCM in ~100 ms pieces); letting go
// asks it to commit, and the words are back a moment later, so the reply
// can be asked for at once, with the words and no recording.
//
// The browser never holds the ElevenLabs key: each session opens with a
// single-use token from the Worker (GET /api/voice/live), fetched ahead of
// the turn so it's ready when they press. Any failure (no token, the socket
// won't open, no words back in time) gives null, and the turn goes the
// usual way: the recording, written down on the way to the reply.

const WS = 'wss://api.elevenlabs.io/v1/speech-to-text/realtime'
/** Scribe v3 live writes Japanese with the English a learner mixes in. */
export const LIVE_MODEL = 'scribe_v3_live'
const RATE = 16000
/** How long after letting go to wait for the words before falling back to
 *  the recording. */
const COMMIT_WAIT_MS = 1500

/** The next session's token, fetched ahead (one per session), and when. */
let next: Promise<string | null> | null = null
let nextAt = 0
/** Tokens expire 15 minutes after they're made; older than this, a new one. */
const TOKEN_MS = 10 * 60_000

async function fetchToken(): Promise<string | null> {
  try {
    const res = await fetch('/api/voice/live', { credentials: 'same-origin', signal: AbortSignal.timeout(5000) })
    if (!res.ok) return null
    return ((await res.json()) as { token?: string }).token ?? null
  } catch {
    return null
  }
}

/** Gets a token ready for the next turn (after each turn), so pressing
 *  the button doesn't wait for one. The first turn fetches its own while
 *  they talk (the mic is buffered until the socket opens). */
export function warmLive() {
  if (!canLive() || next) return
  next = fetchToken()
  nextAt = Date.now()
}

const takeToken = () => {
  const t = next && Date.now() - nextAt < TOKEN_MS ? next : fetchToken()
  next = null
  return t
}

export const canLive = () => typeof WebSocket !== 'undefined' && typeof AudioContext !== 'undefined' && !new URLSearchParams(location.search).has('nolive')

/** Int16 PCM at 16 kHz from the mic's float samples at `from` Hz. */
export function toPcm16(input: Float32Array, from: number): Int16Array {
  const ratio = from / RATE
  const n = Math.floor(input.length / ratio)
  const out = new Int16Array(n)
  for (let i = 0; i < n; i++) {
    // Average the samples this one stands for (a crude low-pass).
    const a = Math.floor(i * ratio)
    const b = Math.min(input.length, Math.floor((i + 1) * ratio))
    let sum = 0
    for (let j = a; j < b; j++) sum += input[j]
    const v = Math.max(-1, Math.min(1, sum / Math.max(1, b - a)))
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff
  }
  return out
}

function base64(pcm: Int16Array) {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

export interface LiveTurn {
  /** They let go: the words, or null (use the recording instead). */
  finish(): Promise<string | null>
  /** Thrown away (a new turn, or the chat closed). */
  cancel(): void
}

/**
 * Streams one held turn to realtime Scribe. `partial` gets the words so far
 * as they're worked out (for the caption under the button).
 */
export function liveTurn(stream: MediaStream, partial: (text: string) => void, log?: (msg: string) => void): LiveTurn {
  let ws: WebSocket | null = null
  let open = false
  let dead = false
  const queue: string[] = []
  const said: string[] = []
  let committed: ((text: string | null) => void) | null = null
  let letGo = 0

  const send = (audio: string, commit = false) => {
    const msg = JSON.stringify({ message_type: 'input_audio_chunk', audio_base_64: audio, commit, sample_rate: RATE })
    if (open && ws) ws.send(msg)
    else queue.push(msg)
  }

  // The mic, cut into 16 kHz pieces (~43 ms at 48 kHz).
  const ctx = new AudioContext()
  const src = ctx.createMediaStreamSource(stream)
  const proc = ctx.createScriptProcessor(2048, 1, 1)
  proc.onaudioprocess = (e) => {
    if (dead) return
    send(base64(toPcm16(e.inputBuffer.getChannelData(0), ctx.sampleRate)))
  }
  src.connect(proc)
  // Not heard (a silent gain), but a processor only runs when it's wired up.
  const mute = ctx.createGain()
  mute.gain.value = 0
  proc.connect(mute).connect(ctx.destination)

  const stopAudio = () => {
    proc.onaudioprocess = null
    try {
      src.disconnect()
      proc.disconnect()
    } catch {
      /* already */
    }
    void ctx.close().catch(() => {})
  }
  const fail = (why: string) => {
    if (dead) return
    dead = true
    log?.(`live hearing off: ${why}`)
    stopAudio()
    committed?.(null)
    try {
      ws?.close()
    } catch {
      /* already */
    }
  }

  void takeToken().then((token) => {
    if (dead) return
    if (!token) return fail('no token')
    const q = new URLSearchParams({ model_id: LIVE_MODEL, token, audio_format: `pcm_${RATE}`, language_code: 'ja', commit_strategy: 'manual' })
    q.append('secondary_languages', 'en')
    ws = new WebSocket(`${WS}?${q}`)
    ws.onopen = () => {
      open = true
      for (const m of queue.splice(0)) ws!.send(m)
    }
    ws.onmessage = (e) => {
      let m: { message_type?: string; text?: string; error?: string }
      try {
        m = JSON.parse(String(e.data))
      } catch {
        return
      }
      if (m.message_type === 'partial_transcript' && m.text) partial([...said, m.text].join(''))
      else if (m.message_type === 'committed_transcript') {
        if (m.text) said.push(m.text)
        if (committed && letGo) {
          log?.(`live words in ${Math.round(performance.now() - letGo)} ms after let go`)
          committed(said.join('').trim() || null)
          committed = null
          ws?.close()
        }
      } else if (m.message_type && /error|exceeded|throttled|limited|overflow|exhausted|unaccepted|invalid/.test(m.message_type)) fail(`${m.message_type} ${m.error ?? ''}`.trim())
    }
    ws.onerror = () => fail('socket error')
    ws.onclose = () => {
      open = false
      if (committed) fail('closed early')
    }
  })

  return {
    finish() {
      if (dead) return Promise.resolve(null)
      letGo = performance.now()
      // What's left of the mic, then "that's the turn".
      stopAudio()
      send('', true)
      return new Promise<string | null>((resolve) => {
        committed = resolve
        window.setTimeout(() => {
          if (committed === resolve) fail('no words in time')
        }, COMMIT_WAIT_MS)
      }).finally(() => {
        dead = true
        warmLive()
      })
    },
    cancel() {
      fail('cancelled')
    },
  }
}
