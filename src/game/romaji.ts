// Japanese lines in romaji, for players who can't read kana yet (the
// reading switch: off, ふりがな, or romaji). Words come from the dictionary's
// split of the line, with their readings; a line it hasn't split is read
// as it is, so one with kanji and no readings has no romaji (null), unless
// the AI gave its own (live replies).

import { kanaRomaji, toKatakana } from './kana'
import type { Dict } from './dict'

const PUNCT: Record<string, string> = { '。': '.', '、': ',', '？': '?', '！': '!', '「': '"', '」': '"', '『': '"', '』': '"', '…': '...', '・': ' ', '〜': '~', '～': '~', '　': ' ', '（': '(', '）': ')', '：': ':', '，': ',', '．': '.' }
/** Particles said differently from how they're written. */
const PARTICLE: Record<string, string> = { は: 'wa', へ: 'e', を: 'o' }

/** Verb endings written onto the verb in romaji (suwaremasu, shite, not
 *  suware masu, shi te). て and た are never particles on their own. */
const AUX = new Set(['ます', 'ました', 'ません', 'ませんでした', 'ましょう', 'ましょ', 'まし', 'ませ', 'て', 'た', 'たら', 'たり'])
const VOWEL_ROW: Record<string, RegExp> = {
  あ: /[あかさたなはまやらわがざだばぱゃぁアカサタナハマヤラワガザダバパャァ]$/,
  い: /[いきしちにひみりぎじぢびぴぃイキシチニヒミリギジヂビピィ]$/,
  う: /[うくすつぬふむゆるぐずづぶぷゅぅウクスツヌフムユルグズヅブプュゥ]$/,
  え: /[えけせてねへめれげぜでべぺぇエケセテネヘメレゲゼデベペェ]$/,
  お: /[おこそとのほもよろごぞどぼぽょぉオコソトノホモヨロゴゾドボポョォ]$/,
}
/** A lone vowel that only stretches the sound before it (かあ, ねえ). */
const stretches = (before: string, kana: string) => {
  const v = { あ: 'あ', ぁ: 'あ', い: 'い', ぃ: 'い', う: 'う', ぅ: 'う', え: 'え', ぇ: 'え', お: 'お', ぉ: 'お' }[kana]
  return !!v && VOWEL_ROW[v].test(before)
}

/** One word (in kana) in romaji. */
function wordRomaji(kana: string): string {
  let out = ''
  let run = ''
  const flush = () => {
    // A small tsu with nothing after it (あっ！) is a catch in the voice.
    const kana = run.replace(/ッ+$/, '')
    if (kana) out += kanaRomaji(kana)
    run = ''
  }
  for (const c of kana) {
    if (PUNCT[c] !== undefined) {
      flush()
      out += PUNCT[c]
    } else if (/[\p{Script=Hiragana}\p{Script=Katakana}ー]/u.test(c)) run += c
    else {
      flush()
      out += c
    }
  }
  flush()
  return out
}

/** The line in romaji, words apart; null when there are kanji it can't read. */
export function toRomaji(text: string, dict: Dict | null): string | null {
  if (!text) return null
  const segs = dict?.texts[text]
  const words = segs ? segs.map(([surface, , reading]) => ({ surface, read: reading || surface })) : [{ surface: text, read: text }]
  if (words.some((w) => /\p{Script=Han}/u.test(w.read))) return null
  // Pieces the dictionary split that read as one word: 行っ|て, 座れ|ます,
  // か|あ (a stretched vowel).
  const merged: { surface: string; read: string }[] = []
  for (const w of words) {
    const prev = merged[merged.length - 1]
    // A bare ー (んー, うーん split apart) stretches the word before it.
    if (prev && /^ー+$/.test(w.read)) {
      prev.surface += w.surface
      prev.read += w.read
      continue
    }
    if (prev && ((/[っッ]$/.test(prev.read) && /^[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(w.read)) || AUX.has(w.surface) || stretches(prev.read, w.surface))) {
      prev.surface += w.surface
      prev.read += w.read
    } else merged.push({ ...w })
  }
  // は, へ and を are particles (wa, e, o) only after a word: not at the
  // start of a sentence, and not in laughter (はは, ははは).
  const lone = (i: number) => {
    const before = merged[i - 1]?.surface
    const after = merged[i + 1]?.surface
    return !before || /^[。、？！…「」.,?!\s]+$/.test(before) || before === merged[i].surface || after === merged[i].surface
  }
  const parts = merged.map((w, i) => (lone(i) ? undefined : PARTICLE[w.surface]) ?? wordRomaji(toKatakana(w.read.replace(/(こんにち|こんばん)は/g, '$1わ'))))
  return parts
    .join(' ')
    .replace(/\s+([.,?!:)~])/g, '$1')
    .replace(/([(])\s+/g, '$1')
    .replace(/\s{2,}/g, ' ')
    // …。 is one pause, not four dots.
    .replace(/\.{4,}/g, '...')
    .trim()
}
