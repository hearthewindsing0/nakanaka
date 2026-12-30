import type { StoryBrief } from '../npc-prompt'
import { CHIEMI_BAR } from './chiemi'
import type { Line, LivePart, SceneScript, SceneTalk } from './types'

// Steering a live part of a scene: what's still to come up, how hard to
// push, and when it's over. Pure, so it can be tested (worker/scenes.test.ts).

export const SCENES: Record<string, SceneScript> = { [CHIEMI_BAR.id]: CHIEMI_BAR }

const partOf = (t: SceneTalk) => SCENES[t.id].parts[t.part]
const left = (p: LivePart, t: SceneTalk) => p.beats.filter((b) => !t.done.includes(b.key))

export function openTalk(id: string, part: SceneTalk['part']): SceneTalk {
  const p = SCENES[id].parts[part]
  return { id, part, n: 0, done: [p.beats[0].key], asked: p.beats[0].key, over: false }
}

/** The private note that goes with the next reply: which one it is, what
 *  still has to happen, and, as they run out, that it's now. */
export function directorNote(t: SceneTalk): string {
  const p = partOf(t)
  const todo = left(p, t)
  const n = t.n + 1
  const room = p.max - t.n
  const lines = [`This is your reply ${n} of at most ${p.max} in this scene.`]
  if (!todo.length) lines.push(n >= p.min ? p.wrap : 'Everything the scene needs has happened: just enjoy the talk.')
  else if (room <= todo.length) lines.push(`You must do this in THIS reply, however the talk is going, bridging to it naturally: ${todo[0].todo}.`)
  else if (n >= p.min - 1 || room <= todo.length + 2) lines.push(`Answer them in a few words, then turn the talk to this now: ${todo[0].todo}.`)
  else lines.push(`Still to come, one at a time, when it fits: ${todo.map((b) => b.todo).join('; then ')}.`)
  return lines.join(' ')
}

/** The scene, as the AI is told it. */
export function sceneBrief(t: SceneTalk): StoryBrief {
  return { goal: SCENES[t.id].goal, points: partOf(t).color, endings: [], scene: true, note: directorNote(t) }
}

const ended = (p: LivePart, n: number, done: string[]) => n >= p.max || (n >= p.min && p.beats.every((b) => done.includes(b.key)))

/** After a live reply: what it covered, and whether the part's over. */
export function afterReply(t: SceneTalk, ja: string): SceneTalk {
  const p = partOf(t)
  const done = [...t.done, ...left(p, t).filter((b) => b.done.test(ja)).map((b) => b.key)]
  const n = t.n + 1
  return { ...t, n, done, asked: null, over: ended(p, n, done) }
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
  const line = pick ? (next ? join(pick.react, next.say) : pick.react) : (next?.say ?? FILL)
  return { line, talk: { ...t, n, done: next ? [...t.done, next.key] : t.done, asked: next?.key ?? null, over: !next } }
}

/** Live AI dropped out with everything already said. */
const FILL: Line = { ja: 'ふふ。…いい夜だね。', en: 'Heh. …It’s a nice night.' }

/** Every line of a scene that's recorded, so the Worker may voice them
 *  (worker/say.ts), each in its speaker's voice. */
export function recordedLines(s: SceneScript): { who: 'tako' | 'chiemi'; ja: string }[] {
  const out: { who: 'tako' | 'chiemi'; ja: string }[] = [{ who: 'chiemi', ja: FILL.ja }]
  for (const st of s.steps) if (st.live === undefined && st.line) out.push({ who: st.who ?? 'chiemi', ja: st.line.ja })
  for (const p of Object.values(s.parts)) {
    out.push({ who: 'chiemi', ja: p.open.ja })
    p.beats.forEach((b, i) => {
      out.push({ who: 'chiemi', ja: b.say.ja })
      for (const r of b.replies) {
        out.push({ who: 'chiemi', ja: r.react.ja })
        // Said straight on into the next beat; live AI may have dropped out
        // with a later one already covered.
        for (const later of p.beats.slice(i + 1)) out.push({ who: 'chiemi', ja: join(r.react, later.say).ja })
      }
    })
  }
  return out
}
