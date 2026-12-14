// スターバックス リザーブ ロースタリー 東京, 2-19-23 Aobadai, Meguro,
// by the Meguro River in Naka-Meguro (opened February 2019; Kengo Kuma).
// The ground floor from Starbucks' own floor guide and photos (Time Out,
// SoraNews24): the copper cask rising through an open atrium to the
// fourth-floor ceiling, covered in copper cherry petals; the long main
// coffee bar in front of it; the roaster behind a rail with pipes
// carrying beans overhead; the Princi bakery counter; merchandise tables
// by the door; a pick-up counter; under a ceiling of folded timber
// panels. Upstairs (Teavana tea, Arriviamo bar, AMU lounge and terrace)
// is seen through the atrium but closed in the game.
//
// Fitted to the building's outline: `a` along the river front, `b` in.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace } from '../interior'
import data from './roastery.json'
import { castFrom, findHost, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Spot } from './kit'
import type { Figure } from '../interiors/people'

export const ROASTERY = data
export const FLOOR_H = 4.6
export const FLOORS = 4

/** The Starbucks point in Ebisu's frame (OSM), the building it's in. */
const WHERE = { pin: { ebisu: [346.6, 350.7] as [number, number] }, r: 10 }

export function roasteryFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  // The front faces the river, west of the building in the map's frame.
  return host ? frontOf(map, host, { id: 'roastery', at: 0.5, facing: [-1, 0.15], maxHalf: 12, maxDepth: 24, minLen: 10, deep: 14 }) : null
}

export const roasteryDoor = (map: GameMap | null, tiles: MapTile[]) => roasteryFront(map, tiles)?.door ?? null

export interface RoasteryPlan extends Plan {
  cask: { a: number; b: number; r: number }
  bar: { a: number; b: number; ha: number }
  /** The atrium round the cask: open to the roof. */
  void: { a0: number; a1: number; b0: number; b1: number }
  roaster: { a: number; b: number }
  side: number
}

export function roasteryPlan(p: InteriorPlace): RoasteryPlan {
  const r = p.room ?? { a0: -10, a1: 10, depth: 20 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const W = room.a1 - room.a0
  const mid = (room.a0 + room.a1) / 2
  const door = { a0: -1.2, a1: 1.2 }
  const side = room.a1 > -room.a0 ? 1 : -1
  const boxes: Box[] = []
  const signs: Plan['signs'] = []
  const seats: Plan['seats'] = []
  // The cask, a little past the middle, with its round plinth.
  const cask = { a: mid, b: Math.min(D * 0.58, D - 4.5), r: Math.min(2.3, W / 7) }
  boxes.push({ kind: 'cask', a: cask.a, b: cask.b, ha: cask.r, hb: cask.r, h: FLOOR_H * FLOORS - 1.5 })
  signs.push({ key: 'cask', a: cask.a, b: cask.b - cask.r - 0.4 })
  // The main bar in front of it, the baristas between bar and cask.
  const barB = cask.b - cask.r - 2.2
  const barHa = Math.min(5, W / 2 - 3.5)
  const bar = { a: mid, b: barB, ha: barHa }
  boxes.push({ kind: 'bar', a: mid, b: barB, ha: barHa, hb: 0.45, h: 1.05 })
  for (const s of [-1, 1]) boxes.push({ kind: 'barend', a: mid + s * (barHa + 0.45), b: barB + 1.0, ha: 0.45, hb: 1.45, h: 1.05 })
  for (let a = mid - barHa + 0.5; a <= mid + barHa - 0.5; a += 0.85) {
    boxes.push({ kind: 'stool', a, b: barB - 0.85, ha: 0.18, hb: 0.18, h: 0.75, solid: false })
    seats.push({ at: [a, barB - 0.8], to: [a, barB], where: 'bar', g: `bar${a.toFixed(1)}` })
  }
  signs.push({ key: 'bar', a: mid, b: barB - 1.5 })
  // The atrium: open up through every floor round the cask.
  const voidR = cask.r + 2.6
  const atrium = { a0: cask.a - voidR, a1: cask.a + voidR, b0: cask.b - voidR, b1: Math.min(D - 0.5, cask.b + voidR) }
  // The roaster: on the far side of the cask from the stairs side.
  const roaster = { a: Math.max(room.a0 + 2, Math.min(room.a1 - 2, cask.a - side * (cask.r + 3.6))), b: Math.min(D - 2.2, cask.b + 1.0) }
  boxes.push({ kind: 'roaster', a: roaster.a, b: roaster.b, ha: 1.0, hb: 1.2, h: 2.6 })
  boxes.push({ kind: 'rail', a: roaster.a + side * 1.6, b: roaster.b, ha: 0.04, hb: 1.8, h: 1.0 })
  signs.push({ key: 'roaster', a: roaster.a + side * 2.0, b: roaster.b - 1.4 })
  // Princi: a long counter with the bread case along the stairs side
  // wall, toward the front.
  const wallS = side > 0 ? room.a1 : room.a0
  const pa = wallS - side * 1.6
  boxes.push({ kind: 'princi', a: pa, b: 5.0, ha: 0.45, hb: 2.2, h: 1.1, face: -side })
  boxes.push({ kind: 'oven', a: wallS - side * 0.45, b: 5.0, ha: 0.4, hb: 1.6, h: 2.2 })
  signs.push({ key: 'princi', a: pa - side * 1.0, b: 5.0 })
  // Pick-up counter at the end of the main bar on that side.
  signs.push({ key: 'pickup', a: mid + side * (barHa + 1.3), b: barB + 0.2 })
  // Merchandise tables on the other side of the door.
  const wallM = side > 0 ? room.a0 : room.a1
  for (let k = 0; k < 3; k++) boxes.push({ kind: 'merch', a: wallM + side * (2.0 + (k % 2) * 2.4), b: 2.6 + Math.floor(k / 2) * 2.6 + (k % 2) * 1.2, ha: 0.8, hb: 0.6, h: 0.85, v: k })
  boxes.push({ kind: 'merchwall', a: wallM + side * 0.3, b: 4.0, ha: 0.25, hb: 2.6, h: 2.4 })
  signs.push({ key: 'merch', a: wallM + side * 2.4, b: 1.6 })
  // Small tables by the window either side of the door.
  for (const s of [-1, 1])
    for (const d of [3.2, 5.4]) {
      const a = s * d
      if (a < room.a0 + 1 || a > room.a1 - 1) continue
      if ((s === side && Math.abs(a - pa) < 2) || (s !== side && Math.abs(a - wallM) < 5)) continue
      boxes.push({ kind: 'table', a, b: 1.3, ha: 0.35, hb: 0.35, h: 0.72 })
      for (const k of [-0.6, 0.6]) seats.push({ at: [a + k, 1.3], to: [a, 1.3], where: 'window', g: `w${a}` })
    }
  // The stairs and lift up, at the back on the stairs side (closed).
  boxes.push({ kind: 'stairs', a: wallS - side * 1.3, b: D - 1.6, ha: 1.3, hb: 1.6, h: 3.0 })
  signs.push({ key: 'upstairs', a: wallS - side * 1.3, b: D - 3.6 })
  return { room, floors: [{ ...room, b0: 0.05, y: 0 }], stairs: [], boxes, signs, seats, door, cask, bar, void: atrium, roaster, side }
}

export function roasteryLayout(p: InteriorPlace) {
  return layoutOf(p, roasteryPlan(p), data.signs, '#6b3e26')
}

export type RoasteryTime = 'closed' | 'morning' | 'busy' | 'evening'

export function roasteryTime(date: Date): RoasteryTime {
  const { m, wd } = tokyoTime(date)
  if (m < 420 || m >= 1380) return 'closed'
  if (m < 600) return 'morning'
  if (m < 1080 || wd === 0 || wd === 6) return 'busy'
  return 'evening'
}

/** Partners in black aprons behind the main bar, at Princi and the
 *  roaster; a line, people at the bar and the window tables, browsing the
 *  merchandise, photographing the cask. */
export function roasteryCast(it: Interior, now: Date): Figure[] {
  const plan = roasteryPlan(it.place)
  const when = roasteryTime(now)
  const apron = uniform('#17171a', '#2b2b30')
  const { bar, cask, side, roaster } = plan
  const behind = bar.b + 1.0
  const spots: Spot[] = []
  if (when === 'closed') return []
  for (const d of [-2.4, 0, 2.4]) spots.push({ key: `barista${d}`, at: [bar.a + d, behind], to: [bar.a + d, bar.b], role: 'roasteryStaff', female: d === 0, look: apron })
  spots.push({ key: 'roaster', at: [roaster.a + side * 1.2, roaster.b + 0.4], to: [roaster.a, roaster.b], role: 'roasteryStaff', female: false, look: apron, job: 'the roaster at the Starbucks Reserve Roastery Tokyo, running the roasting machine on the ground floor and happy to explain roasting' })
  const wallS = side > 0 ? plan.room.a1 : plan.room.a0
  spots.push({ key: 'princi', at: [wallS - side * 0.95, 5.6], to: [wallS - side * 1.6, 5.6], role: 'roasteryStaff', female: true, look: uniform('#f2efe8', '#2b2b30'), job: 'staff at the Princi bakery counter inside the Starbucks Reserve Roastery Tokyo' })
  const many = when === 'busy' ? 1 : when === 'morning' ? 0.4 : 0.6
  plan.seats.forEach((s, i) => {
    const h = Math.abs(Math.sin(i * 9.17 + 1.3) * 43758.5) % 1
    if (h < many * 0.8) spots.push({ key: `seat-${i}`, at: s.at, to: s.to, role: 'roasteryGuest', female: i % 2 === 0, group: s.g, sit: true })
  })
  // A line in front of the bar's ordering end, people with phones up at
  // the cask, browsers at the merchandise.
  const n = Math.round(5 * many)
  for (let k = 0; k < n; k++) spots.push({ key: `line-${k}`, at: [bar.a - side * (bar.ha - 0.5) - side * 0.2 * (k % 2), bar.b - 1.6 - k * 0.75], to: [bar.a - side * (bar.ha - 0.5), bar.b], role: 'roasteryGuest', female: k % 2 === 0 })
  const ring = [-1.1, -0.4, 0.4, 1.1].slice(0, Math.round(4 * many))
  ring.forEach((t, k) => spots.push({ key: `cask-${k}`, at: [cask.a + Math.sin(t) * (cask.r + 2.4), cask.b - Math.cos(t) * (cask.r + 2.4) + 0.2], to: [cask.a, cask.b + 2], role: 'roasteryGuest', female: k % 2 === 1, group: k < 2 ? 'cask' : undefined }))
  const wallM = side > 0 ? plan.room.a0 : plan.room.a1
  for (let k = 0; k < Math.round(3 * many); k++) spots.push({ key: `merch-${k}`, at: [wallM + side * (1.0 + k * 1.3), 1.5 + k * 1.4], to: [wallM + side * 2.2, 3], role: 'roasteryGuest', female: k !== 1 })
  return castFrom(it, spots)
}
