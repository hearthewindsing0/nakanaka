// 権八 西麻布 (Gonpachi Nishi-Azabu), 1-13-11 Nishi-Azabu, the big wooden
// izakaya at the Nishi-Azabu crossing (2001-), from photos (Time Out,
// Japan Travel, byFood) and the many Kill Bill comparisons: a hall two
// storeys high in dark timber with white plaster between the posts, a
// stone floor, rows of wooden tables, an open kitchen across the back
// with the charcoal grill (炉端) and a counter in front of it, sunken
// horigotatsu tables raised along one side, a soba-making corner by the
// door, and a balcony round three sides on the second floor with more
// tables looking down over the hall, all under big paper lanterns. Sushi
// Gonpachi is on the third floor (not in the game).
//
// Fitted to the building's outline: `a` along the front, `b` in.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace } from '../interior'
import data from './gonpachi.json'
import { castFrom, findHost, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Seat, type Spot } from './kit'
import type { Figure } from '../interiors/people'

export const GONPACHI = data

/** The balcony floor's height over the hall, and the walls' height. */
export const UP = 3.4
export const HALL_H = 7.2

/** OSM node 1655440324 (35.6601984, 139.7235744) in Roppongi's frame. */
const WHERE = { poi: /^権八/, pin: { roppongi: [238.2, 840.0] as [number, number] }, r: 14 }

export function gonpachiFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'gonpachi', mainStreet: true, at: 0.5, maxHalf: 9, maxDepth: 22, minLen: 8 }) : null
}

export const gonpachiDoor = (map: GameMap | null, tiles: MapTile[]) => gonpachiFront(map, tiles)?.door ?? null

export interface GonpachiPlan extends Plan {
  /** The balcony's depth and the stairs' side (+1: +a wall). */
  deck: number
  side: number
  kitchen: { b0: number; counter: number }
  zashiki: { a0: number; a1: number; b0: number; b1: number }
  soba: { a: number; b: number }
}

export function gonpachiPlan(p: InteriorPlace): GonpachiPlan {
  const r = p.room ?? { a0: -6, a1: 6, depth: 18 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const W = room.a1 - room.a0
  const door = { a0: -0.9, a1: 0.9 }
  const deck = Math.min(2.2, W / 5)
  // Stairs up on the wider side of the door, against that wall.
  const side = room.a1 > -room.a0 ? 1 : -1
  const wallA = side > 0 ? room.a1 : room.a0
  const inSide = (d: number) => wallA - side * d
  const other = (d: number) => (side > 0 ? room.a0 : room.a1) + side * d
  const boxes: Box[] = []
  const seats: Seat[] = []
  const signs: Plan['signs'] = []
  // The kitchen across the back: the grill and prep behind a long counter
  // with stools in front.
  const kb0 = D - 2.8
  const counter = kb0 + 0.35
  boxes.push({ kind: 'kitchen', a: (room.a0 + room.a1) / 2, b: D - 0.45, ha: W / 2 - 0.2, hb: 0.4, h: 0.95 })
  boxes.push({ kind: 'grill', a: (room.a0 + room.a1) / 2, b: D - 0.45, ha: Math.min(2.2, W / 4), hb: 0.35, h: 1.0 })
  boxes.push({ kind: 'counter', a: (room.a0 + room.a1) / 2, b: counter, ha: W / 2 - 1.4, hb: 0.3, h: 1.0 })
  for (let a = room.a0 + 1.9; a <= room.a1 - 1.9; a += 0.7) {
    boxes.push({ kind: 'stool', a, b: counter - 0.65, ha: 0.17, hb: 0.17, h: 0.62, solid: false })
    seats.push({ at: [a, counter - 0.62], to: [a, counter], where: 'counter', g: `c${a.toFixed(1)}` })
  }
  signs.push({ key: 'kitchen', a: (room.a0 + room.a1) / 2, b: counter - 0.2 })
  // The raised horigotatsu along the far wall: a platform with low
  // tables over a pit (people sit with their legs down).
  const zA0 = other(0)
  const zA1 = other(2.3)
  const zb0 = 3.2
  const zb1 = kb0 - 1.6
  const zashiki = { a0: Math.min(zA0, zA1), a1: Math.max(zA0, zA1), b0: zb0, b1: zb1 }
  if (zb1 - zb0 > 2.5) {
    boxes.push({ kind: 'tatami', a: (zashiki.a0 + zashiki.a1) / 2, b: (zb0 + zb1) / 2, ha: 1.15, hb: (zb1 - zb0) / 2, h: 0.42, solid: false })
    for (let b = zb0 + 1.1; b + 0.9 < zb1; b += 2.2) {
      const ta = other(1.0)
      boxes.push({ kind: 'lowtable', a: ta, b, ha: 0.45, hb: 0.65, h: 0.75 })
      for (const s of [-1, 1]) for (const k of [-0.3, 0.3]) seats.push({ at: [ta + s * 0.75, b + k], to: [ta, b + k], where: 'zashiki', g: `z${b.toFixed(1)}` })
    }
    signs.push({ key: 'zashiki', a: other(1.1), b: zb0 + 0.2 })
  }
  // The hall's tables in rows: 1.5 m by 0.8 m, four stools each.
  const hall = side > 0 ? { a0: zashiki.a1 + 1.0, a1: inSide(1.9) } : { a0: inSide(1.9), a1: zashiki.a0 - 1.0 }
  let row = 0
  for (let b = 4.4; b + 1.2 < kb0 - 1.1; b += 2.4, row++) {
    for (let a = hall.a0 + 0.9 + (row % 2) * 0.3; a + 0.8 < hall.a1; a += 2.3) {
      boxes.push({ kind: 'table', a, b, ha: 0.75, hb: 0.4, h: 0.72 })
      for (const s of [-1, 1])
        for (const k of [-0.38, 0.38]) {
          boxes.push({ kind: 'stool', a: a + k, b: b + s * 0.72, ha: 0.16, hb: 0.16, h: 0.45, solid: false })
          seats.push({ at: [a + k, b + s * 0.7], to: [a + k, b], where: 'hall', g: `h${a.toFixed(1)}:${b.toFixed(1)}` })
        }
    }
  }
  // The soba corner by the door, behind glass: the board and the roller.
  const soba = { a: side > 0 ? room.a0 + 1.2 : room.a1 - 1.2, b: 1.4 }
  boxes.push({ kind: 'soba', a: soba.a, b: soba.b, ha: 0.9, hb: 0.6, h: 0.85 })
  signs.push({ key: 'soba', a: soba.a, b: soba.b + 0.9 })
  // The host's stand inside the door.
  boxes.push({ kind: 'host', a: side * 1.5, b: 1.3, ha: 0.35, hb: 0.25, h: 1.05 })
  signs.push({ key: 'welcome', a: 0, b: 1.4 })
  signs.push({ key: 'menu', a: (hall.a0 + hall.a1) / 2, b: 3.4 })
  // The stairs up the wall on the stairs side, landing on the balcony.
  const run = UP * 1.45
  const sb0 = 2.0
  const sb1 = sb0 + run
  const stairs: Plan['stairs'] = [{ a: inSide(0.6), b0: sb0, b1: sb1, w: 1.1, y0: 0, y1: UP }]
  boxes.push({ kind: 'stairrail', a: inSide(1.2), b: (sb0 + sb1) / 2, ha: 0.04, hb: run / 2, h: 0.9 })
  signs.push({ key: 'upstairs', a: inSide(0.6), b: sb0 - 0.2 })
  signs.push({ key: 'toilet', a: inSide(0.7), b: sb1 + 1.2 })
  // The balcony: along both sides and across the back, over the kitchen.
  const floors: Plan['floors'] = [{ ...room, b0: 0.05, y: 0 }]
  const sideDeck = (s: number) => ({ a0: s > 0 ? room.a1 - deck : room.a0, a1: s > 0 ? room.a1 : room.a0 + deck })
  floors.push({ ...sideDeck(side), b0: sb1, b1: D, y: UP })
  floors.push({ ...sideDeck(-side), b0: 2.2, b1: D, y: UP })
  floors.push({ a0: room.a0, a1: room.a1, b0: D - deck, b1: D, y: UP })
  // Its railing (solid, so you don't walk off), and its tables.
  const railA = (s: number) => (s > 0 ? room.a1 - deck : room.a0 + deck)
  boxes.push({ kind: 'rail', a: railA(side), b: (sb1 + D - deck) / 2, ha: 0.05, hb: (D - deck - sb1) / 2, h: 1.0, y: UP })
  boxes.push({ kind: 'rail', a: railA(-side), b: (2.2 + D - deck) / 2, ha: 0.05, hb: (D - deck - 2.2) / 2, h: 1.0, y: UP })
  boxes.push({ kind: 'rail', a: (railA(1) + railA(-1)) / 2, b: D - deck, ha: (railA(1) - railA(-1)) / 2, hb: 0.05, h: 1.0, y: UP })
  boxes.push({ kind: 'rail', a: railA(-side), b: 2.2, ha: deck / 2, hb: 0.05, h: 1.0, y: UP })
  for (const s of [-1, 1]) {
    const from = s === side ? sb1 + 1.0 : 3.4
    for (let b = from; b + 0.6 < D - deck - 0.4; b += 2.0) {
      const a = s > 0 ? room.a1 - deck / 2 : room.a0 + deck / 2
      boxes.push({ kind: 'table', a, b, ha: 0.4, hb: 0.5, h: 0.72, y: UP })
      for (const k of [-0.7, 0.7]) seats.push({ at: [a, b + k], to: [a, b], y: UP, where: 'balcony', g: `b${a.toFixed(1)}:${b.toFixed(1)}` })
    }
  }
  signs.push({ key: 'sushi', a: (room.a0 + room.a1) / 2, b: D - deck / 2, y: UP })
  return { room, floors, stairs, boxes, signs, seats, door, deck, side, kitchen: { b0: kb0, counter }, zashiki, soba }
}

export function gonpachiLayout(p: InteriorPlace) {
  return layoutOf(p, gonpachiPlan(p), data.signs, '#8a5a2b')
}

/** Lunch, the afternoon lull, dinner, late, closed (3:30 to 11:30). */
export type GonpachiTime = 'closed' | 'lunch' | 'quiet' | 'dinner' | 'late'

export function gonpachiTime(date: Date): GonpachiTime {
  const { m } = tokyoTime(date)
  if (m >= 210 && m < 690) return 'closed'
  if (m >= 690 && m < 870) return 'lunch'
  if (m >= 870 && m < 1050) return 'quiet'
  if (m >= 1050 || m < 30) return 'dinner'
  return 'late'
}

/** The staff in black happi coats and the cooks in white; the hall fills
 *  with groups (tourists and locals) at dinner. Seats are filled in a
 *  seeded order, a group to a table. */
export function gonpachiCast(it: Interior, now: Date): Figure[] {
  const plan = gonpachiPlan(it.place)
  const when = gonpachiTime(now)
  const { room, kitchen, side } = plan
  const D = room.b1
  const happi = uniform('#16171b', '#16171b')
  const whites = uniform('#f2f0ea', '#2a2a2a')
  const mid = (room.a0 + room.a1) / 2
  const spots: Spot[] = []
  // Cooks at the grill even before opening (prep).
  spots.push({ key: 'cook-grill', at: [mid, D - 1.3], to: [mid, kitchen.counter], role: 'gonpachiStaff', female: false, look: whites, job: 'a cook at the charcoal grill at Gonpachi Nishi-Azabu, grilling yakitori' })
  spots.push({ key: 'soba-maker', at: [plan.soba.a, plan.soba.b + 0.85], to: [plan.soba.a, plan.soba.b], role: 'gonpachiStaff', female: false, look: whites, job: 'the soba maker at Gonpachi Nishi-Azabu, rolling and cutting buckwheat noodles by hand in the corner by the door' })
  if (when === 'closed') return castFrom(it, spots)
  spots.push({ key: 'host', at: [side * 1.5, 0.75], to: [0, 0], role: 'gonpachiStaff', female: true, look: happi, job: 'the host at the door of Gonpachi Nishi-Azabu, greeting and seating guests' })
  spots.push({ key: 'cook-2', at: [mid - 2.2, D - 1.3], to: [mid - 2.2, kitchen.counter], role: 'gonpachiStaff', female: false, look: whites })
  spots.push({ key: 'waiter-1', at: [mid + 1.2, kitchen.b0 - 0.8], to: [mid, 3], role: 'gonpachiStaff', female: false, look: happi })
  const busy = when === 'dinner' ? 1 : when === 'lunch' || when === 'late' ? 0.55 : 0.25
  if (busy > 0.5) spots.push({ key: 'waiter-2', at: [mid - 1.6, 3.2], to: [mid - 1.6, 5], role: 'gonpachiStaff', female: true, look: happi })
  // Groups at tables: fill a share of each kind of seat.
  const bySpot = new Map<string, typeof plan.seats>()
  for (const s of plan.seats) bySpot.set(s.g ?? s.where, [...(bySpot.get(s.g ?? s.where) ?? []), s])
  let g = 0
  for (const [k, seats] of bySpot) {
    g++
    const h = Math.abs(Math.sin(g * 12.9898 + 4.1) * 43758.5) % 1
    if (h > busy) continue
    const n = k.startsWith('c') ? 1 : Math.min(seats.length, 2 + Math.floor(h * 10) % 3)
    seats.slice(0, n).forEach((s, i) => spots.push({ key: `g${g}-${i}`, at: s.at, to: s.to, y: s.y, role: 'gonpachiGuest', female: (g + i) % 2 === 0, group: `t${g}`, sit: true }))
  }
  return castFrom(it, spots)
}
