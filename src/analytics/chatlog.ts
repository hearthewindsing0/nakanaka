// Keeps a record of each conversation and sends it to the server when it
// ends (POST /api/chat/log, worker/chat-log.ts), so we can see how talks
// go: where players get stuck, how the characters answer, how long replies
// take. Henry's call (2026-12-19): every chat is kept unless the player
// switches "Save chats" off in Settings (usePrefs saveChats).
//
// It only watches the chat store (state/chat.ts): nothing in the chat
// waits on it, and a failed send is dropped. Approach.tsx tells it how each
// line was said (noteSaid), which the store doesn't hold.

import { AREA_ID } from '../game/area'
import type { Chat } from '../game/Approach'
import { useChat } from '../state/chat'
import { playerId } from '../state/player'
import { usePrefs } from '../state/prefs'

/** How the player said a line: spoken (browser speech or a recording the
 *  server writes down), typed, a suggested reply, a stock question, a
 *  story choice. */
export type SaidHow = 'speech' | 'recorded' | 'typed' | 'suggested' | 'stock' | 'choice'
/** Who wrote the answer: the script, the game's free replies, card-paid
 *  replies, or the player's own key. */
export type Via = 'scripted' | 'free' | 'card' | 'own-key'

export interface LoggedTurn {
  who: 'player' | 'npc'
  ja: string
  /** Milliseconds since the chat started. */
  at: number
  en?: string
  /** Player turns: what the character took it to mean, a note on the
   *  Japanese, how formal it came across, the stock reply it matched. */
  heardEn?: string
  tip?: string
  register?: string
  as?: string
  how?: SaidHow
  via?: Via
  /** Character turns: how long after the player's line it came. */
  waitMs?: number
}

export interface ChatRecord {
  id: string
  player: string | null
  started: string
  ended?: string
  /** player: they left; goodbye: the talk ended on its own; switched:
   *  another chat began; page: the tab was hidden or closed mid-chat. */
  endedBy?: 'player' | 'goodbye' | 'switched' | 'page'
  area: string
  where?: string
  time?: string
  venue?: string
  indoors?: boolean
  person: { id: string; name: string; nameEn: string; age: number; gender: string; occupation: string; mood: string }
  group: string[]
  story?: { arc: string; beat: string; done?: boolean }
  via?: Via
  device: 'phone' | 'desktop'
  prefs: { reading: string; english: boolean; slow: boolean }
  turns: LoggedTurn[]
  /** Lines that got no answer (the reply failed), with why. */
  failed: { ja: string; at: number; error: string }[]
  /** Help and hiccups along the way: huh (n = 1 slow, 2 English), error,
   *  out (free replies ran out), offer (slow / English mode offered). */
  events: { at: number; kind: string; detail?: string }[]
  end?: { warmth: number; facts: string[]; contact: boolean; live: boolean; step: string }
}

let rec: ChatRecord | null = null
let t0 = 0
let pending: { how: SaidHow; via: Via; where?: string; time?: string } | null = null

const since = () => Math.round(performance.now() - t0)

/** Approach.tsx: the player is about to say something. */
export function noteSaid(how: SaidHow, via: Via, place?: { where?: string; time?: string }) {
  pending = { how, via, ...place }
}

function begin(c: Chat) {
  const p = c.person
  t0 = performance.now()
  const prefs = usePrefs.getState()
  rec = {
    id: crypto.randomUUID(),
    player: playerId(),
    started: new Date().toISOString(),
    area: AREA_ID,
    venue: c.venue,
    indoors: c.indoors,
    person: { id: p.id, name: `${p.family ?? ''}${p.name}`, nameEn: p.nameEn, age: p.age, gender: p.gender, occupation: p.occupation, mood: p.mood },
    group: c.group.map((g) => g.id).filter((id) => id !== p.id),
    story: c.story && { arc: c.story.arc, beat: c.story.beat },
    device: typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 'phone' : 'desktop',
    prefs: { reading: prefs.reading, english: prefs.english, slow: prefs.slow },
    turns: [],
    failed: [],
    events: [],
  }
}

/** Brings the record up to the chat as it is now. */
function follow(c: Chat, prev: Chat | null) {
  if (!rec) return
  const turns = rec.turns
  // The reply failed: the player's line was taken back out of the talk.
  while (turns.length > c.log.length) {
    const gone = turns.pop()!
    if (gone.who === 'player') rec.failed.push({ ja: gone.ja, at: gone.at, error: c.error ?? '' })
  }
  c.log.forEach((t, i) => {
    const had = turns[i]
    if (!had) {
      const turn: LoggedTurn = { who: t.who, ja: t.ja, at: since() }
      if (t.who === 'player' && pending) {
        turn.how = pending.how
        turn.via = pending.via
        rec!.via = pending.via
        if (pending.where) rec!.where = pending.where
        if (pending.time) rec!.time = pending.time
        pending = null
      }
      if (t.who === 'npc' && turns[i - 1]?.who === 'player') turn.waitMs = turn.at - turns[i - 1].at
      turns.push(turn)
    } else if (had.ja !== t.ja) {
      // The recording's words replaced the browser's guess.
      had.ja = t.ja
    }
  })
  // Settled: the latest line's English, and how the player's came across.
  if (!c.thinking && !c.partial) {
    const last = turns[turns.length - 1]
    if (last?.who === 'npc' && last.ja === c.line.ja && c.line.en) last.en = c.line.en
    const mine = [...turns].reverse().find((t) => t.who === 'player')
    if (mine && c.heard && c.heard.ja === mine.ja) {
      if (c.heard.en) mine.heardEn = c.heard.en
      if (c.heard.tip) mine.tip = c.heard.tip
      if (c.heard.register) mine.register = c.heard.register
      if (c.heard.as) mine.as = c.heard.as
    }
  }
  if (c.huh && (c.huh.of !== prev?.huh?.of || c.huh.n !== prev?.huh?.n)) rec.events.push({ at: since(), kind: 'huh', detail: String(c.huh.n) })
  if (c.error && c.error !== prev?.error) rec.events.push({ at: since(), kind: 'error', detail: c.error.slice(0, 200) })
  if (c.out && c.out !== prev?.out) rec.events.push({ at: since(), kind: 'out', detail: c.out })
  if (c.offer && c.offer !== prev?.offer) rec.events.push({ at: since(), kind: 'offer', detail: c.offer.mode })
  if (c.storyDone && rec.story) rec.story.done = true
  rec.end = { warmth: c.warmth, facts: c.facts, contact: !!c.contact, live: !!c.live, step: c.step }
}

/** Sends the record (if there's anything to keep) and forgets it. */
function finish(endedBy: ChatRecord['endedBy']) {
  const r = rec
  rec = null
  pending = null
  if (!r || !r.turns.some((t) => t.who === 'player')) return
  if (!usePrefs.getState().saveChats) return
  r.ended = new Date().toISOString()
  r.endedBy = r.end?.step === 'bye' && endedBy === 'player' ? 'goodbye' : endedBy
  send(r)
}

function send(r: ChatRecord) {
  try {
    void fetch('/api/chat/log', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(r),
      credentials: 'same-origin',
      // Still goes if the tab is closing.
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Too big for keepalive, or no network: this one isn't kept.
  }
}

/** Starts watching the chat store (once, from the game). */
let watching = false
export function watchChats() {
  if (watching || typeof window === 'undefined') return
  watching = true
  useChat.subscribe((s, before) => {
    const c = s.chat
    const prev = before.chat
    if (c === prev) return
    if (prev && (!c || c.person.id !== prev.person.id)) finish(c ? 'switched' : 'player')
    if (c && (!prev || c.person.id !== prev.person.id)) begin(c)
    if (c) follow(c, prev && prev.person.id === c.person.id ? prev : null)
  })
  // The tab closes or goes to the background mid-chat: keep what there is
  // (sent again, whole, if the chat goes on and ends).
  addEventListener('pagehide', () => {
    if (rec && usePrefs.getState().saveChats && rec.turns.some((t) => t.who === 'player')) send({ ...rec, ended: new Date().toISOString(), endedBy: 'page' })
  })
}
