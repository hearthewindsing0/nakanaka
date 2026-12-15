import type { Look } from '../character'
import type { LifePerson } from '../life'
import { barPerson, hashId, roomPerson } from '../passersby'
import { TAKO_ID } from './takosan'
import { LINH_ID } from './linh'

// The people the stories are about: written by hand, not from the life
// generator, so they're the same person every time you meet them.

const LINH_LOOK: Look = { shirt: '#e9e4d8', pants: '#2b3445', skin: '#e8b98e', hair: '#1a1412', bag: '#e58fa1', backpack: true, longHair: true, height: 0.95 }
/** At work: the konbini's striped shirt (green, orange, red). */
const LINH_WORK: Look = { ...LINH_LOOK, shirt: '#3d8f6a', bag: '#f08a24', backpack: false }

let linh: LifePerson | null = null

export function linhPerson(): LifePerson {
  if (linh) return linh
  const p = roomPerson(LINH_ID, hashId(LINH_ID), LINH_LOOK, 'cafeGuest', true, {
    name: 'リン',
    nameEn: 'Linh',
    age: 22,
    occupation: 'evening and night clerk at the 7-Eleven on the north side of Roppongi Crossing; second-year student at a Japanese language school in Azabu, from Hanoi, studying for the JLPT N3',
  })
  linh = {
    ...p,
    gender: 'female',
    personality: 'funny and a bit blunt, tired from work, proud of how far her Japanese has come; treats the player as a fellow learner, not a customer',
    mood: 'tired but cheerful',
    speech: 'Polite Japanese with strangers, casual with friends; switches to English to help a beginner, then back to Japanese',
    style: { ...p.style!, register: 'polite', dialect: 'standard', slang: 1 },
    approach: { ...p.approach!, openness: 'chatty', register: 'polite', english: 'conversational', foreigners: 'welcoming', topics: ['learning Japanese', 'the JLPT', 'konbini work', 'Hanoi'], knows: ['the konbini', 'Starbucks in Midtown', 'language schools'] },
  }
  return linh
}

/** How someone looks for a beat: at work or not. */
export const storyLook = (id: string, atWork: boolean): Look => (id === LINH_ID ? (atWork ? LINH_WORK : LINH_LOOK) : LINH_LOOK)

let tako: LifePerson | null = null

/** Tako-san, behind the bar at Ant 'n Bee, in the bar's own look. */
export function takoPerson(look: Look): LifePerson {
  if (tako) return tako
  const p = barPerson(TAKO_ID, hashId(TAKO_ID), look, true, true)
  tako = {
    ...p,
    name: 'たこさん',
    family: '',
    nameEn: 'Tako-san',
    age: 38,
    gender: 'female',
    occupation: "manager and main bartender of Ant 'n Bee, a basement craft beer bar in Roppongi",
    personality: 'super warm and friendly, quick to laugh, knows every beer on the tap list, never makes anyone feel bad for not understanding',
    mood: 'cheerful and busy',
    speech: 'Friendly polite Japanese with customers, casual with regulars; only a few words of English, big gestures, slow simple Japanese with lots of encouragement',
    style: { ...p.style!, register: 'polite', dialect: 'standard', slang: 1 },
    approach: { ...p.approach!, openness: 'chatty', register: 'polite', english: 'little', foreigners: 'welcoming', topics: ['Japanese craft beer', 'the new keg', 'where you’re from'], knows: ['every beer on the tap list', 'breweries all over Japan', 'the regulars'] },
  }
  return tako
}

export function storyPerson(id: string): LifePerson | null {
  return id === LINH_ID ? linhPerson() : null
}
