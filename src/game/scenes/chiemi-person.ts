import type { Avatar } from '../avatar'
import type { LifePerson } from '../life'
import { hashId, roomPerson } from '../passersby'
import { CHIEMI_VOICE } from './lines'

// Chiemi, as she looks and as the AI is told she is. (The script is in
// chiemi.ts, kept apart so the Worker needn't load the street's people.)

export const CHIEMI_ID = 'story:chiemi'

export const CHIEMI_AVATAR: Avatar = {
  v: 1,
  gender: 'woman',
  build: 'slim',
  body: 'hourglass',
  height: 'average',
  skin: '#f6d6bb',
  eyes: 'round',
  blush: true,
  hair: 'waves',
  hairColor: '#33211b',
  outfit: 'dress',
  top: '#8d1f3c',
  bottom: '#8d1f3c',
  accent: '#d4af37',
  glasses: 'none',
  hat: 'none',
  backpack: false,
  name: '',
  kana: '',
}

let chiemi: LifePerson | null = null
export function chiemiPerson(): LifePerson {
  if (chiemi) return chiemi
  const look = { shirt: '#8d1f3c', pants: '#8d1f3c', skin: '#f6d6bb', hair: '#33211b', bag: '#d4af37', backpack: false, longHair: true, height: 1 }
  const p = roomPerson(CHIEMI_ID, hashId(CHIEMI_ID), look, 'barGuest', true, {
    name: 'ちえみ',
    nameEn: 'Chiemi',
    age: 28,
    voice: CHIEMI_VOICE,
    occupation: 'office worker in the Tokyo branch of a German kitchenware company; lived in Hamburg for a year and a half when she was 25',
  })
  chiemi = {
    ...p,
    gender: 'female',
    personality: 'warm, quick and a little mischievous; confident and flirty, good at asking questions and at slipping out of them; sentimental under the teasing',
    mood: 'having a much better night than she expected, a couple of drinks in',
    style: { register: 'casual', dialect: 'standard', slang: 1, endings: ['よ', 'ね', 'の'], fillers: ['ねえ', 'んー'], self: '私', swears: false },
    approach: {
      ...p.approach!,
      openness: 'chatty',
      register: 'casual',
      english: 'conversational',
      foreigners: 'welcoming',
      topics: ['Hamburg', 'what brought the player to Tokyo', 'beer', 'late nights in Roppongi'],
      knows: ['living abroad and missing home', 'German bread and wheat beer', 'the friends you both had dinner with tonight'],
      avoids: 'anything about a boyfriend, or who writes to her from Germany',
      at: 'guest',
    },
  }
  return chiemi
}

