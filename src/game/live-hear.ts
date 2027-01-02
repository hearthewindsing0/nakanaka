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

import { queryClient } from '../query/client'
import { liveTokenQuery, takeLiveToken } from '../query/queries'
import { PCM16_RATE, toPcm16 } from './pcm16'

const WS = 'wss://api.elevenlabs.io/v1/speech-to-text/realtime'
/** Scribe v3 live writes Japanese with the English a learner mixes in. */
export const LIVE_MODEL = 'scribe_v3_live'
const RATE = PCM16_RATE
/** How long after letting go to wait for the words before falling back to
 *  the recording. */
const COMMIT_WAIT_MS = 1500

/** Gets a token ready for the next turn (after each turn), so pressing
 *  the button doesn't wait for one (liveTokenQuery). The first turn fetches
 *  its own while they talk (the mic is buffered until the socket opens). */
export function warmLive() {
  if (canLive()) void queryClient.prefetchQuery(liveTokenQuery())
}

export const canLive = () => typeof WebSocket !== 'undefined' && typeof AudioContext !== 'undefined' && !new URLSearchParams(location.search).has('nolive')

function base64(pcm: Int16Array) {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

/** TEST (bench/latency, ?try=early): Scribe's own guess that they've
 *  finished, while they still hold the button. */
export const EARLY = typeof location !== 'undefined' && (new URLSearchParams(location.search).get('try') ?? '').includes('early')
export const earlyWords: { on: ((text: string) => void) | null } = { on: null }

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
  /** Words heard since the last commit. */
  let loose = false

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

  void takeLiveToken().then((token) => {
    if (dead) return
    if (!token) return fail('no token')
    const q = new URLSearchParams({ model_id: LIVE_MODEL, token, audio_format: `pcm_${RATE}`, language_code: 'ja', commit_strategy: EARLY ? 'turn_prediction' : 'manual', ...(EARLY && { eager_end_of_turn_threshold: '0.4', end_of_turn_threshold: '0.95', vad_silence_threshold_secs: '3' }) })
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
      if (m.message_type === 'partial_transcript' && m.text) {
        loose = true
        partial([...said, m.text].join(''))
      } else if (m.message_type === 'eager_end_of_turn' && m.text) {
        if (!letGo) earlyWords.on?.([...said, m.text].join('').trim())
      }
      else if (m.message_type === 'committed_transcript') {
        if (m.text) said.push(m.text)
        loose = false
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
      // Scribe ended the turn by itself already: nothing left to wait for.
      if (EARLY && said.length && !loose) {
        dead = true
        ws?.close()
        warmLive()
        return Promise.resolve(said.join('').trim())
      }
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
