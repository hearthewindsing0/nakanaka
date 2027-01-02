// The player's voice in, the NPC's voice out, both in the browser.
//
// In: the Web Speech API (SpeechRecognition, lang ja-JP). Free and built in:
// Chrome and Edge send the audio to their maker's speech service, Safari
// recognises on the device. Firefox has none. It only hears Japanese, so
// the turn is also recorded and written down by ElevenLabs Scribe, which
// hears English mixed in (worker/hear.ts; see useListen).
// Out: the person's ElevenLabs voice for scripted lines, voiced ahead of
// time (scripts/voice-lines-elevenlabs.mjs). Then the VOICEVOX clip
// (scripts/voice-lines.mjs), and last the browser's own Japanese voice,
// which is what a live AI reply (a line nobody has said before) gets: the
// game voices nothing at runtime, so it costs nothing per line.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { LifePerson } from './life'
import { queryClient, runMutation } from '../query/client'
import { elevenCastQuery, hearMutation, hearOnQuery } from '../query/queries'
import { canLive, liveTurn, type LiveTurn } from './live-hear'
import { clipPath, elevenClipPath, slowClipPath, voiceFor } from './voices'

/** The bits of SpeechRecognition used here (not in TS's DOM types yet). */
interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
type RecognitionCtor = new () => Recognition

const Ctor = (): RecognitionCtor | null => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const canListen = () => typeof window !== 'undefined' && !!Ctor()

const ERRORS: Record<string, string> = {
  'not-allowed': 'The microphone is blocked. Allow it in the address bar, then try again.',
  'service-not-allowed': 'This browser won’t do speech recognition here. Type instead.',
  'no-speech': 'Didn’t hear anything. Try again a little closer to the mic.',
  'audio-capture': 'No microphone found.',
  network: 'Speech recognition needs the internet (the browser sends the audio to its speech service).',
}

/**
 * Listen while the player holds Space or the mic button: `start()` opens
 * the mic and keeps it open through pauses; `stop()` (let go) says it at
 * once. Two ears at the same time:
 *
 * - the browser's speech recognition (ja-JP), free and quick, shows the
 *   words as they come (`interim`). It only knows one language, so English
 *   comes out as odd katakana or made-up kanji.
 * - a recording of the turn, sent when they let go to ElevenLabs Scribe
 *   (worker/hear.ts), which takes Japanese with English mixed in and writes
 *   each word in the language it was spoken in. Its words replace the
 *   browser's; if it's off, capped or fails, the browser's words go.
 *
 * `heard` gets the words once per turn. With only the browser, they go the
 * moment you let go (the final ones if they're in, else after LATE_MS what
 * it had so far); with Scribe, when it answers (`hearing` meanwhile).
 */
const LATE_MS = 350

/**
 * `take` (optional): offered each recorded turn first, with the browser's
 * words so far. Returning true means it will have the recording heard
 * itself (the game's AI takes it with the reply request, one trip instead
 * of two: worker/npc-reply.ts), so `heard` isn't called for that turn.
 */
export function useListen(heard: (text: string) => void, take?: (clip: Blob, words: string) => boolean) {
  const scribe = useQuery(hearOnQuery()).data === true && canRecord()
  const [listening, setListening] = useState(false)
  const [hearing, setHearing] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState<string | null>(null)
  const clearError = useCallback(() => setError(null), [])
  useEffect(() => {
    if (!error || listening) return
    const timer = window.setTimeout(clearError, 4000)
    return () => window.clearTimeout(timer)
  }, [error, listening, clearError])
  const rec = useRef<Recognition | null>(null)
  const got = useRef('')
  const mid = useRef('')
  const heardRef = useRef(heard)
  heardRef.current = heard
  const takeRef = useRef(take)
  takeRef.current = take
  /** This turn's words were handed on already (once per turn). */
  const sent = useRef(true)
  const late = useRef(0)
  /** Which turn is listening: an older recogniser still winding down
   *  mustn't touch the new turn's words. */
  const run = useRef(0)
  /** This turn's recording, for Scribe. */
  const tape = useRef<Tape | null>(null)
  /** This turn streaming to realtime Scribe (live-hear.ts), and the words
   *  it has so far (shown instead of the browser's, once there are some). */
  const live = useRef<Promise<LiveTurn | null> | null>(null)
  const liveWords = useRef('')
  /** The key or button is still held. */
  const holding = useRef(false)
  /** Scribe is still writing down a turn (the browser's words stay up,
   *  greyed, until it answers). */
  const waiting = useRef(0)
  const deliver = useCallback(() => {
    if (sent.current) return
    sent.current = true
    window.clearTimeout(late.current)
    const text = (got.current || mid.current).trim()
    const t = tape.current
    tape.current = null
    if (!t) {
      // Nothing heard: say so, rather than nothing happening at all.
      if (text) heardRef.current(text)
      else setError((e) => e ?? ERRORS['no-speech'])
      return
    }
    const letGo = performance.now()
    t.stop()
    waiting.current++
    setHearing(true)
    setInterim(liveWords.current || text)
    const lv = live.current
    live.current = null
    liveWords.current = ''
    // Realtime Scribe had the words as they talked: those, at once. If it
    // couldn't say, the recording goes with the reply as before.
    const words = lv ? lv.then((l) => (l ? l.finish() : null)).catch(() => null) : Promise.resolve(null)
    void words
      .then((w) => {
        if (!w) return t.done
        if (--waiting.current === 0) {
          setHearing(false)
          setInterim('')
        }
        heardRef.current(w)
        return undefined
      })
      .then((clip) => {
        if (clip === undefined) return null
        voiceLog?.(`clip ready ${Math.round(performance.now() - letGo)} ms after let go (${Math.round((clip?.size ?? 0) / 1024)} KB)`)
        // Taken with the reply: nothing more to do here.
        if (clip && clip.size >= MIN_CLIP && takeRef.current?.(clip, text)) {
          if (--waiting.current === 0) {
            setHearing(false)
            setInterim('')
          }
          return null
        }
        return clip ? hearClip(clip) : ''
      })
      .catch(() => '')
      .then((better) => {
        if (better === null) return
        if (--waiting.current === 0) {
          setHearing(false)
          setInterim('')
        }
        const words = better.trim() || text
        if (words) heardRef.current(words)
        else setError(ERRORS['no-speech'])
      })
  }, [])

  const start = useCallback(() => {
    const C = Ctor()
    if ((!C && !scribe) || rec.current || holding.current) return
    // Held again before the last turn's words were in: say those first.
    if (!sent.current) {
      if (!got.current || mid.current.length > got.current.length) got.current = mid.current
      deliver()
    }
    got.current = ''
    mid.current = ''
    sent.current = false
    holding.current = true
    const mine = ++run.current
    if (scribe) tape.current = record()
    live.current?.then((l) => l?.cancel()).catch(() => {})
    live.current =
      scribe && canLive()
        ? openMic().then(
            (stream) =>
              mine === run.current
                ? liveTurn(
                    stream,
                    (words) => {
                      if (mine !== run.current) return
                      liveWords.current = words
                      setInterim(words)
                    },
                    voiceLog ?? undefined,
                  )
                : null,
            () => null,
          )
        : null
    setError(null)
    setInterim('')
    setHearing(false)
    setListening(true)
    if (!C) return
    const r = new C()
    r.lang = 'ja-JP'
    r.interimResults = true
    // Through pauses, until they let go.
    r.continuous = true
    r.maxAlternatives = 1
    r.onresult = (e) => {
      if (mine !== run.current) return
      let fin = ''
      let now = ''
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i]
        if (res.isFinal) fin += res[0].transcript
        else now += res[0].transcript
      }
      got.current = fin || got.current
      // Words still being worked out after the final ones.
      mid.current = now ? fin + now : ''
      if (!now) got.current = fin
      if (!liveWords.current) setInterim(fin + now)
    }
    r.onerror = (e) => {
      if (mine !== run.current) return
      // Recording anyway: Scribe can still hear them.
      if (tape.current && e.error !== 'not-allowed') return
      if (e.error !== 'aborted') setError(ERRORS[e.error] ?? `Speech recognition failed (${e.error}).`)
    }
    r.onend = () => {
      if (rec.current === r) rec.current = null
      if (mine !== run.current) return
      // Still held and recording: the turn ends when they let go.
      if (holding.current && tape.current) return
      setListening(false)
      if (!waiting.current) setInterim('')
      deliver()
    }
    rec.current = r
    try {
      r.start()
    } catch {
      rec.current = null
      if (!tape.current) setListening(false)
    }
  }, [deliver, scribe])

  const stop = useCallback(() => {
    if (!holding.current) return
    holding.current = false
    voiceLog?.('let go')
    const r = rec.current
    rec.current = null
    setListening(false)
    if (!r) {
      // No recogniser (Firefox, or it ended by itself): only the tape.
      deliver()
      return
    }
    // All final already, or Scribe will hear it anyway: say it now.
    if (!mid.current || tape.current) {
      deliver()
      r.abort()
      return
    }
    setInterim('')
    r.stop()
    late.current = window.setTimeout(() => {
      // Take the words in progress as they are.
      if (!got.current || mid.current.length > got.current.length) got.current = mid.current
      deliver()
      r.abort()
    }, LATE_MS)
  }, [deliver])
  useEffect(
    () => () => {
      rec.current?.abort()
      tape.current?.stop()
      live.current?.then((l) => l?.cancel()).catch(() => {})
    },
    [],
  )
  return { supported: canListen() || scribe, listening, hearing, interim, error, clearError, start, stop }
}

// ---- Recording a turn, for Scribe ----

/** Whether this browser can record the mic (all current ones can). */
export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

/** The longest turn sent (the server takes about 30 seconds). */
const MAX_TURN_MS = 25_000
/** The mic stays open this long after a turn, so the next one starts at
 *  once (opening it can take a moment, and the first words would be lost). */
const KEEP_MIC_MS = 30_000

let mic: Promise<MediaStream> | null = null
let closeMic = 0

function openMic() {
  window.clearTimeout(closeMic)
  mic ??= navigator.mediaDevices
    .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    .catch((e: unknown) => {
      mic = null
      throw e
    })
  return mic
}

function closeMicLater() {
  window.clearTimeout(closeMic)
  closeMic = window.setTimeout(() => {
    const m = mic
    mic = null
    void m?.then((s) => s.getTracks().forEach((t) => t.stop())).catch(() => {})
  }, KEEP_MIC_MS)
}

/** One turn being recorded: `stop()` ends it, `done` is the clip (null if
 *  nothing was recorded). */
interface Tape {
  stop(): void
  done: Promise<Blob | null>
}

const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']

function record(): Tape {
  let stopped = false
  let recorder: MediaRecorder | null = null
  let cap = 0
  let end = () => {}
  const done = new Promise<Blob | null>((resolve) => {
    end = () => resolve(null)
    openMic().then(
      (stream) => {
        if (stopped) return resolve(null)
        const type = TYPES.find((t) => MediaRecorder.isTypeSupported(t))
        const r = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32_000 } : undefined)
        const parts: Blob[] = []
        r.ondataavailable = (e) => e.data.size && parts.push(e.data)
        r.onstop = () => {
          window.clearTimeout(cap)
          closeMicLater()
          resolve(parts.length ? new Blob(parts, { type: (r.mimeType || type || 'audio/webm').split(';')[0] }) : null)
        }
        r.start()
        recorder = r
        cap = window.setTimeout(() => r.state !== 'inactive' && r.stop(), MAX_TURN_MS)
      },
      () => resolve(null),
    )
  })
  return {
    done,
    stop() {
      if (stopped) return
      stopped = true
      if (recorder && recorder.state !== 'inactive') recorder.stop()
      else if (!recorder) end()
    },
  }
}

/** Under this, there was nothing said (a tap on the button). */
const MIN_CLIP = 2_000

/** What Scribe heard in a clip; '' when it can't say (the browser's words
 *  are used then). */
async function hearClip(clip: Blob): Promise<string> {
  if (clip.size < MIN_CLIP) return ''
  const began = performance.now()
  const res = await runMutation(hearMutation(), clip).catch(() => null)
  voiceLog?.(`heard in ${Math.round(performance.now() - began)} ms (${Math.round(clip.size / 1024)} KB)`)
  return res?.text ?? ''
}

let jaVoice: SpeechSynthesisVoice | null | undefined
const pickVoice = () => {
  if (jaVoice) return jaVoice
  const all = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('ja'))
  // Prefer the nicer network / enhanced voices where the system has them.
  jaVoice = all.find((v) => /google|natural|enhanced|premium|kyoko|o-ren/i.test(v.name)) ?? all[0] ?? null
  return jaVoice
}
if (typeof speechSynthesis !== 'undefined') speechSynthesis.addEventListener?.('voiceschanged', () => (jaVoice = undefined))

const said = new Set<SpeechSynthesisUtterance>()

/** The browser's own voice: the last resort, pitched to roughly fit. */
function systemVoice(text: string, p: LifePerson | null, onEnd?: () => void, slow = false, en = false) {
  if (typeof speechSynthesis === 'undefined') return onEnd?.()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = en ? 'en-US' : 'ja-JP'
  const v = en ? speechSynthesis.getVoices().find((x) => x.lang.startsWith('en')) : pickVoice()
  if (v) u.voice = v
  // One system voice for everyone, so pitch and pace tell people apart.
  const female = p?.gender?.startsWith('f')
  const age = p?.age ?? 35
  u.pitch = Math.min(2, Math.max(0.1, (female ? 1.25 : 0.75) + (age < 25 ? 0.15 : age > 60 ? -0.15 : 0)))
  u.rate = (age > 60 ? 0.9 : age < 25 ? 1.1 : 1) * (slow ? 0.6 : 1)
  const all = speechSynthesis.getVoices()
  voiceLog?.(`system voice: ${v?.name ?? 'none'} (${all.filter((x) => x.lang.startsWith('ja')).length} ja of ${all.length}) "${text.slice(0, 12)}"`)
  u.onstart = () => voiceLog?.('system voice started')
  u.onend = () => {
    voiceLog?.('system voice ended')
    onEnd?.()
  }
  u.onerror = (e) => {
    voiceLog?.(`system voice error ${e.error}`)
    onEnd?.()
  }
  // Kept until it's said: Safari can drop an utterance nothing points to.
  said.add(u)
  u.addEventListener('end', () => said.delete(u))
  u.addEventListener('error', () => said.delete(u))
  // A clip that failed holds the audio element: let it go, so the voice
  // isn't talking over (or under) a dead player.
  if (media && playing === media) {
    media.removeAttribute('src')
    media.load()
    playing = null
  }
  if (speechSynthesis.paused) speechSynthesis.resume()
  speechSynthesis.speak(u)
  if (voiceLog) setTimeout(() => voiceLog(`system voice state: speaking ${speechSynthesis.speaking} pending ${speechSynthesis.pending} paused ${speechSynthesis.paused}`), 1500)
}

const BASE = import.meta.env.BASE_URL
/** Whether the street has its ElevenLabs voices (the cast file is there). */
const elevenOn = () => queryClient.fetchQuery(elevenCastQuery()).catch(() => false)

/** A line in the ?voicelog box, from elsewhere (game-ai.ts). */
export const voiceNote = (msg: string) => voiceLog?.(msg)

let playing: HTMLAudioElement | null = null
let turn = 0

/** ?voicelog: what each line tried and what happened, on screen (for
 *  phones, which have no console to read). */
const voiceLog =
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('voicelog')
    ? (() => {
        const box = document.createElement('pre')
        box.style.cssText = 'position:fixed;left:4px;top:4px;z-index:99999;max-width:96vw;max-height:40vh;overflow:auto;margin:0;padding:4px 6px;font:11px/1.3 monospace;color:#fff;background:rgba(0,0,0,.75);pointer-events:none;white-space:pre-wrap'
        const lines: string[] = []
        return (msg: string) => {
          if (!box.isConnected) document.body.appendChild(box)
          lines.push(`${new Date().toISOString().slice(14, 21)} ${msg}`)
          box.textContent = lines.slice(-18).join('\n')
        }
      })()
    : null

/** One audio element for every line. iPhones only let a page play sound
 *  that a tap started: a fresh \`new Audio()\` after waiting seconds for a
 *  reply is refused (and the browser voice stays silent too). An element
 *  that played once inside a tap may play again later, so this one is
 *  unlocked on the first tap (unlockVoice) and reused. */
const media = typeof Audio !== 'undefined' ? new Audio() : null
const SILENT = 'data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA'
let unlocked = false

/** Clips play through Web Audio, the way the city sounds do: on iPhones an
 *  <audio> element told to play seconds after the tap is refused or stays
 *  silent, but an AudioContext started inside a tap keeps playing. */
let ctx: AudioContext | null = null
let source: AudioBufferSourceNode | null = null
/** Its volume, so a line can be faded out (fadeOut). */
let sourceGain: GainNode | null = null
const clips = new Map<string, Promise<AudioBuffer | null>>()

/** A clip, decoded; null when there isn't one (a missing clip comes back as
 *  the site's page, not audio). */
function clip(url: string) {
  let got = clips.get(url)
  if (!got) {
    got = fetch(url)
      .then(async (r) => {
        const type = r.headers.get('content-type') ?? ''
        if (!r.ok || !/audio|mpeg|octet/.test(type)) {
          voiceLog?.(`no clip (${r.status} ${type.split(';')[0]}) ${url.slice(-30)}`)
          return null
        }
        return ctx!.decodeAudioData(await r.arrayBuffer())
      })
      .catch((e: unknown) => {
        voiceLog?.(`clip failed ${e instanceof Error ? e.name : e} ${url.slice(-30)}`)
        return null
      })
    clips.set(url, got)
    if (clips.size > 60) clips.delete(clips.keys().next().value!)
  }
  return got
}

/** Clips the server sent along with a reply, by the URL speak() would
 *  fetch them from, for the <audio> fallback (no Web Audio yet). */
const sent = new Map<string, string>()

/** The URL speak() looks for a line's clip at (see speak below). */
function clipUrl(voice: string, text: string, how: SayHow) {
  if (how.huh) {
    const q = new URLSearchParams({ v: voice, t: text, ...(how.slow && { slow: '1' }), ...(how.sig && { sig: how.sig }), ...(how.me && { me: '1' }) })
    return `${BASE}api/voice/say?${q}`
  }
  return `${BASE}${elevenClipPath(voice, text)}`
}

/**
 * A reply's clip came inside the reply (worker/npc-reply.ts): keep it where
 * speak() will look, so the line starts right away instead of after another
 * trip to fetch it. `how` is how speak() will be asked to say it.
 */
export function primeClip(text: string, p: LifePerson, how: SayHow, base64: string) {
  const url = clipUrl(voiceFor(p), text, how)
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  const old = sent.get(url)
  if (old) URL.revokeObjectURL(old)
  sent.set(url, URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' })))
  if (sent.size > 20) {
    const [k, v] = sent.entries().next().value!
    URL.revokeObjectURL(v)
    sent.delete(k)
  }
  if (ctx) clips.set(url, ctx.decodeAudioData(bytes.buffer).catch(() => null))
}

/** A line whose voice is still coming in (streamed with the reply), by the
 *  URL speak() asks for it under: pieces of PCM as they arrive. */
interface LiveClip {
  rate: number
  pieces: Float32Array[]
  ended: boolean
  ok: boolean
  /** Told when a piece comes or it ends (the line is playing). */
  wake?: () => void
}
const live = new Map<string, LiveClip>()
/** What a streamed line is playing through, so hush() can stop it. */
let liveSources: AudioBufferSourceNode[] = []
let liveUntil = 0

/**
 * A line whose voice is streamed with the reply (game-ai.ts): speak() plays
 * the pieces as they come, so it starts a fraction of a second after the
 * line is written instead of after the whole clip is made. Once all of it
 * is in, it's kept like a primed clip for replays. A line that starts as
 * its first sentence is played by that; `whole` says what it turned out to be.
 */
export function streamClip(text: string, p: LifePerson, how: SayHow, rate: number) {
  const url = clipUrl(voiceFor(p), text, how)
  let keep = url
  const c: LiveClip = { rate, pieces: [], ended: false, ok: false }
  live.set(url, c)
  voiceLog?.('voice streaming in')
  return {
    whole(line: string) {
      keep = clipUrl(voiceFor(p), line, how)
    },
    push(b64: string) {
      const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))
      const ints = new Int16Array(bytes.buffer, 0, bytes.length >> 1)
      const f = new Float32Array(ints.length)
      for (let i = 0; i < ints.length; i++) f[i] = ints[i] / 32768
      if (!c.pieces.length) voiceLog?.('first voice piece in')
      c.pieces.push(f)
      c.wake?.()
    },
    end(ok: boolean) {
      if (c.ended) return
      c.ended = true
      c.ok = ok && c.pieces.length > 0
      c.wake?.()
      // All of it: kept for replays ("Huh?", saying it again).
      if (c.ok && ctx) {
        const n = c.pieces.reduce((t, x) => t + x.length, 0)
        const buf = ctx.createBuffer(1, n, rate)
        let at = 0
        for (const x of c.pieces) {
          buf.copyToChannel(x as Float32Array<ArrayBuffer>, 0, at)
          at += x.length
        }
        clips.set(keep, Promise.resolve(buf))
      }
      // Nobody asked for it after all: not kept waiting.
      window.setTimeout(() => live.get(url) === c && live.delete(url), 60_000)
    },
  }
}

/** Plays a streamed line piece by piece, each right after the last. false
 *  when it ended with nothing in it (speak() tries the other ways). */
function playLive(url: string, c: LiveClip, mine: () => boolean, onEnd?: () => void): Promise<boolean> {
  return new Promise((resolve) => {
    const a = ctx!
    let i = 0
    let at = 0
    let last: AudioBufferSourceNode | null = null
    let started = false
    const pump = () => {
      if (!mine()) {
        c.wake = undefined
        return resolve(true)
      }
      while (i < c.pieces.length) {
        const f = c.pieces[i++]
        const buf = a.createBuffer(1, f.length, c.rate)
        buf.copyToChannel(f as Float32Array<ArrayBuffer>, 0)
        const src = a.createBufferSource()
        src.buffer = buf
        src.connect(a.destination)
        // A little ahead at first, so the next piece is in before this ends.
        at = Math.max(at, a.currentTime + (started ? 0.01 : 0.06))
        src.start(at)
        at += buf.duration
        liveUntil = at
        liveSources.push(src)
        last = src
        if (!started) {
          started = true
          voiceLog?.(`voice playing (streamed) ${url.slice(-30)}`)
          resolve(true)
        }
      }
      if (!c.ended) return
      c.wake = undefined
      live.delete(url)
      if (!started) return resolve(false)
      const end = last!
      end.onended = () => {
        liveSources = []
        if (mine()) onEnd?.()
      }
    }
    c.wake = pump
    pump()
  })
}

/** Fetches and decodes a clip ahead of time (a filler they may say while
 *  thinking), so it plays at once when asked. */
export function warmClip(text: string, p: LifePerson, how: SayHow) {
  if (ctx) void clip(clipUrl(voiceFor(p), text, how))
}

/** The Web Audio context the first tap unlocked (null before it): other
 *  sounds that start later, away from any tap, can play through it on iOS. */
export const tappedAudio = () => ctx

/** On the first tap or key: unlock sound for lines that come later. */
export function unlockVoice() {
  if (unlocked) return
  unlocked = true
  voiceLog?.('unlock on tap')
  if (!ctx && typeof AudioContext !== 'undefined') {
    ctx = new AudioContext()
    // A silent blip inside the tap, so iOS lets this context play later.
    const b = ctx.createBufferSource()
    b.buffer = ctx.createBuffer(1, 1, 22050)
    b.connect(ctx.destination)
    b.start()
  }
  if (media && !playing) {
    media.src = SILENT
    media.play().catch(() => (unlocked = false))
  }
  // The browser voice too: a silent, empty line said inside the tap.
  if (typeof speechSynthesis !== 'undefined' && !speechSynthesis.speaking) {
    // A real (if silent) word: iOS skips an empty one, and then doesn't
    // count the tap as having unlocked the voice.
    const u = new SpeechSynthesisUtterance('あ')
    u.lang = 'ja-JP'
    u.onstart = () => voiceLog?.('voice unlock started')
    u.onend = () => voiceLog?.('voice unlock ended')
    u.volume = 0
    speechSynthesis.speak(u)
  }
}
if (typeof window !== 'undefined')
  for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, unlockVoice, { capture: true, passive: true })

/** How a line is said: `huh` lines (huh.ts) are voiced by the server when
 *  first asked for, `slow` ones slowly; `sig` is the server's signature on
 *  an easier line it wrote (Reply.easySig). */
export interface SayHow {
  huh?: boolean
  slow?: boolean
  sig?: string
  /** The player's own line (what they picked or typed), in their voice. */
  me?: boolean
  /** In English (the prologue): the browser's English voice if no clip. */
  en?: boolean
  /** Recorded ahead with VOICEVOX (the language school's classes): that
   *  clip first, slowly if `slow`, then the usual ways. */
  vv?: boolean
}

/**
 * Say a line out loud in the person's voice: their ElevenLabs clip (made
 * ahead of time), else their VOICEVOX clip, else the browser's own voice.
 */
export async function speak(text: string, p: LifePerson | null, onEnd?: () => void, how: SayHow = {}) {
  // Stage directions in （…） are read, not said.
  text = text.replace(/（[^）]*）/g, ' ').trim()
  voiceLog?.(`speak "${text.slice(0, 12)}" ${p ? voiceFor(p) : 'no voice'}`)
  hush()
  const mine = ++turn
  const voice = p ? voiceFor(p) : null
  const viaContext = async (url: string) => {
    if (!ctx) return null
    if (ctx.state !== 'running') await ctx.resume().catch(() => {})
    const streaming = live.get(url)
    if (streaming) return playLive(url, streaming, () => mine === turn, onEnd)
    const buf = await clip(url)
    if (!buf) return false
    if (mine !== turn) return true
    const src = ctx.createBufferSource()
    src.buffer = buf
    const gain = ctx.createGain()
    src.connect(gain).connect(ctx.destination)
    sourceGain = gain
    src.onended = () => {
      if (source === src) source = null
      onEnd?.()
    }
    source = src
    src.start()
    voiceLog?.(`clip playing (web audio, ${ctx.state}) ${url.slice(-30)}`)
    return true
  }
  const play = async (url: string) => (await viaContext(url)) ?? viaElement(url)
  const viaElement = (url: string) =>
    new Promise<boolean>((resolve) => {
      if (mine !== turn) return resolve(true)
      const a = media ?? new Audio()
      playing = a
      a.onended = () => onEnd?.()
      a.onerror = () => {
        voiceLog?.(`clip error ${a.error?.code ?? '?'} ${url.slice(-40)}`)
        resolve(false)
      }
      a.src = sent.get(url) ?? url
      a.play().then(
        () => {
          voiceLog?.(`clip playing ${url.slice(-40)}`)
          resolve(true)
        },
        (e: unknown) => {
          voiceLog?.(`clip refused ${e instanceof Error ? e.name : e} ${url.slice(-40)}`)
          resolve(false)
        },
      )
    })
  if (voice && how.vv) {
    if (how.slow && (await play(`${BASE}${slowClipPath(voice, text)}`))) return
    if (mine === turn && (await play(`${BASE}${clipPath(voice, text)}`))) return
    if (mine !== turn) return
  }
  if (voice && how.huh && (await elevenOn())) {
    if (await play(clipUrl(voice, text, how))) return
    // No slow clip: the browser's voice, slowly, rather than the usual pace.
    if (how.slow) {
      if (mine === turn) systemVoice(text, p, onEnd, true, how.en)
      return
    }
  }
  if (voice) {
    if (await elevenOn()) {
      if (await play(clipUrl(voice, text, {}))) return
    }
    if (mine === turn && (await play(`${BASE}${clipPath(voice, text)}`))) return
  }
  if (mine === turn) systemVoice(text, p, onEnd, how.slow, how.en)
}
voiceLog?.(`voice log on · speechSynthesis ${typeof speechSynthesis !== 'undefined' ? 'yes' : 'no'}`)

/** Fades out what's being said (over `ms`), then it's quiet: a filler
 *  cut short when the real answer is ready, the way people drop their
 *  えーと once they know what to say. Lines not played through Web Audio
 *  just stop when the next one starts (speak() hushes first). */
export function fadeOut(ms = 120): Promise<void> {
  const g = sourceGain
  if (!ctx || !source || !g) return Promise.resolve()
  const now = ctx.currentTime
  g.gain.setValueAtTime(g.gain.value, now)
  g.gain.linearRampToValueAtTime(0, now + ms / 1000)
  return new Promise((done) => window.setTimeout(done, ms))
}

/** Whether a line is being said right now (for moving lips). */
export const isSpeaking = () => (!!ctx && ctx.currentTime < liveUntil) || !!source || (!!playing && !playing.paused && !playing.ended) || (typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking)

export const hush = () => {
  turn++
  for (const s of liveSources) {
    s.onended = null
    try {
      s.stop()
    } catch {
      /* not started, or done */
    }
  }
  liveSources = []
  liveUntil = 0
  if (source) {
    source.onended = null
    try {
      source.stop()
    } catch {
      /* already done */
    }
    source = null
  }
  playing?.pause()
  playing = null
  // Only when something is being said: on iPhones a cancel() right before
  // the next speak() can leave the voice stuck, silent.
  if (typeof speechSynthesis !== 'undefined' && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel()
}
