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

/** Off work, out with friends. */
export const FRIEND_AVATAR: Avatar = { ...base, gender: 'man', body: 'tall-slim', height: 'average', skin: '#f0c8a2', hair: 'perm', hairColor: '#2a1d17', face: 'boyish', outfit: 'jacket', top: '#4f7a5c', bottom: '#3a3f4e', accent: '#f0e6d0' }

/** Sean's friends at dinner. */
export const DAIKI_AVATAR: Avatar = { ...base, gender: 'man', body: 'stocky', height: 'average', skin: '#e9bd94', hair: 'crop', hairColor: '#16120f', face: 'broad', beard: 'stubble', outfit: 'shirt', top: '#c9563c', bottom: '#2a2d36', accent: '#8e3626' }
export const AYA_AVATAR: Avatar = { ...base, gender: 'woman', body: 'slim-model', height: 'average', skin: '#f4d6bd', hair: 'bob', hairColor: '#6b4026', face: 'round', outfit: 'tee', top: '#e3b23c', bottom: '#33405c', accent: '#f0e6d0', glasses: 'round' }

/** The crew at AFURI: black T-shirts and caps. */
export const RAMEN_AVATAR: Avatar = { ...base, gender: 'woman', body: 'slim-model', height: 'average', skin: '#f3d3b8', hair: 'ponytail', hairColor: '#2a1a14', hat: 'cap', outfit: 'tee', top: '#151517', bottom: '#151517', accent: '#151517' }

export const CAMILA_ID = 'room:kamasutra:camila'

const made = new Map<CastId, LifePerson>()

/** Who you talk to in a live part. */
export function scenePerson(who: CastId): LifePerson {
  if (who === 'chiemi') return chiemiPerson()
  let p = made.get(who)
  if (!p) made.set(who, (p = who === 'mihail' ? { ...mihailPerson(), voice: CAST.mihail.voice } : who === 'friend' ? friend() : camila()))
  return p
}

const FRIEND_ID = 'story:friend'
function friend(): LifePerson {
  const look = { shirt: '#4f7a5c', pants: '#3a3f4e', skin: '#f0c8a2', hair: '#2a1d17', bag: '#f0e6d0', backpack: false, longHair: false, height: 1 }
  const p = roomPerson(FRIEND_ID, hashId(FRIEND_ID), look, 'barGuest', false, { name: CAST.friend.name, nameEn: 'Sean', age: CAST.friend.age, voice: CAST.friend.voice, occupation: 'lives in Roppongi; spent years in the US, where you two met' })
  return {
    ...p,
    gender: 'male',
    personality: 'easygoing, loyal and funny; teases the people he likes, and is good in a crisis because he finds it hilarious',
    mood: 'relieved to have found his friend, and hungry',
    style: { ...p.style!, register: 'casual', dialect: 'standard', slang: 1, self: '俺', swears: false },
    approach: { ...p.approach!, openness: 'chatty', register: 'casual', english: 'fluent', foreigners: 'welcoming', topics: ['what happened at Kamasutra', 'Chiemi', 'ramen'], knows: ['every ramen place open till morning', 'Chiemi and the rest of the group from dinner'], at: 'guest' },
  }
}

function camila(): LifePerson {
  const look = { shirt: '#d9a521', pants: '#d9a521', skin: '#d19a70', hair: '#2b1a12', bag: '#d4af37', backpack: false, longHair: true, height: 1.05 }
  return roomPerson(CAMILA_ID, hashId(CAMILA_ID), look, 'hostess', true, { name: CAST.camila.name, nameEn: 'Camila', age: CAST.camila.age, voice: CAST.camila.voice, occupation: 'hostess, from Medellín, studying Japanese by day' })
}
