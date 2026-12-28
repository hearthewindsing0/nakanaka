import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { json, keptIn } from './local'
import { usePrefs, type Reading } from './prefs'
import type { Level, PrologueId, Why } from '../onboarding/prologue/script'

// How this player's game started: what they told the person in the
// prologue (onboarding/prologue) about why they came to Tokyo and how much
// Japanese they speak. `why` picks the first goal; `level` sets how much
// help the game gives (readings, English under lines) to begin with. Both
// stay changeable from the menu, and the game can adjust later.

export interface Start {
  prologue: PrologueId
  why: Why | null
  level: Level | null
  /** The first goal has been shown on the street. */
  goalShown?: boolean
  /** The player ticked the first goal off in the menu. */
  goalDone?: boolean
}

interface StartState {
  start: Start | null
}

const WHYS = ['study', 'friend', 'job', 'adventure']
const LEVELS = ['none', 'little', 'getby', 'fluent']
const check = (v: unknown): Start | undefined => {
  const s = v as Start
  if (!s || (s.prologue !== 'plane' && s.prologue !== 'taxi')) return undefined
  return { prologue: s.prologue, why: WHYS.includes(s.why as string) ? s.why : null, level: LEVELS.includes(s.level as string) ? s.level : null, goalShown: !!s.goalShown, goalDone: !!s.goalDone }
}

export const useStart = create<StartState>()(persist(() => ({ start: null }), keptIn<StartState>({ start: json('nakanaka.start', check) })))

/** Reading aids and English for each answer to "do you speak Japanese?". */
export const HELP_FOR: Record<Level, { reading: Reading; english: boolean }> = {
  none: { reading: 'romaji', english: true },
  little: { reading: 'romaji', english: false },
  getby: { reading: 'kana', english: false },
  fluent: { reading: 'off', english: false },
}

/** Keep the answers and set the help they ask for. */
export function setStart(s: Start) {
  useStart.setState({ start: s })
  if (s.level) usePrefs.setState(HELP_FOR[s.level])
}

export const goalShown = () => {
  const s = useStart.getState().start
  if (s) useStart.setState({ start: { ...s, goalShown: true } })
}

/** Which prologue a new game opens on: the midnight taxi from Haneda
 *  (Henry's pick, 2026-12-26), or ?prologue=plane for the plane. */
export function prologueToPlay(): PrologueId {
  const q = new URLSearchParams(location.search).get('prologue')
  return q === 'plane' ? 'plane' : 'taxi'
}

/** Tick the first goal off (it leaves the menu). */
export const doneGoal = () => {
  const s = useStart.getState().start
  if (s) useStart.setState({ start: { ...s, goalDone: true } })
}
