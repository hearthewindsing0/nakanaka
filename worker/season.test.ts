import { expect, test } from 'bun:test'
import { fitsSeason } from '../src/game/season'

const conv = (...ja: string[]) => ({ id: ja.join(), lines: ja.map((j) => ({ s: 0, ja: j, en: '' })) }) as never

test('talk of the heat only in summer, of the cold only in winter', () => {
  const hot = conv('暑いですし、地下からも行けますよ。')
  const cold = conv('寒い寒い寒い。')
  const any = conv('駅はあっちです。')
  expect(fitsSeason(hot, 12)).toBe(false)
  expect(fitsSeason(hot, 8)).toBe(true)
  expect(fitsSeason(cold, 8)).toBe(false)
  expect(fitsSeason(cold, 1)).toBe(true)
  expect(fitsSeason(any, 4)).toBe(true)
})
