// Good Honest Grub (グッド・オネスト・グラブ), 2-20-8 Higashi, Shibuya, in
// an old house on a residential street halfway between Ebisu and
// Shibuya. Run by a Newfoundland-born chef from 1999 until about 2020;
// in the game it's the mid-2010s, when Henry went for breakfast. From
// 2015 photos (slolab.net, Japan Travel, Time Out): beige tiled front
// with white French doors and a small wooden deck of bistro tables, pots
// of plants and a hand-painted chalkboard sign; inside, deep red walls,
// one wall in red and white stripes, a green-framed bay window full of
// potted plants, a black leather booth, wooden tables with red-cushioned
// bentwood chairs, a chalkboard of specials, coffee airpots on a side
// station, and crates of vegetables from the owners' farm by the
// register.
//
// Fitted to the house's outline: `a` along the front, `b` in.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace } from '../interior'
import data from './grub.json'
import { castFrom, findHost, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Spot } from './kit'
import type { Figure } from '../interiors/people'

export const GRUB = data
export const GRUB_H = 2.7

/** 2-20-8 Higashi (GSI geocode 35.653442, 139.709259) in Ebisu's frame;
 *  the pin sits on the house there (OSM has no name for it). */
const WHERE = { pin: { ebisu: [1786.6, 991.2] as [number, number] }, r: 8 }

export function grubFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'grub', mainStreet: true, at: 0.5, maxHalf: 5.5, maxDepth: 11, minLen: 6 }) : null
}

export const grubDoor = (map: GameMap | null, tiles: MapTile[]) => grubFront(map, tiles)?.door ?? null

export interface GrubPlan extends Plan {
  /** Register side (+1: the +a wall). */
  side: number
  kitchen: { a: number; b: number }
}

export function grubPlan(p: InteriorPlace): GrubPlan {
  const r = p.room ?? { a0: -4.5, a1: 4.5, depth: 10 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const W = room.a1 - room.a0
  const door = { a0: -0.75, a1: 0.75 }
  const side = room.a1 > -room.a0 ? 1 : -1
  const wallS = side > 0 ? room.a1 : room.a0
  const wallO = side > 0 ? room.a0 : room.a1
  const inS = (d: number) => wallS - side * d
  const inO = (d: number) => wallO + side * d
  const boxes: Box[] = []
  const seats: Plan['seats'] = []
  const signs: Plan['signs'] = []
  // The register by the door, with the farm's vegetable crates beside it.
  boxes.push({ kind: 'register', a: inS(0.45), b: 1.6, ha: 0.4, hb: 0.8, h: 1.0 })
  signs.push({ key: 'register', a: inS(1.2), b: 1.4 })
  for (let k = 0; k < 3; k++) boxes.push({ kind: 'crate', a: inS(0.35), b: 2.8 + k * 0.6, ha: 0.3, hb: 0.25, h: 0.35 + (k % 2) * 0.3, v: k })
  signs.push({ key: 'veg', a: inS(1.1), b: 3.4 })
  // The kitchen in the back corner on the register side, behind a pass,
  // and the coffee station along the wall before it.
  const kitchen = { a: inS(1.2), b: D - 1.3 }
  boxes.push({ kind: 'kitchen', a: kitchen.a, b: kitchen.b, ha: 1.2, hb: 1.3, h: 1.0 })
  boxes.push({ kind: 'coffee', a: inS(0.3), b: Math.max(4.6, D - 3.6), ha: 0.3, hb: 0.6, h: 0.95 })
  signs.push({ key: 'specials', a: inS(1.0), b: Math.max(5.2, D - 4.6) })
  // The black leather booth along the other wall: benches with high
  // backs facing each other across a table, a run of them.
  const boothB0 = 2.0
  const boothB1 = D - 1.2
  for (let b = boothB0; b + 1.8 <= boothB1; b += 2.0) {
    const t = b + 0.9
    boxes.push({ kind: 'booth', a: inO(0.45), b: t - 0.65, ha: 0.45, hb: 0.25, h: 1.05, face: 1 })
    boxes.push({ kind: 'booth', a: inO(0.45), b: t + 0.65, ha: 0.45, hb: 0.25, h: 1.05, face: -1 })
    boxes.push({ kind: 'table', a: inO(0.45), b: t, ha: 0.4, hb: 0.35, h: 0.72 })
    for (const s of [-1, 1]) seats.push({ at: [inO(0.45), t + s * 0.55], to: [inO(0.45), t], where: 'booth', g: `bo${b.toFixed(1)}` })
  }
  signs.push({ key: 'booth', a: inO(1.3), b: boothB0 + 0.4 })
  // Tables with red bentwood chairs down the middle.
  const mid0 = inO(1.9)
  const mid1 = inS(2.3)
  const lo = Math.min(mid0, mid1)
  const hi = Math.max(mid0, mid1)
  for (let b = 3.0; b + 1.0 < D - 2.0; b += 2.1)
    for (let a = lo + 0.6; a <= hi - 0.6 + 1e-6; a += 1.9) {
      boxes.push({ kind: 'table', a, b, ha: 0.45, hb: 0.4, h: 0.72 })
      for (const s of [-1, 1]) {
        boxes.push({ kind: 'chair', a, b: b + s * 0.65, ha: 0.2, hb: 0.2, h: 0.45, solid: false, face: -s })
        seats.push({ at: [a, b + s * 0.62], to: [a, b], where: 'table', g: `t${a.toFixed(1)}:${b.toFixed(1)}` })
      }
    }
  // The bay window across the back, sill full of plants, and the window
  // tables in front of it.
  const bayHa = Math.min(2.2, W / 2 - 2.2)
  const bayA = (inO(0) + inS(2.4)) / 2
  boxes.push({ kind: 'bay', a: bayA, b: D - 0.3, ha: bayHa, hb: 0.3, h: 0.85 })
  for (const a of [bayA - bayHa / 2, bayA + bayHa / 2]) {
    if (Math.abs(a - kitchen.a) < 2.2) continue
    boxes.push({ kind: 'table', a, b: D - 1.25, ha: 0.4, hb: 0.35, h: 0.72 })
    for (const s of [-1, 1]) {
      boxes.push({ kind: 'chair', a: a + s * 0.6, b: D - 1.25, ha: 0.2, hb: 0.2, h: 0.45, solid: false, side: true })
      seats.push({ at: [a + s * 0.58, D - 1.25], to: [a, D - 1.25], where: 'window', g: `w${a.toFixed(1)}` })
    }
  }
  signs.push({ key: 'brunch', a: 0, b: 1.2 })
  return { room, floors: [{ ...room, b0: 0.05, y: 0 }], stairs: [], boxes, signs, seats, door, side, kitchen }
}

export function grubLayout(p: InteriorPlace) {
  return layoutOf(p, grubPlan(p), data.signs, '#a3262a')
}

/** Lunch on weekdays, then dinner; brunch all day at the weekend.
 */
export type GrubTime = 'closed' | 'lunch' | 'dinner' | 'brunch'

export function grubTime(date: Date): GrubTime {
  const { m, wd } = tokyoTime(date)
  if (wd === 0 || wd === 6) {
    if (m >= 630 && m < 990) return 'brunch'
    if (m >= 1080 && m < 1350) return 'dinner'
    return 'closed'
  }
  if (m >= 690 && m < 900) return 'lunch'
  if (m >= 1080 && m < 1350) return 'dinner'
  return 'closed'
}

/** Two servers in green aprons, the chef at the pass, and the tables:
 *  couples and friends at brunch, office workers at lunch, a few foreign
 *  regulars who come for a taste of home. */
export function grubCast(it: Interior, now: Date): Figure[] {
  const plan = grubPlan(it.place)
  const when = grubTime(now)
  const { side, room, kitchen } = plan
  const wallS = side > 0 ? room.a1 : room.a0
  const apron = uniform('#2f5d3a', '#2b2b30')
  const spots: Spot[] = []
  spots.push({ key: 'chef', at: [kitchen.a, kitchen.b + 0.3], to: [kitchen.a, kitchen.b - 1.5], role: 'grubStaff', female: false, look: uniform('#f4f1ea', '#3a3a3a'), job: 'the chef, a Canadian from Newfoundland who has cooked in Tokyo for twenty years, working the stove behind the kitchen pass; he speaks English natively and friendly, fluent everyday Japanese with a few mistakes, and loves talking about the farm' })
  if (when === 'closed') {
    spots.push({ key: 'server-0', at: [wallS - side * 1.3, 1.6], to: [wallS, 1.6], role: 'grubStaff', female: true, look: apron })
    return castFrom(it, spots)
  }
  spots.push({ key: 'server-0', at: [wallS - side * 1.3, 1.6], to: [wallS, 1.6], role: 'grubStaff', female: true, look: apron })
  spots.push({ key: 'server-1', at: [0.4, room.b1 * 0.5], to: [-1, room.b1 * 0.5], role: 'grubStaff', female: false, look: apron })
  const share = when === 'brunch' ? 0.95 : when === 'lunch' ? 0.7 : 0.5
  plan.seats.forEach((s, i) => {
    const h = Math.abs(Math.sin(i * 7.31 + 2.1) * 43758.5) % 1
    if (h < share) spots.push({ key: `g-${i}`, at: s.at, to: s.to, role: 'grubGuest', female: (i * 5) % 3 !== 0, group: s.g, sit: true })
  })
  return castFrom(it, spots)
}
