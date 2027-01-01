import { BODY_TYPES } from './styles'
import { FACES } from './faces'
import { LOW_POWER } from '../quality'
import type { Avatar, Beard, Build, HairStyle, Height, Outfit } from '../avatar'
import type { Look } from '../character'
import type { Expression } from './expressions'

// Nearby people use the Pocket Cinema rigs. The far crowd uses the
// lightweight instanced figures in character.ts.

/** Modeled people are drawn only this close to the player (meters);
 *  farther out the simple chibi build stands in, which is far cheaper.
 *  Phones get a smaller ring. */
export const MODELED_RANGE = LOW_POWER ? 22 : 32

/** The face of whoever is talking with the player (set by Approach.tsx). */
export const chatFace = { id: '', expression: 'neutral' as Expression }

const hash = (s: string) => [...s].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7)

/** Dresses a modeled person from a street Look (colors, long hair,
 *  backpack, height), picking the rest from the look so they stay put. */
export function avatarFromLook(look: Look, female?: boolean, id = ''): Avatar {
  let h = hash(look.shirt + look.pants + look.hair + look.skin + id)
  const pick = <T,>(a: T[]): T => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0
    // (The low bits of this generator repeat quickly; the high ones don't.)
    return a[(h >>> 16) % a.length]
  }
  const woman = female ?? look.longHair
  // Keep one seeded draw per person so the clothing choices stay stable.
  const hair = woman
    ? pick<HairStyle<'woman'>>(look.longHair ? ['long', 'waves', 'bob', 'ponytail', 'hime', 'lob', 'braid', 'curls', 'lob', 'long', 'twin'] : ['bob', 'pixie', 'bun', 'okappa', 'okappa', 'ponytail'])
    : pick<HairStyle<'man'>>(look.longHair ? ['wolf', 'topknot', 'curtain'] : ['short', 'side', 'slick', 'buzz', 'spiky', 'curtain', 'curtain', 'mash', 'mash', 'crop', 'crop', 'quiff', 'perm', 'thin'])
  const outfit: Outfit = woman ? pick<Outfit>(['tee', 'shirt', 'jacket', 'dress', 'skirt', 'hoodie']) : pick<Outfit>(['tee', 'shirt', 'shirt', 'jacket', 'jacket', 'hoodie'])
  const height: Height = look.height < 0.95 ? 'short' : look.height > 1.04 ? 'tall' : 'average'
  const build: Build = pick<Build>(['average', 'average', 'slim', 'sturdy'])
  const body = pick(BODY_TYPES[woman ? 'woman' : 'man']).id
  const face = pick<{ v: string }>([...FACES[woman ? 'woman' : 'man']]).v
  // Most men in Tokyo are clean-shaven.
  const beard = woman ? undefined : pick<Beard | undefined>([undefined, undefined, undefined, undefined, undefined, undefined, undefined, 'stubble', 'stubble', 'stache', 'goatee', 'full'])
  const lips = woman ? pick([undefined, undefined, '#a81f33', '#c9566b', '#d9705a', '#8a2f45', '#e08a8a']) : undefined
  const iris = pick([undefined, undefined, undefined, '#3d2417', '#3d2417', '#8a5a2e'])
  const skirted = outfit === 'dress' || outfit === 'skirt'
  return {
    v: 1,
    gender: woman ? 'woman' : 'man',
    build,
    body,
    height,
    skin: look.skin,
    eyes: 'round',
    blush: woman,
    hair,
    face,
    beard,
    lips,
    iris,
    ...(skirted
      ? {
          longSleeves: pick([true, true, false]),
          tights: pick([undefined, undefined, '#1b1a20', '#1b1a20', '#4a3b3a', '#e9e2d6']),
          hem: pick([0.88, 1, 1.3, 1.55, 1.55]),
        }
      : {}),
    hairColor: look.hair,
    outfit,
    top: look.shirt,
    bottom: look.pants,
    accent: look.bag,
    glasses: pick(['none', 'none', 'none', 'round', 'square']),
    hat: look.longHair ? 'none' : pick(['none', 'none', 'none', 'none', 'cap', 'beanie']),
    backpack: look.backpack,
    name: '',
    kana: '',
  }
}
