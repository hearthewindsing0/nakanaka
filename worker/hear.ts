// POST /api/voice/hear: what the player just said into the mic, written
// down by ElevenLabs Scribe (speech to text).
//
// The browser's own speech recognition listens for one language at a time,
// and the game sets it to Japanese, so a learner's English ("I want to go
// to the station" or "コーヒー, uh, medium size") comes out as odd katakana
// or made-up kanji. Scribe v3 takes Japanese as the main language and
// English as a second one, and writes each word in the language it was
// spoken in (it never translates). The browser still shows the words as
// they come; this replaces them once the player lets go.
//
// Body: the recorded turn (webm/opus from Chrome, mp4/aac from Safari),
// at most MAX_BYTES. Answer: { text }. Any failure answers an error and the
// game keeps the browser's words.
//
// Paid per second of audio ($0.20 an hour on ElevenLabs Starter, about
// $0.0003 for a 5 second turn), so it is capped like the voices: a few a
// minute and PER_NETWORK a day per network, PER_DAY for everyone.
//
// GET /api/voice/hear: { on } whether the game can hear this way at all.
//
// GET /api/voice/live: { token } a single-use ElevenLabs token for one
// realtime Scribe session (scribe_v3_live), so the browser can stream the
// mic to Scribe while the button is held and have the words the moment
// they let go (src/game/live-hear.ts). The key never leaves the Worker; the
// token works once, for at most LIVE_SECONDS, and expires in 15 minutes.
// Counted against the same caps as a recorded turn.

import type { AiEnv } from './npc-reply'
import { giveBack, minute, takeMany, tokyoDay } from './usage'
import { networkOf } from './abuse'

const API = 'https://api.elevenlabs.io/v1/speech-to-text'
/** The model that takes a second language (secondary_language_codes). */
export const STT_MODEL = 'scribe_v3'
/** About 30 seconds of compressed speech; a turn is a sentence or two. */
export const MAX_BYTES = 600_000
const PER_MINUTE = 15
/** A long evening of chatting from one home. */
export const PER_NETWORK = 300
/** About 4 hours of 5 second turns: at most ~$0.80 a day. */
export const PER_DAY = 3000

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

/** Scribe tags noises like (laughs) or [cough] in brackets; the reply only
 *  wants the words. */
export const cleanHeard = (text: string) =>
  text
    .replace(/[([（【][^)\]）】\n]{1,30}[)\]）】]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** The kinds of recording Scribe takes, as a file name extension. */
const extOf = (type: string) => (type.includes('mp4') || type.includes('aac') || type.includes('m4a') ? 'm4a' : type.includes('ogg') ? 'ogg' : type.includes('wav') ? 'wav' : 'webm')

/**
 * What the player said in a recorded turn, written down by Scribe, within
 * the caps (one trip to the database for all three). Also used by the
 * reply endpoint, which takes the recording with the reply request
 * (worker/npc-reply.ts) so hearing and answering are one trip for the game.
 */
export async function transcribe(env: AiEnv, ip: string, body: ArrayBuffer, type: string, also: string[] = ['en']): Promise<{ text: string } | { error: string; status: number }> {
  if (!env.ELEVENLABS_API_KEY) return { error: 'off', status: 503 }
  if (!/^(audio|video)\//.test(type)) return { error: 'not audio', status: 415 }
  if (!body.byteLength) return { error: 'empty', status: 400 }
  if (body.byteLength > MAX_BYTES) return { error: 'too long', status: 413 }
  const full = await capped(env, ip)
  if (full) return full
  const form = new FormData()
  form.append('model_id', STT_MODEL)
  form.append('file', new Blob([body], { type }), `turn.${extOf(type)}`)
  form.append('language_code', 'ja')
  // Repeated once per language (a JSON list isn't accepted).
  for (const l of also) form.append('secondary_language_codes', l)
  form.append('tag_audio_events', 'false')
  form.append('diarize', 'false')
  try {
    const res = await fetch(API, { method: 'POST', headers: { 'xi-api-key': env.ELEVENLABS_API_KEY }, body: form })
    if (!res.ok) {
      console.error('Scribe failed', res.status, (await res.text()).slice(0, 300))
      return { error: 'hearing failed', status: 502 }
    }
    const out = (await res.json()) as { text?: string }
    return { text: cleanHeard(out.text ?? '') }
  } catch (e) {
    console.error('Scribe failed', e instanceof Error ? e.message : e)
    return { error: 'hearing failed', status: 502 }
  }
}

/** Longest realtime session a token opens (a turn is capped at 25 s). */
export const LIVE_SECONDS = 30

/** Takes one turn from the hearing caps; null when there's room. */
async function capped(env: AiEnv, ip: string): Promise<{ error: string; status: number } | null> {
  const day = tokyoDay()
  const steps: [string, string, number][] = [
    [minute(), `hear:${ip}`, PER_MINUTE],
    [day, `hear:${ip}`, PER_NETWORK],
    [day, 'ai:hear', PER_DAY],
  ]
  const got = await takeMany(env.DB, steps)
  const full = got.findIndex((n) => !n)
  if (full < 0) return null
  await giveBack(env.DB, steps.filter((_, i) => got[i]).map(([d, w]) => [d, w]))
  return { error: full === 0 ? 'slow down' : 'daily cap', status: 429 }
}

/** A single-use token for one realtime Scribe session. */
export async function liveToken(req: Request, env: AiEnv): Promise<Response> {
  if (req.method !== 'GET') return new Response('Method not allowed', { status: 405 })
  if (!env.ELEVENLABS_API_KEY) return json({ error: 'off' }, 503)
  // The game's own page only (a browser always says where a fetch is from).
  const site = req.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin') return json({ error: 'wrong origin' }, 403)
  const full = await capped(env, networkOf(req).narrow)
  if (full) return json({ error: full.error }, full.status)
  try {
    const res = await fetch(`https://api.elevenlabs.io/v1/single-use-token/realtime_scribe?max_session_duration_seconds=${LIVE_SECONDS}`, { method: 'POST', headers: { 'xi-api-key': env.ELEVENLABS_API_KEY } })
    if (!res.ok) {
      console.error('Scribe token failed', res.status, (await res.text()).slice(0, 300))
      return json({ error: 'no token' }, 502)
    }
    const { token } = (await res.json()) as { token?: string }
    return token ? json({ token }) : json({ error: 'no token' }, 502)
  } catch (e) {
    console.error('Scribe token failed', e instanceof Error ? e.message : e)
    return json({ error: 'no token' }, 502)
  }
}

export async function hear(req: Request, env: AiEnv): Promise<Response> {
  if (req.method === 'GET') return json({ on: !!env.ELEVENLABS_API_KEY })
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  if (!env.ELEVENLABS_API_KEY) return json({ error: 'off' }, 503)
  const type = (req.headers.get('content-type') ?? '').split(';')[0].trim()
  if (!/^(audio|video)\//.test(type)) return json({ error: 'not audio' }, 415)
  const size = Number(req.headers.get('content-length') ?? '0')
  if (size > MAX_BYTES) return json({ error: 'too long' }, 413)
  // A /64 for IPv6, so one home can't dodge it by changing address.
  const out = await transcribe(env, networkOf(req).narrow, await req.arrayBuffer(), type)
  return 'text' in out ? json(out) : json({ error: out.error }, out.status)
}
