import { describe, expect, it } from 'bun:test'
import { toRomaji } from '../src/game/romaji'
import type { Dict } from '../src/game/dict'

const dict = (texts: Dict['texts']) => ({ texts, words: {} }) as unknown as Dict

describe('romaji of a line', () => {
  it('reads 行って as one word, with no (pause)', () => {
    const d = dict({ 'いいですね。今から行って、座れますか？': [['いい'], ['です'], ['ね'], ['。'], ['今', '', 'いま'], ['から'], ['行っ', '', 'いっ'], ['て'], ['、'], ['座れ', '', 'すわれ'], ['ます'], ['か'], ['？']] })
    expect(toRomaji('いいですね。今から行って、座れますか？', d)).toBe('ii desu ne. ima kara itte, suwaremasu ka?')
  })
  it('stretches かあ and keeps … as three dots', () => {
    const d = dict({ 'キッシュかあ…。おいしいですか？': [['キッシュ', 'キッシュ'], ['か'], ['あ', 'あ'], ['…'], ['。'], ['おいしい', 'おいしい'], ['です'], ['か'], ['？']] })
    expect(toRomaji('キッシュかあ…。おいしいですか？', d)).toBe('kisshu kaa... oishii desu ka?')
  })
  it('keeps the particle は as wa', () => {
    const d = dict({ '今日は': [['今日', '', 'きょう'], ['は']] })
    expect(toRomaji('今日は', d)).toBe('kyou wa')
  })
})

describe('romaji edge cases', () => {
  it('drops a small tsu at the end of a word', () => {
    const d = dict({ 'あっ、すみません。': [['あっ'], ['、'], ['すみません'], ['。']] })
    expect(toRomaji('あっ、すみません。', d)).toBe('a, sumimasen.')
  })
})
