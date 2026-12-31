import type { Avatar } from '../avatar'
import type { LifePerson } from '../life'
import { hashId, roomPerson } from '../passersby'
import { mihailPerson } from '../story/people'
import { CAMILA_LOOK, KUROFUKU_LOOK, MIHAIL_LOOK } from '../people3d/faces'
import { CAST, type CastId } from './cast'
import { chiemiPerson } from './chiemi-person'

// The people of the later scenes, as they look and as the AI is told they
// are. (The Worker needs neither, so it stays out of the scripts.)

const base = { v: 1, build: 'average', eyes: 'round', blush: false, glasses: 'none', hat: 'none', backpack: false, name: '', kana: '' } as const

/** The tout of storylines (story/people.ts), dressed for the job. */
export const MIHAIL_AVATAR: Avatar = { ...base, gender: 'man', body: 'tall-slim', height: 'tall', skin: '#f2c9a0', ...MIHAIL_LOOK, outfit: 'jacket', top: '#1b1f27', bottom: '#1b1f27', accent: '#c9a227' }
export const YUNA_AVATAR: Avatar = { ...base, gender: 'woman', body: 'tall-elegant', height: 'tall', skin: '#f6d9c2', hair: 'lob', hairColor: '#b98a55', face: 'cat', lips: '#c0305a', tights: '#17151a', longSleeves: true, hem: 0.88, outfit: 'skirt', top: '#8e1f4d', bottom: '#141414', accent: '#d4af37' }
/** As she is in the room's cast (interiors/casts.ts). */
export const CAMILA_AVATAR: Avatar = { ...base, gender: 'woman', body: 'hourglass', height: 'tall', skin: '#d19a70', ...CAMILA_LOOK, outfit: 'dress', top: '#d9a521', bottom: '#d9a521', accent: '#d4af37' }
export const KUROFUKU_AVATAR: Avatar = { ...base, gender: 'man', body: 'muscular-hero', height: 'tall', skin: '#e8b98e', ...KUROFUKU_LOOK, outfit: 'jacket', top: '#111111', bottom: '#111111', accent: '#111111' }

export const CAMILA_ID = 'room:kamasutra:camila'

const made = new Map<CastId, LifePerson>()

/** Who you talk to in a live part. */
export function scenePerson(who: CastId): LifePerson {
  if (who === 'chiemi') return chiemiPerson()
  let p = made.get(who)
  if (!p) made.set(who, (p = who === 'mihail' ? { ...mihailPerson(), voice: CAST.mihail.voice } : camila()))
  return p
}

function camila(): LifePerson {
  const look = { shirt: '#d9a521', pants: '#d9a521', skin: '#d19a70', hair: '#2b1a12', bag: '#d4af37', backpack: false, longHair: true, height: 1.05 }
  return roomPerson(CAMILA_ID, hashId(CAMILA_ID), look, 'hostess', true, { name: CAST.camila.name, nameEn: 'Camila', age: CAST.camila.age, voice: CAST.camila.voice, occupation: 'hostess, from Medellín, studying Japanese by day' })
}
