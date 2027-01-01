import { Database } from 'bun:sqlite'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'bun:test'
import { chatLog, checkLog, PER_NET_DAY, type ChatLogEnv } from './chat-log'

/** A D1 stand-in over an in-memory SQLite with the real migrations. */
function sqliteDb() {
  const db = new Database(':memory:')
  for (const f of ['0002_usage.sql', '0007_chat_logs.sql']) db.exec(readFileSync(new URL(`../migrations/${f}`, import.meta.url), 'utf8'))
  const prep = (sql: string) => ({
    bind: (...args: unknown[]) => {
      const q = sql.replace(/\?(\d+)/g, '?$1')
      return {
        run: async () => (db.query(q).run(...(args as never[])), { success: true }),
        first: async () => db.query(q).get(...(args as never[])) ?? null,
        all: async () => ({ results: db.query(q).all(...(args as never[])) }),
      }
    },
  })
  return { raw: db, d1: { prepare: prep } as unknown as D1Database }
}

const ORIGIN = 'https://nakanaka.app'
const player = '11111111-2222-4333-8444-555555555555'
const record = (over: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  player,
  started: '2026-12-19T10:00:00.000Z',
  ended: '2026-12-19T10:02:30.000Z',
  endedBy: 'player',
  area: 'roppongi',
  via: 'free',
  person: { id: 'p1', name: '佐藤健太' },
  turns: [
    { who: 'npc', ja: 'こんにちは。', at: 0 },
    { who: 'player', ja: 'こんにちは！', at: 2000, how: 'speech' },
    { who: 'npc', ja: '今日は暑いですね。', at: 3500, waitMs: 1500 },
  ],
  failed: [],
  events: [],
  ...over,
})

const post = (env: ChatLogEnv, body: unknown, headers: Record<string, string> = {}) =>
  chatLog(
    new Request(`${ORIGIN}/api/chat/log`, { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9', ...headers }, body: JSON.stringify(body) }),
    env,
    new URL(`${ORIGIN}/api/chat/log`),
  )

describe('chat log', () => {
  it('keeps a chat with its counts', async () => {
    const { raw, d1 } = sqliteDb()
    const r = record()
    const res = await post({ DB: d1 } as ChatLogEnv, r)
    expect(res.status).toBe(200)
    const row = raw.query('SELECT * FROM chat_logs').get() as Record<string, unknown>
    expect(row.id).toBe(r.id)
    expect(row.player_id).toBe(player)
    expect(row.person).toBe('p1')
    expect(row.turns).toBe(3)
    expect(row.player_turns).toBe(1)
    expect(row.seconds).toBe(150)
    expect(row.via).toBe('free')
    expect(JSON.parse(row.data as string).turns[1].how).toBe('speech')
  })

  it('updates the same chat sent again, only from the same player', async () => {
    const { raw, d1 } = sqliteDb()
    const r = record()
    await post({ DB: d1 } as ChatLogEnv, { ...r, endedBy: 'page' })
    await post({ DB: d1 } as ChatLogEnv, { ...r, turns: [...r.turns, { who: 'player', ja: 'そうですね。', at: 5000 }] })
    expect((raw.query('SELECT turns FROM chat_logs').get() as { turns: number }).turns).toBe(4)
    await post({ DB: d1 } as ChatLogEnv, { ...r, player: '99999999-2222-4333-8444-555555555555', turns: r.turns.slice(0, 2) })
    expect((raw.query('SELECT turns, player_id FROM chat_logs').get() as { turns: number; player_id: string }).player_id).toBe(player)
    expect(raw.query('SELECT count(*) n FROM chat_logs').get()).toEqual({ n: 1 })
  })

  it('refuses other sites, bad records and chats the player never spoke in', async () => {
    const { d1 } = sqliteDb()
    const env = { DB: d1 } as ChatLogEnv
    expect((await post(env, record(), { origin: 'https://evil.example' })).status).toBe(403)
    expect((await post(env, { ...record(), id: 'nope' })).status).toBe(400)
    expect((await post(env, record({ turns: [{ who: 'npc', ja: 'こんにちは。', at: 0 }] }))).status).toBe(400)
    expect(checkLog(record({ turns: [{ who: 'player', ja: 1, at: 0 }] })).ok).toBe(false)
    expect((await post(env, record({ pad: 'x'.repeat(70_000) }))).status).toBe(413)
  })

  it('caps chats a day from one network', async () => {
    const { raw, d1 } = sqliteDb()
    raw.query(`INSERT INTO usage (day, who, calls) VALUES (?, ?, ?)`).run(new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10), 'chatlog:203.0.113.9', PER_NET_DAY)
    expect((await post({ DB: d1 } as ChatLogEnv, record())).status).toBe(429)
  })
})
