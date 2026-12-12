import { afterEach, describe, expect, it } from 'bun:test'
import { cleanHeard, hear, MAX_BYTES, PER_NETWORK, STT_MODEL } from './hear'
import type { AiEnv } from './npc-reply'

/** A D1 stand-in for usage counters: counts per (day, who). */
function fakeDb() {
  const rows = new Map<string, number>()
  return {
    prepare: () => ({
      bind: (day: string, who: string, limit: number) => ({
        first: async () => {
          const k = `${day}|${who}`
          const n = rows.get(k) ?? 0
          if (n >= limit) return null
          rows.set(k, n + 1)
          return { calls: n + 1 }
        },
      }),
    }),
    rows,
  }
}

const env = (key = 'xi-test') => ({ ELEVENLABS_API_KEY: key, DB: fakeDb() }) as unknown as AiEnv & { DB: ReturnType<typeof fakeDb> }
const post = (body: BodyInit, type = 'audio/webm') =>
  new Request('https://nakanaka.app/api/voice/hear', { method: 'POST', headers: { 'content-type': type, 'cf-connecting-ip': '203.0.113.9' }, body })

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

describe('hearing the player (Scribe)', () => {
  it('says whether it is on', async () => {
    expect(await (await hear(new Request('https://x/api/voice/hear'), env())).json()).toEqual({ on: true })
    expect(await (await hear(new Request('https://x/api/voice/hear'), env(''))).json()).toEqual({ on: false })
  })

  it('sends the clip as Japanese with English as a second language, and cleans the answer', async () => {
    let sent: FormData | null = null
    let url = ''
    globalThis.fetch = (async (u: string, init: RequestInit) => {
      url = u
      sent = init.body as FormData
      return Response.json({ text: 'すみません、 (laughs) I want コーヒー please' })
    }) as unknown as typeof fetch
    const res = await hear(post(new Uint8Array(5000)), env())
    expect(await res.json()).toEqual({ text: 'すみません、 I want コーヒー please' })
    expect(url).toBe('https://api.elevenlabs.io/v1/speech-to-text')
    const f = sent! as FormData
    expect(f.get('model_id')).toBe(STT_MODEL)
    expect(f.get('language_code')).toBe('ja')
    expect(f.getAll('secondary_language_codes')).toEqual(['en'])
    expect((f.get('file') as File).name).toBe('turn.webm')
  })

  it('names Safari recordings m4a', async () => {
    let sent: FormData | null = null
    globalThis.fetch = (async (_u: string, init: RequestInit) => {
      sent = init.body as FormData
      return Response.json({ text: 'はい' })
    }) as unknown as typeof fetch
    await hear(post(new Uint8Array(5000), 'audio/mp4'), env())
    expect(((sent! as FormData).get('file') as File).name).toBe('turn.m4a')
  })

  it('refuses what is not a short recording', async () => {
    globalThis.fetch = (async () => {
      throw new Error('should not call ElevenLabs')
    }) as unknown as typeof fetch
    expect((await hear(post('hello', 'text/plain'), env())).status).toBe(415)
    expect((await hear(post(new Uint8Array(MAX_BYTES + 1)), env())).status).toBe(413)
    expect((await hear(post(new Uint8Array(100)), env(''))).status).toBe(503)
  })

  it('stops at the per-network daily cap', async () => {
    globalThis.fetch = (async () => Response.json({ text: 'はい' })) as unknown as typeof fetch
    const e = env()
    // Fill this network's day (as if it had talked all evening).
    const day = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
    e.DB.rows.set(`${day}|hear:203.0.113.9`, PER_NETWORK)
    expect((await hear(post(new Uint8Array(5000)), e)).status).toBe(429)
  })

  it('answers an error when Scribe fails, so the game keeps the browser words', async () => {
    globalThis.fetch = (async () => new Response('nope', { status: 401 })) as unknown as typeof fetch
    expect((await hear(post(new Uint8Array(5000)), env())).status).toBe(502)
  })

  it('drops bracketed noises', () => {
    expect(cleanHeard('(咳) えっと [music] station はどこですか')).toBe('えっと station はどこですか')
  })
})
