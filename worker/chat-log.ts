// POST /api/chat/log: one finished conversation, from the browser
// (src/analytics/chatlog.ts), kept in D1's chat_logs (migrations/
// 0007_chat_logs.sql) so we can judge how the talk goes and make the
// characters better. Henry's call (2026-12-19): every chat is kept unless
// the player switches it off in Settings; the privacy page says so.
//
// What's kept: the random player id (and the account's id when signed in),
// the country Cloudflare saw, and the chat itself. Never the IP address.
// Rows older than KEEP_DAYS go as new ones come in.

import type { AuthEnv } from './auth'
import { sessionUser } from './auth'
import { networkOf } from './abuse'
import { take, tokyoDay } from './usage'

export interface ChatLogEnv extends AuthEnv {
  DB: D1Database
  SITE_ORIGIN?: string
}

/** Biggest chat we keep, as JSON: a long chat is ~15 KB. */
export const MAX_BYTES = 64_000
/** Turns in one chat, more than anyone talks. */
export const MAX_TURNS = 300
/** Chats a day from one network: far above real play, stops a script. */
export const PER_NET_DAY = 400
export const KEEP_DAYS = 90

const UUID = /^[0-9a-f-]{36}$/
const VIA = new Set(['scripted', 'free', 'card', 'own-key'])

export interface ChatTurnIn {
  who: 'player' | 'npc'
  ja: string
  at: number
}

/** The parts of the browser's record the server reads (the rest is kept as sent). */
export interface ChatLogIn {
  id: string
  player?: string | null
  started: string
  ended?: string
  endedBy?: string
  area?: string
  via?: string
  person: { id: string }
  turns: ChatTurnIn[]
}

/** The record if it's one we keep, or why not. */
export function checkLog(v: unknown): { ok: true; log: ChatLogIn } | { ok: false; why: string } {
  if (!v || typeof v !== 'object') return { ok: false, why: 'not an object' }
  const r = v as Partial<ChatLogIn>
  if (typeof r.id !== 'string' || !UUID.test(r.id)) return { ok: false, why: 'id' }
  if (r.player != null && (typeof r.player !== 'string' || !UUID.test(r.player))) return { ok: false, why: 'player' }
  if (typeof r.started !== 'string' || Number.isNaN(Date.parse(r.started))) return { ok: false, why: 'started' }
  if (!r.person || typeof r.person.id !== 'string' || !r.person.id || r.person.id.length > 80) return { ok: false, why: 'person' }
  if (!Array.isArray(r.turns) || r.turns.length > MAX_TURNS) return { ok: false, why: 'turns' }
  for (const t of r.turns) {
    if (!t || (t.who !== 'player' && t.who !== 'npc') || typeof t.ja !== 'string' || typeof t.at !== 'number') return { ok: false, why: 'turn' }
  }
  // Only chats the player took part in: a greeting alone tells us nothing.
  if (!r.turns.some((t) => t.who === 'player')) return { ok: false, why: 'no player turn' }
  return { ok: true, log: r as ChatLogIn }
}

/** Same-site only: a browser always sends Origin on a POST. */
function sameSite(req: Request, env: ChatLogEnv, url: URL) {
  const site = req.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin') return false
  return req.headers.get('origin') === (env.SITE_ORIGIN ?? url.origin)
}

const json = (body: unknown, status = 200) => Response.json(body, { status })

export async function chatLog(req: Request, env: ChatLogEnv, url: URL, ctx?: ExecutionContext): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)
  if (!sameSite(req, env, url)) return json({ error: 'wrong origin' }, 403)
  const text = await req.text()
  if (text.length > MAX_BYTES) return json({ error: 'too big' }, 413)
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return json({ error: 'bad json' }, 400)
  }
  const c = checkLog(body)
  if (!c.ok) return json({ error: c.why }, 400)
  const log = c.log
  if (!(await take(env.DB, tokyoDay(), `chatlog:${networkOf(req).narrow}`, PER_NET_DAY))) return json({ error: 'too many' }, 429)
  const user = await sessionUser(req, env)
  const country = (req as Request & { cf?: { country?: string } }).cf?.country ?? null
  const ended = log.ended && !Number.isNaN(Date.parse(log.ended)) ? log.ended : null
  const seconds = ended ? Math.max(0, Math.round((Date.parse(ended) - Date.parse(log.started)) / 1000)) : null
  // Sent again (the tab closed mid-chat, then it ended): the newer copy
  // wins, but only from the same player.
  await env.DB.prepare(
    `INSERT INTO chat_logs (id, player_id, user_id, started, area, person, via, turns, player_turns, seconds, ended, country, data)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
     ON CONFLICT(id) DO UPDATE SET at = datetime('now'), via = excluded.via, turns = excluded.turns, player_turns = excluded.player_turns,
       seconds = excluded.seconds, ended = excluded.ended, data = excluded.data, user_id = coalesce(excluded.user_id, chat_logs.user_id)
     WHERE chat_logs.player_id IS excluded.player_id`,
  )
    .bind(
      log.id,
      log.player ?? null,
      user?.id ?? null,
      log.started,
      typeof log.area === 'string' ? log.area.slice(0, 40) : null,
      log.person.id,
      typeof log.via === 'string' && VIA.has(log.via) ? log.via : null,
      log.turns.length,
      log.turns.filter((t) => t.who === 'player').length,
      seconds,
      typeof log.endedBy === 'string' ? log.endedBy.slice(0, 20) : null,
      country,
      text,
    )
    .run()
  // Now and then, drop what's past its time (cheap: `at` is indexed).
  if (Math.random() < 0.05) {
    const prune = env.DB.prepare(`DELETE FROM chat_logs WHERE at < datetime('now', ?)`).bind(`-${KEEP_DAYS} days`).run()
    if (ctx) ctx.waitUntil(prune)
    else await prune
  }
  return json({ ok: true })
}
