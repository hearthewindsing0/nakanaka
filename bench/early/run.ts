// How early the player's words can be known while they still hold the button:
//   bun bench/early/run.ts --out file
// Speaks recorded lines to realtime Scribe at real speed, three ways, and
// notes when the words are in, counted from the end of their voice:
//   letgo  as the game does now: commit when they let go (LET_GO ms after)
//   quiet  commit by ourselves after QUIET ms of silence, and again at let go
//   turn   Scribe's own turn prediction, with its early guess
// Each line also runs with a long pause put in the middle, as a learner might.
// Needs ELEVENLABS_API_KEY.
import { writeFileSync } from 'node:fs'
const KEY = process.env.ELEVENLABS_API_KEY!
const outFile = process.argv[process.argv.indexOf('--out') + 1]
const LINES = ['すみません、駅はどこですか？', 'この近くに、おいしいラーメン屋はありますか？', 'I want to eat something cheap. 安いところがいいです。', '今日はお仕事ですか？', '週末は何をするのが好きですか？', 'いいですね。私もやってみたいです。', 'こんにちは。ちょっと聞いてもいいですか？', '六本木で一番好きな場所はどこですか？', 'どうしてですか？', 'I see. 夜も人が多いですか？', 'おすすめの飲み物は何ですか？', '日本語がまだ下手ですみません。']
const RATE = 16000
const LET_GO = 400
const sleep = (ms: number) => new Promise((r) => setTimeout(r, Math.max(0, ms)))
const cast = (await (await fetch('https://nakanaka.app/voice/elevenlabs.json')).json()) as Record<string, { id: string }>

const loud = (a: Int16Array) => { let m = 0; for (const x of a) m = Math.max(m, Math.abs(x)); return m }
async function voice(text: string) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${cast['雀松朱司'].id}?output_format=pcm_16000`, { method: 'POST', headers: { 'xi-api-key': KEY, 'content-type': 'application/json' }, body: JSON.stringify({ text, model_id: 'eleven_flash_v2_5', language_code: 'ja' }) })
  if (!r.ok) throw new Error(`voice: ${r.status} ${(await r.text()).slice(0, 200)}`)
  const b = await r.arrayBuffer()
  const a = new Int16Array(b.slice(0, b.byteLength & ~1))
  let s = 0, e = a.length
  while (s < e && Math.abs(a[s]) < 330) s++
  while (e > s && Math.abs(a[e - 1]) < 330) e--
  return a.slice(s, e)
}
/** The same line with `ms` more silence at its quietest spot in the middle. */
function pause(a: Int16Array, ms: number) {
  const w = RATE * 0.08
  let best = 0, low = Infinity
  for (let i = Math.floor(a.length * 0.25); i < a.length * 0.75; i += 160) {
    const l = loud(a.subarray(i, i + w))
    if (l < low) { low = l; best = i + w / 2 }
  }
  const cut = Math.floor(best), gap = (RATE * ms) / 1000
  const o = new Int16Array(a.length + gap)
  o.set(a.subarray(0, cut))
  o.set(a.subarray(cut), cut + gap)
  return o
}

async function speak(pcm: Int16Array, mode: 'letgo' | 'quiet' | 'turn', quietMs: number) {
  const q = new URLSearchParams({ model_id: 'scribe_v3_live', audio_format: 'pcm_16000', language_code: 'ja', commit_strategy: mode === 'turn' ? 'turn_prediction' : 'manual' })
  q.append('secondary_languages', 'en')
  if (mode === 'turn') { q.set('eager_end_of_turn_threshold', '0.4'); q.set('end_of_turn_threshold', '0.7') }
  const ws = new WebSocket(`wss://api.elevenlabs.io/v1/speech-to-text/realtime?${q}`, { headers: { 'xi-api-key': KEY } } as any)
  const ev: { t: number; k: string; text?: string; p?: number }[] = []
  let t0 = 0
  const voiceMs = (pcm.length / RATE) * 1000
  const now = () => Math.round(performance.now() - t0 - voiceMs)
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); ev.push({ t: now(), k: m.message_type, text: m.text, p: m.turn_probability, ...(m.error && { error: m.error }) }) }
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('socket')) })
  const send = (a: Int16Array, commit = false) => { ev.push(...(commit ? [{ t: now(), k: 'commit' }] : [])); ws.send(JSON.stringify({ message_type: 'input_audio_chunk', audio_base_64: Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), commit, sample_rate: RATE })) }
  const step = RATE * 0.04
  const total = pcm.length + (RATE * LET_GO) / 1000
  t0 = performance.now()
  let still = 0, spoke = false
  for (let i = 0; i < total; i += step) {
    await sleep(t0 + ((i + step) / RATE) * 1000 - performance.now())
    const c = new Int16Array(step)
    for (let j = 0; j < step; j++) c[j] = (pcm[i + j] ?? 0) + Math.round((Math.random() - 0.5) * 60)
    send(c)
    if (loud(c) > 700) { still = 0; spoke = true } else still += 40
    if (mode === 'quiet' && spoke && still >= quietMs) { send(new Int16Array(0), true); spoke = false }
  }
  // Let go: whatever hasn't been committed yet.
  if (mode !== 'quiet' || spoke) send(new Int16Array(0), true)
  ev.push({ t: now(), k: 'let-go' })
  await sleep(900)
  ws.close()
  return { voiceMs: Math.round(voiceMs), ev }
}

const jobs: any[] = []
const clips: Int16Array[] = []
for (const l of LINES) clips.push(await voice(l))
for (const [i, a] of clips.entries()) for (const p of [0, 600]) for (const [mode, q] of [['letgo', 0], ['quiet', 160], ['quiet', 240], ['turn', 0]] as const) jobs.push({ i, text: LINES[i], pause: p, mode, q, pcm: p ? pause(a, p) : a })
const rows: any[] = []
let next = 0
await Promise.all(Array.from({ length: 5 }, async () => {
  while (next < jobs.length) {
    const { pcm, ...j } = jobs[next++]
    rows.push({ ...j, ...(await speak(pcm, j.mode, j.q).catch((e) => ({ error: String(e.message) }))) })
  }
}))
writeFileSync(outFile, JSON.stringify(rows))
console.log(rows.length, 'rows', rows.filter((r) => r.error).length, 'errors')
process.exit(0)
