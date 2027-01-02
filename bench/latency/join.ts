// Voices lines whole and in two parts (as the Worker does), to hear and
// measure the join: bun bench/latency/join.ts <dir>
import { mkdirSync, writeFileSync } from 'node:fs'
import { elevenStream, wav } from '../../worker/elevenlabs'
import { firstSentence } from '../../worker/npc-reply'
const dir = process.argv[2]
mkdirSync(dir, { recursive: true })
const key = process.env.ELEVENLABS_API_KEY!
const cast = (await (await fetch('https://nakanaka.app/voice/elevenlabs.json')).json()) as Record<string, { id: string }>
const voices = Object.entries(cast).slice(0, 4)
const LINES = [
  'そうですね、この近くなら六本木駅が一番近いです。ここから歩いて五分くらいですよ。',
  'あ、ラーメンですか！それなら、あの角を曲がったところのお店がおすすめです。',
  '今日は休みなんだ。だから、ちょっと散歩してるところ。',
  'いえいえ、日本語とても上手ですよ。どのくらい勉強しているんですか？',
  'うーん、週末はだいたい映画を見ます。あとは友達とご飯を食べたりしますね。',
  '夜はすごく混みますよ。でも、ミッドタウンの庭は静かで好きです。',
]
const pcm = async (id: string, t: string, before?: string) => new Uint8Array(await new Response(await elevenStream(key, id, t, undefined, 'ja', before)).arrayBuffer())
/** Loudness and the silences, in ms. */
function look(b: Uint8Array) {
  const s = new Int16Array(b.slice().buffer, 0, b.length >> 1)
  const w = 240
  const on: boolean[] = []
  let e = 0, n = 0
  for (let i = 0; i + w <= s.length; i += w) {
    let x = 0
    for (let j = i; j < i + w; j++) x += s[j] * s[j]
    const loud = Math.sqrt(x / w) > 200
    on.push(loud)
    if (loud) (e += x), (n += w)
  }
  const head = on.indexOf(true), tail = on.length - 1 - on.lastIndexOf(true)
  let gap = 0, best = 0
  for (const x of on.slice(head, on.length - tail)) (gap = x ? 0 : gap + 1), (best = Math.max(best, gap))
  return { ms: on.length * 10, head: head * 10, tail: tail * 10, longest: best * 10, db: Math.round(200 * Math.log10(Math.sqrt(e / n) / 32768)) / 10 }
}
const rows = []
for (const [i, line] of LINES.entries())
  for (const [name, { id }] of i < 2 ? voices : [voices[i % 4]]) {
    const first = firstSentence(`{"ja":"${line}`)!
    const whole = await pcm(id, line)
    const a = await pcm(id, first)
    const b = await pcm(id, line.slice(first.length), first)
    const two = new Uint8Array(a.length + b.length)
    two.set(a), two.set(b, a.length)
    const n = `${i}-${voices.findIndex((v) => v[0] === name)}`
    writeFileSync(`${dir}/${n}-whole.wav`, wav(whole))
    writeFileSync(`${dir}/${n}-two.wav`, wav(two))
    rows.push({ n, line, whole: look(whole), two: look(two), a: look(a), b: look(b) })
  }
writeFileSync(`${dir}/join.json`, JSON.stringify(rows))
