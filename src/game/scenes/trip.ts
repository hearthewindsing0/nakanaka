import { create } from 'zustand'

/** On the way to the next scene: a star marks the place, on the map
 *  (Minimap.tsx) and in the street (StoryStar.tsx). Getting there starts
 *  it (App.tsx). */
export interface Trip {
  scene: string
  id: string
  ja: string
  en: string
  x: number
  y: number
}
export const useTrip = create<{ trip: Trip | null }>(() => ({ trip: null }))
/** How close is there, m. */
export const TRIP_REACHED = 9
