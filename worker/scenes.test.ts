import { describe, expect, test } from 'bun:test'
import { persona } from '../src/game/npc-prompt'
import { CHIEMI_BAR } from '../src/game/scenes/chiemi'
import { CHIEMI_GOODBYE } from '../src/game/scenes/goodbye'
import { CAST } from '../src/game/scenes/cast'
import { scenePerson } from '../src/game/scenes/people'
import { DINNER, OPENING } from '../src/game/scenes/dinner'
import { CRASH } from '../src/game/scenes/crash'
import { SPOTS } from '../src/game/scenes/spots'
import { RAMEN } from '../src/game/scenes/ramen'
import { COFFEE } from '../src/game/scenes/coffee'
import { TOUTS } from '../src/game/scenes/touts'
import { chiemiPerson } from '../src/game/scenes/chiemi-person'
import { CHIEMI_VOICE, isSceneLine, TAKO_VOICE } from '../src/game/scenes/lines'
import { afterReply, beatReplies, directorNote, openTalk, ready, recordedLines, recordedReply, sceneBrief, wayTo } from '../src/game/scenes/steer'
import { priceOf, STARTER_YEN } from '../src/game/shop'
import { takoPerson } from '../src/game/story/people'
import { voiceFor } from '../src/game/voices'
import { cleanRequest, modelRequest } from './npc-reply'

const talk = () => openTalk('chiemi-bar', 'before')
const p = CHIEMI_BAR.parts.before

describe('steering a story scene', () => {
  test('no limit: the talk goes on until it rests', () => {
    let t = talk()
    for (let i = 0; i < 60; i++) t = afterReply(t, 'へえ、そうなんだ。', false)
    expect(t.over).toBe(false)
    expect(ready(t)).toBe(true)
    expect(afterReply(t, 'へえ。', true).over).toBe(true)
  })
  test('a pause ends it only once everything has come up', () => {
    let t = afterReply(talk(), 'ハンブルクが、ときどき恋しくなるの。', true)
    t = afterReply(t, 'Genau！ヴァイツェン、一つ！', true)
    expect(t.done).toEqual(['why', 'miss', 'genau'])
    expect(t.over).toBe(false)
    t = afterReply(t, 'ふふ。', true)
    expect(t.over).toBe(false)
    expect(afterReply(t, 'ふふ。', true).over).toBe(true)
  })
  test('the note: no hurry at first, then turn to it, then talk on until it rests', () => {
    const t = talk()
    expect(directorNote(t)).toContain('no hurry')
    expect(directorNote({ ...t, since: 3 })).toContain('turn the talk to this')
    const all = { ...t, n: p.min, done: p.beats.map((b) => b.key) }
    expect(directorNote(all)).toContain('"pause"')
    expect(directorNote({ ...all, n: 0 })).not.toContain('"pause"')
    for (const x of [t, { ...t, since: 3 }, all]) expect(directorNote(x)).not.toMatch(/at most|reply \d/)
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
    for (const l of [CHIEMI_BAR, CHIEMI_GOODBYE].flatMap(recordedLines)) expect(l.ja).not.toMatch(/彼氏|恋人|独身|付き合/)
  })
})

describe('what the Worker sends', () => {
  const req = (t = talk()) => cleanRequest({ person: chiemiPerson(), others: [], turns: [{ who: 'player', ja: 'こんばんは' }], place: CHIEMI_BAR.where, time: CHIEMI_BAR.time, story: sceneBrief(t) })!
  test('the note goes in the last system message, not the cached prompt', () => {
    const r = req()
    const m = modelRequest(r)
    const note = directorNote(talk())
    expect(r.story?.note).toBe(note)
    expect(JSON.stringify(m.system)).not.toContain('Still to come')
    expect(JSON.stringify(m.messages.at(-1))).toContain('Still to come')
    // The same prompt from one reply to the next.
    expect(JSON.stringify(modelRequest(req({ ...talk(), n: 3, since: 3 })).system)).toBe(JSON.stringify(m.system))
  })
  test('she knows the secret and to dodge', () => {
    expect(persona(req())).toContain('never confirm it, and never deny it')
  })
})

test('the bill: what Tako-san says is what the card is charged, and a new card covers it', () => {
  const total = CHIEMI_GOODBYE.bill.reduce((n, i) => n + priceOf(i)!.yen, 0)
  const ask = CHIEMI_GOODBYE.steps.find((s) => s.live === undefined && s.bill)!
  expect(ask.live === undefined && ask.line!.ja).toContain(total.toLocaleString('en-US'))
  expect(total).toBeLessThanOrEqual(STARTER_YEN)
})

test('the goodbye: every way through ends with asking your friend', () => {
  for (const a of [0, 1, 2])
    for (const b of [0, 1, 2]) {
      const one = recordedReply(openTalk('chiemi-goodbye', 'line'), CHIEMI_GOODBYE.parts.line.beats[0].replies[a].ja)
      const two = recordedReply(one.talk, CHIEMI_GOODBYE.parts.line.beats[1].replies[b].ja)
      expect(isSceneLine(one.line.ja) && isSceneLine(two.line.ja)).toBe(true)
      expect(two.talk.over).toBe(true)
    }
  const live = afterReply(openTalk('chiemi-goodbye', 'line'), 'じゃあ、友だちに聞いて。待ってるから。', true)
  expect(live.done).toContain('friend')
  expect(afterReply(openTalk('chiemi-goodbye', 'line'), 'ショーンに聞いてね。', true).done).toContain('friend')
  // And the scene before runs straight into it.
  expect(CHIEMI_BAR.next).toBe('chiemi-goodbye')
})

test('each has their own voice', () => {
  expect(voiceFor(chiemiPerson())).toBe(CHIEMI_VOICE)
  expect(voiceFor(takoPerson({} as never))).toBe(TAKO_VOICE)
  expect(CHIEMI_VOICE).not.toBe(TAKO_VOICE)
})

test('the touts: whatever you answer, you end up upstairs with champagne', () => {
  for (const [part, p] of Object.entries(TOUTS.parts))
    for (const pick of [0, 1, 2]) {
      let t = openTalk('touts', part)
      for (let i = 0; i < p.beats.length; i++) {
        const out = recordedReply(t, beatReplies(t)![pick].ja)
        expect(isSceneLine(out.line.ja)).toBe(true)
        t = out.talk
      }
      expect(t.over).toBe(true)
    }
  // Each live part has its own person, brief and voice.
  expect(sceneBrief(openTalk('touts', 'pitch')).goal).toContain('Mihail')
  expect(sceneBrief(openTalk('touts', 'drinks')).goal).toContain('Camila')
  for (const who of ['mihail', 'camila'] as const) expect(voiceFor(scenePerson(who))).toBe(CAST[who].voice)
  // The bill is only a story: nothing here charges the card.
  expect(TOUTS.bill).toBeUndefined()
  expect(TOUTS.steps.some((x) => x.live === undefined && x.bill)).toBe(false)
  // The goodbye leads here.
  expect(CHIEMI_GOODBYE.walkTo?.scene).toBe('touts')
})

test('the coffee: every way through hears about Chiemi, and ends with ramen', () => {
  const ends: string[] = []
  for (const [part, p] of Object.entries(COFFEE.parts))
    for (const pick of [0, 1, 2]) {
      let t = openTalk('coffee', part)
      for (let i = 0; i < p.beats.length; i++) {
        const out = recordedReply(t, beatReplies(t)![pick].ja)
        expect(isSceneLine(out.line.ja)).toBe(true)
        t = out.talk
      }
      expect(t.over).toBe(true)
      ends.push(t.done.at(-1)!)
    }
  expect(ends).toEqual(['chiemi', 'chiemi', 'chiemi', 'ramen', 'ramen', 'ramen'])
  // Nobody lets it out early: the friend isn't told to in the first talk.
  expect(sceneBrief(openTalk('coffee', 'story')).goal).not.toContain('boyfriend')
  expect(voiceFor(scenePerson('friend'))).toBe(CAST.friend.voice)
  // Being thrown out runs straight on into it.
  expect(TOUTS.next).toBe('coffee')
})

test('ramen, then the sofa: every way through ends the night', () => {
  for (const scene of [RAMEN, CRASH])
    for (const [part, p] of Object.entries(scene.parts))
      for (const pick of [0, 1, 2]) {
        let t = openTalk(scene.id, part)
        for (let i = 0; i < p.beats.length; i++) {
          // What's recorded counts as said, if the live AI says the same.
          if (i) expect(p.beats[i].done.test(p.beats[i].say.ja)).toBe(true)
          const out = recordedReply(t, beatReplies(t)![pick].ja)
          expect(isSceneLine(out.line.ja)).toBe(true)
          t = out.talk
        }
        expect(t.over).toBe(true)
      }
  // You walk to the shop; the apartment follows straight on, across town.
  expect(COFFEE.walkTo?.scene).toBe('ramen')
  expect(RAMEN.next).toBe('crash')
  expect(CRASH.end).toBeDefined()
  // A landmark's room may not be loaded yet: the story has to know where.
  for (const s of [RAMEN, CRASH]) expect(SPOTS[s.place].pin).toBeDefined()
})

test('the opening: the izakaya, and every way through ends with slipping away', () => {
  for (const [part, p] of Object.entries(DINNER.parts))
    for (const pick of [0, 1, 2]) {
      let t = openTalk('dinner', part)
      for (let i = 0; i < p.beats.length; i++) {
        if (i) expect(p.beats[i].done.test(p.beats[i].say.ja)).toBe(true)
        const out = recordedReply(t, beatReplies(t)![pick].ja)
        expect(isSceneLine(out.line.ja)).toBe(true)
        t = out.talk
      }
      expect(t.over).toBe(true)
    }
  // The taxi's star leads here, and it runs straight on into the bar.
  expect(wayTo('dinner')).toBe(OPENING)
  expect(DINNER.next).toBe('chiemi-bar')
  // The taxi lets you out a short walk away, not on top of the star.
  const [px, py] = SPOTS.gonpachi.pin!
  const walk = Math.hypot(OPENING.drop[0] - px, OPENING.drop[1] - py)
  expect(walk).toBeGreaterThan(40)
  expect(walk).toBeLessThan(120)
  expect(SPOTS.gonpachi.pin).toBeDefined()
  // The secret keeps until after midnight, and nobody names the club.
  const said = DINNER.steps.flatMap((x) => ('line' in x && x.line ? [x.line.en] : [])).join(' ')
  expect(said).not.toMatch(/boyfriend|Germany|ColoR/i)
  for (const who of ['daiki', 'aya'] as const) expect(voiceFor({ id: who, voice: CAST[who].voice })).toBe(CAST[who].voice)
  // Every scene you walk to has a way the star can show.
  for (const s of ['touts', 'ramen']) expect(wayTo(s)?.hint.en).toBeTruthy()
})
