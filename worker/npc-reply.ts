// Live AI replies on the game's own key (Henry, 2026-12-06): a guest gets
// FREE_GUEST free replies, once; making an account gives FREE_ACCOUNT more,
// once. After that they pay a little from their KAERU card, or bring their
// own AI (that one goes straight from the browser,
// src/game/ai.ts, and never comes here).
//
//   GET  /api/ai/reply?player=<id>   how many free replies are left
//   POST /api/ai/reply  { player, pay?: 'card', turnstile?, ...ReplyRequest }
//        -> { reply, allowance }, or
//           403 { error: 'human', allowance }       do the Turnstile check
//                                                   and send its token
//           402 { error: 'free-used', allowance }   none left, not paying
//           402 { error: 'low', allowance }         card can't cover it
//           401 { error: 'sign in', signIn: true }  paying needs an account
//           429 too fast / 503 no AI on this server
//
// What keeps the bill small and bounded:
// - The prompt is built here from the person's details (npc-prompt.ts),
//   every field checked and cut to size; the answer must be the reply's
//   JSON. So this can't be used as a general chatbot.
// - Free replies, once each: FREE_GUEST per guest player id, FREE_ACCOUNT
//   per account inbox (src/game/free-ai.ts). Guests also share FREE_PER_IP
//   a day per network (an IPv4 address or IPv6 /64, and 4x per /48), so
//   clearing the browser's data to get a new guest only goes so far.
// - Accounts get theirs only with a checked, non-throwaway email, and only
//   GRANTS_PER_NET_WEEK accounts a week per network (GRANTS_PER_DAY in
//   all), so making many accounts from one place doesn't pay.
// - A Turnstile pass (invisible for real browsers) every few hours for
//   free replies; POSTs must come from the game's own page.
// - All free replies together stop for the day at AI_DAILY_REPLIES
//   (wrangler.toml vars), at 1/6 of that an hour, and at 1/4 of it per
//   network operator (ASN; cloud/hosting ones 100); card-paid ones at four
//   times the daily number.
// - An answer that isn't a reply (someone pushing the AI off its job
//   through the details it's sent) isn't given back, and a network with
//   BAD_PER_DAY of them is off for the day.
// - Alerts by email to ALERT_EMAIL when any of these trip (worker/abuse.ts).
// - PER_MINUTE replies a minute per player, paid or not.
// - Short replies (max_tokens), no thinking, recent turns only.
// - Backstop outside the game: the Anthropic Console workspace's monthly
//   spend limit on the key.
//
// The key is the Worker secret ANTHROPIC_API_KEY (Deploy copies it from
// the ANTHROPIC_WORKER_KEY repository secret). Without it, the game shows
// only the scripted replies and bring-your-own AI, as before.
// Counters live in D1's usage table (worker/usage.ts): the one-time
// allowances under day 'ever', the rest by Tokyo day, hour or week.

import Anthropic from '@anthropic-ai/sdk'
import { fastReply, type FastEnv } from './fast-model'
import { FREE_ACCOUNT, FREE_GUEST, FREE_PER_IP, PER_MINUTE, type AiAllowance } from '../src/game/free-ai'
import { ENGLISH_TEXT, FOREIGNERS_TEXT, type English, type Foreigners } from '../src/game/english'
import { chatMessages, parseReply, persona, replySchema, SPANISH, type NpcProfile, type ReplyRequest, type Turn } from '../src/game/npc-prompt'
import { AI_REPLY_YEN } from '../src/game/shop'
import { DIALECTS, LISTENERS, REGISTERS, type Listener, type Register, type SpeechStyle } from '../src/game/speech-style'
import {
  ASN_SHARE,
  BAD_PER_DAY,
  GRANTS_PER_DAY,
  GRANTS_PER_NET_WEEK,
  HOSTING_ASN_DAILY,
  HOUR_SHARE,
  WIDE,
  alert,
  emailKey,
  hasPass,
  isDisposable,
  isHosting,
  networkOf,
  passCookie,
  turnstileOn,
  verifyTurnstile,
  type AbuseEnv,
  type Network,
} from './abuse'
import { sessionUser, type AuthEnv, type SessionUser } from './auth'
import { refund, spend, userCard, type CardEnv } from './card'
import { count, giveBack, minute, prune, take, takeMany, tokyoDay, tokyoHour, tokyoWeek, type Counter } from './usage'
import { ELEVEN_CAST, VOICES, elevenClipPath } from '../src/game/voices'
import { elevenSpeak, elevenStream, isSpanish, PCM_RATE, wav } from './elevenlabs'
import { signLine } from './say'
import { MAX_BYTES, transcribe } from './hear'
import { SLOW_SPEED, slowClipPath, slowly } from '../src/game/huh'

const EVER = 'ever'

/** The last turn when the browser heard nothing and the recording is all
 *  there is (src/game/game-ai.ts sends the same). */
export const NOTHING = '…'

const fromBase64 = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer as ArrayBuffer

/** Small, quick and cheap is right for one or two spoken sentences. */
export const MODEL = 'claude-haiku-5-5'
/** The reply's JSON is ~150-300 tokens (Japanese, a tip, facts); this
 *  leaves room so it's never cut off mid-JSON, and still caps cost. */
const MAX_TOKENS = 800
/** Free replies a day for everyone together, when the var isn't set
 *  (~$5 at ~$0.0005 a reply). */
const DEFAULT_DAILY = 10000

export interface AiEnv extends CardEnv, AuthEnv, AbuseEnv, FastEnv {
  DB: D1Database
  ANTHROPIC_API_KEY?: string
  /** Free replies a day for everyone together (a string, from vars). */
  AI_DAILY_REPLIES?: string
  SITE_ORIGIN?: string
  /** Tests: a stand-in for api.anthropic.com. */
  ANTHROPIC_BASE_URL?: string
  /** Voices live replies (voiceReply); without it they aren't voiced. */
  ELEVENLABS_API_KEY?: string
  /** The game's data: the voice cast, and where voiced replies are kept. */
  DATA?: R2Bucket
}

/** Live replies voiced a day, for everyone together: caps ElevenLabs
 *  credits (~40 characters a reply). */
export const VOICED_PER_DAY = 1500

/** The voice cast (voice -> ElevenLabs id), kept for a while in this
 *  Worker's memory: it only changes when the Voice lines workflow recasts,
 *  and reading it from R2 on every reply cost a trip. */
let cast: { at: number; ids: Promise<Record<string, { id?: string } | string>> } | null = null
const CAST_MS = 10 * 60_000

/** The ElevenLabs voice id cast for one of the game's voices. */
export async function castId(data: R2Bucket, voice: string) {
  if (!cast || Date.now() - cast.at > CAST_MS) {
    const ids = data.get(ELEVEN_CAST).then(async (o) => (await o?.json<Record<string, { id?: string } | string>>()) ?? {})
    cast = { at: Date.now(), ids }
    ids.catch(() => (cast = null))
  }
  const entry = (await cast.ids)[voice]
  return typeof entry === 'string' ? entry : entry?.id
}

/** Tests: forget the remembered cast. */
export const forgetCast = () => (cast = null)

/** The Tokyo day the voicing cap was reached in this Worker (no new
 *  voicing until it turns). */
let capped = ''

/** Tests: forget the cap. */
export const forgetCapped = () => (capped = '')

/** A voiced reply: how it went, and the MP3 itself when it was made. */
export interface Voiced {
  note: string
  mp3?: ArrayBuffer
  /** Sent to the game as it was made (Sink), not as one MP3. */
  streamed?: boolean
}

/** A line being voiced before it's all written: its first sentence, and the
 *  whole line once Claude has finished it. */
interface Begun {
  first: string
  whole: Promise<string>
}

/** Where a streamed voice goes: `start` once ElevenLabs has begun (the game
 *  hears their line then, or its first sentence, with `whole` to follow),
 *  `chunk` for each piece of PCM as it comes. */
export interface Sink {
  start(ja: string, more: boolean): Promise<unknown>
  whole(ja: string): Promise<unknown>
  chunk(pcm: Uint8Array): Promise<unknown>
  end(ok: boolean): Promise<unknown>
}

/** Longest wait for a streamed voice to begin before the line goes
 *  without it (then as one MP3). */
const STREAM_START_MS = 4000

/** The pause between a first sentence and the rest: two clips end to end
 *  run on quicker than the same line voiced whole (measured: a 0.3 s
 *  pause against 0.7 s). */
const BREATH = new Uint8Array(PCM_RATE * 2 * 0.3)

/** Sends a streamed line on to `sink` as it comes, in even-sized pieces
 *  (whole 16-bit samples), and gives back all of it. */
async function relay(body: ReadableStream<Uint8Array>, sink: Sink): Promise<Uint8Array> {
  const parts: Uint8Array[] = []
  let carry: Uint8Array | null = null
  const reader = body.getReader()
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    let piece = value
    if (carry) {
      piece = new Uint8Array(carry.length + value.length)
      piece.set(carry)
      piece.set(value, carry.length)
      carry = null
    }
    if (piece.length % 2) {
      carry = piece.slice(-1)
      piece = piece.subarray(0, piece.length - 1)
    }
    if (!piece.length) continue
    parts.push(piece)
    await sink.chunk(piece)
  }
  return joined(parts)
}

function joined(parts: Uint8Array[]) {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    all.set(p, at)
    at += p.length
  }
  return all
}

/**
 * Voices a live reply in the person's ElevenLabs voice, before the reply
 * goes back: iPhones won't start the browser's own voice after the wait for
 * a reply, but play a clip. The MP3 goes back inside the reply (one less
 * trip for the game, which used to fetch it from R2 right after), and is
 * kept in R2 where the game looks for clips (elevenClipPath) in the
 * background, for "Huh?" and replays. Best effort: on any failure the reply
 * still goes, and the game falls back to the browser's voice.
 *
 * Streamed, a line may come as its first sentence (Begun): that's voiced
 * right away, and the rest as soon as it's written, one after the other.
 */
async function voiceReply(env: AiEnv, day: string, voice: string | undefined, text: string | Begun, slow: boolean, later: (p: Promise<unknown>) => void, clock?: Clock, sink?: Sink): Promise<Voiced> {
  if (!env.ELEVENLABS_API_KEY) return { note: 'no ElevenLabs key' }
  if (!env.DATA) return { note: 'no R2' }
  if (!voice || !text) return { note: 'no voice' }
  const data = env.DATA
  // After "Huh?", said slowly, where the game will look for it (say.ts).
  const keyOf = (ja: string) => (slow ? slowClipPath(voice, ja) : elevenClipPath(voice, ja))
  const begun = typeof text === 'string' ? null : text
  const whole = begun?.whole ?? Promise.resolve(text as string)
  try {
    // The cast is in memory after the first reply, so this is quick.
    const id = await castId(data, voice)
    if (!id) return { note: `not cast: ${voice}` }
    if (capped === day) return { note: 'daily cap' }
    // ElevenLabs starts at once; the daily cap and "kept already?" are
    // checked meanwhile, instead of a database trip and an R2 trip first.
    // Over the cap, this one reply is voiced anyway and the next aren't.
    const room = take(env.DB, day, 'ai:voice', VOICED_PER_DAY).catch(() => 1)
    const kept = whole.then((ja) => data.head(keyOf(ja))).catch(() => null)
    later(
      room.then((n) => {
        if (!n) capped = day
      }),
    )
    const said = (ja: string) => (slow ? slowly(ja) : ja)
    const speed = slow ? SLOW_SPEED : undefined
    const langOf = (ja: string) => (isSpanish(ja) ? 'es' : 'ja')
    // Streamed (the game plays it as it comes): the first sound is back in
    // a fraction of the time the whole MP3 takes. Kept in R2 as WAV.
    clock?.mark('voice-start')
    if (sink) {
      const stream = (ja: string, before?: string) =>
        Promise.race([elevenStream(env.ELEVENLABS_API_KEY!, id, said(ja), speed, langOf(ja), before), new Promise<never>((_, no) => setTimeout(() => no(new Error('timed out')), STREAM_START_MS))])
      const first = begun?.first ?? (text as string)
      let started = false
      let rest: Promise<ReadableStream<Uint8Array> | null> = Promise.resolve(null)
      try {
        const body = await stream(first)
        started = true
        // First sound back: the line goes now, its voice following.
        clock?.mark('voice-first')
        clock?.mark('line-sent')
        await sink.start(first, !!begun)
        if (begun) {
          // Asked for as soon as it's written, so it's ready by the time
          // the first sentence has been said.
          rest = whole.then((ja) => {
            void sink.whole(ja)
            const more = ja.slice(first.length).trim()
            return more ? stream(more, first).catch(() => stream(more, first)) : null
          })
          rest.catch(() => {})
        }
        let pcm = await relay(body, sink)
        const body2 = await rest
        if (body2) {
          await sink.chunk(BREATH)
          pcm = joined([pcm, BREATH, await relay(body2, sink)])
        }
        clock?.mark('voice-done')
        await sink.end(pcm.length > 0)
        if (pcm.length) {
          const key = keyOf(await whole)
          later(kept.then((k) => (k ? undefined : data.put(key, wav(pcm), { httpMetadata: { contentType: 'audio/wav' } }))))
        }
        return { note: pcm.length ? 'ok (streamed)' : 'failed: empty stream', streamed: true }
      } catch (e) {
        // Started: the line went, partly voiced. Not started: as one MP3
        // below.
        if (started) {
          void rest.then((b) => b?.cancel()).catch(() => {})
          await sink.end(false)
          const msg = e instanceof Error ? e.message : String(e)
          return { note: `failed mid-stream: ${msg.slice(0, 60)}`, streamed: true }
        }
        console.error('streaming a voice failed, trying an MP3', e instanceof Error ? e.message : e)
      }
    }
    const ja = await whole
    const speaking = Promise.race([
      elevenSpeak(env.ELEVENLABS_API_KEY, id, said(ja), undefined, speed, langOf(ja)),
      new Promise<never>((_, no) => setTimeout(() => no(new Error('timed out')), 8000)),
    ])
    const mp3 = await speaking
    clock?.mark('voice-done')
    // A line said before (a common one) is kept already; no need again.
    later(kept.then((k) => (k ? undefined : data.put(keyOf(ja), mp3, { httpMetadata: { contentType: 'audio/mpeg' } }))))
    return { note: 'ok', mp3 }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('voicing a reply failed', msg)
    return { note: `failed: ${msg.slice(0, 80)}` }
  }
}

/** Base64 of an MP3, to send inside the JSON reply. */
function base64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

/** Where a reply's time went, for the Server-Timing header (the browser's
 *  network panel shows it) and the game's voice log: each mark is the ms
 *  since the request came in, so they read as a timeline:
 *    hear         Scribe wrote down their turn (recorded turns only)
 *    checks       counters and the human check done; Claude asked
 *    ai-first     Claude's first word back
 *    ai-line      what they say ("ja") all written
 *    voice-start  ElevenLabs asked to voice it
 *    voice-first  (streamed) its first sound back
 *    voice-done   its MP3 back (streamed: all of it)
 *    line-sent    their line (and voice) sent to the game
 *    ai           Claude's whole reply written
 *    done         everything settled; the reply's last part goes */
export class Clock {
  private t0 = Date.now()
  readonly parts: Record<string, number> = {}
  /** The first time only: a step that happens twice keeps its first. */
  mark(name: string) {
    this.parts[name] ??= Date.now() - this.t0
  }
  header() {
    return Object.entries(this.parts)
      .map(([k, v]) => `${k};dur=${v}`)
      .join(', ')
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

const PLAYER = /^[0-9a-f-]{36}$/

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max).trim() : '')
const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : lo)
const list = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.slice(0, n).map((x) => str(x, max)).filter(Boolean) : [])
const AT = ['work', 'guest', 'ride'] as const
const oneOf = <T extends string>(v: unknown, of: readonly T[]): T | undefined => (of.includes(v as T) ? (v as T) : undefined)

function cleanStyle(v: unknown): SpeechStyle | undefined {
  const s = v as Partial<SpeechStyle> | null
  const register = oneOf(s?.register, REGISTERS)
  if (!s || typeof s !== 'object' || !register) return undefined
  return {
    register,
    dialect: oneOf(s.dialect, DIALECTS) ?? 'standard',
    slang: num(s.slang, 0, 3) as SpeechStyle['slang'],
    endings: list(s.endings, 4, 12),
    fillers: list(s.fillers, 4, 12),
    self: str(s.self, 6) || '私',
    swears: s.swears === true,
    toward: (Array.isArray(s.toward) ? s.toward.slice(0, 6) : [])
      .map((t) => ({ to: oneOf(t?.to, LISTENERS), register: oneOf(t?.register, REGISTERS) }))
      .filter((t): t is { to: Listener; register: Register } => !!t.to && !!t.register),
  }
}

/** The request with every field checked and cut to size, or null. */
export function cleanRequest(body: unknown): ReplyRequest | null {
  const b = body as Partial<ReplyRequest> | null
  const p = b?.person as Partial<NpcProfile> | undefined
  if (!p || typeof p !== 'object') return null
  const a = p.approach
  const person: NpcProfile = {
    id: str(p.id, 64),
    name: str(p.name, 20),
    family: str(p.family, 20),
    nameEn: str(p.nameEn, 40),
    age: num(p.age, 10, 100),
    gender: str(p.gender, 12),
    // Long enough for who they are and what's going on (the agent showing
    // flat 212, a clubber a few drinks in): cut short, the AI lost the scene.
    occupation: str(p.occupation, 400),
    personality: str(p.personality, 300),
    mood: str(p.mood, 120),
    voice: typeof p.voice === 'string' && Object.hasOwn(VOICES, p.voice) ? p.voice : undefined,
    style: cleanStyle(p.style),
    approach:
      a && typeof a === 'object'
        ? {
            openness: str(a.openness, 20),
            register: str(a.register, 20),
            topics: list(a.topics, 8, 100),
            knows: list(a.knows, 10, 600),
            avoids: str(a.avoids, 200),
            english: oneOf(a.english, Object.keys(ENGLISH_TEXT) as English[]),
            foreigners: oneOf(a.foreigners, Object.keys(FOREIGNERS_TEXT) as Foreigners[]),
            spanish: oneOf(a.spanish, SPANISH),
            at: oneOf(a.at, AT),
          }
        : undefined,
  }
  if (!person.name) return null
  const others = (Array.isArray(b?.others) ? b.others.slice(0, 4) : []).map((o) => ({
    name: str(o?.name, 20),
    family: str(o?.family, 20),
    age: num(o?.age, 10, 100),
    occupation: str(o?.occupation, 200),
    is: oneOf(o?.is, LISTENERS),
  }))
  const turns: Turn[] = (Array.isArray(b?.turns) ? b.turns.slice(-16) : [])
    .map((t) => ({ who: t?.who === 'npc' ? ('npc' as const) : ('player' as const), ja: str(t?.ja, 300) }))
    .filter((t) => t.ja)
  if (turns.at(-1)?.who !== 'player') return null
  const bd = b?.bond
  const bond =
    bd && typeof bd === 'object'
      ? {
          level: num(bd.level, 0, 4) as 0 | 1 | 2 | 3 | 4,
          met: num(bd.met, 0, 10000),
          ago: str(bd.ago, 30),
          warmth: num(bd.warmth, -50, 50),
          memories: list(bd.memories, 12, 160),
          heard: list(bd.heard, 6, 160),
        }
      : undefined
  // A story beat: what it's for, what to bring up, how it can end.
  const sb = b?.story
  const story =
    sb && typeof sb === 'object' && Array.isArray(sb.endings)
      ? {
          goal: str(sb.goal, 600),
          points: list(sb.points, 8, 200),
          endings: sb.endings
            .slice(0, 6)
            .map((e) => ({ key: str(e?.key, 30), when: str(e?.when, 240) }))
            .filter((e) => /^[a-z0-9-]+$/.test(e.key) && e.when),
          ...(sb.scene === true && { scene: true, note: str(sb.note, 600) }),
        }
      : undefined
  // Places nearby they could point the player to (tips.ts).
  const tips = (Array.isArray(b?.tips) ? b.tips.slice(0, 8) : [])
    .map((t) => ({ id: str(t?.id, 30), name: str(t?.name, 60), what: str(t?.what, 300), where: str(t?.where, 80), open: str(t?.open, 40) }))
    .filter((t) => /^[a-z0-9-]+$/.test(t.id) && t.name)
  const nc = b?.newcomer
  const newcomer = nc && typeof nc === 'object' ? { fresh: nc.fresh === true, noPhone: nc.noPhone === true } : undefined
  return { person, others, turns, place: str(b?.place, 80) || 'Roppongi', time: str(b?.time, 60), player: str(b?.player, 30) || undefined, bond, story, simple: b?.simple === true, tips: tips.length ? tips : undefined, newcomer }
}

const daily = (env: AiEnv) => {
  const n = Number(env.AI_DAILY_REPLIES)
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_DAILY
}
const hourly = (env: AiEnv) => Math.max(50, Math.ceil(daily(env) / HOUR_SHARE))
const perAsn = (env: AiEnv, asn: number | undefined) => (isHosting(asn) ? HOSTING_ASN_DAILY : Math.max(200, Math.ceil(daily(env) / ASN_SHARE)))

/** Who's asking, for the per-minute limit and the human pass. */
const whoOf = (user: SessionUser | null, player: string) => (user ? `ai:u:${user.id}` : `ai:g:${player}`)
/** The counter of their one-time free replies: a guest's player id, or the
 *  account's inbox (worker/abuse.ts emailKey). */
const freeKey = async (user: SessionUser | null, player: string) => (user ? emailKey(user.email) : `ai:g:${player}`)

/** What's asking, worked out once per request. */
interface Asker {
  user: SessionUser | null
  player: string
  net: Network
  who: string
  free: string
  day: string
  hour: string
  /** Passed the human check on this request (its cookie comes back with
   *  the answer). */
  passed?: boolean
}

async function askerOf(req: Request, env: AiEnv, player: string): Promise<Asker> {
  const user = await sessionUser(req, env)
  return { user, player, net: networkOf(req), who: whoOf(user, player), free: await freeKey(user, player), day: tokyoDay(), hour: tokyoHour() }
}

/** An account's free replies: only for a checked, lasting email address,
 *  and only for GRANTS_PER_NET_WEEK accounts a week from one network.
 *  Without `claim` it only looks. null when they can have them. */
async function accountHold(env: AiEnv, a: Asker, claim: boolean): Promise<'email' | 'network' | null> {
  const u = a.user!
  if (!u.verified || isDisposable(u.email)) return 'email'
  const granted = `ai:granted:${a.free.slice(5)}`
  if (await count(env.DB, EVER, granted)) return null
  const week = tokyoWeek()
  const steps: [Counter, number][] = [[[week, `ai:grants:${a.net.narrow}`], GRANTS_PER_NET_WEEK]]
  if (a.net.wide) steps.push([[week, `ai:grants:${a.net.wide}`], GRANTS_PER_NET_WEEK * WIDE])
  steps.push([[a.day, 'ai:grants'], GRANTS_PER_DAY])
  if (!claim) {
    for (const [[d, w], limit] of steps) if ((await count(env.DB, d, w)) >= limit) return 'network'
    return null
  }
  const taken: Counter[] = []
  for (const [c, limit] of steps) {
    if (!(await take(env.DB, c[0], c[1], limit))) {
      await giveBack(env.DB, taken)
      if (c[1] === 'ai:grants') await alert(env, a.day, 'grants', `${GRANTS_PER_DAY} new accounts got free AI replies today; more get none until tomorrow. Many sign-ups at once can mean someone is farming accounts.`)
      return 'network'
    }
    taken.push(c)
  }
  await take(env.DB, EVER, granted, 1)
  return null
}

/** The free-reply counters this request goes through, with their limits
 *  and what it means when one is full. */
function freeSteps(env: AiEnv, a: Asker): [Counter, number, 'used' | 'busy' | 'paused'][] {
  const s: [Counter, number, 'used' | 'busy' | 'paused'][] = [[[EVER, a.free], a.user ? FREE_ACCOUNT : FREE_GUEST, 'used']]
  if (!a.user) {
    s.push([[a.day, `ai:ip:${a.net.narrow}`], FREE_PER_IP, 'used'])
    if (a.net.wide) s.push([[a.day, `ai:ip:${a.net.wide}`], FREE_PER_IP * WIDE, 'used'])
  }
  s.push([[a.day, `ai:asn:${a.net.asn ?? 0}`], perAsn(env, a.net.asn), 'busy'])
  s.push([[a.hour, 'ai:free:h'], hourly(env), 'busy'])
  s.push([[a.day, 'ai:free'], daily(env), 'paused'])
  return s
}

async function allowance(env: AiEnv, req: Request, a: Asker): Promise<AiAllowance> {
  const of = a.user ? FREE_ACCOUNT : FREE_GUEST
  const steps = freeSteps(env, a)
  const [counts, bad] = await Promise.all([Promise.all(steps.map(([[d, w]]) => count(env.DB, d, w))), count(env.DB, a.day, `ai:bad:${a.net.narrow}`)])
  let left = Infinity
  let paused = false
  let busy = false
  steps.forEach(([, limit, means], i) => {
    const room = Math.max(0, limit - counts[i])
    if (means === 'used') left = Math.min(left, room)
    else if (!room && means === 'paused') paused = true
    else if (!room) busy = true
  })
  const held = bad >= BAD_PER_DAY ? 'blocked' : a.user ? await accountHold(env, a, false) : null
  const held2: AiAllowance['held'] = held ?? (busy && !paused ? 'busy' : null)
  if (paused || held2) left = 0
  let balance: number | null = null
  if (a.user) {
    const id = await userCard(env, a.user.id)
    if (id) balance = (await env.DB.prepare('SELECT balance FROM cards WHERE id = ?').bind(id).first<{ balance: number }>())?.balance ?? null
  }
  const human = !turnstileOn(env) || !!a.passed || (await hasPass(req, env, a.who, a.net))
  return {
    on: !!env.ANTHROPIC_API_KEY,
    left: Number.isFinite(left) ? left : 0,
    of,
    signedIn: !!a.user,
    paused,
    yen: AI_REPLY_YEN,
    balance,
    turnstile: turnstileOn(env) ? env.TURNSTILE_SITE_KEY! : null,
    human,
    held: held2,
  }
}

/** Uses one free reply if there's one left. The counters it took, or why
 *  not. */
async function takeFree(env: AiEnv, a: Asker): Promise<Counter[] | 'used' | 'busy' | 'paused' | 'email' | 'network'> {
  if (a.user) {
    // The account's own allowance first, so a used-up account doesn't
    // claim a network's grant.
    if ((await count(env.DB, EVER, a.free)) >= FREE_ACCOUNT) return 'used'
    const hold = await accountHold(env, a, true)
    if (hold) return hold
  }
  // All of them in one trip; if any was full, the rest are given back.
  const steps = freeSteps(env, a)
  const got = await takeMany(env.DB, steps.map(([[d, w], limit]) => [d, w, limit]))
  const full = got.findIndex((n) => !n)
  if (full >= 0) {
    await giveBack(env.DB, steps.filter((_, i) => got[i]).map(([c]) => c))
    const [c, limit, means] = steps[full]
    if (c[1] === 'ai:free') await alert(env, a.day, 'paused', `All ${limit} free AI replies for today are used; free replies are paused until midnight Tokyo time.`)
    else if (c[1] === 'ai:free:h') await alert(env, a.day, 'hourly', `Free AI replies hit the hourly cap (${limit} in hour ${a.hour}). Normal play doesn't come close; check the logs for one network or ASN.`)
    else if (c[1].startsWith('ai:asn:')) await alert(env, a.day, `asn-${a.net.asn ?? 0}`, `Network operator AS${a.net.asn ?? '?'}${isHosting(a.net.asn) ? ' (cloud/hosting)' : ''} used its ${limit} free AI replies for today.`)
    return means
  }
  const today = steps.findIndex(([c]) => c[1] === 'ai:free')
  if (today >= 0 && got[today] === Math.ceil(steps[today][1] / 2)) await alert(env, a.day, 'half', `Half of today's ${steps[today][1]} free AI replies are used (Tokyo time ${a.hour.slice(11)}:00).`)
  return steps.map(([c]) => c)
}

/** The request to the model. The clock time changes every minute, so it
 *  goes last, as a short system note after the newest line, and everything
 *  before it stays the same from turn to turn: the person's prompt and the
 *  talk so far are cached (a cached read is quicker to start and costs a
 *  tenth), each turn adding only its new lines. */
export function modelRequest(r: ReplyRequest) {
  const turns = chatMessages(r.turns)
  const last = turns.length - 1
  const messages: Anthropic.MessageParam[] = turns.map((t, i) => (i === last ? { role: t.role, content: [{ type: 'text' as const, text: t.content, cache_control: { type: 'ephemeral' as const } }] } : t))
  // A story scene's note for this one reply goes with it, for the same reason.
  const note = r.story?.scene && r.story.note
  const now = [r.time && `It is now ${r.time}.`, note && `Director’s note for this reply (private, never mention it): ${note}`].filter(Boolean).join('\n')
  if (now) messages.push({ role: 'system', content: now })
  return {
    model: MODEL,
    max_tokens: MAX_TOKENS,
    // One or two spoken sentences: no thinking, which also keeps it quick.
    thinking: { type: 'disabled' as const },
    system: [{ type: 'text' as const, text: persona({ ...r, time: '', ...(r.story && { story: { ...r.story, note: undefined } }) }), cache_control: { type: 'ephemeral' as const } }],
    messages,
    // Always the reply's JSON, however the history reads (replySchema).
    output_config: { format: { type: 'json_schema' as const, schema: replySchema() } },
  }
}

/** What they say ("ja", the first field of the reply), once the model has
 *  written all of it; null while it's still writing it. */
export function spokenSoFar(text: string): string | null {
  const m = text.match(/^\s*\{\s*"ja"\s*:\s*"((?:[^"\\]|\\.)*)"/)
  if (!m) return null
  try {
    return (JSON.parse(`"${m[1]}"`) as string).trim() || null
  } catch {
    return null
  }
}

/** Fewer letters than this ("はい。") isn't worth voicing on its own. */
const SENTENCE_MIN = 4

/** The first sentence of what they say, once the model has gone on to the
 *  next one; null before that, or when the line is only one sentence. Only
 *  for Japanese, and never cut inside 「」 or （）. */
export function firstSentence(text: string): string | null {
  const m = text.match(/^\s*\{\s*"ja"\s*:\s*"((?:[^"\\]|\\.)*)/)
  if (!m) return null
  let ja: string
  try {
    ja = (JSON.parse(`"${m[1]}"`) as string).trimStart()
  } catch {
    return null // Cut off inside an escape: the next piece completes it.
  }
  let depth = 0
  for (let i = 0; i < ja.length; i++) {
    if ('「『（([【'.includes(ja[i])) depth++
    else if ('」』）)]】'.includes(ja[i])) depth--
    else if (depth === 0 && /[。！？!?]/.test(ja[i]) && !/[。！？!?]/.test(ja[i + 1] ?? '')) {
      const first = ja.slice(0, i + 1)
      if (!ja.slice(i + 1).trim()) return null
      if ((first.match(/\p{L}/gu)?.length ?? 0) >= SENTENCE_MIN) return /[\u3040-\u30ff\u3400-\u9fff]/.test(first) ? first : null
    }
  }
  return null
}

/** The model's answer (the reply's JSON). Streamed, so `said` hears what
 *  they say as soon as it's written, while the rest (English, romaji, the
 *  easier line, suggestions...) is still being written; `begun` hears its
 *  first sentence, when there's more than one. From the quicker model when
 *  there is one (fast-model.ts), and Claude when that fails. */
async function ask(env: AiEnv, r: ReplyRequest, said?: (ja: string) => void, clock?: Clock, begun?: (first: string) => void) {
  let heard = false
  let sentence = false
  const soFar = (all: string) => {
    clock?.mark('ai-first')
    if (heard) return
    const ja = spokenSoFar(all)
    if (ja) {
      heard = true
      clock?.mark('ai-line')
      said?.(ja)
    } else if (begun && !sentence) {
      const first = firstSentence(all)
      if (!first) return
      sentence = true
      clock?.mark('ai-sentence')
      begun(first)
    }
  }
  if (env.FAST_MODEL && env.OPENROUTER_API_KEY) {
    try {
      const text = await fastReply(env, modelRequest(r), soFar)
      parseReply(text)
      return text
    } catch (e) {
      // They've started saying it: another answer now would be a second one.
      if (heard || sentence) throw e
      console.error(`${env.FAST_MODEL} failed, asking Claude`, e instanceof Error ? e.message : e)
      clock?.mark('ai-backup')
    }
  }
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL, maxRetries: 1, timeout: 30_000 })
  const stream = client.messages.stream(modelRequest(r))
  stream.on('text', (_, all) => soFar(all))
  const res = await stream.finalMessage()
  // Cut off mid-JSON: our limit, not their fault (nothing used, not abuse).
  if (res.stop_reason === 'max_tokens') throw new Error('reply cut off at max_tokens')
  const u = res.usage
  console.log(`reply tokens: in ${u.input_tokens} cached ${u.cache_read_input_tokens ?? 0} written ${u.cache_creation_input_tokens ?? 0} out ${u.output_tokens}`)
  const text = res.content.find((c) => c.type === 'text')
  return text?.type === 'text' ? text.text : ''
}

/** Same-site only: a browser always sends Origin on a POST, so a request
 *  without one is a script. */
function sameSite(req: Request, env: AiEnv, url: URL) {
  if (req.method === 'GET') return true
  const site = req.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin') return false
  return req.headers.get('origin') === (env.SITE_ORIGIN ?? url.origin)
}

export async function npcReply(req: Request, env: AiEnv, url: URL, ctx?: ExecutionContext): Promise<Response> {
  if (!sameSite(req, env, url)) return json({ error: 'wrong origin' }, 403)
  const clock = new Clock()

  if (req.method === 'GET') {
    const player = url.searchParams.get('player') ?? ''
    const a = await askerOf(req, env, player)
    if (!a.user && !PLAYER.test(player)) return json({ error: 'bad player id' }, 400)
    return json(await allowance(env, req, a))
  }
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)
  if (!env.ANTHROPIC_API_KEY) return json({ error: 'no AI on this server yet' }, 503)

  const body = (await req.json().catch(() => null)) as (Record<string, unknown> & { player?: unknown; pay?: unknown; turnstile?: unknown }) | null
  const player = typeof body?.player === 'string' ? body.player : ''
  const a = await askerOf(req, env, player)
  if (!a.user && !PLAYER.test(player)) return json({ error: 'bad player id' }, 400)
  const r = cleanRequest(body)
  if (!r) return json({ error: 'bad request' }, 400)
  const later = (p: Promise<unknown>) => (ctx ? ctx.waitUntil(p) : void p.catch(() => {}))
  // Their turn as a recording (said into the mic): Scribe writes it down
  // while the checks below run, instead of in a trip of its own before.
  const tape = typeof body?.audio === 'string' && typeof body?.audioType === 'string' ? { b64: body.audio, type: body.audioType.split(';')[0].trim() } : null
  if (tape && tape.b64.length > (MAX_BYTES * 4) / 3 + 4) return json({ error: 'too long' }, 413)
  const hearing = tape ? transcribe(env, a.net.narrow, fromBase64(tape.b64), tape.type, r.person.approach?.spanish ? ['en', 'es'] : ['en']).catch(() => ({ error: 'hearing failed', status: 502 })) : null
  if (Math.random() < 0.005) later(prune(env.DB))

  // Both at once: one wait for the database instead of two.
  const rpm: Counter = [minute(), `rpm:${a.who}`]
  const [bad, fast] = await Promise.all([count(env.DB, a.day, `ai:bad:${a.net.narrow}`), take(env.DB, rpm[0], rpm[1], PER_MINUTE)])
  if (bad >= BAD_PER_DAY) {
    if (fast) later(giveBack(env.DB, [rpm]))
    return json({ error: 'The AI is off from this network today.', allowance: await allowance(env, req, a) }, 403)
  }
  if (!fast) return json({ error: 'Slow down a little, then try again.' }, 429)

  // Free replies need a human check (Turnstile) once in a while, when it's
  // set up: a pass cookie, or a fresh token that makes one.
  let human = !turnstileOn(env) || (await hasPass(req, env, a.who, a.net))
  let setCookie: string | null = null
  if (!human && typeof body?.turnstile === 'string') {
    const ip = req.headers.get('cf-connecting-ip') ?? 'unknown'
    if (await verifyTurnstile(env, body.turnstile, ip, 'ai-reply')) {
      human = a.passed = true
      setCookie = await passCookie(env, a.who, a.net, url.protocol === 'https:')
    }
  }
  const withPass = (res: Response) => {
    if (setCookie) res.headers.append('set-cookie', setCookie)
    return res
  }

  // Free first, taken while Scribe is still listening (the counters used
  // to wait for it, a database trip more before Claude was asked).
  const freeTaking = human ? takeFree(env, a) : null

  // What they said, from the recording; the browser's words (sent as the
  // last turn) stand if Scribe can't say. "…": the browser heard nothing.
  let heard: string | undefined
  if (hearing) {
    const h = await hearing
    clock.mark('hear')
    if ('text' in h && h.text) {
      heard = h.text.slice(0, 300)
      r.turns[r.turns.length - 1] = { who: 'player', ja: heard }
    } else if (r.turns.at(-1)!.ja === NOTHING) {
      later(giveBack(env.DB, [rpm]))
      // Nothing to answer: the free reply taken meanwhile goes back.
      const got = await freeTaking
      if (Array.isArray(got)) await giveBack(env.DB, got)
      return withPass(json({ error: 'Didn’t hear anything. Try again a little closer to the mic.', heard: '' }, 422))
    }
  }

  // Free first; then the card, if they've said they'll pay.
  let free: Counter[] | null = null
  if (freeTaking) {
    const got = await freeTaking
    if (Array.isArray(got)) free = got
  } else {
    // No check yet: if a free one is waiting, check first (even when
    // they'd pay, so nobody pays while free ones are left).
    const now = await allowance(env, req, a)
    if (now.left > 0) return json({ error: 'human', allowance: now }, 403)
  }
  let paid: { card: string; yen: number } | null = null
  if (!free) {
    if (body?.pay !== 'card') return withPass(json({ error: 'free-used', allowance: await allowance(env, req, a) }, 402))
    if (!a.user) return withPass(json({ error: 'sign in to pay with your card', signIn: true }, 401))
    const card = await userCard(env, a.user.id)
    if (!card) return withPass(json({ error: 'low', allowance: await allowance(env, req, a) }, 402))
    if (!(await take(env.DB, a.day, 'ai:paid', daily(env) * 4))) {
      later(alert(env, a.day, 'paid-cap', `Card-paid AI replies hit today's cap (${daily(env) * 4}).`))
      return withPass(json({ error: 'The AI is resting until tomorrow. Try again later.' }, 503))
    }
    const s = await spend(env, card, 'ai:reply')
    if (!s.ok) {
      await giveBack(env.DB, [[a.day, 'ai:paid']])
      return withPass(json({ error: 'low', allowance: await allowance(env, req, a) }, 402))
    }
    paid = { card, yen: s.yen }
  }

  clock.mark('checks')
  // Nothing the AI says changes the counters (a failure gives back and
  // answers without them), so the new allowance is worked out meanwhile.
  const after = allowance(env, req, a)
  after.catch(() => {})

  /** Asks the AI, voices what they say, and settles up. `line` (streamed
   *  answers) hears what they say, with its voice, as soon as both are
   *  ready: before the rest of the reply is written. */
  const finish = async (line?: (ja: string, mp3?: ArrayBuffer) => Promise<unknown>, sink?: Sink, bySentence = false): Promise<{ status: number; body: Record<string, unknown> }> => {
    let early: { ja: string; voiced: Promise<Voiced> } | null = null
    let lineSent: Promise<unknown> = Promise.resolve()
    /** The rest of a line whose first sentence is being voiced already. */
    let whole: PromiseWithResolvers<string> | null = null
    const voice = (text: string | Begun) => {
      const voiced = voiceReply(env, a.day, r.person.voice, text, !!r.simple, later, clock, sink)
      early = { ja: typeof text === 'string' ? text : '', voiced }
      lineSent = voiced.then(async (v) => {
        // Streamed: the line went as soon as its voice began.
        if (v.streamed) return undefined
        const ja = typeof text === 'string' ? text : await text.whole.catch(() => null)
        if (ja === null) return undefined
        clock.mark('line-sent')
        return line!(ja, v.mp3)
      })
    }
    const said = line
      ? (ja: string) => {
          if (!whole || !early) return voice(ja)
          early.ja = ja
          whole.resolve(ja)
        }
      : undefined
    // (Not when they're speaking slowly: the pauses slowly() puts between
    // sentences need the whole line.)
    const begun =
      line && sink && bySentence && !r.simple
        ? (first: string) => {
            whole = Promise.withResolvers<string>()
            whole.promise.catch(() => {})
            voice({ first, whole: whole.promise })
          }
        : undefined
    let text: string
    try {
      text = await ask(env, r, said, clock, begun)
    } catch (e) {
      ;(whole as PromiseWithResolvers<string> | null)?.reject(new Error('no reply'))
      console.error('AI reply failed', e instanceof Error ? e.message : e)
      // Nothing delivered, nothing used.
      if (free) await giveBack(env.DB, free)
      if (paid) {
        await giveBack(env.DB, [[a.day, 'ai:paid']])
        await refund(env, paid.card, 'ai:reply', paid.yen)
      }
      return { status: 502, body: { error: 'They didn’t catch that. Try again.' } }
    }
    clock.mark('ai')
    // (Nothing, when the line was finished, as it always should be.)
    ;(whole as PromiseWithResolvers<string> | null)?.reject(new Error('the line never ended'))
    let reply
    try {
      reply = parseReply(text)
      // Only a place it was told about.
      if (reply.point && !r.tips?.some((t) => t.id === reply.point)) reply.point = ''
      // Only an ending it was told about (the shape no longer holds it to one).
      if (reply.ending && !r.story?.endings.some((e) => e.key === reply.ending)) reply.ending = ''
    } catch {
      // The AI answered, but not with a reply: usually someone writing the
      // person's details or their lines to push it off its job. That reply
      // still cost the game, so a free one stays used (a card one is given
      // back: it's their money), and a network that keeps doing it is off
      // for the day.
      if (paid) await refund(env, paid.card, 'ai:reply', paid.yen)
      const bad = await take(env.DB, a.day, `ai:bad:${a.net.narrow}`, 1e9)
      console.warn('[abuse] not a reply', a.net.narrow, a.net.asn, bad)
      if (bad === BAD_PER_DAY) later(alert(env, a.day, 'bad', `A network (${a.net.narrow}, AS${a.net.asn ?? '?'}) got ${BAD_PER_DAY} answers today that weren't replies; its AI replies are off until tomorrow.`))
      return { status: 502, body: { error: 'They didn’t catch that. Try again.', allowance: await allowance(env, req, a) } }
    }
    const got = early as { ja: string; voiced: Promise<Voiced> } | null
    const voicing = got?.ja === reply.ja ? got.voiced : voiceReply(env, a.day, r.person.voice, reply.ja, !!r.simple, later, clock)
    // Signed, so "Huh?" can have it voiced later, only if asked (say.ts).
    const [sig, voiced] = await Promise.all([reply.easy ? signLine(env, reply.easy) : '', voicing])
    if (sig) reply.easySig = sig
    // Not heard early (or heard differently): their line goes now.
    if (line && got?.ja !== reply.ja)
      lineSent = lineSent.then(() => {
        clock.mark('line-sent')
        return line(reply.ja, voiced.mp3)
      })
    await lineSent
    const now = await after
    clock.mark('done')
    return { status: 200, body: { reply, heard, voiced: voiced.note, audio: !line && voiced.mp3 ? base64(voiced.mp3) : undefined, timing: clock.parts, paid: paid?.yen ?? 0, allowance: now } }
  }

  // Streamed (the game asks for it): one JSON object a line, as they come.
  //   { type: 'line', ja, audio? }      what they say, and its voice
  //   { type: 'done', reply, ... }      the whole reply, as a plain answer has it
  //   { type: 'error', status, error }  no reply after all (nothing used)
  if (body?.stream === true) {
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
    const w = writable.getWriter()
    const enc = new TextEncoder()
    const emit = (o: unknown) => w.write(enc.encode(`${JSON.stringify(o)}\n`)).catch(() => {})
    //   { type: 'heard', text }  what Scribe heard them say (first, when sent a recording)
    if (heard) void emit({ type: 'heard', text: heard })
    //   { type: 'line', ja, pcm }        (voiceStream) their line, its voice to follow:
    //   { type: 'pcm', audio }           a piece of it (16-bit mono PCM at `pcm` Hz, base64)
    //   { type: 'pcm-end', ok }          all of it (ok false: cut short)
    //   With bySentence, `ja` may be only their first sentence (more: true):
    //   { type: 'whole', ja }            the whole line, once it's written
    const sink: Sink | undefined =
      body.voiceStream === true
        ? {
            start: (ja, more) => emit({ type: 'line', ja, pcm: PCM_RATE, ...(more && { more }) }),
            whole: (ja) => emit({ type: 'whole', ja }),
            chunk: (pcm) => emit({ type: 'pcm', audio: base64(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength) as ArrayBuffer) }),
            end: (ok) => emit({ type: 'pcm-end', ok }),
          }
        : undefined
    const work = finish((ja, mp3) => emit({ type: 'line', ja, audio: mp3 ? base64(mp3) : undefined }), sink, body.bySentence === true)
      .then(({ status, body }) => emit(status === 200 ? { type: 'done', ...body } : { type: 'error', status, ...body }))
      .catch((e) => {
        console.error('streamed reply failed', e instanceof Error ? e.message : e)
        return emit({ type: 'error', status: 500, error: 'They didn’t catch that. Try again.' })
      })
      .finally(() => w.close().catch(() => {}))
    later(work)
    return withPass(new Response(readable, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' } }))
  }

  const { status, body: out } = await finish()
  const res = json(out, status)
  if (status === 200) res.headers.set('server-timing', clock.header())
  return withPass(res)
}


