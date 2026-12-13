// Voices the lines people say when the player walks up to them
// (street-lines.mjs) with VOICEVOX, so talking to anyone on the street is
// heard in a real voice rather than the browser's. One MP3 per line and voice at public/voice/<voice>/<line>.mp3
// (clipPath in src/game/voices.ts), which the game looks up by the text.
// Lines already voiced are kept.
//
// Needs a running VOICEVOX engine and ffmpeg (scripts/voicevox.mjs). With
// several engines in VOICEVOX_URL (comma-separated), each voices its own
// lines side by side. --server and --shard: see voice-jobs.mjs.
// Usage: bun scripts/voice-lines.mjs [--redo] [--server] [--shard=K/N]
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { streetLines } from './street-lines.mjs'
import { pool, progress, todoOf } from './voice-jobs.mjs'
import { clipPath } from './voices.mjs'
import { ENGINES, speak, styleIds } from './voicevox.mjs'

const REDO = process.argv.includes('--redo')

const want = new Map((await streetLines()).map(([voice, text]) => [clipPath(voice, text), [voice, text]]))
const todo = await todoOf([...want], REDO)
console.log(`${want.size} lines, ${todo.length} to voice on ${ENGINES.length} engine${ENGINES.length > 1 ? 's' : ''}`)
const styleId = todo.length ? await styleIds() : {}
const done = progress(todo.length)
let n = 0
await pool(todo, ENGINES.length, async ([path, [voice, text]], w) => {
  const id = styleId[voice]
  if (id == null) return
  const mp3 = await speak(id, text, ENGINES[w])
  await mkdir(dirname(`public/${path}`), { recursive: true })
  await writeFile(`public/${path}`, mp3)
  n = done()
})
console.log(`Voiced ${n} lines.`)
