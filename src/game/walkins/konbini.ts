// セブン-イレブン 六本木5丁目店, 5-2-1 Roppongi, the 7-Eleven on the
// corner by Roppongi Crossing (OSM node 3752301026). Laid out the way
// nearly every 7-Eleven in Japan is: the glass front with the magazine
// rack along it and the ATM and copier by the door; the register counter
// on one side of the door with the hot snack case, the steamer, the oden
// pot and the coffee machine; aisles of gondola shelves; the chilled
// open case of onigiri, bento and sandwiches down one wall; walk-in
// fridges of drinks and beer across the back; the ice cream chest; the
// bins by the door.
//
// Fitted to the building's outline: `a` along the front, `b` in.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace } from '../interior'
import data from './konbini.json'
import { castFrom, findHost, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Spot } from './kit'
import type { Figure } from '../interiors/people'

export const KONBINI = data
export const KONBINI_H = 2.7

const WHERE = { poi: /^セブン-イレブン 六本木5丁目/, pin: { roppongi: [1139.4, 1087.2] as [number, number] }, r: 10 }

export function konbiniFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'konbini', at: 'pin', maxHalf: 6.5, maxDepth: 13, minLen: 6, mainStreet: true }) : null
}

export const konbiniDoor = (map: GameMap | null, tiles: MapTile[]) => konbiniFront(map, tiles)?.door ?? null

export interface KonbiniPlan extends Plan {
  /** Register side (+1: +a). */
  side: number
  register: { a: number; b: number; ha: number }
  aisles: number[]
}

export function konbiniPlan(p: InteriorPlace): KonbiniPlan {
  const r = p.room ?? { a0: -5, a1: 5, depth: 11 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: Math.min(r.depth, 13) }
  const D = room.b1
  const W = room.a1 - room.a0
  const door = { a0: -0.9, a1: 0.9 }
  // Register on the side with more room; the chilled case down the other
  // wall; fridges across the back.
  const side = room.a1 > -room.a0 ? 1 : -1
  const wallR = side > 0 ? room.a1 : room.a0
  const wallC = side > 0 ? room.a0 : room.a1
  const boxes: Box[] = []
  const signs: Plan['signs'] = []
  // The register: a counter parallel to the side wall, 2.6 m behind the
  // front, the hot case and steamer on its front end, coffee machine
  // beside, the back shelf (cigarettes) on the wall.
  const regA = wallR - side * 1.5
  const regB0 = 1.6
  const regB1 = Math.min(regB0 + 3.6, D - 3.2)
  const register = { a: regA, b: (regB0 + regB1) / 2, ha: 0.33 }
  boxes.push({ kind: 'register', a: regA, b: register.b, ha: 0.33, hb: (regB1 - regB0) / 2, h: 0.95, face: -side })
  boxes.push({ kind: 'backshelf', a: wallR - side * 0.25, b: register.b, ha: 0.22, hb: (regB1 - regB0) / 2, h: 2.0 })
  boxes.push({ kind: 'hotcase', a: regA, b: regB0 + 0.45, ha: 0.32, hb: 0.42, h: 0.5, y: 0.95, solid: false })
  boxes.push({ kind: 'coffee', a: regA - side * 0.05, b: regB0 - 0.45, ha: 0.3, hb: 0.3, h: 1.2 })
  signs.push({ key: 'register', a: regA - side * 0.9, b: register.b })
  signs.push({ key: 'hot', a: regA - side * 0.9, b: regB0 + 0.4 })
  signs.push({ key: 'coffee', a: regA - side * 0.9, b: regB0 - 0.6 })
  // Along the window on the chilled side: magazines; by the door on the
  // register side: the ATM and the copier.
  const magA0 = Math.min(wallC + side * 0.4, -side * 1.4)
  const magA1 = Math.max(wallC + side * 0.4, -side * 1.4)
  boxes.push({ kind: 'magazine', a: (magA0 + magA1) / 2, b: 0.35, ha: (magA1 - magA0) / 2, hb: 0.22, h: 1.05 })
  signs.push({ key: 'magazines', a: (magA0 + magA1) / 2, b: 0.9 })
  boxes.push({ kind: 'trash', a: -side * 1.3, b: -0.5, ha: 0.45, hb: 0.25, h: 0.95, solid: false })
  // ATM and copier: against the side wall, in front of the register.
  boxes.push({ kind: 'atm', a: wallR - side * 0.35, b: 0.6, ha: 0.35, hb: 0.35, h: 1.5, face: -side })
  if (Math.abs(wallR - regA) > 1.2) boxes.push({ kind: 'copier', a: side * 1.6, b: 0.55, ha: 0.4, hb: 0.35, h: 1.15 })
  signs.push({ key: 'atm', a: wallR - side * 0.9, b: 0.7 })
  // Chilled open case down the other wall.
  const caseB0 = 1.8
  const caseB1 = D - 2.0
  boxes.push({ kind: 'chilled', a: wallC + side * 0.45, b: (caseB0 + caseB1) / 2, ha: 0.45, hb: (caseB1 - caseB0) / 2, h: 1.9, face: side })
  signs.push({ key: 'onigiri', a: wallC + side * 1.2, b: caseB0 + 1.2 })
  signs.push({ key: 'sweets', a: wallC + side * 1.2, b: caseB1 - 0.8 })
  // Drink fridges across the back.
  boxes.push({ kind: 'fridge', a: (room.a0 + room.a1) / 2, b: D - 0.45, ha: W / 2 - 0.1, hb: 0.45, h: 2.1, face: -1 })
  signs.push({ key: 'drinks', a: (room.a0 + room.a1) / 2, b: D - 1.3 })
  // Gondola shelves between the case and the register, aisles between.
  const g0 = wallC + side * 1.95
  const g1 = regA - side * 1.35
  const aisles: number[] = []
  const lo = Math.min(g0, g1)
  const hi = Math.max(g0, g1)
  const n = Math.max(1, Math.floor((hi - lo + 1.0) / 2.0))
  const pitch = (hi - lo) / n
  for (let k = 0; k <= n; k++) aisles.push(lo + k * pitch)
  for (let k = 0; k < n; k++) {
    const a = lo + (k + 0.5) * pitch
    boxes.push({ kind: 'gondola', a, b: (2.6 + D - 2.1) / 2, ha: 0.42, hb: (D - 2.1 - 2.6) / 2, h: 1.5, v: k })
  }
  // The ice cream chest at the front of the shelves.
  boxes.push({ kind: 'freezer', a: (lo + hi) / 2, b: 1.85, ha: Math.min(0.8, (hi - lo) / 2), hb: 0.35, h: 0.85 })
  signs.push({ key: 'copy', a: side * 1.6, b: 1.3 })
  signs.push({ key: 'trash', a: -side * 1.3, b: 0.3 })
  return {
    room,
    floors: [{ ...room, b0: 0.05, y: 0 }],
    stairs: [],
    boxes,
    signs,
    seats: [],
    door,
    side,
    register,
    aisles,
  }
}

export function konbiniLayout(p: InteriorPlace) {
  return layoutOf(p, konbiniPlan(p), data.signs, '#f58220')
}

/** Morning rush, lunch, evening, night (the drinkers), quiet. */
export type KonbiniTime = 'morning' | 'lunch' | 'evening' | 'night' | 'quiet'

export function konbiniTime(date: Date): KonbiniTime {
  const { m } = tokyoTime(date)
  if (m >= 450 && m < 570) return 'morning'
  if (m >= 690 && m < 810) return 'lunch'
  if (m >= 1080 && m < 1260) return 'evening'
  if (m >= 1260 || m < 240) return 'night'
  return 'quiet'
}

/** Two clerks in the blue-and-orange striped shirt; a line at the
 *  register; people at the chilled case, by the magazines, at the
 *  fridges. At night, people on the way out drinking. */
export function konbiniCast(it: Interior, now: Date): Figure[] {
  const plan = konbiniPlan(it.place)
  const when = konbiniTime(now)
  const { register, side, room } = plan
  const D = room.b1
  const shirt = uniform('#3f7fc1', '#1b1f27')
  const behind = register.a + side * 0.75
  const front = register.a - side * 0.8
  const spots: Spot[] = [
    { key: 'clerk-1', at: [behind, register.b - 0.6], to: [register.a, register.b - 0.6], role: 'konbiniClerk', female: true, look: shirt },
    { key: 'clerk-2', at: [behind, register.b + 0.9], to: [register.a, register.b + 0.9], role: 'konbiniClerk', female: false, look: shirt },
  ]
  const many = when === 'quiet' ? 2 : when === 'lunch' || when === 'morning' ? 6 : 4
  const line = Math.min(3, many - 1)
  for (let k = 0; k < line; k++) spots.push({ key: `line-${k}`, at: [front - side * k * 0.15, register.b - 0.6 - k * 0.75], to: [register.a, register.b - 0.6], role: 'konbiniShopper', female: k % 2 === 1 })
  const wallC = side > 0 ? room.a0 : room.a1
  const browse: Spot[] = [
    { key: 'case-1', at: [wallC + side * 1.35, 3.2], to: [wallC, 3.2], role: 'konbiniShopper', female: false },
    { key: 'mags', at: [-side * 2.4, 1.1], to: [-side * 2.4, 0], role: 'konbiniShopper', female: false },
    { key: 'fridge', at: [plan.aisles[0], D - 1.3], to: [plan.aisles[0], D], role: 'konbiniShopper', female: true },
    { key: 'aisle', at: [plan.aisles[plan.aisles.length - 1], D / 2], to: [plan.aisles[0], D / 2], role: 'konbiniShopper', female: true },
    { key: 'case-2', at: [wallC + side * 1.35, 5.0], to: [wallC, 5.0], role: 'konbiniShopper', female: true },
  ]
  spots.push(...browse.slice(0, Math.max(1, many - line)))
  return castFrom(it, spots)
}
