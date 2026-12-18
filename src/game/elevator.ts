// Elevators in walk-in places (a bar up on the 4th floor): step into the
// car, wait a moment, and the doors close, it takes you to the other stop,
// and the doors open. The car's floor is there on every stop (see the
// place's layout); this moves you between them. Player.tsx calls
// stepLifts every frame; the rooms read `liftView` to draw the car and its
// doors where they are.

/** An elevator: its car in local meters (a along the front, b in, from
 *  the place's door), the stops' heights (map z), and the frame. */
export interface Lift {
  id: string
  /** The place's door and its direction along the front (see interior.ts). */
  x: number
  y: number
  ux: number
  uy: number
  /** Where you stand in the car (local meters). */
  a0: number
  a1: number
  b0: number
  b1: number
  stops: number[]
  /** Meters a second once moving (a hotel's express car is quick);
   *  default about 3 m (a floor) in 1.1 s. */
  speed?: number
}

type Phase = 'idle' | 'closing' | 'moving' | 'opening'

const WAIT = 0.9
const DOORS = 0.9
const PER_FLOOR = 1.1

/** What the rooms draw: per lift, the car's floor height and how open
 *  its doors are (1 = open). */
export const liftView: Record<string, { z: number; open: number; riding: boolean; to: number }> = {}

const state = {
  lift: null as Lift | null,
  phase: 'idle' as Phase,
  t: 0,
  from: 0,
  to: 0,
  /** Off until you've stepped out of the car (so it doesn't take you
   *  straight back). */
  armed: true,
}

/** Standing in a car or riding one (not a spot to save: state/spot.ts). */
export const liftBusy = () => state.lift != null

function local(l: Lift, x: number, y: number) {
  const len = Math.hypot(l.ux, l.uy) || 1
  const ux = l.ux / len
  const uy = l.uy / len
  const dx = x - l.x
  const dy = y - l.y
  return [dx * ux + dy * uy, -dx * uy + dy * ux]
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

/** One frame. `f` is the player. Returns true while the elevator has you
 *  (doors closing, moving, opening): no walking. */
export function stepLifts(lifts: Lift[], f: { x: number; y: number; z?: number; under?: boolean }, dt: number): boolean {
  const z = f.z ?? 0
  // Where each car rests when you're not in it: on your floor, so it's
  // there when you walk up.
  for (const l of lifts) {
    if (state.lift === l && state.phase !== 'idle') continue
    const near = l.stops.reduce((a, s) => (Math.abs(s - z) < Math.abs(a - z) ? s : a), l.stops[0])
    liftView[l.id] = { z: near, open: 1, riding: false, to: near }
  }
  if (state.lift && state.phase !== 'idle') {
    const l = state.lift
    state.t += dt
    if (state.phase === 'closing') {
      liftView[l.id] = { z: state.from, open: Math.max(0, 1 - state.t / DOORS), riding: true, to: state.to }
      if (state.t >= DOORS) {
        state.phase = 'moving'
        state.t = 0
      }
    } else if (state.phase === 'moving') {
      const dur = 1.2 + (l.speed ? Math.abs(state.to - state.from) / l.speed : (PER_FLOOR * Math.abs(state.to - state.from)) / 3)
      const k = Math.min(1, state.t / dur)
      f.z = state.from + (state.to - state.from) * ease(k)
      liftView[l.id] = { z: f.z, open: 0, riding: true, to: state.to }
      if (k >= 1) {
        state.phase = 'opening'
        state.t = 0
        f.z = state.to
      }
    } else {
      liftView[l.id] = { z: state.to, open: Math.min(1, state.t / DOORS), riding: true, to: state.to }
      if (state.t >= DOORS) {
        state.phase = 'idle'
        state.t = 0
        state.armed = false
      }
    }
    return true
  }
  if (!f.under) {
    state.armed = true
    return false
  }
  // Standing in a car at one of its stops?
  let inCar: Lift | null = null
  for (const l of lifts) {
    const [a, b] = local(l, f.x, f.y)
    if (a < l.a0 || a > l.a1 || b < l.b0 || b > l.b1) continue
    if (!l.stops.some((s) => Math.abs(s - z) < 0.3)) continue
    inCar = l
  }
  if (!inCar) {
    state.armed = true
    state.lift = null
    state.t = 0
    return false
  }
  if (!state.armed) return false
  if (state.lift !== inCar) {
    state.lift = inCar
    state.t = 0
  }
  state.t += dt
  if (state.t < WAIT) return false
  // Off to the other stop (the top from the bottom, else the bottom).
  const here = inCar.stops.reduce((a, s) => (Math.abs(s - z) < Math.abs(a - z) ? s : a), inCar.stops[0])
  const top = Math.max(...inCar.stops)
  const bottom = Math.min(...inCar.stops)
  state.from = here
  state.to = here === bottom ? top : bottom
  state.phase = 'closing'
  state.t = 0
  return true
}
