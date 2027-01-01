// Faces. The model has one head per gender; each face here bends it (and
// everything on it: eyes, brows, hair, glasses, beard) a little in the
// vertex shader (pocket.ts faceWarp), so expressions keep working and no
// extra model data is loaded.

/** How far each feature moves, about -1 to 1 (0 = the model's own). */
export interface FaceShape {
  /** Wider or narrower jaw. */
  jaw?: number
  /** Longer or shorter chin. */
  chin?: number
  /** Fuller or flatter cheeks. */
  cheek?: number
  /** Wider or narrower face. */
  width?: number
  /** Bigger or smaller eyes. */
  eye?: number
  /** Outer corners up or down. */
  tilt?: number
  /** Eyes farther apart or closer. */
  apart?: number
  /** Rounder or narrower eyes. */
  round?: number
  /** Brows higher or lower. */
  brow?: number
  nose?: number
  mouth?: number
  /** Fuller or thinner lips. */
  lips?: number
}

interface Face {
  v: string
  ja: string
  yomi?: string
  en: string
  shape: FaceShape
}

export const FACES = {
  woman: [
    { v: 'classic', ja: 'ふつう', en: 'Classic', shape: {} },
    { v: 'round', ja: '丸顔', yomi: 'まるがお', en: 'Round', shape: { jaw: 0.75, chin: -0.9, cheek: 1, width: 0.5, eye: 0.35, round: 0.6, nose: -0.5, mouth: -0.35, brow: 0.4 } },
    { v: 'oval', ja: '面長', yomi: 'おもなが', en: 'Long', shape: { jaw: -0.3, chin: 1, cheek: -0.6, width: -0.8, eye: -0.15, tilt: 0.3, nose: 0.35, lips: 0.2 } },
    { v: 'cat', ja: '猫目', yomi: 'ねこめ', en: 'Cat eyes', shape: { jaw: -0.8, chin: 0.1, cheek: -0.2, eye: 0.3, tilt: 1, apart: 0.4, round: -0.35, brow: 0.3, nose: -0.4, lips: 0.5 } },
    { v: 'puppy', ja: 'たれ目', yomi: 'たれめ', en: 'Soft eyes', shape: { jaw: 0.1, chin: -0.4, cheek: 0.7, eye: 0.6, tilt: -1, apart: 0.2, round: 0.7, brow: 0.6, nose: -0.6, mouth: -0.6, lips: 0.3 } },
    { v: 'cool', ja: '切れ長', yomi: 'きれなが', en: 'Narrow eyes', shape: { jaw: -0.2, chin: 0.5, cheek: -0.5, width: -0.3, eye: 0.1, tilt: 0.6, round: -1, brow: -0.5, nose: 0.1, mouth: 0.1 } },
    { v: 'square', ja: 'しっかり', en: 'Strong jaw', shape: { jaw: 1.1, chin: 0.2, cheek: -0.4, width: 0.2, eye: -0.4, apart: -0.2, brow: -0.6, nose: 0.6, mouth: 0.7, lips: 0.3 } },
    { v: 'heart', ja: 'ハート形', yomi: 'ハートがた', en: 'Heart', shape: { jaw: -1.1, chin: 0.4, cheek: 0.9, width: 0.4, eye: 0.7, round: 0.3, apart: 0.5, nose: -0.7, mouth: -0.2, lips: 0.9 } },
  ],
  man: [
    { v: 'classic', ja: 'ふつう', en: 'Classic', shape: {} },
    { v: 'round', ja: '丸顔', yomi: 'まるがお', en: 'Round', shape: { jaw: 0.25, chin: -1, cheek: 1.3, width: 0.6, eye: -0.1, round: 0.4, nose: 0.2, mouth: -0.3, brow: 0.5 } },
    { v: 'long', ja: '面長', yomi: 'おもなが', en: 'Long', shape: { jaw: -0.5, chin: 1.1, cheek: -0.7, width: -0.9, eye: -0.1, nose: 0.6 } },
    { v: 'square', ja: 'エラ張り', yomi: 'エラばり', en: 'Square jaw', shape: { jaw: 1.2, chin: 0.4, cheek: -0.5, width: 0.3, eye: -0.4, brow: -0.7, nose: 0.4, mouth: 0.6 } },
    { v: 'soft', ja: 'やさしい', en: 'Gentle', shape: { jaw: -0.6, chin: -0.5, cheek: 0.4, eye: 0.6, tilt: -0.8, round: 0.6, brow: 0.7, nose: -0.6, mouth: -0.2 } },
    { v: 'sharp', ja: '切れ長', yomi: 'きれなが', en: 'Sharp eyes', shape: { jaw: -0.7, chin: 0.5, cheek: -0.6, width: -0.3, eye: 0.1, tilt: 0.9, round: -0.9, brow: -0.5, nose: -0.1 } },
    { v: 'broad', ja: 'たくましい', en: 'Broad', shape: { jaw: 0.8, chin: -0.2, cheek: 0.4, width: 0.7, eye: -0.7, apart: -0.4, brow: -0.8, nose: 1.2, mouth: 0.8, lips: 0.5 } },
    { v: 'boyish', ja: '童顔', yomi: 'どうがん', en: 'Boyish', shape: { jaw: -0.3, chin: -1.1, cheek: 0.8, eye: 0.9, round: 0.8, apart: 0.4, brow: 0.8, nose: -0.9, mouth: -0.6 } },
  ],
} as const satisfies Record<'man' | 'woman', readonly Face[]>

export function faceShape(gender: 'man' | 'woman', id?: string): FaceShape {
  return (FACES[gender] as readonly Face[]).find((f) => f.v === id)?.shape ?? {}
}

/** The shape as the shader takes it: three vec4s. */
export function faceNumbers(s: FaceShape, much = 1): [number[], number[], number[]] {
  const n = (x?: number) => (x ?? 0) * much
  return [
    [n(s.jaw), n(s.chin), n(s.cheek), n(s.width)],
    [n(s.eye), n(s.tilt), n(s.apart), n(s.round)],
    [n(s.brow), n(s.nose), n(s.mouth), n(s.lips)],
  ]
}

/** Story people who also turn up in free play, the same in both. */
export const MIHAIL_LOOK = { hair: 'quiff', hairColor: '#5a3b26', face: 'long', beard: 'stubble', iris: '#5d7a6a' } as const
export const CAMILA_LOOK = { hair: 'curls', hairColor: '#2b1a12', face: 'heart', lips: '#b3123f' } as const
export const KUROFUKU_LOOK = { hair: 'buzz', hairColor: '#141414', face: 'broad', beard: 'goatee' } as const
