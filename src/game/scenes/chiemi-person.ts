import type { Avatar } from '../avatar'
import type { LifePerson } from '../life'
import { hashId, roomPerson } from '../passersby'
import { CHIEMI_VOICE } from './lines'

// Chiemi, as she looks (Henry, 2026-12-30: 23, slim, long black hair) and as the AI is told she is. (The script is in
// chiemi.ts, kept apart so the Worker needn't load the street's people.)

export const CHIEMI_ID = 'story:chiemi'

export const CHIEMI_AVATAR: Avatar = {
  v: 1,
  gender: 'woman',
  build: 'slim',
  body: 'slim-model',
  height: 'short',
  armSize: 0.82,
  legSize: 0.88,
  skin: '#fbe3d0',
  eyes: 'round',
  blush: true,
  hair: 'long',
  hairColor: '#120e0e',
  outfit: 'dress',
  top: '#2c3a63',
  bottom: '#2c3a63',
  accent: '#f3eee4',
  glasses: 'none',
  hat: 'none',
  backpack: false,
  name: '',
  kana: '',
}

/** Makeup and shoes (Person3D paint). */
export const CHIEMI_PAINT: Record<string, string> = { lips: '#b8505f', lowerLip: '#d0707a', iris: '#2e1d16', brow: '#2a1f1d', shoes: '#0d0d0d' }

let chiemi: LifePerson | null = null
export function chiemiPerson(): LifePerson {
  if (chiemi) return chiemi
  const look = { shirt: '#2c3a63', pants: '#2c3a63', skin: '#fbe3d0', hair: '#120e0e', bag: '#f3eee4', backpack: false, longHair: true, height: 1 }
  const p = roomPerson(CHIEMI_ID, hashId(CHIEMI_ID), look, 'barGuest', true, {
    name: 'ちえみ',
    nameEn: 'Chiemi',
    age: 23,
    voice: CHIEMI_VOICE,
    occupation: 'in her first job, at the Tokyo branch of a German kitchenware company; spent a year and a half in Hamburg as an exchange student when she was 20 and 21',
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

