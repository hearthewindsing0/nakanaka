// ONIBUS COFFEE Nakameguro (オニバスコーヒー 中目黒店), 2-14-1 Kamimeguro: a
// tiny two-storey wooden house by the Tokyu Toyoko Line's elevated
// tracks, turned into a coffee stand in 2016. From photos (Sprudge,
// Brian's Coffee Spot, Time Out): white plaster upper wall with a small
// ONIBUS COFFEE sign, a timber frame round the ordering window, a pale
// terrazzo base, a long low bench under a timber pergola with vines;
// inside, the espresso bar behind the window and a Diedrich roaster in
// the back half (it moved out in 2019; this is the late 2010s), steep
// wooden stairs, and upstairs one white room under dark roof beams with
// a window bar, small wooden tables and pendant bulbs.
//
// You order at the window from the street; inside is the narrow way past
// the bar to the stairs, and the room upstairs. Fitted to the house's
// outline: `a` along the front, `b` in.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace } from '../interior'
import data from './onibus.json'
import { castFrom, findHost, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Spot } from './kit'
import type { Figure } from '../interiors/people'

export const ONIBUS = data
/** The upstairs floor's height, and each storey's walls. */
export const UP = 2.8
export const ONI_H = 2.5

/** "Onibus Coffee" in OSM, Ebisu's frame. */
const WHERE = { poi: /^Onibus|^ONIBUS|^オニバス/, pin: { ebisu: [275.8, 1168.9] as [number, number] }, r: 6 }

export function onibusFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'onibus', at: 0.5, maxHalf: 3, maxDepth: 8, minLen: 3 }) : null
}

export const onibusDoor = (map: GameMap | null, tiles: MapTile[]) => onibusFront(map, tiles)?.door ?? null

export interface OnibusPlan extends Plan {
  /** The customers' strip along the stairs wall, and the bar's side. */
  strip: { a0: number; a1: number }
  bar: { a0: number; a1: number; b: number }
  stairs1: number
  side: number
}

export function onibusPlan(p: InteriorPlace): OnibusPlan {
  const r = p.room ?? { a0: -2.2, a1: 2.2, depth: 6.4 }
  // Never smaller than the real shop's ground floor.
  const room = { a0: Math.min(r.a0, -1.9), a1: Math.max(r.a1, 1.9), b0: 0, b1: Math.max(r.depth, 5.6) }
  const D = room.b1
  const side = room.a1 > -room.a0 ? 1 : -1
  const wallS = side > 0 ? room.a1 : room.a0
  const wallO = side > 0 ? room.a0 : room.a1
  const inS = (d: number) => wallS - side * d
  const inO = (d: number) => wallO + side * d
  const sort = (x: number, y: number) => ({ a0: Math.min(x, y), a1: Math.max(x, y) })
  // The door at the stairs end of the front, the strip behind it.
  const strip = sort(inS(0.05), inS(1.05))
  const door = sort(inS(0.1), inS(1.0))
  const boxes: Box[] = []
  const signs: Plan['signs'] = []
  const seats: Plan['seats'] = []
  // The bar behind the ordering window: counter along the front, the
  // espresso machine on it, retail shelf, and the roaster at the back.
  const barEdge = inS(1.25)
  const bar = { ...sort(inO(0.1), barEdge), b: 0.4 }
  boxes.push({ kind: 'counter', a: (bar.a0 + bar.a1) / 2, b: bar.b, ha: (bar.a1 - bar.a0) / 2, hb: 0.3, h: 1.0 })
  boxes.push({ kind: 'backcounter', a: inO(0.35), b: 2.0, ha: 0.3, hb: 0.9, h: 0.95 })
  boxes.push({ kind: 'roaster', a: inO(0.9), b: D - 1.0, ha: 0.7, hb: 0.7, h: 1.7 })
  boxes.push({ kind: 'sacks', a: (inO(0) + barEdge) / 2 + side * 0.4, b: D - 0.35, ha: 0.45, hb: 0.25, h: 0.5 })
  // A half wall between the bar and the strip.
  boxes.push({ kind: 'halfwall', a: barEdge, b: (1.2 + D) / 2, ha: 0.06, hb: (D - 1.2) / 2, h: 1.1 })
  signs.push({ key: 'hatch', a: (bar.a0 + bar.a1) / 2, b: 1.1 })
  signs.push({ key: 'roaster', a: inO(1.1), b: D - 2.2 })
  // Steep stairs up the strip.
  const run = Math.min(UP * 1.3, D - 1.6)
  const s0 = 1.2
  const stairs1 = s0 + run
  const sa = (strip.a0 + strip.a1) / 2
  signs.push({ key: 'upstairs', a: sa, b: 0.7 })
  // Upstairs: a window bar along the back with stools, small tables
  // along the bar side, an L of window bar at the front corner.
  const yb = UP
  for (let a = room.a0 + 0.5; a < room.a1 - 0.4; a += 0.75) {
    if (a > strip.a0 - 0.2 && a < strip.a1 + 0.2 && D - 0.6 < stairs1 + 0.3) continue
    boxes.push({ kind: 'stool', a, b: D - 0.75, ha: 0.16, hb: 0.16, h: 0.7, y: yb, solid: false })
    seats.push({ at: [a, D - 0.72], to: [a, D], y: yb, where: 'window', g: 'back' })
  }
  boxes.push({ kind: 'windowbar', a: (room.a0 + room.a1) / 2, b: D - 0.22, ha: (room.a1 - room.a0) / 2 - 0.1, hb: 0.2, h: 1.0, y: yb })
  for (let b = 1.3; b + 0.6 < D - 1.6; b += 1.7) {
    const a = inO(0.7)
    boxes.push({ kind: 'table', a, b, ha: 0.35, hb: 0.35, h: 0.7, y: yb })
    for (const s of [-1, 1]) {
      boxes.push({ kind: 'chair', a, b: b + s * 0.6, ha: 0.18, hb: 0.18, h: 0.45, y: yb, solid: false, face: -s })
      seats.push({ at: [a, b + s * 0.58], to: [a, b], y: yb, where: 'table', g: `t${b.toFixed(1)}` })
    }
  }
  // A rail round the stairwell.
  boxes.push({ kind: 'rail', a: inS(1.08), b: (s0 + stairs1) / 2, ha: 0.03, hb: run / 2, h: 0.9, y: yb })
  signs.push({ key: 'trains', a: (room.a0 + room.a1) / 2, b: D - 1.3, y: yb })
  signs.push({ key: 'bench', a: inO(1.0), b: 0.6, y: yb })
  const barSide = sort(inO(0.05), inS(1.05))
  return {
    room,
    floors: [
      // Ground: the strip only (behind the bar is the baristas').
      { ...strip, b0: 0.05, b1: D - 0.05, y: 0 },
      { ...sort(inO(0.1), barEdge - side * 0.1), b0: bar.b + 0.35, b1: D - 1.8, y: 0 },
      // Upstairs: all of it but the stairwell.
      { ...barSide, b0: 0.05, b1: D - 0.05, y: yb },
      { ...strip, b0: stairs1, b1: D - 0.05, y: yb },
    ],
    stairs: [{ a: sa, b0: s0, b1: stairs1, w: strip.a1 - strip.a0 - 0.1, y0: 0, y1: yb }],
    boxes,
    signs,
    seats,
    door,
    strip,
    bar,
    stairs1,
    side,
  }
}

export function onibusLayout(p: InteriorPlace) {
  return layoutOf(p, onibusPlan(p), data.signs, '#3d3a35')
}

/** Open 9 to 6 every day; busiest late morning and at the weekend. */
export type OnibusTime = 'closed' | 'quiet' | 'busy'

export function onibusTime(date: Date): OnibusTime {
  const { m, wd } = tokyoTime(date)
  if (m < 540 || m >= 1080) return 'closed'
  return wd === 0 || wd === 6 || (m >= 600 && m < 780) ? 'busy' : 'quiet'
}

/** Two baristas at the window, the roaster at the Diedrich, people
 *  upstairs with laptops and cameras. */
export function onibusCast(it: Interior, now: Date): Figure[] {
  const plan = onibusPlan(it.place)
  const when = onibusTime(now)
  const { bar, room, side } = plan
  const wallO = side > 0 ? room.a0 : room.a1
  const apron = uniform('#3d3a35', '#2a2a2a')
  const spots: Spot[] = []
  if (when === 'closed') return []
  const bm = (bar.a0 + bar.a1) / 2
  spots.push({ key: 'barista0', at: [bm - 0.5, bar.b + 0.75], to: [bm - 0.5, -1], role: 'onibusStaff', female: false, look: apron })
  spots.push({ key: 'barista1', at: [bm + 0.6, bar.b + 0.75], to: [bm + 0.6, -1], role: 'onibusStaff', female: true, look: apron })
  spots.push({ key: 'roaster', at: [wallO + side * 1.0, room.b1 - 2.1], to: [wallO + side * 0.9, room.b1 - 1], role: 'onibusStaff', female: false, look: apron, job: 'the roaster at ONIBUS COFFEE Nakameguro, running the Diedrich roaster in the back of the ground floor and happy to talk about light roasts and the farms the beans come from' })
  const share = when === 'busy' ? 0.85 : 0.45
  plan.seats.forEach((s, i) => {
    const h = Math.abs(Math.sin(i * 8.11 + 1.7) * 43758.5) % 1
    if (h < share) spots.push({ key: `s${i}`, at: s.at, to: s.to, y: s.y, role: 'onibusGuest', female: i % 2 === 1, group: s.g === 'back' ? undefined : s.g, sit: true })
  })
  return castFrom(it, spots)
}
