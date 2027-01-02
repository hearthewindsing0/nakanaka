import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { firstSentence, forgetCapped, forgetCast, modelRequest, npcReply, spokenSoFar, VOICED_PER_DAY, type AiEnv } from './npc-reply'
import { tokyoDay } from './usage'
import { takeMany } from './usage'
import { FILLER_LINES, FILLERS, fillerFor } from '../src/game/fillers'
import { mayVoice } from './say'
import { fakeDb } from './test-db'
import { chatMessages, EARLIER, replySchema, WALKED_UP, type ReplyRequest } from '../src/game/npc-prompt'

/** An R2 stand-in. */
function fakeR2(files: Record<string, string> = {}) {
  const kept = new Map<string, ArrayBuffer | string>(Object.entries(files))
  return {
    kept,
    head: async (k: string) => (kept.has(k) ? {} : null),
    get: async (k: string) => {
      const v = kept.get(k)
      return v === undefined ? null : { json: async () => JSON.parse(v as string), body: v }
    },
    put: async (k: string, v: ArrayBuffer) => void kept.set(k, v),
  }
}

const person = {
  id: 'p1',
  name: '健太',
  family: '佐藤',
  nameEn: 'Kenta Sato',
  age: 30,
  gender: 'man',
  occupation: 'office worker',
  personality: 'friendly',
  mood: 'fine',
  voice: '冥鳴ひまり',
}
const request = (time = '午後7:42 (clear)'): ReplyRequest => ({
  person,
  others: [],
  turns: [
    { who: 'npc', ja: 'こんにちは。' },
    { who: 'player', ja: 'こんにちは！' },
    { who: 'npc', ja: '観光ですか？' },
    { who: 'player', ja: 'はい、そうです。' },
  ],
  place: 'Roppongi',
  time,
})

describe('the request to the model', () => {
  it('keeps the person and the talk so far the same from turn to turn, so they cache', () => {
    const a = modelRequest(request('午後7:42 (clear)'))
    const b = modelRequest(request('午後7:43 (clear)'))
    // The clock isn't in the cached prompt...
    expect(a.system).toEqual(b.system)
    expect(a.system[0].text).not.toContain('午後7')
    expect(a.system[0].cache_control).toEqual({ type: 'ephemeral' })
    // ...it's a short note after the newest line.
    expect(a.messages.at(-1)).toEqual({
      role: 'system',
      content: 'It is now 午後7:42 (clear).',
    })
    // The newest line is where this turn's cache ends.
    const last = a.messages.at(-2) as {
      role: string
      content: { text: string; cache_control?: unknown }[]
    }
    expect(last.role).toBe('user')
    expect(last.content[0]).toEqual({
      type: 'text',
      text: 'はい、そうです。',
      cache_control: { type: 'ephemeral' },
    })
    // Earlier lines stay plain, exactly as the last turn sent them.
    // They spoke first: their greeting is kept, after a stand-in for the
    // player walking up (it used to be dropped, so the model never knew
    // what the player's first words answered).
    expect(a.messages[0]).toEqual({ role: 'user', content: WALKED_UP })
    expect(a.messages[1]).toEqual({ role: 'assistant', content: 'こんにちは。' })
    expect(a.messages[2]).toEqual({ role: 'user', content: 'こんにちは！' })
  })

  it('keeps their side of a long talk when the older part is cut', () => {
    const turns = Array.from({ length: 22 }, (_, i) => ({ who: i % 2 ? ('player' as const) : ('npc' as const), ja: `line ${i}` }))
    const msgs = chatMessages(turns)
    expect(msgs[0]).toEqual({ role: 'user', content: EARLIER })
    expect(msgs[1]).toEqual({ role: 'assistant', content: 'line 6' })
    expect(msgs.at(-1)).toEqual({ role: 'user', content: 'line 21' })
  })

  it('asks for replies right after their line, as the player’s words', () => {
    const a = modelRequest(request())
    const props = Object.keys(a.output_config.format.schema.properties)
    expect(props.slice(0, 3)).toEqual(['ja', 'en', 'replies'])
    expect(a.system[0].text).toContain('things the PLAYER')
  })
})

describe('counters in one trip', () => {
  it('counts each, says which were full, and skips limits of 0', async () => {
    const db = fakeDb()
    db.rows.set('d|full', 2)
    const got = await takeMany(db as unknown as D1Database, [
      ['d', 'a', 5],
      ['d', 'full', 2],
      ['d', 'off', 0],
    ])
    expect(got).toEqual([1, 0, 0])
    expect(db.trips).toBe(1)
    expect(db.rows.get('d|off')).toBeUndefined()
  })
})

describe('thinking fillers', () => {
  it('says one most turns, varied, and some turns none', () => {
    const said = [0, 1, 2, 3, 4, 5, 6].map((t) => fillerFor(false, t))
    expect(said[2]).toBeNull()
    expect(said[5]).toBeNull()
    expect(new Set(said.filter(Boolean)).size).toBe(FILLERS.polite.length)
    expect(fillerFor(true, 0)).toBe(FILLERS.casual[0])
  })

  it('may be voiced on demand, but nothing else new is', async () => {
    const env = { DATA: fakeR2(), BETTER_AUTH_SECRET: 's' } as unknown as AiEnv
    for (const f of FILLER_LINES) expect(await mayVoice(env, '冥鳴ひまり', f, '')).toBe(true)
    expect(await mayVoice(env, '冥鳴ひまり', '何でも言うよ', '')).toBe(false)
  })
})

describe('a live reply', () => {
  const realFetch = globalThis.fetch
  beforeEach(() => {
    forgetCast()
    forgetCapped()
  })
  afterEach(() => {
    globalThis.fetch = realFetch
  })

  const answer = { ja: 'いいですね！', en: 'Nice!', heard_en: 'Yes, that is right.', heard_register: 'polite', tip: '', end: false, tone: 'warm', facts: [], suggest: '', easy: 'いいね！', easy_en: 'Nice!', romaji: 'Ii desu ne!', easy_romaji: 'Ii ne!', suggest_romaji: '', suggest_en: '', replies: [] }

  /** The model's answer as the API streams it: what they say first, then
   *  (only once their voice is being made) the rest. */
  function modelStream(text: string, voicing: Promise<unknown>) {
    const ev = (type: string, data: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`
    const cut = text.indexOf(',"en"')
    const enc = new TextEncoder()
    return new ReadableStream<Uint8Array>({
      async start(c) {
        c.enqueue(enc.encode(ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', content: [], stop_reason: null, usage: { input_tokens: 10, output_tokens: 0, cache_read_input_tokens: 2000 } } })))
        c.enqueue(enc.encode(ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } })))
        c.enqueue(enc.encode(ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: text.slice(0, cut) } })))
        await voicing
        c.enqueue(enc.encode(ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: text.slice(cut) } })))
        c.enqueue(enc.encode(ev('content_block_stop', { index: 0 })))
        c.enqueue(enc.encode(ev('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 10 } })))
        c.enqueue(enc.encode(ev('message_stop', {})))
        c.close()
      },
    })
  }

  function setup(waitForVoice = false, scribe = 'はい、初めてです。') {
    const sentToModel: { system: { cache_control?: unknown }[] }[] = []
    let voiced: () => void = () => {}
    const voicing = new Promise<void>((ok) => (voiced = ok))
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input)
      if (url.includes('/v1/messages')) {
        sentToModel.push(JSON.parse(String(init?.body ?? (await (input as Request).text()))))
        return new Response(modelStream(JSON.stringify(answer), waitForVoice ? voicing : Promise.resolve()), { headers: { 'content-type': 'text/event-stream' } })
      }
      if (url.includes('speech-to-text')) return Response.json({ text: scribe })
      if (url.includes('elevenlabs.io')) {
        voiced()
        return new Response(new Uint8Array([1, 2, 3, 4]), { headers: { 'content-type': 'audio/mpeg' } })
      }
      throw new Error(`unexpected fetch ${url}`)
    }) as typeof fetch
    const db = fakeDb()
    const data = fakeR2({ 'voice/elevenlabs.json': JSON.stringify({ 冥鳴ひまり: { id: 'el-1' } }) })
    const env = { DB: db, DATA: data, ANTHROPIC_API_KEY: 'k', ANTHROPIC_BASE_URL: 'https://api.anthropic.test', ELEVENLABS_API_KEY: 'x' } as unknown as AiEnv
    const waits: Promise<unknown>[] = []
    const ctx = { waitUntil: (p: Promise<unknown>) => waits.push(p) } as unknown as ExecutionContext
    const post = (extra: object = {}) => {
      const req = new Request('https://nakanaka.app/api/ai/reply', {
        method: 'POST',
        headers: { origin: 'https://nakanaka.app', 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' },
        body: JSON.stringify({ player: '00000000-0000-4000-8000-000000000001', ...request(), ...extra }),
      })
      return npcReply(req, env, new URL(req.url), ctx)
    }
    return { db, data, env, waits, sentToModel, post }
  }

  it('comes back with its voice inside, timings, and few trips to the database', async () => {
    const { db, data, waits, sentToModel, post } = setup()
    const res = await post()
    const body = (await res.json()) as { reply: { ja: string }; voiced: string; audio?: string; timing: Record<string, number>; allowance: { left: number } }
    expect(res.status).toBe(200)
    expect(body.reply.ja).toBe('いいですね！')
    expect(body.voiced).toBe('ok')
    expect(body.audio).toBe(btoa(String.fromCharCode(1, 2, 3, 4)))
    // A timeline: ms since the request came in, in order.
    expect(Object.keys(body.timing)).toEqual(['checks', 'ai-first', 'ai-line', 'ai', 'voice-start', 'voice-done', 'done'])
    const at = Object.values(body.timing)
    expect(at).toEqual([...at].sort((x, y) => x - y))
    expect(res.headers.get('server-timing')).toContain('ai;dur=')
    expect(body.allowance.left).toBe(29)
    // The clip is kept for "Huh?" and replays, after answering.
    await Promise.all(waits)
    expect([...data.kept.keys()].some((k) => k.includes('elevenlabs'))).toBe(true)
    // The prompt went with cache markers.
    expect(sentToModel[0].system[0].cache_control).toEqual({ type: 'ephemeral' })
    // Before: ~8 trips one after another before the AI was even asked.
    expect(db.trips).toBeLessThanOrEqual(12)
  })

  it('streamed: says their line, with its voice, while the rest is still being written', async () => {
    const { post } = setup(true)
    const res = await post({ stream: true })
    expect(res.headers.get('content-type')).toContain('ndjson')
    const events = (await res.text())
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as { type: string; ja?: string; audio?: string; reply?: { ja: string; en: string }; timing?: Record<string, number>; allowance?: { left: number } })
    expect(events.map((e) => e.type)).toEqual(['line', 'done'])
    expect(events[0]).toEqual({ type: 'line', ja: 'いいですね！', audio: btoa(String.fromCharCode(1, 2, 3, 4)) })
    // (The model's stream waited for the voice to start before writing the
    // rest, so the line can only have come before the English.)
    expect(events[1].reply).toMatchObject({ ja: 'いいですね！', en: 'Nice!' })
    expect(Object.keys(events[1].timing!)).toEqual(expect.arrayContaining(['checks', 'ai-first', 'ai-line', 'voice-start', 'voice-done', 'line-sent', 'ai', 'done']))
    const t = events[1].timing!
    expect(t['ai-line']).toBeLessThanOrEqual(t['voice-start'])
    expect(t['voice-done']).toBeLessThanOrEqual(t['line-sent'])
    expect(events[1].allowance!.left).toBe(29)
  })

  it('hears a recorded turn on the way: one trip for the game', async () => {
    const { post, sentToModel } = setup(true)
    const turns = request().turns.slice(0, -1).concat({ who: 'player', ja: '…' })
    const res = await post({ stream: true, turns, audio: btoa('x'.repeat(3000)), audioType: 'audio/webm;codecs=opus' })
    const events = (await res.text())
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as { type: string; text?: string; heard?: string })
    expect(events.map((e) => e.type)).toEqual(['heard', 'line', 'done'])
    expect(events[0].text).toBe('はい、初めてです。')
    expect(events[2].heard).toBe('はい、初めてです。')
    // The model answered what Scribe heard, not the placeholder.
    const sent = sentToModel[0] as unknown as { messages: { role: string; content: string | { text: string }[] }[] }
    const last = sent.messages.filter((m) => m.role === 'user').at(-1)!
    expect(Array.isArray(last.content) ? last.content[0].text : last.content).toBe('はい、初めてです。')
  })

  it('says so when the recording had nothing in it, and uses nothing up', async () => {
    const { post, db } = setup(false, '')
    const turns = request().turns.slice(0, -1).concat({ who: 'player', ja: '…' })
    const res = await post({ turns, audio: btoa('x'.repeat(3000)), audioType: 'audio/webm' })
    expect(res.status).toBe(422)
    expect([...db.rows.entries()].filter(([k]) => k.startsWith('ever|')).every(([, n]) => n === 0)).toBe(true)
  })

  it('starts voicing without waiting on the database, and stops at the daily cap', async () => {
    const { post, db, waits } = setup()
    db.rows.set(`${tokyoDay()}|ai:voice`, VOICED_PER_DAY)
    // Over the cap: this one is voiced anyway (it was already asked for)...
    const first = (await (await post()).json()) as { voiced: string; audio?: string }
    expect(first.voiced).toBe('ok')
    expect(first.audio).toBeTruthy()
    await Promise.all(waits)
    // ...and the next ones aren't.
    const next = (await (await post({ turns: [...request().turns, { who: 'npc', ja: 'いいですね！' }, { who: 'player', ja: 'はい' }] })).json()) as { voiced: string; audio?: string }
    expect(next.voiced).toBe('daily cap')
    expect(next.audio).toBeUndefined()
  })

  it('takes the free reply while Scribe is still listening', async () => {
    let heardAt = 0
    let askedAt = 0
    const { post, db } = setup(true)
    const realBatch = db.batch
    let freeAt = 0
    db.batch = (stmts) => {
      if (stmts.some((st) => String(st.args[1]).startsWith('ai:g:'))) freeAt ||= performance.now()
      return realBatch(stmts)
    }
    const f = globalThis.fetch
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input)
      if (url.includes('speech-to-text')) {
        await new Promise((r) => setTimeout(r, 30))
        heardAt = performance.now()
      }
      if (url.includes('/v1/messages')) askedAt = performance.now()
      return f(input, init)
    }) as typeof fetch
    const turns = request().turns.slice(0, -1).concat({ who: 'player', ja: '…' })
    const res = await post({ stream: true, turns, audio: btoa('x'.repeat(3000)), audioType: 'audio/webm' })
    await res.text()
    expect(freeAt).toBeGreaterThan(0)
    expect(freeAt).toBeLessThan(heardAt)
    expect(askedAt).toBeGreaterThanOrEqual(heardAt)
  })

  it('streams their voice as it is made, in whole samples, and keeps it as WAV', async () => {
    const { post, data, waits } = setup()
    const f = globalThis.fetch
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input)
      if (!url.includes('/stream?output_format=pcm_24000')) return f(input, init)
      // Odd-sized pieces, as the network may cut them.
      const pieces = [new Uint8Array([1, 2, 3]), new Uint8Array([4, 5, 6, 7, 8]), new Uint8Array([9])]
      return new Response(new ReadableStream({ start: (c) => (pieces.forEach((x) => c.enqueue(x)), c.close()) }))
    }) as typeof fetch
    const res = await post({ stream: true, voiceStream: true })
    const events = (await res.text())
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as { type: string; ja?: string; pcm?: number; audio?: string; ok?: boolean; voiced?: string })
    expect(events.map((e) => e.type)).toEqual(['line', 'pcm', 'pcm', 'pcm-end', 'done'])
    expect(events[0]).toEqual({ type: 'line', ja: 'いいですね！', pcm: 24000 })
    const bytes = events.filter((e) => e.type === 'pcm').map((e) => [...atob(e.audio!)].map((c) => c.charCodeAt(0)))
    expect(bytes.every((b) => b.length % 2 === 0)).toBe(true)
    expect(bytes.flat()).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(events[3].ok).toBe(true)
    expect(events[4].voiced).toBe('ok (streamed)')
    await Promise.all(waits)
    const kept = [...data.kept.entries()].find(([k]) => k.endsWith('.mp3'))![1] as Uint8Array
    expect(String.fromCharCode(...kept.slice(0, 4))).toBe('RIFF')
    expect(kept.length).toBe(44 + 8)
  })

  it('falls back to one MP3 when the stream won\'t start', async () => {
    const { post } = setup()
    const f = globalThis.fetch
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input)
      if (url.includes('/stream?')) return new Response('nope', { status: 500 })
      return f(input, init)
    }) as typeof fetch
    const events = (await (await post({ stream: true, voiceStream: true })).text())
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as { type: string; audio?: string })
    expect(events.map((e) => e.type)).toEqual(['line', 'done'])
    expect(events[0].audio).toBe(btoa(String.fromCharCode(1, 2, 3, 4)))
  })

  it('knows when what they say is fully written', () => {
    expect(spokenSoFar('{"ja":"いいで')).toBeNull()
    expect(spokenSoFar('{"ja":"いいですね！"')).toBe('いいですね！')
    expect(spokenSoFar('{ "ja" : "「\\"そう\\"」です", "en')).toBe('「"そう"」です')
  })

  describe('a line voiced from its first sentence', () => {
    type Event = { type: string; ja?: string; more?: boolean; audio?: string; ok?: boolean; voiced?: string; status?: number; reply?: { ja: string } }
    const LINE = 'そうですね、毎日来ます。とても静かでいいですよ！'
    const START = '{"ja":"そうですね、毎日来ます。とて'

    /** Claude stops after the first sentence until its voice is asked for:
     *  a Worker that waits for the whole line never finishes. */
    function bySentence({ rest = JSON.stringify({ ...answer, ja: LINE }).slice(START.length), stream = (text: string) => !!text, cutOff = false } = {}) {
      const s = setup()
      const f = globalThis.fetch
      const asked: { text: string; previous_text?: string }[] = []
      let go = () => {}
      const voicing = new Promise<void>((ok) => (go = ok))
      const ev = (type: string, data: object) => new TextEncoder().encode(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`)
      const words = (text: string) => ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text } })
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input instanceof Request ? input.url : input)
        if (url.includes('/v1/messages'))
          return new Response(
            new ReadableStream<Uint8Array>({
              async start(c) {
                c.enqueue(ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', content: [], stop_reason: null, usage: { input_tokens: 10, output_tokens: 0 } } }))
                c.enqueue(ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }))
                c.enqueue(words(START))
                await voicing
                if (!cutOff) c.enqueue(words(rest))
                c.enqueue(ev('content_block_stop', { index: 0 }))
                c.enqueue(ev('message_delta', { delta: { stop_reason: cutOff ? 'max_tokens' : 'end_turn' }, usage: { output_tokens: 10 } }))
                c.enqueue(ev('message_stop', {}))
                c.close()
              },
            }),
            { headers: { 'content-type': 'text/event-stream' } },
          )
        if (url.includes('/stream?output_format=pcm_24000')) {
          const body = JSON.parse(String(init?.body)) as { text: string; previous_text?: string }
          asked.push(body)
          go()
          if (!stream(body.text)) return new Response('nope', { status: 500 })
          return new Response(new Uint8Array(asked.length === 1 ? [1, 2, 3, 4] : [5, 6]))
        }
        return f(input, init)
      }) as typeof fetch
      const events = async (extra: object = {}) => {
        const out = await (await s.post({ stream: true, voiceStream: true, bySentence: true, ...extra })).text()
        return out.trim().split('\n').map((l) => JSON.parse(l) as Event)
      }
      return { ...s, asked, events, go: () => go() }
    }
    const sounds = (events: Event[]) => events.filter((e) => e.type === 'pcm').flatMap((e) => [...atob(e.audio!)].map((c) => c.charCodeAt(0)))
    /** Both parts, with a 0.3 s pause between them. */
    const BOTH = [1, 2, 3, 4, ...new Array<number>(14400).fill(0), 5, 6]

    it('starts before the line is written, then says the rest, and keeps it as one clip', async () => {
      const { events, asked, data, waits, db } = bySentence()
      const got = await events()
      expect(got[0]).toMatchObject({ type: 'line', ja: 'そうですね、毎日来ます。', more: true })
      expect(got.find((e) => e.type === 'whole')?.ja).toBe(LINE)
      expect(sounds(got)).toEqual(BOTH)
      expect(got.filter((e) => e.type === 'pcm-end')).toEqual([{ type: 'pcm-end', ok: true }])
      expect(got.at(-1)).toMatchObject({ type: 'done', voiced: 'ok (streamed)', reply: { ja: LINE } })
      // Each part once, the second knowing what came before it.
      expect(asked.map((a) => [a.text, a.previous_text])).toEqual([['そうですね、毎日来ます。', undefined], ['とても静かでいいですよ！', 'そうですね、毎日来ます。']])
      await Promise.all(waits)
      const kept = [...data.kept.entries()].filter(([k]) => k.endsWith('.mp3'))
      expect(kept).toHaveLength(1)
      expect([...(kept[0][1] as Uint8Array).slice(44)]).toEqual(BOTH)
      // One reply voiced, not two.
      expect(db.rows.get(`${tokyoDay()}|ai:voice`)).toBe(1)
    })

    it('asks again when the rest won\'t start, and says so when it still won\'t', async () => {
      let tries = 0
      const ok = bySentence({ stream: (t) => !t.startsWith('とても') || ++tries > 1 })
      expect(sounds(await ok.events())).toEqual(BOTH)
      const bad = bySentence({ stream: (t) => !t.startsWith('とても') })
      const got = await bad.events()
      expect(got.find((e) => e.type === 'pcm-end')?.ok).toBe(false)
      expect(got.at(-1)).toMatchObject({ type: 'done', reply: { ja: LINE } })
    })

    it('waits for the whole line when they speak slowly, or the game can\'t take parts', async () => {
      for (const extra of [{ simple: true }, { bySentence: false }]) {
        const s = bySentence()
        s.go()
        const got = await s.events(extra)
        expect(got[0]).toEqual({ type: 'line', ja: LINE, pcm: 24000 })
        expect(s.asked).toHaveLength(1)
      }
    })

    it('falls back to the whole line as one MP3 when the voice won\'t start', async () => {
      const got = await bySentence({ stream: () => false }).events()
      expect(got.map((e) => e.type)).toEqual(['line', 'done'])
      expect(got[0]).toMatchObject({ ja: LINE, audio: btoa(String.fromCharCode(1, 2, 3, 4)) })
      expect(got[0].more).toBeUndefined()
    })

    it('ends in an error, with nothing used up, when Claude stops part way', async () => {
      const { events, db } = bySentence({ cutOff: true })
      const got = await events()
      expect(got.some((e) => e.type === 'error' && e.status === 502)).toBe(true)
      expect(got.some((e) => e.type === 'done')).toBe(false)
      expect([...db.rows.entries()].filter(([k]) => k.startsWith('ever|')).every(([, n]) => n === 0)).toBe(true)
    })

    it('knows where the first sentence ends', () => {
      const of = (ja: string) => firstSentence(`{"ja":"${ja}`)
      expect(of('そうですね、毎日来ます。')).toBeNull() // maybe the whole line
      expect(of('そうですね、毎日来ます。と')).toBe('そうですね、毎日来ます。')
      expect(of('本当ですか！？い')).toBe('本当ですか！？')
      expect(of('はい。そうです。あ')).toBe('はい。そうです。') // too short alone
      expect(of('「いいよ。来て。」って言われました。で')).toBe('「いいよ。来て。」って言われました。')
      expect(of('¡Hola! ¿Qué tal? B')).toBeNull()
      expect(of('そうですね。\\u30')).toBeNull()
      expect(firstSentence('{"ja":"そうです。","en":"Yes. I')).toBeNull()
    })
  })

  describe('the quicker model', () => {
    const LINE = 'そうですね、毎日来ます。とても静かでいいですよ！'
    const whole = JSON.stringify({ ...answer, ja: LINE })
    const chunk = (o: object) => `data: ${JSON.stringify(o)}\n\n`
    const words = (content: string, finish_reason: string | null = null) => chunk({ choices: [{ delta: { content }, finish_reason }] })
    const good = [': OPENROUTER PROCESSING\n\n', words(whole.slice(0, 20)), words(whole.slice(20)), words('', 'stop'), 'data: [DONE]\n\n']

    function withFast(fast: (signal: AbortSignal) => Response | Promise<Response>) {
      const s = setup()
      Object.assign(s.env, { FAST_MODEL: 'particle-ai/particle-1', OPENROUTER_API_KEY: 'or' })
      const f = globalThis.fetch
      const sent: Record<string, any>[] = []
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input instanceof Request ? input.url : input)
        if (!url.includes('openrouter.ai')) return f(input, init)
        sent.push(JSON.parse(String(init?.body)))
        return fast(init!.signal!)
      }) as typeof fetch
      const ask = async () => (await (await s.post()).json()) as { reply?: { ja: string }; error?: string; timing?: Record<string, number> }
      return { ...s, sent, ask }
    }

    it('answers instead of Claude, with the same prompt, kept by nobody', async () => {
      const { ask, sent, sentToModel } = withFast(() => new Response(good.join('')))
      expect((await ask()).reply?.ja).toBe(LINE)
      expect(sentToModel).toHaveLength(0)
      expect(sent[0]).toMatchObject({ model: 'particle-ai/particle-1', reasoning: { effort: 'none' }, provider: { zdr: true, data_collection: 'deny' } })
      expect(sent[0].response_format.json_schema.schema).toEqual(replySchema())
      // Every message is plain text, the clock note last.
      expect(sent[0].messages.every((m: { content: unknown }) => typeof m.content === 'string')).toBe(true)
      expect(sent[0].messages[0].role).toBe('system')
    })

    it('leaves it to Claude when it fails, writes nonsense or never starts', async () => {
      const ways: ((signal: AbortSignal) => Response | Promise<Response>)[] = [
        () => new Response('no', { status: 503 }),
        () => new Response(chunk({ error: { message: 'overloaded' } })),
        () => new Response(words('I am a model.', 'stop')),
        () => new Response(words('{"en":"cut', 'length')),
        (signal) => new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason))),
      ]
      for (const way of ways) {
        const { ask, sentToModel, db } = withFast(way)
        const got = await ask()
        expect(got.reply?.ja).toBe(answer.ja)
        expect(got.timing).toHaveProperty('ai-backup')
        expect(sentToModel).toHaveLength(1)
        // One reply used, and nobody blamed for the nonsense.
        expect([...db.rows.entries()].filter(([k]) => k.includes('ai:bad')).every(([, n]) => n === 0)).toBe(true)
      }
    })

    it('does not say a second thing when it breaks off after the line', async () => {
      const { post, sentToModel } = withFast(() => new Response(words('{"ja":"そうですね、毎日来ます。とて') + chunk({ error: { message: 'gone' } })))
      const events = (await (await post({ stream: true, voiceStream: true, bySentence: true })).text()).trim().split('\n').map((l) => JSON.parse(l) as { type: string })
      expect(events.some((e) => e.type === 'error')).toBe(true)
      expect(events.some((e) => e.type === 'done')).toBe(false)
      expect(sentToModel).toHaveLength(0)
    })

    it('is off without its key', async () => {
      const { ask, env, sent } = withFast(() => new Response(good.join('')))
      env.OPENROUTER_API_KEY = undefined
      expect((await ask()).reply?.ja).toBe(answer.ja)
      expect(sent).toHaveLength(0)
    })
  })

  it('drops a place or an ending it was never told about', async () => {
    const { post, sentToModel } = setup()
    const f = globalThis.fetch
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input)
      if (!url.includes('/v1/messages')) return f(input, init)
      await f(input, init)
      return new Response(modelStream(JSON.stringify({ ...answer, point: 'nowhere', ending: 'made-up' }), Promise.resolve()), { headers: { 'content-type': 'text/event-stream' } })
    }) as typeof fetch
    const body = (await (await post()).json()) as { reply: { point: string; ending: string } }
    expect(body.reply.point).toBe('')
    expect(body.reply.ending).toBe('')
    expect((sentToModel[0] as unknown as { output_config: { format: { schema: object } } }).output_config.format.schema).toEqual(replySchema())
  })
})

describe('Spanish speakers', () => {
  it('keeps who speaks Spanish, tells the model, and voices Spanish lines as Spanish', async () => {
    const { cleanRequest } = await import('./npc-reply')
    const { isSpanish } = await import('./elevenlabs')
    const { persona } = await import('../src/game/npc-prompt')
    const r = cleanRequest({ person: { id: 'room:agave:bartender-2', name: 'マリアナ', approach: { openness: 'chatty', register: 'keigo', topics: [], knows: [], avoids: '', spanish: 'native' } }, turns: [{ who: 'player', ja: 'Hola, ¿hablas español?' }] })
    expect(r?.person.approach?.spanish).toBe('native')
    expect(cleanRequest({ person: { id: 'x', name: 'ユキ', approach: { openness: 'chatty', register: 'keigo', topics: [], knows: [], avoids: '', spanish: 'klingon' } }, turns: [{ who: 'player', ja: 'Hola, ¿hablas español?' }] })?.person.approach?.spanish).toBeUndefined()
    expect(JSON.stringify(persona(r!))).toContain('answer in Spanish')
    expect(isSpanish('¡Claro! Te recomiendo un reposado, es muy suave.')).toBe(true)
    expect(isSpanish('レポサドがおすすめです。¡Salud!')).toBe(false)
    expect(isSpanish('Good evening, welcome.')).toBe(false)
  })
})
