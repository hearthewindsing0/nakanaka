// Everything a person can say when the player walks up to them, as
// [voice, text] pairs: the passers-by's stock lines (src/game/passersby.ts,
// each bank in the voices that can say it) and the "say that again" lines
// (src/game/intent.ts), the places people point you to (src/game/tips.ts) and the "you again" greetings (src/game/bonds.ts)
// in every voice, the language school's English asides (src/game/lessons/), the
// taxi drivers' lines (src/game/taxi/lines.ts), and
// each written person's own
// approach lines (public/life/<area>/people.json) in theirs. Also the
// Hibiya Line's announcements (src/game/hibiya.ts) in the announcer's voice
// and what people say in the small moments on the train (ride-moments.ts).
// Voiced by voice-lines.mjs (VOICEVOX) and voice-lines-elevenlabs.mjs;
// `english` adds the announcements' English (ElevenLabs only: VOICEVOX
// only speaks Japanese).
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { BANKS } from '../src/game/passersby.ts'
import { NOT_CAUGHT } from '../src/game/intent.ts'
import { AGAIN } from '../src/game/bonds.ts'
import { ENGLISH_LINES } from '../src/game/english.ts'
import { ANNOUNCER, allAnnouncements } from '../src/game/hibiya.ts'
import { momentLines } from '../src/game/ride-moments.ts'
import { lessonEnglish } from '../src/game/lessons/index.ts'
import { taxiLines } from '../src/game/taxi/lines.ts'
import { TIPS } from '../src/game/tips.ts'
import { rentLines } from '../src/game/walkins/rent.ts'
import { AREA } from './area.mjs'
import { VOICES } from './voices.mjs'

export async function streetLines({ english = false } = {}) {
  const out = []
  const seen = new Set()
  const add = (voice, text) => {
    const k = `${voice}\n${text}`
    if (seen.has(k)) return
    seen.add(k)
    out.push([voice, text])
  }
  for (const [voice, v] of Object.entries(VOICES)) {
    for (const { bank, voices } of BANKS) if (voices(v, voice)) for (const l of Object.values(bank).flat()) add(voice, l.ja)
    for (const l of [...NOT_CAUGHT, ...Object.values(AGAIN).flat(), ...Object.values(ENGLISH_LINES).flat()]) add(voice, l.ja)
    // Pointing you to a place (tips.ts): polite in any voice, casual in the younger ones.
    for (const t of TIPS) {
      add(voice, t.line.polite.ja)
      if (!v.older && voice !== '青山龍星') add(voice, t.line.casual.ja)
    }
  }
  for (const a of allAnnouncements()) {
    add(ANNOUNCER, a.ja)
    if (english) add(ANNOUNCER, a.en)
  }
  for (const [voice, text] of momentLines()) add(voice, text)
  // The language school's lessons are VOICEVOX only (free: long classes),
  // voiced by voice-lines.mjs from lessonLines(); only the beginners'
  // teacher's English asides here, for ElevenLabs.
  if (english) for (const [voice, text] of lessonEnglish()) add(voice, text)
  // The taxi drivers (and the car navigation), each in their own voice.
  for (const [voice, text] of taxiLines()) add(voice, text)
  // The letting agent at Residia, showing the flat and signing you up.
  for (const [voice, text] of rentLines()) add(voice, text)
  const people = `public/life/${AREA.id}/people.json`
  if (existsSync(people)) {
    for (const p of JSON.parse(await readFile(people, 'utf8')).people) {
      if (!VOICES[p.voice] || !p.approach) continue
      for (const lines of Object.values(p.approach.lines)) for (const l of lines) add(p.voice, l.ja)
    }
  } else console.log(`No ${people}; only the stock lines.`)
  return out
}
