// How long Claude (and others) take to say their line, one request at a time:
//   bun bench/model/run.ts --out file [--small] [--part=i/n]
// Replays real conversations (cases.json, from the live bench) against each
// way of asking, turn by turn and side by side, so a slow minute hits all of
// them alike. Needs ANTHROPIC_API_KEY; OPENROUTER_API_KEY adds other models.
;(globalThis as any).localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
;(globalThis as any).location = { search: '', href: 'http://x/', origin: 'http://x' }
import { writeFileSync } from 'node:fs'
import Anthropic from '@anthropic-ai/sdk'
import cases from './cases.json'
import { build, type Kind } from './prompts'
const { replyRequest } = await import('../../src/game/ai')
const { tipsNear, tipDistance } = await import('../../src/game/tips')
const { spokenSoFar } = await import('../../worker/npc-reply')

const small = process.argv.includes('--small')
const outFile = process.argv[process.argv.indexOf('--out') + 1]
const [part, of] = (process.argv.find((a) => a.startsWith('--part='))?.slice(7) ?? '0/1').split('/').map(Number)
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 0, timeout: 30_000 })
/** A new connection every time. */
const lonely = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 0, timeout: 30_000, fetchOptions: { keepalive: false } as any, defaultHeaders: { connection: 'close' } })
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const people = ((await (await fetch('https://nakanaka.app/life/roppongi/people.json')).json()) as any).people as any[]

interface Took { headers: number; first?: number; sentence?: number; line?: number; done: number; text: string; usage?: unknown; stop?: unknown; error?: string }

/** One streamed request, timed. `plain`: the answer is just the line. */
async function claude(body: Record<string, any>, plain: boolean, fresh = false): Promise<Took> {
  const t0 = performance.now()
  const at = () => Math.round(performance.now() - t0)
  const o: Took = { headers: 0, done: 0, text: '' }
  try {
    const { data } = await (fresh ? lonely : client).messages.create({ ...body, stream: true } as any).withResponse()
    o.headers = at()
    let usage: any
    for await (const e of data as any) {
      if (e.type === 'message_start') usage = e.message.usage
      if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') {
        o.text += e.delta.text
        o.first ??= at()
        const said = plain ? o.text : (o.text.match(/^\s*\{\s*"ja"\s*:\s*"(.*)$/s)?.[1] ?? '')
        if (/[。！？!?]/.test(said)) o.sentence ??= at()
        if (!plain && o.line === undefined && spokenSoFar(o.text)) o.line = at()
      }
      if (e.type === 'content_block_stop' && plain) o.line ??= at()
      if (e.type === 'message_delta') { usage = { ...usage, ...e.usage }; o.stop = e.delta.stop_reason }
    }
    o.usage = { in: usage.input_tokens, read: usage.cache_read_input_tokens, wrote: usage.cache_creation_input_tokens, out: usage.output_tokens }
  } catch (err) { o.error = String((err as Error).message).slice(0, 300) }
  o.done = at()
  return o
}

/** Each way of asking: the prompt, the model, and what's done beforehand. */
interface Way { id: string; kind: Kind; model?: string; warm?: 'same' | 'zero'; nocache?: boolean; fresh?: boolean; geo?: string }
const SETS: Record<string, Way[]> = {
  prompts: [
    { id: 'now', kind: 'now' },
    { id: 'now-ready', kind: 'now', warm: 'same' },
    { id: 'now-ready0', kind: 'now', warm: 'zero' },
    { id: 'noschema', kind: 'noschema' },
    { id: 'lean', kind: 'lean' },
    { id: 'line', kind: 'line' },
    { id: 'haiku-4-5', kind: 'now', model: 'claude-haiku-4-5' },
    { id: 'haiku-4-5-line', kind: 'line', model: 'claude-haiku-4-5' },
  ],
  // Where the time before the first word goes.
  why: [
    { id: 'now', kind: 'now' },
    { id: 'now-nocache', kind: 'now', nocache: true },
    { id: 'now-fresh', kind: 'now', fresh: true },
    { id: 'now-us', kind: 'now', geo: 'us' },
    { id: 'line', kind: 'line' },
    { id: 'line-nocache', kind: 'line', nocache: true },
    { id: 'brief', kind: 'brief', nocache: true },
    { id: 'haiku-4-5-brief', kind: 'brief', nocache: true, model: 'claude-haiku-4-5' },
  ],
}
const WAYS = SETS[process.argv.find((x) => x.startsWith('--set='))?.slice(6) ?? 'why']
const uncached = (m: any) => JSON.parse(JSON.stringify(m, (k, v) => (k === 'cache_control' ? undefined : v)))
const forModel = (m: Record<string, any>, model?: string) => {
  if (!model) return m
  // Haiku 4.5 takes no system message among the turns: it goes in the prompt.
  const extra = m.messages.filter((x: any) => x.role === 'system').map((x: any) => x.content).join('\n')
  return { ...m, model, messages: m.messages.filter((x: any) => x.role !== 'system'), system: [...m.system, { type: 'text', text: extra }] }
}

/** The places a person on the crossing can point to, as the chat sends them. */
const tips = tipsNear({ x: 1100, y: 920 }, 5, 19 * 60 + 40, { keep: ['phone', 'learn'] }).map((t) => ({ id: t.id, name: `${t.en} (${t.ja})`, what: t.pitch, where: tipDistance(t), open: t.open ? 'open now' : `closed now, opens ${t.opens}` }))

const rows: any[] = []
const save = () => writeFileSync(outFile, JSON.stringify({ at: new Date().toISOString(), rows }))
const tiny = (schema: boolean) => ({ model: 'claude-haiku-5-5', max_tokens: 60, thinking: { type: 'disabled' }, messages: [{ role: 'user', content: 'Say はい in the "ja" field.' }], ...(schema && { output_config: { format: { type: 'json_schema', schema: { type: 'object', properties: { ja: { type: 'string' } }, required: ['ja'], additionalProperties: false } } } }) })
await claude(tiny(false), true) // opens the connection

const mine = cases.filter((_, i) => i % of === part).slice(0, small ? 1 : undefined)
for (const [ci, c] of mine.entries()) {
  const person = people.find((p) => p.id === c.person)
  const turns = c.turns.slice(0, small ? 2 : undefined)
  const mark = (id: string) => `${id}-${Date.now().toString(36)}`
  const marks = Object.fromEntries(WAYS.map((w) => [w.id, mark(w.id)]))
  for (const [ti] of turns.entries()) {
    const history = turns.slice(0, ti + 1).flatMap((t, i) => [{ who: 'player' as const, ja: t.said }, ...(i < ti ? [{ who: 'npc' as const, ja: t.reply }] : [])])
    const r = replyRequest(person, [], [{ who: 'npc', ja: c.greeting }, ...history], { place: 'Roppongi', time: '7:40 pm', tips, newcomer: { fresh: true, noPhone: true } })
    rows.push({ way: 'tiny', c: c.id, t: ti, ...(await claude(tiny(false), true)) })
    rows.push({ way: 'tiny-schema', c: c.id, t: ti, ...(await claude(tiny(true), false)) })
    // A different order each turn.
    const order = WAYS.map((w, i) => ({ w, k: (i * 5 + ti * 3 + ci) % WAYS.length })).sort((a, b) => a.k - b.k)
    for (const { w } of order) {
      let body = forModel(build(w.kind, r, marks[w.id]), w.model)
      if (w.nocache) body = uncached(body)
      if (w.geo) body.inference_geo = w.geo
      let ready: unknown
      if (ti === 0 && w.warm) {
        // What can be sent when they walk up: the prompt and the greeting.
        const t = performance.now()
        const early = { ...body, messages: [{ role: 'user', content: '[The player is here with you, and you spoke first.]' }], max_tokens: w.warm === 'zero' ? 0 : 1 } as any
        if (w.warm === 'zero') delete early.output_config
        ready = await client.messages.create(early).then((x) => ({ ms: Math.round(performance.now() - t), usage: x.usage }), (e) => ({ error: String(e.message).slice(0, 300) }))
        await sleep(1000)
      }
      const took = await claude(body, w.kind === 'line' || w.kind === 'brief', w.fresh)
      rows.push({ way: w.id, c: c.id, person: c.person, t: ti, ready, ...took })
    }
    save()
  }
  console.log('conversation', c.id, rows.filter((x) => x.error).length, 'errors')
}
// As in a real chat: a quiet stretch before each request.
const c = mine[0]
for (let i = 0; i < (small ? 1 : 8); i++) {
  const r = replyRequest(people.find((p) => p.id === c.person), [], [{ who: 'player', ja: c.turns[i % c.turns.length].said }], { place: 'Roppongi', time: '7:40 pm', tips })
  await sleep(9000)
  rows.push({ way: 'now-idle', c: 'idle', t: i, ...(await claude(build('now', r, `idle-${part}`), false)) })
  rows.push({ way: 'now-busy', c: 'idle', t: i, ...(await claude(build('now', r, `idle-${part}`), false)) })
}
// What each way sends, once, so the prompts can be read.
if (process.argv.includes('--show')) for (const k of ['now', 'lean', 'line'] as Kind[]) console.log(k, build(k, replyRequest(people.find((p) => p.id === 'c001-chihiro'), [], [{ who: 'player', ja: 'こんにちは' }], { place: 'Roppongi', time: '7:40 pm', tips }), 'x').system[0].text, '\n======')
save()
process.exit(0)
