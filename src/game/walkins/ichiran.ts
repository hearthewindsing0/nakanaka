// 一蘭 六本木店 (Ichiran Roppongi), 2F of 4-11-11 Roppongi on
// Gaien-Higashi-dori, a minute from exit 7 (open 24 hours; closed March
// 2022, so here as it was in the mid-2010s). Every Ichiran is laid out
// the same way, from the chain's photos and guides: up the stairs to a
// ticket machine (券売機) and the lit board of free seats (空席案内), then
// the 味集中カウンター: long rows of one-person booths with wooden
// dividers, each facing a bamboo blind with the kitchen lane behind it,
// a water tap and a call button in each booth, and a narrow aisle behind
// the stools. 30 counter seats, no tables.
//
// Fitted to the building's outline: `a` along the front, `b` in; the shop
// floor is UP over the street, the ground floor is only the stairs.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace } from '../interior'
import data from './ichiran.json'
import { castFrom, findHost, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Seat, type Spot } from './kit'
import type { Figure } from '../interiors/people'

export const ICHIRAN = data

export const UP = 3.2
export const ROOM_H = 2.6

/** Block 4-11 (GSI), on the east side of Gaien-Higashi-dori: the
 *  building with Matsuya on the ground floor. Roppongi map meters. */
const WHERE = { pin: { roppongi: [1086.0, 825.5] as [number, number] }, r: 8 }

export function ichiranFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'ichiran', mainStreet: true, at: 0.85, maxHalf: 6, maxDepth: 20, minLen: 5 }) : null
}

export const ichiranDoor = (map: GameMap | null, tiles: MapTile[]) => ichiranFront(map, tiles)?.door ?? null

export interface IchiranPlan extends Plan {
  /** The stairwell's side (+1: +a) and its far end. */
  side: number
  well: { a0: number; a1: number; b1: number }
  /** The kitchen lane down the middle. */
  lane: { a0: number; a1: number; b0: number; b1: number }
  booths: { a: number; b: number; face: number }[]
  machine: { a: number; b: number }
}

export function ichiranPlan(p: InteriorPlace): IchiranPlan {
  const r = p.room ?? { a0: -3.5, a1: 3.5, depth: 18 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const door = { a0: -0.55, a1: 0.55 }
  // The stairs go up along the wall nearest the door.
  const side = room.a1 + room.a0 < 0 ? 1 : -1
  const wallA = side > 0 ? room.a1 : room.a0
  const sw = 1.1
  const well = { a0: Math.min(wallA, wallA - side * sw), a1: Math.max(wallA, wallA - side * sw), b1: 0.6 + UP * 1.6 }
  const stairA = wallA - (side * sw) / 2
  const boxes: Box[] = []
  const seats: Seat[] = []
  const signs: Plan['signs'] = []
  // Ground floor: a narrow hall from the door to the stairs' foot.
  const floors: Plan['floors'] = [
    { a0: Math.min(door.a0, well.a0), a1: Math.max(door.a1, well.a1), b0: 0.05, b1: 0.8, y: 0 },
    // Upstairs: everything but the stairwell.
    { a0: side > 0 ? room.a0 : well.a1, a1: side > 0 ? well.a0 : room.a1, b0: 0.05, b1: D, y: UP },
    { a0: well.a0, a1: well.a1, b0: well.b1, b1: D, y: UP },
  ]
  const stairs: Plan['stairs'] = [{ a: stairA, b0: 0.6, b1: well.b1, w: sw - 0.1, y0: 0, y1: UP }]
  // The stairwell's railing upstairs.
  boxes.push({ kind: 'rail', a: wallA - side * (sw + 0.05), b: well.b1 / 2 + 0.3, ha: 0.05, hb: well.b1 / 2 - 0.3, h: 1.0, y: UP })
  // At the top: the ticket machine and the seat board on the far wall of
  // the landing, a bench to wait on along the front wall.
  const otherA = side > 0 ? room.a0 : room.a1
  const machine = { a: otherA + side * 0.45, b: 1.6 }
  boxes.push({ kind: 'machine', a: machine.a, b: machine.b, ha: 0.3, hb: 0.45, h: 1.75, y: UP, face: side })
  boxes.push({ kind: 'board', a: otherA + side * 0.12, b: 3.0, ha: 0.08, hb: 0.6, h: 1.9, y: UP, face: side })
  boxes.push({ kind: 'bench', a: (well.a0 + well.a1) / 2 - side * 1.6, b: 0.4, ha: 0.9, hb: 0.22, h: 0.45, y: UP, solid: false })
  signs.push({ key: 'machine', a: machine.a + side * 0.6, b: machine.b, y: UP })
  signs.push({ key: 'board', a: otherA + side * 0.8, b: 3.0, y: UP })
  // The booths: the kitchen lane down the middle behind blinds, a row of
  // booths facing it from either side, an aisle along each wall.
  const W = room.a1 - room.a0
  const mid = (room.a0 + room.a1) / 2
  const laneW = Math.max(1.3, Math.min(1.8, W - 5.0))
  const b0 = 4.2
  const b1 = D - 1.4
  const lane = { a0: mid - laneW / 2, a1: mid + laneW / 2, b0, b1 }
  boxes.push({ kind: 'lane', a: mid, b: (b0 + b1) / 2, ha: laneW / 2, hb: (b1 - b0) / 2, h: 0.85, y: UP })
  const booths: IchiranPlan['booths'] = []
  for (const f of [-1, 1]) {
    // f: which side of the lane (-1: lower a); the counter is against the
    // lane, the stool outside it.
    const ca = f < 0 ? lane.a0 - 0.28 : lane.a1 + 0.28
    boxes.push({ kind: 'counter', a: ca, b: (b0 + b1) / 2, ha: 0.28, hb: (b1 - b0) / 2, h: 0.88, y: UP, face: f })
    for (let b = b0 + 0.4; b < b1 - 0.3; b += 0.78) {
      const sa = ca + f * 0.62
      booths.push({ a: sa, b, face: -f })
      boxes.push({ kind: 'stool', a: sa, b, ha: 0.17, hb: 0.17, h: 0.62, y: UP, solid: false })
      boxes.push({ kind: 'divider', a: ca + f * 0.2, b: b + 0.39, ha: 0.45, hb: 0.02, h: 0.55, y: UP + 0.88, solid: false })
      seats.push({ at: [sa, b], to: [ca, b], y: UP, where: 'booth', g: `${f}:${b.toFixed(1)}` })
    }
  }
  signs.push({ key: 'counter', a: mid, b: b0 - 0.3, y: UP })
  signs.push({ key: 'sheet', a: mid - 1.4, b: b0 + 2.5, y: UP })
  signs.push({ key: 'kaedama', a: mid + 1.4, b: b0 + 5, y: UP })
  signs.push({ key: 'water', a: mid - 1.4, b: b0 + 7.5, y: UP })
  signs.push({ key: 'toilet', a: mid, b: D - 0.6, y: UP })
  // Restroom door at the back; the kitchen's end.
  boxes.push({ kind: 'wc', a: mid + (laneW / 2 + 1.1) * side, b: D - 0.5, ha: 0.6, hb: 0.45, h: ROOM_H, y: UP })
  return { room, floors, stairs, boxes, signs, seats, door, side, well, lane, booths, machine }
}

export function ichiranLayout(p: InteriorPlace) {
  return layoutOf(p, ichiranPlan(p), data.signs, '#b8121b')
}

/** Busy at lunch, dinner and after the bars (it never closes). */
export type IchiranTime = 'lunch' | 'dinner' | 'late' | 'quiet'

export function ichiranTime(date: Date): IchiranTime {
  const { m } = tokyoTime(date)
  if (m >= 690 && m < 840) return 'lunch'
  if (m >= 1080 && m < 1320) return 'dinner'
  if (m >= 1320 || m < 240) return 'late'
  return 'quiet'
}

/** The staff in the kitchen lane (red shirts, black aprons) and at the
 *  landing; customers alone in booths, and a queue at the machine. */
export function ichiranCast(it: Interior, now: Date): Figure[] {
  const plan = ichiranPlan(it.place)
  const when = ichiranTime(now)
  const red = uniform('#a3141c', '#16161a')
  const { lane, room } = plan
  const mid = (lane.a0 + lane.a1) / 2
  const spots: Spot[] = []
  // Kitchen lane: you see them below the blinds; they stand inside the
  // lane box, so they're placed at its ends where the floor is open.
  spots.push({ key: 'kitchen-front', at: [mid, lane.b0 - 0.45], to: [mid, lane.b0 + 1], y: UP, role: 'ichiranStaff', female: false, look: red, job: 'staff at Ichiran Roppongi, at the end of the kitchen lane by the entrance, greeting customers and taking order sheets' })
  spots.push({ key: 'kitchen-back', at: [mid, lane.b1 + 0.45], to: [mid, lane.b1 - 1], y: UP, role: 'ichiranStaff', female: true, look: red })
  const share = when === 'quiet' ? 0.25 : when === 'lunch' ? 0.85 : when === 'dinner' ? 0.75 : 0.6
  plan.seats.forEach((s, i) => {
    const h = Math.abs(Math.sin(i * 7.31 + 2.2) * 43758.5) % 1
    if (h < share) spots.push({ key: `booth-${i}`, at: s.at, to: s.to, y: UP, role: 'ichiranGuest', female: i % 3 === 0, sit: true })
  })
  if (when !== 'quiet') {
    const side = plan.side
    const qa = (room.a0 + room.a1) / 2 - side * 0.3
    for (let k = 0; k < (when === 'lunch' ? 3 : 2); k++) spots.push({ key: `queue-${k}`, at: [qa - side * k * 0.6, 1.0 + k * 0.15], to: [plan.machine.a, plan.machine.b], y: UP, role: 'ichiranGuest', female: k === 1 })
  }
  return castFrom(it, spots)
}
