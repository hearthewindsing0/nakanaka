// How close what you said is to what you were asked to say. What comes
// back from the mic may write a word in kanji where the line has kana (or
// the other way round), so both are compared as plain text and, where the
// dictionary knows the line's reading, as kana too.
import type { Dict } from '../dict'
import { toKatakana } from '../kana'

/** Kana, letters and kanji only (no punctuation or spaces), all kana as
 *  katakana, so ひらがな and カタカナ spellings match. */
/** Words the mic often writes in kanji where lessons write kana (or the
 *  other way round): both sides get the lesson's spelling. */
const SPELLINGS: [RegExp, string][] = [
  [/一緒/g, 'いっしょ'],
  [/下さい/g, 'ください'],
  [/宜しく/g, 'よろしく'],
  [/御願い|おねがい/g, 'お願い'],
  [/大丈夫|だいじょうぶ/g, 'だいじょうぶ'],
  [/すいません/g, 'すみません'],
  [/良い|善い/g, 'いい'],
  [/又/g, 'また'],
  [/ちょっと|一寸/g, 'ちょっと'],
  [/何時/g, 'なんじ'],
]
const spelled = (s: string) => SPELLINGS.reduce((t, [re, to]) => t.replace(re, to), s)

export const plain = (s: string) =>
  toKatakana(spelled(s.normalize('NFKC')))
    .replace(/[\s、。，．,.!?！？「」『』（）()〜~ー・…'"]/g, '')
    .toLowerCase()

/** The line's reading in kana, if the dictionary has it. */
function reading(s: string, dict: Dict | null) {
  const segs = dict?.texts[s]
  if (!segs) return null
  return plain(segs.map(([surface, , read]) => read || surface).join(''))
}

function distance(a: string, b: string) {
  const m = a.length
  const n = b.length
  if (!m) return n
  if (!n) return m
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[n]
}

/** 0..1: how alike two lines are. */
export function alike(a: string, b: string) {
  const x = plain(a)
  const y = plain(b)
  if (!x || !y) return 0
  return 1 - distance(x, y) / Math.max(x.length, y.length)
}

export type Grade = 'great' | 'close' | 'off'

/** How well `heard` says `target` (or one of `also`). */
export function grade(heard: string, target: string, also: string[] = [], dict: Dict | null = null): { grade: Grade; score: number } {
  let best = 0
  for (const t of [target, ...also]) {
    best = Math.max(best, alike(heard, t))
    const r = reading(t, dict)
    const h = reading(heard, dict) ?? plain(heard)
    if (r) best = Math.max(best, 1 - distance(h, r) / Math.max(h.length, r.length, 1))
  }
  return { grade: best >= 0.72 ? 'great' : best >= 0.5 ? 'close' : 'off', score: best }
}
