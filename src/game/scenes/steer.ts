import type { StoryBrief } from '../npc-prompt'
import { CHIEMI_BAR } from './chiemi'
import type { CastId } from './cast'
import { CHIEMI_GOODBYE } from './goodbye'
import { COFFEE } from './coffee'
import { CRASH } from './crash'
import { DINNER, OPENING } from './dinner'
import { RAMEN } from './ramen'
import { TOUTS } from './touts'
import type { Line, LivePart, SceneScript, SceneTalk } from './types'

// Steering a live part of a scene: what's still to come up, how hard to
// push, and when it's over. Pure, so it can be tested (worker/scenes.test.ts).

export const SCENES: Record<string, SceneScript> = { [DINNER.id]: DINNER, [CHIEMI_BAR.id]: CHIEMI_BAR, [CHIEMI_GOODBYE.id]: CHIEMI_GOODBYE, [TOUTS.id]: TOUTS, [COFFEE.id]: COFFEE, [RAMEN.id]: RAMEN, [CRASH.id]: CRASH }

/** The way to a scene you walk to: what its star says. */
export function wayTo(scene: string) {
  if (scene === OPENING.scene) return OPENING
  return Object.values(SCENES).find((s) => s.walkTo?.scene === scene)?.walkTo ?? null
}

const partOf = (t: SceneTalk) => SCENES[t.id].parts[t.part]
const left = (p: LivePart, t: SceneTalk) => p.beats.filter((b) => !t.done.includes(b.key))

export function openTalk(id: string, part: SceneTalk['part']): SceneTalk {
  const p = SCENES[id].parts[part]
  return { id, part, n: 0, since: 0, done: [p.beats[0].key], asked: p.beats[0].key, over: false }
}

/** Replies without anything coming up before she turns the talk to it, and
 *  before the game takes it as said: she's been told three times by then,
 *  and probably put it in words `done` doesn't know. */
const TURN = 3
const SAID = 6

/** The private note that goes with the next reply: what still has to come
 *  up, and once it all has, that the talk goes on until it rests. */
export function directorNote(t: SceneTalk): string {
  const p = partOf(t)
  const todo = left(p, t)
  if (todo.length && t.since >= TURN) return `Answer what they said, then, bridging from it, turn the talk to this: ${todo[0].todo}.`
  if (todo.length) return `Still to come, one at a time, when it fits (no hurry): ${todo.map((b) => b.todo).join('; then ')}.`
  if (t.n + 1 < p.min) return 'Just enjoy the talk and follow where they take it.'
  return 'Just enjoy the talk and follow where they take it, for as long as they like; do not wind it down. Only if it comes to rest by itself here (their subject is finished, they asked you nothing, nothing is left hanging), say one short warm line that asks nothing and set "ending" to "pause".'
}

/** She says the talk has come to rest (npc-prompt.ts). */
export const PAUSE = 'pause'

/** The scene, as the AI is told it. */
export function sceneBrief(t: SceneTalk): StoryBrief {
  return { goal: partOf(t).goal ?? SCENES[t.id].goal, points: partOf(t).color, endings: [{ key: PAUSE, when: 'the talk has come to rest by itself, and the note allowed it' }], scene: true, note: directorNote(t) }
}

/** Where it's set, for the AI. */
export const sceneWhere = (t: SceneTalk) => partOf(t).where ?? SCENES[t.id].where

/** Everything has come up: the next pause ends the part. */
export function ready(t: SceneTalk): boolean {
  const p = partOf(t)
  return !t.over && t.n >= p.min && !left(p, t).length
}

/** After a live reply: what it covered, and whether the part's over
 *  (`rest`: she says the talk has come to rest, or you said goodbye). */
export function afterReply(t: SceneTalk, ja: string, rest: boolean): SceneTalk {
  const todo = left(partOf(t), t)
  let now = todo.filter((b) => b.done.test(ja))
  if (!now.length && todo.length && t.since + 1 >= SAID) now = [todo[0]]
  const next = { ...t, n: t.n + 1, since: now.length ? 0 : t.since + 1, done: [...t.done, ...now.map((b) => b.key)], asked: null }
  return { ...next, over: rest && ready(next) }
}

/** The answers to pick from while her line is a recorded one. */
export function beatReplies(t: SceneTalk): Line[] | null {
  return partOf(t).beats.find((b) => b.key === t.asked)?.replies ?? null
}

const join = (a: Line, b: Line): Line => ({ ja: `${a.ja}${b.ja}`, en: `${a.en} ${b.en}` })

/** Shared letters, for matching what you said to one of the answers. */
const near = (a: string, b: string) => {
  const s = new Set(a)
  return [...new Set(b)].filter((c) => s.has(c)).length / Math.max(1, new Set(b).size)
}

/** Without live AI: she answers from the recorded version, and goes on to
 *  the next thing that hasn't come up. */
export function recordedReply(t: SceneTalk, said: string): { line: Line; talk: SceneTalk } {
  const p = partOf(t)
  const now = p.beats.find((b) => b.key === t.asked)
  const pick = now && [...now.replies].sort((a, b) => near(b.ja, said) - near(a.ja, said))[0]
  const next = left(p, t)[0]
  const n = t.n + 1
  const line = pick ? (next ? join(pick.react, next.say) : pick.react) : (next?.say ?? p.fill ?? FILL)
  return { line, talk: { ...t, n, since: 0, done: next ? [...t.done, next.key] : t.done, asked: next?.key ?? null, over: !next } }
}

/** Tako-san, when your card can't cover the bill: nobody's stuck here. */
export const ON_TAB: Line = { ja: 'いいよ、今度で。つけておくね。', en: 'It’s fine, next time. I’ll put it on your tab.' }

/** Live AI dropped out with everything already said. */
const FILL: Line = { ja: 'ふふ。…いい夜だね。', en: 'Heh. …It’s a nice night.' }

/** Every line of a scene that's recorded, so the Worker may voice them
 *  (worker/say.ts), each in its speaker's voice. */
export function recordedLines(s: SceneScript): { who: CastId; ja: string }[] {
  const out: { who: CastId; ja: string }[] = []
  for (const st of s.steps) if (st.live === undefined && st.line && st.who !== 'you') out.push({ who: st.who ?? 'chiemi', ja: st.line.ja })
  if (s.bill) out.push({ who: 'tako', ja: ON_TAB.ja })
  for (const p of Object.values(s.parts)) {
    const who = p.who ?? 'chiemi'
    out.push({ who, ja: p.open.ja }, { who, ja: (p.fill ?? FILL).ja })
    p.beats.forEach((b, i) => {
      out.push({ who, ja: b.say.ja })
      for (const r of b.replies) {
        out.push({ who, ja: r.react.ja })
        // Said straight on into the next beat; live AI may have dropped out
        // with a later one already covered.
        for (const later of p.beats.slice(i + 1)) out.push({ who, ja: join(r.react, later.say).ja })
      }
    })
  }
  return out
}
