import { describe, expect, it } from 'bun:test'
import { answersTo, askFor, hasAsk, WRITTEN, type AskStep } from '../src/game/asks'
import { firstGreeting, BANKS, CASUAL, BUSY, ELDER, KANSAI, KEIGO, POLITE, ROUGH, SLANG, SUSU, type Bank } from '../src/game/passersby'
import { DRIVER_BANK } from '../src/game/taxi/lines'

const STEPS: AskStep[] = ['recommend', 'directions', 'topic']
// Street people: the street defaults fit their lines ("where's the
// station", "how's your day"), so they needn't be listed one by one.
const STREET = new Set<Bank>([POLITE, CASUAL, BUSY, KEIGO, SLANG, KANSAI, ROUGH, SUSU, ELDER])
// Full banks only (BANKS also holds one-kind banks for crowd topics and
// customers' recommendations, which the defaults cover).
const full = (b: Bank) => !!b.greet && !!b.bye
const work = [...BANKS.map((b) => b.bank).filter((b) => full(b) && !STREET.has(b)), DRIVER_BANK]
const every = new Set([...BANKS, { bank: DRIVER_BANK }].flatMap(({ bank }) => STEPS.flatMap((s) => (bank[s] ?? []).map((l) => l.ja))))

// Lines that are on their way in other branches (the Residia flat).
const SOON = /212号室|礼金|檜町公園|赤坂駅|お部屋は2階|ゴミ|日本でお部屋|保証人|このあたりは静か|宅配便|自転車は|エレベーターは奥|管理人は|二十年以上|夜は静かに/

describe('suggested replies (asks.ts)', () => {
  // Recommendations fit "What do you recommend?" unless they're an offer
  // or a question (listed by hand); the way and small talk never do.
  it('has a fitting question for every line of everyone at work', () => {
    const missing = work.flatMap((b) => (['directions', 'topic'] as const).flatMap((s) => (b[s] ?? []).filter((l) => !hasAsk(s, l)).map((l) => `${s}: ${l.ja}`)))
    expect(missing).toEqual([])
  })

  it('lists only lines that exist', () => {
    const stale = Object.keys(WRITTEN).filter((ja) => !every.has(ja) && !SOON.test(ja))
    expect(stale).toEqual([])
  })

  it('asks the ramen cook where the ticket machine is, not the way', () => {
    expect(askFor('directions', { ja: '券売機は入ってすぐ右手です。', en: '' }, 'work').ja).toBe('食券はどこで買いますか？')
    expect(askFor('directions', { ja: 'お手洗いは奥になります。', en: '' }, 'work').ja).toBe('トイレはどこですか？')
  })

  it('is small talk with strangers, "how have you been" with people you know', () => {
    expect(askFor('topic', undefined, 'street', false).ja).toBe('今日はどんな感じですか？')
    expect(askFor('topic', undefined, 'street', true).ja).toBe('最近どうですか？')
  })

  it('answers a question they asked', () => {
    expect(answersTo({ ja: 'お弁当、温めますか？', en: '' }).map((a) => a.ja)).toContain('はい、お願いします。')
    expect(answersTo({ ja: 'いらっしゃいませー！何名様ですか？', en: '' }, { greeting: true })[0].ja).toBe('一人です。')
    // A compliment in passing isn't a question.
    expect(answersTo({ ja: 'ショー見た？あの子、すごいでしょ。', en: '' })).toEqual([])
    expect(answersTo({ ja: 'ポイントカード作った方がいいよ。十個でワカモレ無料。', en: '' })).toEqual([])
  })

  it('answers a compliment on your Japanese only in a live chat', () => {
    const line = { ja: 'こんにちは。日本語、上手ですね。', en: '' }
    expect(answersTo(line, { greeting: true })).toEqual([])
    expect(answersTo(line, { greeting: true, live: true })[0].ja).toContain('勉強中')
  })

  it('gives romaji for every written question', () => {
    expect(Object.values(WRITTEN).filter((a) => !a.romaji)).toEqual([])
  })
})

it('does not judge a stranger’s Japanese before they speak', () => {
  for (const { bank } of BANKS) {
    for (const line of bank.greet ?? []) expect(line.ja).not.toMatch(/日本語.*(上手|すご|話せ|しゃべ|できん)/)
  }
})

it('handles older greetings from downloaded cast files according to mood', () => {
  const lines = { ...POLITE, greet: [{ ja: 'めっちゃ日本語じょうず！', en: 'Your Japanese is great!' }] }
  const approach = { lines, openness: 'polite-brief', register: 'polite', topics: [], knows: [], avoids: '' } as const
  const greet = (mood: string) => firstGreeting({ mood, approach: { ...approach, topics: [], knows: [] } }, 0)
  expect(greet('cheerful')).toEqual(POLITE.greet[1])
  expect(greet('quiet').ja).toBe('あの…私ですか？')
})
