import { describe, expect, test } from 'bun:test'
import { persona } from '../src/game/npc-prompt'
import { CHIEMI_BAR } from '../src/game/scenes/chiemi'
import { chiemiPerson } from '../src/game/scenes/chiemi-person'
import { CHIEMI_VOICE, isSceneLine, TAKO_VOICE } from '../src/game/scenes/lines'
import { afterReply, beatReplies, directorNote, openTalk, recordedLines, recordedReply, sceneBrief } from '../src/game/scenes/steer'
import { takoPerson } from '../src/game/story/people'
import { voiceFor } from '../src/game/voices'
import { cleanRequest, modelRequest } from './npc-reply'

const talk = () => openTalk('chiemi-bar', 'before')
const p = CHIEMI_BAR.parts.before

describe('steering a story scene', () => {
  test('small talk only: never over before the most replies, always over at them', () => {
    let t = talk()
    for (let i = 1; i < p.max; i++) {
      t = afterReply(t, 'へえ、そうなんだ。')
      expect(t.over).toBe(false)
    }
    expect(afterReply(t, 'へえ。').over).toBe(true)
  })
  test('over once everything has come up, but not before the fewest replies', () => {
    let t = afterReply(talk(), 'ハンブルクが、ときどき恋しくなるの。')
    t = afterReply(t, 'Genau！ヴァイツェン、一つ！')
    expect(t.done).toEqual(['why', 'miss', 'genau'])
    expect(t.over).toBe(false)
    t = afterReply(t, 'ふふ。')
    expect(afterReply(t, 'ふふ。').over).toBe(true)
  })
  test('the note presses harder as the replies run out, and says must at the end', () => {
    const t = talk()
    expect(directorNote(t)).toContain('Still to come')
    expect(directorNote({ ...t, n: p.min })).toContain('turn the talk to this now')
    expect(directorNote({ ...t, n: p.max - 2 })).toContain('You must do this in THIS reply')
    expect(directorNote({ ...t, n: p.min, done: p.beats.map((b) => b.key) })).toContain(p.wrap)
  })
  test('recorded: three taps get you through everything, whatever you pick', () => {
    for (const pick of [0, 1, 2]) {
      let t = talk()
      let taps = 0
      while (!t.over) {
        const r = beatReplies(t)![pick]
        const out = recordedReply(t, r.ja)
        expect(out.line.ja.startsWith(r.react.ja)).toBe(true)
        expect(isSceneLine(out.line.ja)).toBe(true)
        t = out.talk
        expect(++taps).toBeLessThan(5)
      }
      expect(t.done).toEqual(p.beats.map((b) => b.key))
    }
  })
  test('nothing recorded gives the boyfriend away or lies about it', () => {
    for (const l of recordedLines(CHIEMI_BAR)) expect(l.ja).not.toMatch(/彼氏|恋人|独身|付き合/)
  })
})

describe('what the Worker sends', () => {
  const req = (t = talk()) => cleanRequest({ person: chiemiPerson(), others: [], turns: [{ who: 'player', ja: 'こんばんは' }], place: CHIEMI_BAR.where, time: CHIEMI_BAR.time, story: sceneBrief(t) })!
  test('the note goes in the last system message, not the cached prompt', () => {
    const r = req()
    const m = modelRequest(r)
    const note = directorNote(talk())
    expect(r.story?.note).toBe(note)
    expect(JSON.stringify(m.system)).not.toContain('This is your reply')
    expect(JSON.stringify(m.messages.at(-1))).toContain('This is your reply 1 of at most')
    // The same prompt from one reply to the next.
    expect(JSON.stringify(modelRequest(req({ ...talk(), n: 3 })).system)).toBe(JSON.stringify(m.system))
  })
  test('she knows the secret and to dodge', () => {
    expect(persona(req())).toContain('never confirm it, and never deny it')
  })
})

test('each has their own voice', () => {
  expect(voiceFor(chiemiPerson())).toBe(CHIEMI_VOICE)
  expect(voiceFor(takoPerson({} as never))).toBe(TAKO_VOICE)
  expect(CHIEMI_VOICE).not.toBe(TAKO_VOICE)
})
