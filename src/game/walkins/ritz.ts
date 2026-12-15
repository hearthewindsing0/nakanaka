// ザ・リッツ・カールトン東京 (The Ritz-Carlton, Tokyo), in the top floors of
// Midtown Tower (9-7-1 Akasaka, 2007). On the street there's only the
// hotel's entrance hall, on the tower's garden side by the motor court: a
// doorman, a big flower arrangement, and the express elevators. The lobby
// itself is up on the 45th floor, about 200 m over the city: the front
// desk, The Lobby Lounge along the windows (afternoon tea, live piano,
// cocktails and a singer at night) and The Bar (marble, dark wood).
//
// Here as it was in the mid-2010s, before the later makeovers, from the
// hotel's own photos of the lounge: double-height windows between tall
// pillars of honey-colored wood, grey-purple drapes, cream and plum
// armchairs round little dark tables, a grey carpet with big burgundy and
// white swirls, glass lanterns hanging like upturned gumdrops, a pair of
// tall white sculptures, and the bar at the far end.
//
// Local meters from the street door (`a` along the front, `b` in, `y`
// up). The 45th floor isn't fitted to the tower's outline: it's a fixed
// plan, high above the door, that you reach by the elevator. Game
// buildings stop at 15 m, so it floats at SKY over the street, with the
// city drawn below and round it (Ritz3D.tsx) while you're up there.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace, Vista } from '../interior'
import type { Lift } from '../elevator'
import data from './ritz.json'
import { castFrom, findHost, frameOf, frontOf, layoutOf, pick, tokyoTime, uniform, type Box, type Plan, type Rect, type Seat, type Spot } from './kit'
import type { Figure } from '../interiors/people'

export const RITZ = data

/** The 45th floor, over the street door (game meters). */
export const SKY = 55
/** Wall heights: the entrance hall, and the lounge's pillars (cut away
 *  for the camera above, see walkins kit). */
export const HALL_H = 3.4
export const LOUNGE_H = 3.4

/** The hotel's map point (OpenStreetMap "The Ritz-Carlton"), on the
 *  tower's garden side. */
const WHERE = { poi: /^The Ritz-Carlton$/, pin: { roppongi: [1189.9, 616.7] as [number, number] }, r: 14 }

export function ritzFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'ritz', at: 'pin', maxHalf: 6, maxDepth: 16, minLen: 10 }) : null
}

export const ritzDoor = (map: GameMap | null, tiles: MapTile[]) => ritzFront(map, tiles)?.door ?? null

/** The elevator car (same spot on both floors), and the core round it. */
export const CAR = { a0: -0.95, a1: 0.95, b0: 11.2, b1: 12.9 }
const CORE = { a0: -3.2, a1: 3.2, b0: 10.9, b1: 16.4 }

export interface RitzPlan extends Plan {
  hall: Rect
  sky: Rect
  core: Rect
  car: Rect
  /** The lounge's seating groups: a little table and its chairs. */
  groups: { a: number; b: number; n: number; tea: boolean; key: string }[]
  /** The bar counter (along b) and its back bar. */
  bar: { a: number; b0: number; b1: number; back: number }
  piano: { a: number; b: number }
  reception: { a: number; b0: number; b1: number }
}

export function ritzPlan(_p: InteriorPlace): RitzPlan {
  const hall: Rect = { a0: -4.6, a1: 4.6, b0: 0, b1: 13.2 }
  const sky: Rect = { a0: -15, a1: 15, b0: 0.6, b1: 25.4 }
  const core = CORE
  const car = CAR
  const boxes: Box[] = []
  const seats: Seat[] = []
  const signs: Plan['signs'] = []
  const Y = SKY
  // Ground floor: the hall from the door to the elevators, a flower table
  // in the middle, the doormen's (bell) desk on one side and a pair of
  // sofas on the other.
  const floors: Plan['floors'] = [
    { a0: hall.a0, a1: hall.a1, b0: 0.05, b1: car.b0, y: 0 },
    { a0: car.a0, a1: car.a1, b0: car.b0 - 0.1, b1: car.b1, y: 0 },
  ]
  boxes.push({ kind: 'flowers', a: 0, b: 5.2, ha: 0.75, hb: 0.75, h: 0.8 })
  boxes.push({ kind: 'belldesk', a: hall.a0 + 0.7, b: 4.4, ha: 0.35, hb: 1.1, h: 1.05, face: 1 })
  boxes.push({ kind: 'sofa', a: hall.a1 - 0.55, b: 4.2, ha: 0.42, hb: 1.0, h: 0.75, face: -1, solid: false })
  boxes.push({ kind: 'sofa', a: hall.a1 - 0.55, b: 7.4, ha: 0.42, hb: 1.0, h: 0.75, face: -1, solid: false })
  boxes.push({ kind: 'hallTable', a: hall.a1 - 1.5, b: 5.8, ha: 0.35, hb: 0.35, h: 0.45 })
  // The elevator bank's walls either side of the car (dummy doors on
  // them), on both floors.
  for (const y of [0, Y]) {
    boxes.push({ kind: 'liftwall', a: (core.a0 + car.a0) / 2, b: car.b0 - 0.15, ha: (car.a0 - core.a0) / 2, hb: 0.12, h: y ? LOUNGE_H : HALL_H, y })
    boxes.push({ kind: 'liftwall', a: (core.a1 + car.a1) / 2, b: car.b0 - 0.15, ha: (core.a1 - car.a1) / 2, hb: 0.12, h: y ? LOUNGE_H : HALL_H, y })
  }
  signs.push({ key: 'hall', a: 0, b: 9.6 })
  signs.push({ key: 'flowers', a: 0, b: 3.9 })

  // The 45th floor: everything but the core, and the car.
  floors.push(
    { a0: sky.a0, a1: sky.a1, b0: sky.b0, b1: core.b0, y: Y },
    { a0: sky.a0, a1: core.a0, b0: core.b0, b1: core.b1, y: Y },
    { a0: core.a1, a1: sky.a1, b0: core.b0, b1: core.b1, y: Y },
    { a0: sky.a0, a1: sky.a1, b0: core.b1, b1: sky.b1, y: Y },
    { a0: car.a0, a1: car.a1, b0: car.b0 - 0.1, b1: car.b1, y: Y },
  )
  // The core: wood-panelled, the elevator in its front face.
  boxes.push({ kind: 'core', a: 0, b: (car.b1 + core.b1) / 2, ha: (core.a1 - core.a0) / 2, hb: (core.b1 - car.b1) / 2, h: LOUNGE_H, y: Y })
  boxes.push({ kind: 'core', a: (core.a0 + car.a0) / 2, b: (car.b0 + car.b1) / 2, ha: (car.a0 - core.a0) / 2, hb: (car.b1 - car.b0) / 2, h: LOUNGE_H, y: Y })
  boxes.push({ kind: 'core', a: (core.a1 + car.a1) / 2, b: (car.b0 + car.b1) / 2, ha: (core.a1 - car.a1) / 2, hb: (car.b1 - car.b0) / 2, h: LOUNGE_H, y: Y })
  // In front of the elevators: the season's flowers on a round table.
  boxes.push({ kind: 'flowers', a: 0, b: 7.6, ha: 0.85, hb: 0.85, h: 0.8, y: Y })
  // The front desk along the core's left side, facing out.
  const reception = { a: core.a0 - 1.45, b0: core.b0 + 0.5, b1: core.b1 - 0.5 }
  boxes.push({ kind: 'reception', a: reception.a, b: (reception.b0 + reception.b1) / 2, ha: 0.38, hb: (reception.b1 - reception.b0) / 2, h: 1.1, y: Y, face: -1 })
  // The Bar, on the other side: the back bar against the core, then the
  // bartenders' lane, the marble counter and its stools.
  const bar = { a: core.a1 + 2.35, b0: core.b0 - 0.2, b1: 21.2, back: core.a1 + 0.3 }
  boxes.push({ kind: 'backbar', a: bar.back, b: (bar.b0 + bar.b1) / 2, ha: 0.3, hb: (bar.b1 - bar.b0) / 2, h: 2.4, y: Y })
  boxes.push({ kind: 'counter', a: bar.a, b: (bar.b0 + bar.b1) / 2, ha: 0.36, hb: (bar.b1 - bar.b0) / 2, h: 1.08, y: Y, face: 1 })
  // The bar's far end turns back to the core wall.
  boxes.push({ kind: 'barend', a: (bar.back + bar.a) / 2, b: bar.b1 + 0.25, ha: (bar.a - bar.back) / 2 + 0.36, hb: 0.25, h: 1.08, y: Y })
  for (let b = bar.b0 + 0.6; b < bar.b1 - 0.3; b += 0.78) {
    const sa = bar.a + 0.82
    boxes.push({ kind: 'stool', a: sa, b, ha: 0.2, hb: 0.2, h: 0.78, y: Y, solid: false })
    seats.push({ at: [sa, b], to: [bar.a, b], y: Y, where: 'bar', g: `bar${b.toFixed(1)}` })
  }
  // The lounge: little tables with two to four armchairs, by the windows
  // first. Kept off the walk from the elevators (a ±1.4 in front) and the
  // bar lane.
  const groups: RitzPlan['groups'] = []
  const group = (a: number, b: number, n: number, tea = false) => groups.push({ a, b, n, tea, key: `${a.toFixed(1)}:${b.toFixed(1)}` })
  // Along the front windows.
  for (const a of [-12.2, -8.2, -4.2, 4.4]) group(a, 3.1, 3)
  // Second row.
  for (const a of [-10.4, -6.0]) group(a, 7.0, 4)
  group(4.8, 7.2, 2)
  // Down the left windows, past the front desk.
  for (const b of [12.4, 16.6]) group(-12.6, b, 2)
  // The far side: afternoon tea, sofas and the window seats beyond.
  for (const a of [-11.8, -7.4, -3.0]) group(a, 20.0, 4, true)
  for (const a of [-12.2, -7.8, -3.4, 1.0]) group(a, 23.4, 2)
  // The bar's own window seats.
  for (const b of [12.0, 15.6, 19.2, 22.8]) group(12.6, b, 2)
  for (const g of groups) {
    boxes.push({ kind: g.tea ? 'teatable' : 'table', a: g.a, b: g.b, ha: g.tea ? 0.5 : 0.36, hb: g.tea ? 0.5 : 0.36, h: g.tea ? 0.68 : 0.55, y: Y })
    // Chairs round it: two face each other along a or b (toward the
    // windows, a pair faces sideways so both see out), three or four
    // all round.
    const near = Math.min(g.b - sky.b0, sky.b1 - g.b, g.a - sky.a0, sky.a1 - g.a)
    const alongWindow = near === g.b - sky.b0 || near === sky.b1 - g.b
    const ring =
      g.n === 2
        ? alongWindow
          ? [[-0.85, 0], [0.85, 0]]
          : [[0, -0.85], [0, 0.85]]
        : g.n === 3
          ? [[-0.85, 0], [0.85, 0], [0, 0.85 * Math.sign(12 - g.b || 1)]]
          : [[-0.85, 0], [0.85, 0], [0, -0.85], [0, 0.85]]
    ring.forEach(([da, db], i) => {
      const ca = g.a + da * (g.tea ? 1.15 : 1)
      const cb = g.b + db * (g.tea ? 1.15 : 1)
      boxes.push({ kind: 'armchair', a: ca, b: cb, ha: 0.36, hb: 0.36, h: 0.82, y: Y, solid: false, v: (Math.round(g.a * 7 + g.b * 3) + i) % 3, face: Math.atan2(g.a - ca, g.b - cb) })
      seats.push({ at: [ca, cb], to: [g.a, g.b], y: Y, where: g.tea ? 'tea' : g.a > 9 ? 'barside' : 'lounge', g: g.key })
    })
  }
  // The piano, in the front corner by the windows.
  const piano = { a: 10.4, b: 3.4 }
  boxes.push({ kind: 'piano', a: piano.a, b: piano.b, ha: 0.75, hb: 1.0, h: 1.0, y: Y })
  boxes.push({ kind: 'pianostool', a: piano.a, b: piano.b + 1.35, ha: 0.3, hb: 0.18, h: 0.5, y: Y, solid: false })
  // The pair of tall white sculptures, a little off the middle.
  boxes.push({ kind: 'sculpture', a: -1.9, b: 2.6, ha: 0.35, hb: 0.35, h: 2.6, y: Y })
  boxes.push({ kind: 'sculpture', a: -1.1, b: 3.1, ha: 0.3, hb: 0.3, h: 2.1, y: Y, v: 1 })
  // Wood pillars between the windows, all round (solid where they stand
  // a little into the room).
  for (const pil of pillars(sky)) boxes.push({ kind: 'pillar', a: pil.a, b: pil.b, ha: pil.ha, hb: pil.hb, h: LOUNGE_H, y: Y })
  signs.push({ key: 'lift', a: 0, b: car.b0 - 0.8, y: Y })
  signs.push({ key: 'reception', a: reception.a - 0.9, b: (reception.b0 + reception.b1) / 2, y: Y })
  signs.push({ key: 'lounge', a: -6.0, b: 9.2, y: Y })
  signs.push({ key: 'piano', a: piano.a - 1.6, b: piano.b + 1.4, y: Y })
  signs.push({ key: 'bar', a: bar.a + 1.6, b: bar.b0 + 0.2, y: Y })
  signs.push({ key: 'view', a: 0, b: 1.6, y: Y })
  signs.push({ key: 'tea', a: -7.4, b: 17.9, y: Y })
  return { room: hall, floors, stairs: [], boxes, signs, seats, door: { a0: -1.1, a1: 1.1 }, hall, sky, core, car, groups, bar, piano, reception }
}

/** Where the wood pillars stand round the windows: every few meters, as
 *  thin boxes just inside the glass. */
export function pillars(sky: Rect) {
  const out: { a: number; b: number; ha: number; hb: number }[] = []
  const BAY = 3.75
  const D = 0.32
  const W = 0.55
  for (let a = sky.a0; a <= sky.a1 + 0.01; a += BAY) {
    out.push({ a, b: sky.b0 + D / 2, ha: W, hb: D / 2 })
    out.push({ a, b: sky.b1 - D / 2, ha: W, hb: D / 2 })
  }
  for (let b = sky.b0 + BAY; b < sky.b1 - 1; b += BAY) {
    out.push({ a: sky.a0 + D / 2, b, ha: D / 2, hb: W })
    out.push({ a: sky.a1 - D / 2, b, ha: D / 2, hb: W })
  }
  return out
}

export function ritzLayout(p: InteriorPlace) {
  const plan = ritzPlan(p)
  const base = layoutOf(p, plan, data.signs, '#7a5a2a')
  const toMap = frameOf(p)
  const z = p.z
  const { car, sky } = plan
  const lift: Lift = { id: 'ritz', x: p.x, y: p.y, ux: p.ux, uy: p.uy, a0: car.a0 + 0.15, a1: car.a1 - 0.15, b0: car.b0 + 0.2, b1: car.b1, stops: [z, z + SKY], speed: 9 }
  // The window bands: 2 m deep along each wall of glass.
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const dir = (da: number, db: number): [number, number] => [da * ux - db * uy, da * uy + db * ux]
  const band = (r: Rect, out: [number, number]): Vista => ({ p: [toMap(r.a0, r.b0), toMap(r.a1, r.b0), toMap(r.a1, r.b1), toMap(r.a0, r.b1)].flat(), z: z + SKY, ox: out[0], oy: out[1] })
  const B = 2.0
  const vistas: Vista[] = [
    band({ a0: sky.a0, a1: sky.a1, b0: sky.b0, b1: sky.b0 + B }, dir(0, -1)),
    band({ a0: sky.a0, a1: sky.a1, b0: sky.b1 - B, b1: sky.b1 }, dir(0, 1)),
    band({ a0: sky.a0, a1: sky.a0 + B, b0: sky.b0 + B, b1: sky.b1 - B }, dir(-1, 0)),
    band({ a0: sky.a1 - B, a1: sky.a1, b0: sky.b0 + B, b1: sky.b1 - B }, dir(1, 0)),
  ]
  return { ...base, lifts: [lift], vistas }
}

/** Up on the 45th floor (not in the entrance hall or riding up). */
export function isAloft(it: Interior, z: number) {
  return it.id === 'ritz' && z > it.z + SKY - 2
}

/** The lounge's day (Tokyo time): morning coffee, lunch, afternoon tea
 *  (busiest at weekends), the evening (music charge from 8 pm), late, and
 *  shut (only the front desk and the night staff). */
export type RitzTime = 'morning' | 'lunch' | 'tea' | 'evening' | 'night' | 'late' | 'closed'

export function ritzTime(date: Date): RitzTime {
  const { m, wd } = tokyoTime(date)
  // The bar stays open till 1 am after a Friday or Saturday.
  if (m < 60 && (wd === 6 || wd === 0)) return 'late'
  if (m < 9 * 60) return 'closed'
  if (m < 11 * 60 + 30) return 'morning'
  if (m < 14 * 60) return 'lunch'
  if (m < 17 * 60 + 30) return 'tea'
  if (m < 20 * 60) return 'evening'
  if (m < 23 * 60) return 'night'
  return 'late'
}

/** Is someone at the piano (from mid-afternoon to the end of the night)? */
export const pianoOn = (t: RitzTime) => t === 'tea' || t === 'evening' || t === 'night'

/** Hotel staff: dark suits for the front desk and the lounge, the
 *  bartenders in white jackets, the doorman in his long coat. */
const suit = uniform('#23252c', '#1c1d22')
const barJacket = uniform('#f2efe6', '#15161a')
const doorCoat = uniform('#2b2f3a', '#20222a')
const guestWear = ['#2a2c33', '#3b3f4a', '#f2efe9', '#6b2e3c', '#1f2b44', '#8a7a64', '#d9cbb3']

export function ritzCast(it: Interior, now: Date): Figure[] {
  const plan = ritzPlan(it.place)
  const when = ritzTime(now)
  const { wd } = tokyoTime(now)
  const weekend = wd === 0 || wd === 6
  const Y = SKY
  const spots: Spot[] = []
  // Downstairs: the doorman at the door, a bellman at the desk.
  spots.push({ key: 'doorman', at: [1.7, 1.1], to: [0, -2], role: 'ritzStaff', female: false, look: doorCoat, job: 'the doorman at the ground-floor entrance of The Ritz-Carlton, Tokyo, in Midtown Tower: you greet guests, hail taxis, take bags and send people up the express elevator to the lobby on the 45th floor' })
  spots.push({ key: 'bell', at: [plan.hall.a0 + 1.4, 4.4], to: [0, 4.4], role: 'ritzStaff', female: true, look: suit, job: 'a bell captain at the ground-floor entrance hall of The Ritz-Carlton, Tokyo, by the express elevators up to the 45th-floor lobby' })
  // Upstairs: the front desk (always), and the lounge and bar staff when
  // they're open.
  const r = plan.reception
  spots.push({ key: 'desk-1', at: [r.a + 0.75, r.b0 + 1.0], to: [r.a - 2, r.b0 + 1.0], y: Y, role: 'ritzStaff', female: true, look: suit, job: 'a front desk agent at The Ritz-Carlton, Tokyo, on the 45th floor of Midtown Tower: check-in, check-out, directions, restaurant bookings' })
  spots.push({ key: 'desk-2', at: [r.a + 0.75, r.b1 - 1.0], to: [r.a - 2, r.b1 - 1.0], y: Y, role: 'ritzStaff', female: false, look: suit, job: 'a front desk agent at The Ritz-Carlton, Tokyo, on the 45th floor of Midtown Tower' })
  if (when === 'closed') return castFrom(it, spots)
  const bar = plan.bar
  spots.push({ key: 'bartender-1', at: [bar.back + 1.0, bar.b0 + 2.4], to: [bar.a, bar.b0 + 2.4], y: Y, role: 'ritzBartender', female: false, look: barJacket })
  if (when !== 'morning') spots.push({ key: 'bartender-2', at: [bar.back + 1.0, bar.b0 + 6.8], to: [bar.a, bar.b0 + 6.8], y: Y, role: 'ritzBartender', female: true, look: barJacket })
  spots.push({ key: 'host', at: [-2.4, 8.6], to: [0, 10.5], y: Y, role: 'ritzStaff', female: true, look: suit, job: 'the host at the entrance of The Lobby Lounge at The Ritz-Carlton, Tokyo, 45th floor: you greet guests coming off the elevators and show them to a seat, a window seat if one is free' })
  for (const [k, at] of [
    ['server-1', [-6.0, 5.0]],
    ['server-2', [-9.6, 18.1]],
    ['server-3', [8.6, 9.2]],
  ] as const)
    spots.push({ key: k, at: [at[0], at[1]], to: [at[0] - 1, at[1] - 1], y: Y, role: 'ritzStaff', female: k !== 'server-2', look: suit, job: 'a server in The Lobby Lounge at The Ritz-Carlton, Tokyo, 45th floor: you take orders for afternoon tea, coffee, champagne and cocktails, and know which window looks at Tokyo Tower' })
  if (pianoOn(when)) {
    spots.push({ key: 'pianist', at: [plan.piano.a, plan.piano.b + 1.35], to: [plan.piano.a, plan.piano.b], y: Y, role: 'ritzPianist', female: when !== 'night', sit: true })
    if (when === 'night') spots.push({ key: 'singer', at: [plan.piano.a - 1.3, plan.piano.b + 0.4], to: [plan.piano.a - 3, plan.piano.b + 3], y: Y, role: 'ritzPianist', female: true, job: 'the singer in The Lobby Lounge at The Ritz-Carlton, Tokyo: bossa nova and jazz standards with the piano, between sets' })
  }
  // Guests: how full the room is, by time; window seats first.
  const share = { morning: 0.25, lunch: 0.4, tea: weekend ? 0.9 : 0.7, evening: 0.6, night: weekend ? 0.85 : 0.7, late: 0.35, closed: 0 }[when]
  const hash = (s: string) => {
    let h = 2166136261
    for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
    return ((h >>> 0) % 1000) / 1000
  }
  const bySpot = new Map<string, Seat[]>()
  for (const s of plan.seats) bySpot.set(s.g ?? s.where, [...(bySpot.get(s.g ?? s.where) ?? []), s])
  let g = 0
  for (const [k, seats] of bySpot) {
    const h = hash(`${k}:${when}`)
    const where = seats[0].where
    // Afternoon tea tables fill at tea time; the bar at night.
    const want = where === 'tea' ? (when === 'tea' ? 0.95 : share * 0.6) : where === 'bar' ? (when === 'night' || when === 'late' ? 0.55 : when === 'evening' ? 0.35 : 0.12) : share
    if (h >= want) continue
    g++
    const n = where === 'bar' ? 1 : Math.min(seats.length, 2 + (Math.floor(h * 10) % 2))
    // Who: friends at tea (mostly women), couples and business at night.
    seats.slice(0, n).forEach((s, i) => {
      const female = where === 'tea' && when === 'tea' ? i !== 1 || h > 0.5 : (g + i) % 2 === 0
      spots.push({
        key: `g${k}-${i}`,
        at: s.at,
        to: s.to,
        y: s.y,
        role: 'ritzGuest',
        female,
        group: where === 'bar' ? undefined : `t${k}`,
        sit: true,
        lift: where === 'bar' ? 0.3 : undefined,
        look: (id, f) => ({ ...uniform(pick(id, guestWear), pick(`${id}p`, ['#1b1d22', '#2a2c33', '#3a3440']))(id, f), backpack: false }),
      })
    })
  }
  // A couple of people at the front windows taking photos of the view.
  if (when !== 'late') {
    spots.push({ key: 'view-1', at: [1.8, 1.25], to: [1.8, -2], y: Y, role: 'ritzGuest', female: true, group: 'view' })
    spots.push({ key: 'view-2', at: [2.5, 1.3], to: [2.5, -2], y: Y, role: 'ritzGuest', female: false, group: 'view' })
  }
  return castFrom(it, spots)
}

export const ritzBucket = (now: Date) => ritzTime(now)
