// Going from one map area to another: by the Hibiya Line (Roppongi and
// Naka-meguro) or by taxi. The page loads the other area (?area=...), and
// what you were doing carries over in sessionStorage: on a train pulling
// into Roppongi, out of Naka-meguro Station, or still in the back seat of
// the cab with the meter running.
import { AREA_ID } from './area'

export interface TaxiCarry {
  driver: string
  /** The destination's id in the new area (taxi/lines.ts DESTS_BY_AREA). */
  dest: string
  meters: number
  crawlS: number
  night: boolean
  /** Minutes skipped, for the caption. */
  minutes: number
}

export type Arrival = { how: 'hibiya' } | { how: 'taxi'; taxi: TaxiCarry }

const KEY = 'nakanaka.travel'

let pending: Arrival | null | undefined

/** How you got here, if you just came from another area (read once). */
export function arrival(): Arrival | null {
  if (pending !== undefined) return pending
  pending = null
  try {
    const raw = sessionStorage.getItem(KEY)
    if (raw) {
      const a = JSON.parse(raw) as Arrival & { area: string; t: number }
      // Only for this area, and only just now (not a reload much later).
      if (a.area === AREA_ID && Date.now() - a.t < 3 * 60_000) pending = a
    }
  } catch {
    // No storage: you just start at the area's spawn.
  }
  return pending
}

/** Done arriving: a reload starts the area normally. */
export function arrived() {
  pending = null
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nothing kept.
  }
}

/** Off to another area: remember how, and load it. */
export function travel(area: string, how: Arrival) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...how, area, t: Date.now() }))
  } catch {
    // Without storage you still get there, just at its usual start.
  }
  const q = new URLSearchParams()
  if (area !== 'roppongi') q.set('area', area)
  q.set('play', '1')
  location.assign(`${location.pathname}?${q}`)
}

/** Continue, when you left off on another area's map: load it, and
 *  start where you were (?resume, state/spot.ts). */
export function resumeIn(area: string) {
  const q = new URLSearchParams()
  if (area !== 'roppongi') q.set('area', area)
  q.set('play', '1')
  q.set('resume', '1')
  location.assign(`${location.pathname}?${q}`)
}

/** Where you come out on the Ebisu map after the Hibiya Line: in front of
 *  Naka-meguro Station's main gate (正面改札), on Yamate-dori. */
export const NAKAMEGURO_EXIT = { x: 420, y: 1160 }
/** Within this far of it, you can go in and take the train. */
export const NAKAMEGURO_GATE = { x: 414, y: 1146, r: 28 }

/** The map Naka-meguro is on. */
export const NAKAMEGURO_AREA = 'ebisu'

/** Off the train at Naka-meguro: through the gates and out, on the Ebisu
 *  map. */
export function leaveAtNakameguro(fade: (v: number) => void) {
  fade(1)
  window.setTimeout(() => travel(NAKAMEGURO_AREA, { how: 'hibiya' }), 700)
}
