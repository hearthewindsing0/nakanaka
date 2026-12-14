// FERIA TOKYO (フェリア), 7-13-7 Roppongi, a block from Tokyo Midtown: a
// narrow five-floor building with a vertical garden up its front, open
// 2006 to December 2015, each floor its own place (Tokyo Club Map):
//   B1 music lounge (red walls, a glowing bar, red leather banquettes, a
//      screen, a DJ playing easy house)
//   1F brasserie (California-style food)
//   2F Feria Studio (hip-hop and R&B, a dance floor, a little live stage)
//   3F Crystal Lounge (gold mosaic vault, chandeliers, long sofas)
//   4F terrace and bar (white statues, candles on a black glass bar)
// Laid out from the photos on Tokyo Club Map and Time Out. The floors are
// joined by scissor stairs along the back wall (two flights side by side,
// each floor's landing at alternate ends), so you can walk the whole
// building; only the floor you're on is drawn (FeriaRoom.tsx).
//
// Local meters from the street door (see landmarks/Feria.tsx): `a` along
// the front (+a toward the building's south end, where the door is), `b`
// into the building.
import type { InteriorLayout, InteriorPlace } from '../interior'
import type { StationRamp } from '../station'
import { toMap } from './antnbee'
import data from './feria.json'

export const FERIA = data

export type SignKey = keyof typeof data.signs

/** Floor to floor (meters); the lowest and highest floor (0 = 1F). */
export const FLOOR_H = 4.2
export const LOW = -1
export const HIGH = 3
export const WALL_H = 3.3

export type Kind =
  | 'bar' // a counter (glowing on B1 and 2F, black glass on 4F)
  | 'backbar'
  | 'stool'
  | 'banquette' // a long sofa against a wall (seat; `face` = which way it faces along a)
  | 'cube' // a red leather cube stool
  | 'table'
  | 'low' // a low lounge table
  | 'chair'
  | 'podium' // the host's stand
  | 'dj'
  | 'stage'
  | 'screen'
  | 'statue'
  | 'planter'
  | 'high'
  | 'sofa' // a free-standing sofa (seat; faces +b or -b)

export interface Box {
  kind: Kind
  level: number
  a: number
  b: number
  ha: number
  hb: number
  h: number
  /** Seats: which way they face (+1/-1) along b, or along a when `side`. */
  face?: number
  side?: boolean
  /** Statues: which one. */
  n?: number
}

export interface Seat {
  level: number
  at: [number, number]
  to: [number, number]
  zone: string
}

export interface PlanSign {
  key: SignKey
  level: number
  a: number
  b: number
}

export interface FeriaPlan {
  room: { a0: number; a1: number; b0: number; b1: number }
  door: { a0: number; a1: number }
  ramp: { b0: number; b1: number; w: number }
  boxes: Box[]
  seats: Seat[]
  signs: PlanSign[]
  /** The stairs: the two lanes (b ranges), the flights' a ends, and each
   *  flight (from level, lane, a at its foot, a at its head). */
  stairs: { lanes: [number, number][]; fa0: number; fa1: number; flights: { from: number; lane: number; foot: number; head: number }[] }
  /** Where things are, for the casts. */
  dance: { a0: number; a1: number; b0: number; b1: number }
  terrace: number
}

/** Height of a floor above the street. */
export const levelY = (level: number) => level * FLOOR_H

export function feriaPlan(p: InteriorPlace): FeriaPlan {
  const r = p.room ?? { a0: -6, a1: 1.6, depth: 9.2 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const { a0: A0, a1: A1 } = room
  const D = room.b1
  const W = A1 - A0
  const door = { a0: -0.7, a1: 0.7 }
  const boxes: Box[] = []
  const seats: Seat[] = []
  const signs: PlanSign[] = []
  const box = (b: Box) => (boxes.push(b), b)

  // Scissor stairs along the back wall.
  const lanes: [number, number][] = [
    [D - 2.35, D - 1.2],
    [D - 1.15, D - 0.05],
  ]
  const fa0 = A0 + 1.25
  const fa1 = A1 - 1.35
  // Even floors land at the door end (fa1), odd floors at the far end.
  const end = (level: number) => (((level % 2) + 2) % 2 === 0 ? fa1 : fa0)
  const flights: FeriaPlan['stairs']['flights'] = []
  for (let L = LOW; L < HIGH; L++) flights.push({ from: L, lane: ((L % 2) + 2) % 2, foot: end(L), head: end(L + 1) })
  const front = D - 2.45 // where the stairs start, into the room

  // B1: the music lounge. The glowing bar down the door-side wall, red
  // banquette along the other with cube stools and little tables, the
  // screen on the front wall, a DJ table in the front corner.
  {
    const L = -1
    const bb0 = 1.2
    const bb1 = front - 0.5
    box({ kind: 'backbar', level: L, a: A1 - 0.25, b: (bb0 + bb1) / 2, ha: 0.25, hb: (bb1 - bb0) / 2, h: 1.0 })
    box({ kind: 'bar', level: L, a: A1 - 1.55, b: (bb0 + bb1) / 2, ha: 0.32, hb: (bb1 - bb0) / 2, h: 1.05 })
    for (let b = bb0 + 0.6; b < bb1 - 0.2; b += 0.8) box({ kind: 'stool', level: L, a: A1 - 2.25, b, ha: 0.17, hb: 0.17, h: 0.75 })
    box({ kind: 'banquette', level: L, a: A0 + 0.35, b: (0.6 + front - 0.3) / 2, ha: 0.35, hb: (front - 0.9) / 2, h: 0.45, face: 1, side: true })
    for (let b = 1.1; b < front - 0.7; b += 1.55) {
      box({ kind: 'table', level: L, a: A0 + 1.1, b, ha: 0.28, hb: 0.28, h: 0.5 })
      box({ kind: 'cube', level: L, a: A0 + 1.75, b, ha: 0.2, hb: 0.2, h: 0.42 })
      for (const d of [-0.32, 0.32]) seats.push({ level: L, at: [A0 + 0.42, b + d], to: [A0 + 2, b + d], zone: 'banquette' })
    }
    box({ kind: 'screen', level: L, a: (A0 + A1) / 2 - 0.6, b: 0.08, ha: 1.3, hb: 0.04, h: 2.6 })
    box({ kind: 'dj', level: L, a: A1 - 1.0, b: 0.55, ha: 0.55, hb: 0.3, h: 0.95 })
    signs.push({ key: 'bar', level: L, a: A1 - 1.0, b: (bb0 + bb1) / 2 }, { key: 'dj', level: L, a: A1 - 1.0, b: 0.9 }, { key: 'stairsUp', level: L, a: end(L), b: front - 0.3 })
  }
  // 1F: the brasserie. The host's stand inside the door, tables by the
  // glass, a banquette along the far wall, a short wine bar on the door
  // side, the stairs at the back.
  {
    const L = 0
    box({ kind: 'podium', level: L, a: 0.15, b: 1.55, ha: 0.32, hb: 0.25, h: 1.1 })
    // A row of two-tops along the front glass and a second row.
    for (const [ta, tb] of [
      [A0 + 1.6, 1.2],
      [A0 + 3.4, 1.2],
      [A0 + 1.6, 3.2],
      [A0 + 3.4, 3.2],
    ] as const) {
      if (ta > A1 - 2.2) continue
      box({ kind: 'table', level: L, a: ta, b: tb, ha: 0.38, hb: 0.38, h: 0.74 })
      for (const s of [-1, 1]) {
        box({ kind: 'chair', level: L, a: ta, b: tb + s * 0.62, ha: 0.2, hb: 0.2, h: 0.46, face: -s })
        seats.push({ level: L, at: [ta, tb + s * 0.62], to: [ta, tb], zone: 'dining' })
      }
    }
    // Banquette down the far wall, its tables in front.
    box({ kind: 'banquette', level: L, a: A0 + 0.3, b: (4.4 + front - 0.3) / 2, ha: 0.3, hb: (front - 4.7) / 2, h: 0.45, face: 1, side: true })
    for (let b = 4.9; b < front - 0.5; b += 1.25) {
      box({ kind: 'table', level: L, a: A0 + 1.05, b, ha: 0.32, hb: 0.36, h: 0.74 })
      seats.push({ level: L, at: [A0 + 0.38, b], to: [A0 + 1.05, b], zone: 'banquette' })
    }
    // The wine bar against the door-side wall.
    const wb0 = 3.0
    const wb1 = front - 0.4
    box({ kind: 'backbar', level: L, a: A1 - 0.25, b: (wb0 + wb1) / 2, ha: 0.25, hb: (wb1 - wb0) / 2, h: 1.0 })
    box({ kind: 'bar', level: L, a: A1 - 1.4, b: (wb0 + wb1) / 2, ha: 0.3, hb: (wb1 - wb0) / 2, h: 1.05 })
    box({ kind: 'stool', level: L, a: A1 - 2.05, b: wb0 + 0.6, ha: 0.17, hb: 0.17, h: 0.75 })
    box({ kind: 'stool', level: L, a: A1 - 2.05, b: wb0 + 1.4, ha: 0.17, hb: 0.17, h: 0.75 })
    signs.push({ key: 'reception', level: L, a: 0.15, b: 1.9 }, { key: 'floors', level: L, a: end(L) - 0.4, b: front - 0.5 }, { key: 'stairsDown', level: L, a: end(L), b: lanes[1][0] })
  }
  // 2F: Feria Studio. The DJ booth and the little stage across the front,
  // the dance floor, the purple-lit bar down the door side, red leather
  // sofas and cubes along the far wall.
  const dance = { a0: A0 + 1.6, a1: A1 - 2.4, b0: 1.5, b1: front - 0.4 }
  {
    const L = 1
    box({ kind: 'dj', level: L, a: (A0 + A1) / 2 - 0.4, b: 0.6, ha: 0.8, hb: 0.35, h: 1.0 })
    box({ kind: 'stage', level: L, a: A0 + 1.0, b: 0.9, ha: 0.9, hb: 0.8, h: 0.35 })
    const bb0 = 1.4
    const bb1 = front - 0.4
    box({ kind: 'backbar', level: L, a: A1 - 0.25, b: (bb0 + bb1) / 2, ha: 0.25, hb: (bb1 - bb0) / 2, h: 1.0 })
    box({ kind: 'bar', level: L, a: A1 - 1.45, b: (bb0 + bb1) / 2, ha: 0.3, hb: (bb1 - bb0) / 2, h: 1.05 })
    box({ kind: 'banquette', level: L, a: A0 + 0.3, b: (2.2 + front - 0.2) / 2, ha: 0.3, hb: (front - 2.4) / 2, h: 0.45, face: 1, side: true })
    for (let b = 2.7; b < front - 0.5; b += 1.4) {
      box({ kind: 'cube', level: L, a: A0 + 1.0, b, ha: 0.24, hb: 0.24, h: 0.42 })
      for (const d of [-0.3, 0.3]) seats.push({ level: L, at: [A0 + 0.38, b + d], to: [A0 + 2, b + d], zone: 'sofa' })
    }
    signs.push({ key: 'dj', level: L, a: (A0 + A1) / 2 - 0.4, b: 1.1 }, { key: 'stage', level: L, a: A0 + 1.0, b: 1.4 }, { key: 'bar', level: L, a: A1 - 1.0, b: (bb0 + bb1) / 2 })
  }
  // 3F: the Crystal Lounge. One long sofa down the far wall under the gold
  // vault, low tables and armchairs facing it, a small bar on the door side.
  {
    const L = 2
    box({ kind: 'banquette', level: L, a: A0 + 0.35, b: (0.5 + front - 0.2) / 2, ha: 0.35, hb: (front - 0.7) / 2, h: 0.45, face: 1, side: true })
    for (let b = 1.1; b < front - 0.6; b += 1.6) {
      box({ kind: 'low', level: L, a: A0 + 1.25, b, ha: 0.35, hb: 0.5, h: 0.42 })
      box({ kind: 'chair', level: L, a: A0 + 2.15, b, ha: 0.3, hb: 0.3, h: 0.45, face: -1, side: true })
      for (const d of [-0.35, 0.35]) seats.push({ level: L, at: [A0 + 0.45, b + d], to: [A0 + 2, b + d], zone: 'sofa' })
      seats.push({ level: L, at: [A0 + 2.15, b], to: [A0 + 0.5, b], zone: 'armchair' })
    }
    const bb0 = 2.4
    const bb1 = front - 0.4
    box({ kind: 'backbar', level: L, a: A1 - 0.25, b: (bb0 + bb1) / 2, ha: 0.25, hb: (bb1 - bb0) / 2, h: 1.0 })
    box({ kind: 'bar', level: L, a: A1 - 1.4, b: (bb0 + bb1) / 2, ha: 0.3, hb: (bb1 - bb0) / 2, h: 1.05 })
    signs.push({ key: 'vip', level: L, a: A0 + 1.3, b: 1.6 }, { key: 'bar', level: L, a: A1 - 1.0, b: (bb0 + bb1) / 2 })
  }
  // 4F: the roof. The terrace across the front with the white statues
  // and candlelit high tables, the black glass bar across the room behind
  // it, the stairs up at the back.
  const terrace = Math.min(4.6, D - 4.6)
  {
    const L = 3
    const statueAt = [A0 + 0.45, A0 + W * 0.36, A0 + W * 0.64, A1 - 0.45]
    statueAt.forEach((a, i) => box({ kind: 'statue', level: L, a, b: 0.45, ha: 0.3, hb: 0.3, h: 2.2, n: i }))
    box({ kind: 'planter', level: L, a: (A0 + A1) / 2, b: 0.25, ha: W / 2 - 0.2, hb: 0.2, h: 0.5 })
    for (const [ha, hb] of [
      [A0 + 1.5, 2.2],
      [A1 - 1.7, 2.4],
    ] as const)
      box({ kind: 'high', level: L, a: ha, b: hb, ha: 0.32, hb: 0.32, h: 1.05 })
    // The bar runs across, open at the far end so the stairs' landing
    // (fa0 side on this floor) leads out to the terrace.
    const ba0 = A0 + 1.6
    const ba1 = A1 - 0.3
    box({ kind: 'bar', level: L, a: (ba0 + ba1) / 2, b: terrace + 0.4, ha: (ba1 - ba0) / 2, hb: 0.3, h: 1.08 })
    for (let a = ba0 + 0.4; a < ba1 - 0.2; a += 0.75) box({ kind: 'stool', level: L, a, b: terrace - 0.25, ha: 0.17, hb: 0.17, h: 0.75 })
    box({ kind: 'backbar', level: L, a: (ba0 + ba1) / 2, b: front - 0.25, ha: (ba1 - ba0) / 2 - 0.2, hb: 0.2, h: 1.0 })
    signs.push({ key: 'terrace', level: L, a: (A0 + A1) / 2, b: 1.5 }, { key: 'bar', level: L, a: (ba0 + ba1) / 2, b: terrace + 0.2 })
  }
  for (let L = LOW; L <= HIGH; L++) signs.push({ key: 'toilet', level: L, a: end(L) === fa1 ? A1 - 0.5 : A0 + 0.5, b: front - 0.6 })
  signs.push({ key: 'exit', level: 0, a: 0, b: 0.6 }, { key: 'dress', level: 0, a: 0.9, b: -0.8 })
  return {
    room,
    door,
    ramp: { b0: -0.7, b1: 1.0, w: door.a1 - door.a0 },
    boxes,
    seats,
    signs,
    stairs: { lanes, fa0, fa1, flights },
    dance,
    terrace,
  }
}

/** Seats that people sit on (stay walkable); the rest are solid. */
const SEAT: Kind[] = ['banquette', 'sofa', 'chair', 'cube']

/** The walkable layout, in map meters. */
export function feriaLayout(p: InteriorPlace): InteriorLayout {
  const plan = feriaPlan(p)
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const z = p.z
  const { room, ramp, stairs } = plan
  const rect = (a0: number, b0: number, a1: number, b1: number) => [toMap(p, a0, b0), toMap(p, a1, b0), toMap(p, a1, b1), toMap(p, a0, b1)].flat()
  const floors: InteriorLayout['floors'] = []
  for (let L = LOW; L <= HIGH; L++) floors.push({ kind: 'concourse', z: z + levelY(L), p: rect(room.a0 + 0.05, room.b0 + 0.05, room.a1 - 0.05, room.b1 - 0.05) })
  const [ax, ay] = toMap(p, 0, ramp.b0)
  const [bx, by] = toMap(p, 0, ramp.b1)
  const ramps: StationRamp[] = [{ kind: 'stairs', exit: 1, ax, ay, bx, by, w: ramp.w, za: z, zb: z }]
  for (const f of stairs.flights) {
    const [b0, b1] = stairs.lanes[f.lane]
    const bm = (b0 + b1) / 2
    const [fx, fy] = toMap(p, f.foot, bm)
    const [hx, hy] = toMap(p, f.head, bm)
    ramps.push({ kind: 'stairs', ax: fx, ay: fy, bx: hx, by: hy, w: b1 - b0 - 0.1, za: z + levelY(f.from), zb: z + levelY(f.from + 1) })
  }
  const block = (s: { a: number; b: number; ha: number; hb: number }, zz: number) => {
    const [x, y] = toMap(p, s.a, s.b)
    return { x, y, ax: ux, ay: uy, hl: s.ha, hd: s.hb, z: zz }
  }
  const blocks = plan.boxes
    .filter((s) => !SEAT.includes(s.kind))
    .map((s) => block({ ...s, ha: s.ha + (s.kind === 'stool' ? 0.04 : 0), hb: s.hb + (s.kind === 'stool' ? 0.04 : 0) }, z + levelY(s.level)))
    .concat(
      // Sofas against a wall: only the back is solid.
      plan.boxes
        .filter((s) => s.kind === 'banquette')
        .map((s) => block({ a: s.a - (s.face ?? 1) * (s.ha - 0.08), b: s.b, ha: 0.08, hb: s.hb }, z + levelY(s.level))),
    )
  // The 4F terrace's parapet: a low wall you can't walk off.
  blocks.push(block({ a: (room.a0 + room.a1) / 2, b: room.b0 + 0.08, ha: (room.a1 - room.a0) / 2, hb: 0.08 }, z + levelY(HIGH)))
  const S = FERIA.signs
  return {
    z,
    floors,
    ramps,
    blocks,
    signs: plan.signs.map((s) => {
      const [x, y] = toMap(p, s.a, s.b)
      const t = S[s.key]
      return { x, y, z: z + levelY(s.level), r: 0, t: t.t, en: t.en, c: '#3f7a3a', k: 'info' as const, n: t.n }
    }),
  }
}

function tokyo(date: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? ''
  return { wd: get('weekday'), m: Number(get('hour')) * 60 + Number(get('minute')) }
}

/** What's on: shut 5:00 to 18:00; the brasserie from 18:00 (the bars
 *  upstairs getting going); from 21:00 the lounges and the club. */
export type FeriaTime = 'closed' | 'dinner' | 'club'

export function feriaTime(date: Date): FeriaTime {
  const { m } = tokyo(date)
  if (m >= 21 * 60 || m < 5 * 60) return 'club'
  if (m >= 18 * 60) return 'dinner'
  return 'closed'
}

/** How full the club floors are, 0 to 1: filling from 21:00, peak 1:00 to
 *  3:00, emptying toward 5:00; Friday and Saturday nights packed, other
 *  nights about half. Stepped, so the cast only changes now and then. */
export function feriaCrowd(date: Date): number {
  const { wd, m } = tokyo(date)
  if (feriaTime(date) !== 'club') return 0
  const t = m < 5 * 60 ? m + 24 * 60 : m // minutes since midnight, past 24:00
  let c = 0
  if (t < 25 * 60) c = 0.25 + (0.75 * (t - 21 * 60)) / (4 * 60)
  else if (t < 27 * 60) c = 1
  else c = 1 - (0.8 * (t - 27 * 60)) / (2 * 60)
  // The night belongs to the day it started: Friday and Saturday nights.
  const night = m < 5 * 60 ? { Sat: 'Fri', Sun: 'Sat' }[wd] : wd
  const weekend = night === 'Fri' || night === 'Sat'
  return Math.round(Math.max(0.1, Math.min(1, c)) * (weekend ? 1 : 0.55) * 4) / 4
}
