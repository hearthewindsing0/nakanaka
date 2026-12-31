// Voices the lines people say when the player walks up to them
// (street-lines.mjs) with ElevenLabs, in the same voices the Worker uses
// for live AI replies, so a person sounds the same all through a chat.
//
// First it casts each of our voices (src/game/voices.ts) as a Japanese voice
// from ElevenLabs' voice library that fits its gender and age, adds those to
// the account, and keeps the choice in public/voice/elevenlabs.json (the
// Worker reads it from R2). The cast is kept from run to run; --recast
// picks again (and so voices every line again).
// Then one MP3 per line at public/voice/<voice>/<line>.mp3 (elevenClipPath).
//
// Needs ELEVENLABS_API_KEY with the permissions Text to Speech, Voices: Read
// and Voices: Write.
// Usage: bun scripts/voice-lines-elevenlabs.mjs [--redo] [--recast] [--model=<id>] [--server] [--shard=K/N]
// --model picks the ElevenLabs model (default eleven_flash_v2_5; eleven_v4
// is more expressive and can cost more credits per character). Clips are kept by
// voice and text, so a new model only reaches new lines unless with --redo.
// Several lines are voiced at once, within the Starter plan's limit of
// concurrent requests (6 for Flash, 3 for other models; ELEVENLABS_CONCURRENCY
// overrides); a request turned away for being one too many is tried again.
// --server and --shard: see voice-jobs.mjs.
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { MODEL, addVoice, elevenSpeak, sharedVoices } from '../worker/elevenlabs.ts'
import { SCENE_LINES } from '../src/game/scenes/lines.ts'
import { ELEVEN_CAST, VOICES, elevenClipPath } from '../src/game/voices.ts'
import { DATA_URL } from './data.mjs'
import { streetLines } from './street-lines.mjs'
import { PROLOGUE_LINES } from '../src/onboarding/prologue/script.ts'
import { pool, progress, todoOf } from './voice-jobs.mjs'

const KEY = process.env.ELEVENLABS_API_KEY
if (!KEY) {
  console.log('No ELEVENLABS_API_KEY; skipping ElevenLabs.')
  process.exit(0)
}
const RECAST = process.argv.includes('--recast')
const REDO = RECAST || process.argv.includes('--redo')
const ELEVEN_MODEL = process.argv.find((a) => a.startsWith('--model='))?.slice(8) || MODEL

const castFile = `public/${ELEVEN_CAST}`
if (!RECAST && !existsSync(castFile) && process.argv.includes('--server')) {
  // The cast so far, from the server (the workflow doesn't download the clips).
  const res = await fetch(`${DATA_URL}/${ELEVEN_CAST}?t=${Date.now()}`)
  if (res.ok && (res.headers.get('content-type') ?? '').includes('json')) {
    await mkdir(dirname(castFile), { recursive: true })
    await writeFile(castFile, Buffer.from(await res.arrayBuffer()))
  } else if (res.status !== 404) throw new Error(`${DATA_URL}/${ELEVEN_CAST}: HTTP ${res.status}`)
}
let cast = !RECAST && existsSync(castFile) ? JSON.parse(await readFile(castFile, 'utf8')) : {}

/** ElevenLabs' age band for each of our voices (see their `about`). */
const AGE = { 冥鳴ひまり: 'young', 春日部つむぎ: 'young', 九州そら: 'middle_aged', 東北イタコ: 'middle_aged', 玄野武宏: 'young', 雀松朱司: 'young', 青山龍星: 'middle_aged', 麒ヶ島宗麟: 'old' }

const missing = Object.keys(VOICES).filter((n) => !cast[n])
if (missing.length) {
  const taken = new Set(Object.values(cast).map((c) => c.library))
  for (const name of missing) {
    const v = VOICES[name]
    const gender = v.female ? 'female' : 'male'
    let pick = null
    for (const age of [AGE[name] ?? 'middle_aged', 'middle_aged', 'young', 'old']) {
      pick = (await sharedVoices(KEY, gender, age)).find((s) => !taken.has(s.voice_id))
      if (pick) break
    }
    if (!pick) throw new Error(`No Japanese ${gender} voice left in the library for ${name}`)
    taken.add(pick.voice_id)
    const id = await addVoice(KEY, pick, `nakanaka ${name}`)
    cast[name] = { id, library: pick.voice_id, name: pick.name, gender, age: pick.age ?? '' }
    console.log(`${name} → ${pick.name} (${pick.age ?? '?'} ${gender})`)
  }
  await mkdir(dirname(castFile), { recursive: true })
  await writeFile(castFile, JSON.stringify(cast, null, 1))
}

// The street's lines, and the new-game prologue's (mostly English, said by
// the same voices), so nobody waits for a line to be voiced the first time.
const english = new Set(PROLOGUE_LINES.filter((l) => l.lang === 'en').map((l) => `${l.voice}\n${l.text}`))
const want = [...(await streetLines({ english: true })), ...PROLOGUE_LINES.map((l) => [l.voice, l.text]), ...SCENE_LINES.map((l) => [l.voice, l.text])].map(([voice, text]) => [elevenClipPath(voice, text), voice, text])
const todo = await todoOf(want, REDO)
const AT_ONCE = Number(process.env.ELEVENLABS_CONCURRENCY) || (ELEVEN_MODEL.startsWith('eleven_flash') ? 6 : 3)
console.log(`${ELEVEN_MODEL}: ${want.length} lines, ${todo.length} to voice (${todo.reduce((n, [, , t]) => n + t.length, 0)} characters), ${AT_ONCE} at a time`)

/** One clip, tried again when ElevenLabs is busy (429: too many requests at
 *  once, or 5xx); anything else (a used-up quota, a bad key) stops the run. */
async function speakRetrying(voiceId, text, lang = 'ja') {
  for (let attempt = 1; ; attempt++) {
    try {
      return await elevenSpeak(KEY, voiceId, text, ELEVEN_MODEL, undefined, lang)
    } catch (e) {
      const busy = /^ElevenLabs (429|5\d\d)\b/.test(e.message) || e.name === 'TypeError'
      if (!busy || attempt >= 6) throw e
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt * (0.75 + Math.random() / 2)))
    }
  }
}

const done = progress(todo.length)
let n = 0
await pool(todo, AT_ONCE, async ([path, voice, text]) => {
  const mp3 = Buffer.from(await speakRetrying(cast[voice].id, text, english.has(`${voice}\n${text}`) ? 'en' : 'ja'))
  await mkdir(dirname(`public/${path}`), { recursive: true })
  await writeFile(`public/${path}`, mp3)
  n = done()
})
console.log(`Voiced ${n} lines with ElevenLabs.`)
