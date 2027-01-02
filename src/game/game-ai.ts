// The game's own AI (worker/npc-reply.ts): FREE_GUEST free live replies,
// FREE_ACCOUNT more with an account, then ¥10 a reply from the KAERU card,
// for players who haven't brought their own AI (ai.ts). How many are left is a query, ['ai', 'allowance'];
// each reply's answer brings the new count with it.

import { primeClip, streamClip, tappedAudio, voiceNote } from './speech'
import { mutationOptions, queryOptions, useQuery } from '@tanstack/react-query'
import { queryClient } from '../query/client'
import { HttpError, getJson } from '../query/http'
import { replyRequest, type Reply, type ReplyCtx, type Turn } from './ai'
import type { AiAllowance } from './free-ai'
import type { LifePerson } from './life'
import { playerId } from '../state/player'
import { humanToken } from './turnstile'

export const allowanceQuery = () =>
  queryOptions({
    queryKey: ['ai', 'allowance'],
    queryFn: ({ signal }) =>
      getJson<AiAllowance>(`/api/ai/reply?player=${playerId() ?? ''}`, { credentials: 'same-origin', signal })
        // No API here (local dev) or it's down: no game AI.
        .catch((e) => (e instanceof HttpError ? null : Promise.reject(e))),
    // It changes when signing in or out (and the daily pause lifts at
    // midnight in Tokyo).
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
    retry: 1,
  })

/** The game's AI, if this server has one: free replies left, etc. */
export function useAllowance(): AiAllowance | null {
  return useQuery(allowanceQuery()).data ?? null
}

/** Why the game's AI didn't answer. */
export type Out = 'free-used' | 'low' | 'sign-in' | 'human'

export class GameAiError extends Error {
  readonly out: Out | null
  constructor(message: string, out: Out | null) {
    super(message)
    this.out = out
  }
}

interface Answer {
  reply: Reply
  heard?: string
  voiced?: string
  audio?: string
  timing?: Record<string, number>
  paid: number
  allowance: AiAllowance
}

const URL_REPLY = '/api/ai/reply'

/**
 * Asks for the reply streamed (worker/npc-reply.ts): what they say comes
 * first, with its voice, as soon as it's written (`line`), and the rest of
 * the reply after. A server without streaming answers plain JSON, which
 * works the same, only all at once.
 */
/** A streamed voice coming in: pieces of PCM for the line just heard. */
interface VoiceIn {
  push(audio: string): void
  end(ok: boolean): void
}

// TEST (bench/latency, ?try=early): a reply asked for before they let go.
// Used if the words turn out the same, else dropped.
let ahead: { key: string; res: Promise<Response>; stop: AbortController } | null = null
const keyOf = (b: { person?: { id: string }; turns?: Turn[] }) => `${b.person?.id} ${b.turns?.length} ${(b.turns?.at(-1)?.ja ?? '').replace(/[\s。、．，.,?？!！…]/g, '').toLowerCase()}`
const post = (body: object, signal?: AbortSignal) => fetch(URL_REPLY, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, stream: true }), signal })
export function askAhead(p: LifePerson, group: LifePerson[], turns: Turn[], ctx: ReplyCtx) {
  const body = { ...replyRequest(p, group, turns, ctx), player: playerId(), ...(tappedAudio() && { voiceStream: true }) }
  const key = keyOf(body)
  if (ahead?.key === key) return
  ahead?.stop.abort()
  const stop = new AbortController()
  const res = post(body, stop.signal)
  res.catch(() => {})
  ahead = { key, res, stop }
  performance.mark('ahead-ask')
}
/** TEST (?try=ready): gets the prompt read before they've said anything. */
export function getReady(p: LifePerson, group: LifePerson[], ctx: ReplyCtx) {
  performance.mark('ready-ask')
  void post({ ...replyRequest(p, group, [{ who: 'player', ja: NOTHING }], ctx), player: playerId(), ready: true }).then(() => performance.mark('ready-done'), () => {})
}

async function streamed(body: object, line: (ja: string, audio?: string, pcm?: number) => VoiceIn | void, heard?: (text: string) => void): Promise<Answer> {
  const early = ahead
  ahead = null
  const same = early?.key === keyOf(body)
  if (early) performance.mark(same ? 'ahead-used' : 'ahead-dropped')
  if (early && !same) early.stop.abort()
  const res = await (early && same ? early.res : post(body)).catch(() => {
    throw new HttpError(0, URL_REPLY)
  })
  const type = res.headers.get('content-type') ?? ''
  if (!type.includes('ndjson') || !res.body) {
    const json = type.includes('json') ? await res.json().catch(() => undefined) : undefined
    if (!res.ok || !json) throw new HttpError(res.ok ? 404 : res.status, URL_REPLY, json)
    return json as Answer
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buf = ''
  let voice: VoiceIn | void = undefined
  for (;;) {
    const { value, done } = await reader.read().catch(() => {
      voice?.end(false)
      throw new HttpError(0, URL_REPLY)
    })
    if (value) buf += value
    let nl
    while ((nl = buf.indexOf('\n')) >= 0) {
      const ev = JSON.parse(buf.slice(0, nl)) as { type: string; ja?: string; text?: string; audio?: string; pcm?: number; ok?: boolean; status?: number; error?: string } & Partial<Answer>
      buf = buf.slice(nl + 1)
      if (ev.type === 'heard' && ev.text) {
        voiceNote(`heard back: "${ev.text.slice(0, 16)}"`)
        heard?.(ev.text)
      } else if (ev.type === 'line' && ev.ja) voice = line(ev.ja, ev.audio, ev.pcm)
      else if (ev.type === 'pcm' && ev.audio) voice?.push(ev.audio)
      else if (ev.type === 'pcm-end') voice?.end(ev.ok === true)
      else if (ev.type === 'done') return ev as Answer
      else if (ev.type === 'error') throw new HttpError(ev.status ?? 502, URL_REPLY, ev)
    }
    if (done) {
      voice?.end(false)
      throw new HttpError(0, URL_REPLY)
    }
  }
}

/** Extras for a reply: `said` hears their line as soon as it's ready (its
 *  voice is ready too), before the rest; `clip`, the player's turn as they
 *  said it into the mic, is written down on the way (the last turn holds
 *  the browser's words, or NOTHING), and `heard` gets what was heard. */
export interface ReplyExtras {
  said?: (ja: string) => void
  clip?: Blob
  heard?: (text: string) => void
}

/** The last turn when only the recording knows what they said. */
export const NOTHING = '…'

async function base64Of(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

/** What this person says next, from the game's AI. */
export async function gameReply(p: LifePerson, group: LifePerson[], turns: Turn[], ctx: ReplyCtx, pay: boolean, extras: ReplyExtras = {}): Promise<Reply> {
  const { said, clip, heard } = extras
  const packed = performance.now()
  const tape = clip ? { audio: await base64Of(clip), audioType: clip.type || 'audio/webm' } : {}
  if (clip) voiceNote(`clip packed in ${Math.round(performance.now() - packed)} ms`)
  // Their voice streamed as it's made (played piece by piece through Web
  // Audio), once a tap has unlocked sound; otherwise as one MP3.
  const body = { ...replyRequest(p, group, turns, ctx), player: playerId(), ...(pay && { pay: 'card' }), ...tape, ...(tappedAudio() && { voiceStream: true }) }
  const how = ctx.simple ? { huh: true, slow: true } : {}
  /** Their voice came with the answer: ready before speak() asks for it. */
  const prime = (ja: string, audio?: string) => {
    if (!audio) return
    try {
      primeClip(ja, p, how, audio)
    } catch {
      /* then speak() fetches it as before */
    }
  }
  let first = 0
  const line = (ja: string, audio?: string, pcm?: number) => {
    first = performance.now()
    prime(ja, audio)
    // Streamed: ready to play before any of it has come.
    const voice = pcm ? streamClip(ja, p, how, pcm) : undefined
    said?.(ja)
    return voice
  }
  const send = (turnstile?: string) => streamed({ ...body, ...(turnstile && { turnstile }) }, line, heard)
  /** A Turnstile token, when free replies need the human check. */
  const check = async (a: AiAllowance | null | undefined) => {
    if (!a?.turnstile || a.human || a.left <= 0) return undefined
    try {
      return await humanToken(a.turnstile, 'ai-reply')
    } catch (e) {
      // No check, no free reply: they answer from the script this turn
      // (blocked by an ad blocker or a network, or closed), and the next
      // turn tries again.
      throw new GameAiError(e instanceof Error ? e.message : 'Couldn’t check you’re a person.', 'human')
    }
  }
  const began = performance.now()
  try {
    let got
    try {
      got = await send(await check(queryClient.getQueryData<AiAllowance | null>(allowanceQuery().queryKey)))
    } catch (e) {
      // The pass ran out (or the network changed): check, then once more.
      const a = e instanceof HttpError && e.status === 403 ? (e.body as { error?: string; allowance?: AiAllowance } | undefined) : undefined
      if (a?.error !== 'human' || !a.allowance) throw e
      got = await send(await check({ ...a.allowance, human: false }))
    }
    queryClient.setQueryData(allowanceQuery().queryKey, got.allowance)
    voiceNote(`server voice: ${got.voiced ?? 'n/a'}`)
    if (got.timing) voiceNote(`${first ? `first line in ${Math.round(first - began)} ms, ` : ''}reply took ${Math.round(performance.now() - began)} ms; server ms since asked: ${Object.entries(got.timing).map(([k, v]) => `${k} ${v}`).join(', ')}`)
    prime(got.reply.ja, got.audio)
    if (got.heard) heard?.(got.heard)
    // The card's balance changed.
    if (got.paid) void queryClient.invalidateQueries({ queryKey: ['card'] })
    return got.reply
  } catch (e) {
    if (e instanceof GameAiError) throw e
    if (!(e instanceof HttpError)) throw new GameAiError('No connection. Try again.', null)
    const body = (e.body ?? {}) as { error?: string; allowance?: AiAllowance; signIn?: boolean }
    if (body.allowance) queryClient.setQueryData(allowanceQuery().queryKey, body.allowance)
    if (e.status === 402) throw new GameAiError('', body.error === 'low' ? 'low' : 'free-used')
    if (e.status === 401 && body.signIn) throw new GameAiError('', 'sign-in')
    throw new GameAiError(body.error ?? `They didn’t answer (${e.status}). Try again.`, null)
  }
}

export const gameReplyMutation = mutationOptions({
  mutationKey: ['ai', 'game-reply'],
  networkMode: 'always',
  retry: 0,
  mutationFn: (v: { person: LifePerson; group: LifePerson[]; turns: Turn[]; ctx: ReplyCtx; pay: boolean } & ReplyExtras) =>
    gameReply(v.person, v.group, v.turns, v.ctx, v.pay, v),
})
