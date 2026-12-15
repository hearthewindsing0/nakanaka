// YEBISU BREWERY TOKYO, B1 of Sapporo's head office at Yebisu Garden
// Place (4-20-1 Ebisu), where Yebisu beer was first brewed in 1890. The
// old Museum of Yebisu Beer reopened in April 2024 as a working brewery.
// From photos and japan-guide's visit: one long hall, warm wood and white
// walls with grids of backlit glass blocks; a big copper brew kettle on
// a lit plinth; the brewery itself behind glass with small steel tanks;
// the taproom bar glowing gold along one side; the museum's signboards,
// posters and labels along the other; square brick-clad columns; the gift
// shop at the foot of the stairs and the tiled Ebisu at the top.
//
// The game skips the stairs down: the door opens into the hall. Fitted
// to the building's outline: `a` along the front, `b` in.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace } from '../interior'
import data from './yebisu.json'
import { castFrom, findHost, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Spot } from './kit'
import type { Figure } from '../interiors/people'

export const YEBISU = data
export const YEB_H = 3.4

/** "YEBISU BREWERY TOKYO" (data/places/ebisu.landmarks.json) in Ebisu's
 *  frame: inside the Sapporo head office building. */
const WHERE = { poi: /^YEBISU BREWERY/, pin: { ebisu: [1397.0, 2157.6] as [number, number] }, r: 16 }

export function yebisuFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'yebisu', mainStreet: true, at: 'pin', maxHalf: 12, maxDepth: 22, minLen: 14 }) : null
}

export const yebisuDoor = (map: GameMap | null, tiles: MapTile[]) => yebisuFront(map, tiles)?.door ?? null

export interface YebisuPlan extends Plan {
  kettle: { a: number; b: number; r: number }
  brew: { a0: number; a1: number; b0: number; b1: number }
  bar: { a: number; b0: number; b1: number }
  side: number
}

export function yebisuPlan(p: InteriorPlace): YebisuPlan {
  const r = p.room ?? { a0: -11, a1: 11, depth: 20 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const W = room.a1 - room.a0
  const mid = (room.a0 + room.a1) / 2
  const door = { a0: -1.2, a1: 1.2 }
  const side = room.a1 > -room.a0 ? 1 : -1
  const wallS = side > 0 ? room.a1 : room.a0
  const wallO = side > 0 ? room.a0 : room.a1
  const inS = (d: number) => wallS - side * d
  const inO = (d: number) => wallO + side * d
  const boxes: Box[] = []
  const signs: Plan['signs'] = []
  const seats: Plan['seats'] = []
  // The brewery behind glass across the back middle, tanks inside.
  const bw = Math.min(9, W * 0.4)
  const bd = Math.min(5.5, D * 0.3)
  const brew = { a0: mid - bw / 2, a1: mid + bw / 2, b0: D - bd, b1: D }
  boxes.push({ kind: 'glass', a: mid, b: brew.b0, ha: bw / 2, hb: 0.04, h: YEB_H - 0.4 })
  for (const s of [-1, 1]) boxes.push({ kind: 'glass', a: mid + (s * bw) / 2, b: brew.b0 + bd / 2, ha: 0.04, hb: bd / 2, h: YEB_H - 0.4 })
  for (let k = 0; k < 4; k++) boxes.push({ kind: 'tank', a: brew.a0 + bw * (0.15 + k * 0.233), b: D - bd * 0.45, ha: 0.75, hb: 0.75, h: 2.9 })
  signs.push({ key: 'brewery', a: mid, b: brew.b0 - 0.6 })
  // The copper kettle in front of it.
  const kettle = { a: mid, b: brew.b0 - 3.6, r: 1.7 }
  boxes.push({ kind: 'kettle', a: kettle.a, b: kettle.b, ha: kettle.r + 0.3, hb: kettle.r + 0.3, h: 3.0 })
  signs.push({ key: 'kettle', a: kettle.a, b: kettle.b - kettle.r - 0.8 })
  // The taproom bar along the side wall, gold-lit back bar with taps.
  const bar = { a: inS(1.6), b0: 4.0, b1: D - 2.0 }
  boxes.push({ kind: 'bar', a: bar.a, b: (bar.b0 + bar.b1) / 2, ha: 0.4, hb: (bar.b1 - bar.b0) / 2, h: 1.05 })
  boxes.push({ kind: 'backbar', a: inS(0.3), b: (bar.b0 + bar.b1) / 2, ha: 0.3, hb: (bar.b1 - bar.b0) / 2, h: 2.4 })
  for (let b = bar.b0 + 0.5; b < bar.b1 - 0.3; b += 0.8) {
    boxes.push({ kind: 'stool', a: bar.a - side * 0.75, b, ha: 0.18, hb: 0.18, h: 0.72, solid: false })
    seats.push({ at: [bar.a - side * 0.72, b], to: [bar.a, b], where: 'bar', g: `bar${b.toFixed(1)}` })
  }
  signs.push({ key: 'taproom', a: bar.a - side * 1.6, b: bar.b0 + 0.3 })
  // Taproom tables between the bar and the kettle.
  const t0 = Math.min(inS(3.4), mid + side * (kettle.r + 2.2))
  const t1 = mid + side * (kettle.r + 2.2)
  for (let b = 5.0; b + 1 < brew.b0 - 0.8; b += 2.4)
    for (let a = Math.min(t0, t1); a <= Math.max(t0, t1) + 1e-6; a += 2.4) {
      if (Math.abs(a - bar.a) < 2.2) continue
      boxes.push({ kind: 'table', a, b, ha: 0.45, hb: 0.45, h: 0.72 })
      for (const [da, db] of [[0, -0.7], [0, 0.7], [-0.7, 0], [0.7, 0]] as const) {
        boxes.push({ kind: 'chair', a: a + da, b: b + db, ha: 0.2, hb: 0.2, h: 0.45, solid: false })
        seats.push({ at: [a + da * 0.97, b + db * 0.97], to: [a, b], where: 'table', g: `t${a.toFixed(1)}:${b.toFixed(1)}` })
      }
    }
  // The museum along the other wall: signboards and posters, cases of
  // old bottles and labels.
  boxes.push({ kind: 'history', a: inO(0.2), b: D / 2 + 1, ha: 0.2, hb: D / 2 - 3, h: 2.6 })
  for (let b = 4.5; b < D - 3; b += 3.2) boxes.push({ kind: 'case', a: inO(2.0), b, ha: 0.5, hb: 0.9, h: 1.1, v: Math.round(b) })
  signs.push({ key: 'history', a: inO(1.2), b: D * 0.45 })
  // The gift shop by the door, on the museum side.
  for (let k = 0; k < 2; k++) boxes.push({ kind: 'shelf', a: inO(2.0 + k * 2.4), b: 1.8, ha: 0.9, hb: 0.45, h: 1.1, v: k })
  boxes.push({ kind: 'till', a: inO(0.5), b: 1.5, ha: 0.4, hb: 0.8, h: 1.0 })
  signs.push({ key: 'shop', a: inO(3.2), b: 0.8 })
  signs.push({ key: 'ebisu', a: 0, b: 1.0 })
  // Brick-clad square columns.
  for (const fa of [-0.25, 0.25]) for (const fb of [0.33]) boxes.push({ kind: 'column', a: mid + fa * W, b: fb * D + 1, ha: 0.45, hb: 0.45, h: YEB_H })
  return { room, floors: [{ ...room, b0: 0.05, y: 0 }], stairs: [], boxes, signs, seats, door, kettle, brew, bar, side }
}

export function yebisuLayout(p: InteriorPlace) {
  return layoutOf(p, yebisuPlan(p), data.signs, '#b8862b')
}

/** Closed Tuesdays; noon to 8 on weekdays, 11 to 7 at the weekend, the
 *  taproom filling up toward the evening. */
export type YebisuTime = 'closed' | 'quiet' | 'busy'

export function yebisuTime(date: Date): YebisuTime {
  const { m, wd } = tokyoTime(date)
  if (wd === 2) return 'closed'
  const weekend = wd === 0 || wd === 6
  const open = weekend ? 660 : 720
  const close = weekend ? 1140 : 1200
  if (m < open || m >= close) return 'closed'
  return weekend || m >= 1020 ? 'busy' : 'quiet'
}

/** Bartenders in brown aprons at the taproom, a brewer behind the glass,
 *  a guide with a tour group at the kettle, shop staff; drinkers at the
 *  bar and tables, people reading the museum walls. */
export function yebisuCast(it: Interior, now: Date): Figure[] {
  const plan = yebisuPlan(it.place)
  const when = yebisuTime(now)
  const { side, room, bar, kettle, brew } = plan
  const apron = uniform('#5a3a1e', '#1f1b18')
  const wallS = side > 0 ? room.a1 : room.a0
  const wallO = side > 0 ? room.a0 : room.a1
  const spots: Spot[] = []
  const behind = (bar.a + wallS - side * 0.6) / 2
  spots.push({ key: 'brewer', at: [(brew.a0 + brew.a1) / 2 + 0.5, brew.b0 + 0.9], to: [(brew.a0 + brew.a1) / 2, brew.b1], role: 'yebisuStaff', female: false, look: uniform('#e9edf0', '#2e3440'), job: 'a brewer at YEBISU BREWERY TOKYO, in white overalls behind the glass, checking the small steel tanks where Yebisu is brewed on site' })
  if (when === 'closed') return castFrom(it, spots)
  for (const k of [0.2, 0.5, 0.8]) spots.push({ key: `tap${k}`, at: [behind, bar.b0 + (bar.b1 - bar.b0) * k], to: [bar.a, bar.b0 + (bar.b1 - bar.b0) * k], role: 'yebisuStaff', female: k !== 0.5, look: apron })
  spots.push({ key: 'shop', at: [wallO + side * 0.5, 2.6], to: [wallO + side * 3, 2], role: 'yebisuStaff', female: true, look: apron, job: 'staff at the YEBISU BREWERY TOKYO gift shop, selling beer glasses, Yebisu snacks and limited cans' })
  // The tour: a guide and a small group round the kettle, on the hour.
  const { m } = tokyoTime(now)
  if (m % 60 < 30) {
    spots.push({ key: 'guide', at: [kettle.a - side * (kettle.r + 1.0), kettle.b - 1.2], to: [kettle.a, kettle.b], role: 'yebisuStaff', female: true, look: uniform('#7a1f2b', '#1f1b18'), job: 'the tour guide of "YEBISU the JOURNEY" (45 minutes, ¥1,800, in Japanese) at YEBISU BREWERY TOKYO, telling the story of Yebisu beer in front of the copper kettle' })
    for (let k = 0; k < 6; k++) spots.push({ key: `tour${k}`, at: [kettle.a - side * (kettle.r + 1.0) + Math.cos(k * 0.6) * 2.0, kettle.b - 1.2 - Math.sin(k * 0.6 + 0.4) * 1.8 - 0.4], to: [kettle.a - side * (kettle.r + 1.0), kettle.b - 1.2], role: 'yebisuGuest', female: k % 2 === 0, group: 'tour' })
  }
  const share = when === 'busy' ? 0.85 : 0.4
  plan.seats.forEach((s, i) => {
    const h = Math.abs(Math.sin(i * 4.13 + 0.9) * 43758.5) % 1
    if (h < share) spots.push({ key: `s${i}`, at: s.at, to: s.to, role: 'yebisuGuest', female: i % 3 !== 0, group: s.g, sit: true })
  })
  for (let k = 0; k < (when === 'busy' ? 4 : 2); k++) spots.push({ key: `museum${k}`, at: [wallO + side * 1.0, 5 + k * 2.7], to: [wallO, 5 + k * 2.7], role: 'yebisuGuest', female: k % 2 === 1 })
  return castFrom(it, spots)
}
