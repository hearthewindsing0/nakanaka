// Who's in the story scenes, and the voices they say their recorded lines
// in. Plain data: the Worker reads it too (worker/say.ts).

export const CHIEMI_VOICE = '九州そら'
/** The one Tako-san has as the bartender (voiceFor; worker/scenes.test.ts). */
export const TAKO_VOICE = '冥鳴ひまり'

/** `i`: the color of their name in the subtitle. */
interface Cast {
  name: string
  i: number
  gender: 'female' | 'male'
  age: number
  voice: string
}

export const CAST = {
  tako: { name: 'たこさん', i: 0, gender: 'female', age: 38, voice: TAKO_VOICE },
  chiemi: { name: 'ちえみ', i: 1, gender: 'female', age: 23, voice: CHIEMI_VOICE },
  mihail: { name: 'ミハイル', i: 0, gender: 'male', age: 31, voice: '雀松朱司' },
  yuna: { name: 'ユナ', i: 1, gender: 'female', age: 25, voice: '冥鳴ひまり' },
  camila: { name: 'カミラ', i: 1, gender: 'female', age: 25, voice: '東北イタコ' },
  kurofuku: { name: '黒服', i: 0, gender: 'male', age: 40, voice: '青山龍星' },
  /** Sean, your friend from the US (Henry, 2027-01-02). */
  friend: { name: 'ショーン', i: 0, gender: 'male', age: 29, voice: '玄野武宏' },
  /** Sean's friends at dinner. */
  daiki: { name: 'ダイキ', i: 0, gender: 'male', age: 30, voice: '雀松朱司' },
  aya: { name: 'アヤ', i: 1, gender: 'female', age: 28, voice: '春日部つむぎ' },
  /** The late shift at AFURI's counter. */
  ramen: { name: '店員さん', i: 1, gender: 'female', age: 22, voice: '春日部つむぎ' },
} satisfies Record<string, Cast>

export type CastId = keyof typeof CAST
/** `you`: your own thoughts, read and not heard. */
export type Speaker = CastId | 'you'
