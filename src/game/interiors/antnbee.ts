// アントンビー (Ant 'n Bee), the craft beer bar in the basement of
// 5-1-5 Roppongi. Laid out from the bar's own opening photos (its Ameba
// blog, November 2010), a later photo down the bar (Retty) and written
// visits (Tabelog, Japan Times, BeerTengoku):
//
//   street ──────────────────────────────────────────────
//                                   │stairs│  tables    │
//    toilet ┐                       │  ↓   │  (hall)   b│
//    ───────┘  brick wall     plaster └ door ┘  5 in a  e│
//    ledge      aisle, 10 stools              row      n│
//    & TV  ┌ ─────────── counter ───────────┐          c│
//          │ stove     kitchen      20 taps │──────────h┘
//
// Down a steep, narrow staircase you come out facing the counter: it runs
// off to your right for ten stools and turns the corner at the far end, by
// the toilet. To your left an opening leads to the hall: a row of dark
// tables with a long orange-red bench on one side and chairs on the other,
// twenty seats, running back toward the street beside the stairs. The
// twenty taps are on the kitchen's back wall. The order of things is from
// the photos; the lengths are worked out from the seat counts.
//
// Everything is in meters from the front door: `a` along the street
// (the building face; coming in, your right is -a), `b` into the building.
// The map build finds the door (scripts/interiors.mjs); see interior.ts for
// how it's walked.
import type { InteriorPlace, InteriorLayout } from '../interior'
import data from './antnbee.json'

export const ANTNBEE = data

/** Floor of the bar, below the street (game heights, ~5 m real). */
export const DEPTH = 2.6
/** The stairs: centered at STAIR_A, from the pavement down to the room. */
export const STAIR_A = 1.95
export const STAIR_W = 1.1
export const STAIR_TOP = -0.9
export const STAIR_BOTTOM = 3.3
/** The main room: the aisle, the counter and the kitchen behind it. */
export const ROOM = { a0: -7.8, a1: 2.8, b0: 3.2, b1: 8.4 }
/** The table room (ホール席), through the opening at the aisle's left end. */
export const HALL = { a0: 2.8, a1: 5.95, b0: 0.2, b1: 5.2 }
/** The counter: `front` is the edge the long leg's stools are at (b), from
 *  a1 by the stairs to a0, where it turns the corner and runs back to b1. */
export const COUNTER = { front: 5.2, depth: 0.6, a0: -5.6, a1: 2.2, b1: 7.6 }

/** A box in the room: center (a, b), half sizes along a and b, height. */
export interface Box {
  a: number
  b: number
  ha: number
  hb: number
  h: number
}

const span = (a0: number, a1: number, b0: number, b1: number, h: number): Box => ({ a: (a0 + a1) / 2, b: (b0 + b1) / 2, ha: (a1 - a0) / 2, hb: (b1 - b0) / 2, h })

/** The furniture, by name. */
export const PLAN = {
  counter: span(COUNTER.a0, COUNTER.a1, COUNTER.front, COUNTER.front + COUNTER.depth, 1.05),
  leg: span(COUNTER.a0, COUNTER.a0 + COUNTER.depth, COUNTER.front + COUNTER.depth, COUNTER.b1, 1.05),
  /** The staff's swing door, at the end of the short leg. */
  hatch: span(COUNTER.a0 + 0.2, COUNTER.a0 + 0.3, COUNTER.b1, ROOM.b1, 1.0),
  /** The wall between the counter's end and the hall. */
  stub: span(COUNTER.a1, ROOM.a1 + 0.1, COUNTER.front, ROOM.b1, 2.2),
  /** The brick-clad corner with the toilet in it. */
  toilet: span(ROOM.a0, -6.7, ROOM.b0, 4.4, 2.2),
  /** The drink ledge on the end wall, for standing. */
  ledge: span(ROOM.a0, ROOM.a0 + 0.32, 5.1, 7.9, 1.1),
  bench: span(HALL.a1 - 0.55, HALL.a1, HALL.b0, HALL.b1, 0.45),
}
/** The hall's tables, in a row along the bench. */
export const TABLES: Box[] = [0.75, 1.7, 2.65, 3.6, 4.55].map((b) => ({ a: 4.85, b, ha: 0.42, hb: 0.33, h: 0.72 }))

/** Things you bump into. */
export const SOLID: Box[] = [...Object.values(PLAN), ...TABLES]

/** Stools: eight along the counter, two round the corner: [a, b, facing]. */
export const STOOLS: [number, number, number][] = [
  ...Array.from({ length: 8 }, (_, i): [number, number, number] => [1.6 - i * 0.9, COUNTER.front - 0.42, 0]),
  [COUNTER.a0 - 0.42, 6.1, Math.PI / 2],
  [COUNTER.a0 - 0.42, 7.0, Math.PI / 2],
]
/** Chairs in the hall, across the tables from the bench: [a, b]. */
export const CHAIRS: [number, number][] = TABLES.flatMap((t) => [-0.24, 0.24].map((d): [number, number] => [4.12, t.b + d]))

/** Where the learning signs are: [key into the data's signs, a, b]. */
const SIGN_SPOTS: [keyof typeof data.signs, number, number][] = [
  ['taps', -0.2, 4.6],
  ['counter', -3.0, 4.6],
  ['tables', 3.4, 4.4],
  ['smoking', -4.8, 3.7],
  ['toilet', -6.3, 4.4],
  ['exit', STAIR_A, 3.8],
  ['stairs', STAIR_A, 1.2],
]

/** Where the bartender stands, in front of the taps. */
export const BARTENDER: [number, number] = [-0.4, 6.35]

/** True where the menu button shows: up to ~1.7 m off the bar, along the
 *  aisle or round the corner. The game only hears where you are after each
 *  metre you walk (Player onMove), so a narrow strip by the stools was
 *  often missed as you walked up. */
export function atBar(a: number, b: number) {
  return (b < COUNTER.front && b > COUNTER.front - 1.7 && a < COUNTER.a1 && a > COUNTER.a0 - 1) || (a < COUNTER.a0 && a > COUNTER.a0 - 1.7 && b > COUNTER.front - 0.6 && b < COUNTER.b1 + 0.4)
}

/** Where along the counter a drink is put down for someone standing at a. */
export const servedAt = (a: number) => Math.min(COUNTER.a1 - 0.3, Math.max(COUNTER.a0 + 0.5, a))

/** Turn local (a, b) into map meters. */
export function toMap(p: InteriorPlace, a: number, b: number): [number, number] {
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  return [p.x + a * ux - b * uy, p.y + a * uy + b * ux]
}

/** Map meters to local (a, b). */
export function toLocal(p: InteriorPlace, x: number, y: number): [number, number] {
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const dx = x - p.x
  const dy = y - p.y
  return [dx * ux + dy * uy, -dx * uy + dy * ux]
}

/** Somewhere a customer can stand, for starting the game in here: a spot
 *  kept before the room was laid out like this can now be in the kitchen,
 *  a wall or a table, with no way out. Those start by the stairs. */
export function standable(p: InteriorPlace, x: number, y: number, z: number): [number, number] {
  const [a, b] = toLocal(p, x, y)
  // Not down here at all (on the stairs, or somewhere else).
  if (Math.abs(z - (p.z - DEPTH)) > 0.3 || Math.abs(a) > 14 || b < -2 || b > 14) return [x, y]
  const r = 0.3
  const within = (s: typeof ROOM) => a > s.a0 + r && a < s.a1 - r && b > s.b0 + r && b < s.b1 - r
  const kitchen = a > COUNTER.a0 && b > COUNTER.front
  const hit = SOLID.some((s) => Math.abs(a - s.a) < s.ha + r && Math.abs(b - s.b) < s.hb + r)
  return (within(ROOM) || within(HALL)) && !kitchen && !hit ? [x, y] : toMap(p, STAIR_A, 4.1)
}

/** The walkable layout, in map meters. */
export function antnbeeLayout(p: InteriorPlace): InteriorLayout {
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const z = p.z - DEPTH
  const rect = (a0: number, b0: number, a1: number, b1: number) => [toMap(p, a0, b0), toMap(p, a1, b0), toMap(p, a1, b1), toMap(p, a0, b1)].flat()
  const [tx, ty] = toMap(p, STAIR_A, STAIR_TOP)
  const [bx, by] = toMap(p, STAIR_A, STAIR_BOTTOM)
  return {
    z,
    floors: [{ kind: 'concourse', z, p: rect(ROOM.a0, ROOM.b0, ROOM.a1 + 0.05, ROOM.b1) }, { kind: 'concourse', z, p: rect(HALL.a0, HALL.b0, HALL.a1, HALL.b1) }],
    ramps: [{ kind: 'stairs', exit: 1, ax: tx, ay: ty, bx, by, w: STAIR_W, za: p.z, zb: z }],
    blocks: SOLID.map((s) => {
      const [x, y] = toMap(p, s.a, s.b)
      return { x, y, ax: ux, ay: uy, hl: s.ha, hd: s.hb, z }
    }),
    signs: SIGN_SPOTS.map(([key, a, b]) => {
      const [x, y] = toMap(p, a, b)
      const s = data.signs[key]
      const onStairs = key === 'stairs'
      return { x, y, z: onStairs ? p.z - DEPTH / 2 : z, r: 0, t: s.t, en: s.en, c: '#f2b705', k: 'info' as const, n: s.n }
    }),
  }
}
