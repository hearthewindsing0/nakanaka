// 旧朝倉家住宅 (Kyu Asakura House), 29-20 Sarugakucho, Daikanyama: a
// wooden house built in 1919 for the rice merchant and politician
// Torajiro Asakura, an Important Cultural Property since 2004, open to
// visitors (shoes off, socks only). From Wikipedia's description and
// photos: a gabled entrance porch on the east face; a stone-floored
// entrance hall (genkan) with a step up; polished wood corridors; tatami
// rooms with shoji and fusuma, an alcove (tokonoma) in the 12½-mat
// reception room; glass doors along the veranda (engawa) opening onto a
// stroll garden on the slope, with stone lanterns, moss and maples.
// Upstairs (the 15-mat formal room, tea room, cedar rooms) is closed in
// the game.
//
// Fitted to the house's outline: `a` along the front, `b` in; the garden
// is past the far wall.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace } from '../interior'
import data from './asakura.json'
import { castFrom, findHost, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Spot } from './kit'
import type { Figure } from '../interiors/people'

export const ASAKURA = data
/** The house floor over the genkan's stone, and the rooms' height. */
export const RAISE = 0.45
export const ASA_H = 2.4

/** The unnamed dark-roofed wooden house beside Daikanyama T-Site and
 *  across Kyu-Yamate-dori from Hillside Terrace (no OSM name; picked by
 *  footprint, low height and its tiled roof). */
const WHERE = { poi: /^旧朝倉家住宅|^Kyu Asakura|^Former Asakura/, pin: { ebisu: [742.0, 808.0] as [number, number] }, r: 10 }

export function asakuraFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'asakura', mainStreet: true, at: 0.5, maxHalf: 7, maxDepth: 14, minLen: 8 }) : null
}

export const asakuraDoor = (map: GameMap | null, tiles: MapTile[]) => asakuraFront(map, tiles)?.door ?? null

export interface TatamiRoom {
  a0: number
  a1: number
  b0: number
  b1: number
  /** Mats count and name for its plaque. */
  key: string
}

export interface AsakuraPlan extends Plan {
  genkan: { a0: number; a1: number; b1: number }
  booth: { a0: number; a1: number }
  rooms: TatamiRoom[]
  /** Front corridor and the engawa along the garden. */
  hall: { b0: number; b1: number }
  engawa: { b0: number; b1: number }
  side: number
}

export function asakuraPlan(p: InteriorPlace): AsakuraPlan {
  const r = p.room ?? { a0: -6, a1: 6, depth: 12 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const door = { a0: -0.9, a1: 0.9 }
  const side = room.a1 > -room.a0 ? 1 : -1
  const wallS = side > 0 ? room.a1 : room.a0
  const wallO = side > 0 ? room.a0 : room.a1
  const inS = (d: number) => wallS - side * d
  const inO = (d: number) => wallO + side * d
  const boxes: Box[] = []
  const signs: Plan['signs'] = []
  const seats: Plan['seats'] = []
  // The genkan: stone floor, shoe shelves, the reception window, then the
  // step up onto the wood.
  const genkan = { a0: -1.8, a1: 1.8, b1: 2.3 }
  boxes.push({ kind: 'getabako', a: -side * 1.55, b: 1.1, ha: 0.25, hb: 0.8, h: 1.1 })
  // The reception window: a little booth off the genkan, the attendant
  // behind a counter.
  const booth = { a0: 1.8, a1: 2.7 }
  boxes.push({ kind: 'reception', a: side * 1.72, b: 1.1, ha: 0.08, hb: 0.7, h: 1.0 })
  signs.push({ key: 'genkan', a: 0, b: 0.8 })
  signs.push({ key: 'ticket', a: side * 0.9, b: 1.6 })
  // Either side of the genkan: the front rooms' walls (not walkable).
  boxes.push({ kind: 'plaster', a: (wallO + genkan.a0 * side) / 2, b: genkan.b1 / 2, ha: Math.abs(wallO - genkan.a0 * side) / 2, hb: genkan.b1 / 2, h: ASA_H })
  boxes.push({ kind: 'plaster', a: (wallS + booth.a1 * side) / 2, b: genkan.b1 / 2, ha: Math.abs(wallS - booth.a1 * side) / 2, hb: genkan.b1 / 2, h: ASA_H })
  boxes.push({ kind: 'plaster', a: side * (booth.a0 + booth.a1) / 2, b: genkan.b1 - 0.2, ha: (booth.a1 - booth.a0) / 2, hb: 0.2, h: ASA_H })
  // The front corridor across the house, the engawa along the garden.
  const hall = { b0: genkan.b1, b1: genkan.b1 + 1.2 }
  const engawa = { b0: D - 1.5, b1: D }
  // Tatami rooms between, divided by fusuma with the middle slid open.
  const rooms: TatamiRoom[] = []
  const span = room.a1 - room.a0
  const n = span > 11 ? 3 : 2
  const keys = ['reception', 'hiroma', 'washitsu']
  for (let k = 0; k < n; k++) {
    // From the tokonoma side (wallO) across.
    const e0 = inO((span * k) / n)
    const e1 = inO((span * (k + 1)) / n)
    rooms.push({ a0: Math.min(e0, e1), a1: Math.max(e0, e1), b0: hall.b1, b1: engawa.b0, key: keys[k] })
    if (k > 0) {
      const len = engawa.b0 - hall.b1
      const gap = Math.min(1.8, len / 3)
      const half = (len - gap) / 2
      boxes.push({ kind: 'fusuma', a: e0, b: hall.b1 + half / 2, ha: 0.05, hb: half / 2, h: 1.8, y: RAISE })
      boxes.push({ kind: 'fusuma', a: e0, b: engawa.b0 - half / 2, ha: 0.05, hb: half / 2, h: 1.8, y: RAISE })
    }
  }
  // Shoji between the rooms and the front corridor, an opening per room.
  for (const rm of rooms) {
    const w = rm.a1 - rm.a0
    const open = Math.min(1.8, w / 3)
    const cm = (rm.a0 + rm.a1) / 2
    for (const s of [-1, 1]) {
      const a = cm + s * (open / 2 + (w - open) / 4)
      // Not across the genkan step.
      if (Math.abs(a) < genkan.a1 + 0.2 && Math.abs(cm) < genkan.a1) continue
      boxes.push({ kind: 'shoji', a, b: hall.b1, ha: (w - open) / 4, hb: 0.04, h: 1.8, y: RAISE })
    }
  }
  // The reception room's alcove against the far wall, low table and
  // cushions in the middle.
  const rec = rooms[0]
  boxes.push({ kind: 'tokonoma', a: inO(0.45), b: (rec.b0 + rec.b1) / 2, ha: 0.45, hb: Math.min(1.4, (rec.b1 - rec.b0) / 2 - 0.3), h: 0.2, y: RAISE })
  signs.push({ key: 'tokonoma', a: inO(1.3), b: (rec.b0 + rec.b1) / 2, y: RAISE })
  const rc = { a: (rec.a0 + rec.a1) / 2 + side * 0.4, b: (rec.b0 + rec.b1) / 2 }
  boxes.push({ kind: 'lowtable', a: rc.a, b: rc.b, ha: 0.5, hb: 0.8, h: 0.33, y: RAISE })
  for (const s of [-1, 1]) for (const k of [-0.4, 0.4]) seats.push({ at: [rc.a + s * 0.85, rc.b + k], to: [rc.a, rc.b + k], y: RAISE, where: 'zabuton', g: 'rec' })
  signs.push({ key: 'tatami', a: (rooms[1].a0 + rooms[1].a1) / 2, b: (rooms[1].b0 + rooms[1].b1) / 2, y: RAISE })
  // The stairs up (closed) at the far end of the front corridor.
  boxes.push({ kind: 'stairs', a: inS(0.6), b: (hall.b0 + hall.b1) / 2, ha: 0.55, hb: 0.6, h: 2.2, y: RAISE })
  signs.push({ key: 'upstairs', a: inS(1.6), b: hall.b1 - 0.3, y: RAISE })
  // People sit along the engawa looking out at the garden.
  for (let a = room.a0 + 1.0; a < room.a1 - 0.8; a += 1.1) seats.push({ at: [a, D - 0.55], to: [a, D + 2], y: RAISE, where: 'engawa', g: `e${Math.round(a / 2.2)}` })
  signs.push({ key: 'engawa', a: inO(2), b: engawa.b0 + 0.6, y: RAISE })
  signs.push({ key: 'garden', a: inS(2.5), b: engawa.b0 + 0.6, y: RAISE })
  return {
    room,
    floors: [
      { a0: genkan.a0, a1: genkan.a1, b0: 0.05, b1: 1.8, y: 0 },
      { a0: Math.min(side * booth.a0, side * booth.a1), a1: Math.max(side * booth.a0, side * booth.a1), b0: 0.3, b1: genkan.b1 - 0.45, y: 0 },
      { a0: room.a0, a1: room.a1, b0: genkan.b1, b1: D - 0.05, y: RAISE },
    ],
    // The step up from the stone onto the wood.
    stairs: [{ a: 0, b0: 1.8, b1: genkan.b1, w: genkan.a1 - genkan.a0 - 0.8, y0: 0, y1: RAISE }],
    boxes,
    signs,
    seats,
    door,
    genkan,
    booth,
    rooms,
    hall,
    engawa,
    side,
  }
}

export function asakuraLayout(p: InteriorPlace) {
  return layoutOf(p, asakuraPlan(p), data.signs, '#5b4632')
}

/** Closed Mondays and over New Year; 10 to 6, or to 4:30 in the winter
 *  months. */
export type AsakuraTime = 'closed' | 'quiet' | 'busy'

export function asakuraTime(date: Date): AsakuraTime {
  const { m, wd } = tokyoTime(date)
  const md = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric' }).formatToParts(date)
  const month = Number(md.find((x) => x.type === 'month')?.value)
  const day = Number(md.find((x) => x.type === 'day')?.value)
  if (wd === 1) return 'closed'
  if ((month === 12 && day >= 29) || (month === 1 && day <= 3)) return 'closed'
  const close = month >= 11 || month <= 2 ? 990 : 1080
  if (m < 600 || m >= close) return 'closed'
  return wd === 0 || wd === 6 || month === 11 ? 'busy' : 'quiet'
}

/** An attendant at the reception window and a volunteer guide in the
 *  corridor; visitors: older couples, a sketcher, students, tourists
 *  sitting on the engawa. */
export function asakuraCast(it: Interior, now: Date): Figure[] {
  const plan = asakuraPlan(it.place)
  const when = asakuraTime(now)
  const { side, rooms, hall, room } = plan
  const spots: Spot[] = []
  spots.push({ key: 'reception', at: [side * 2.25, 1.1], to: [0, 1.1], role: 'asakuraStaff', female: true, look: uniform('#4b5563', '#2b2b30'), job: 'the attendant at the reception window of the Kyu Asakura House, selling tickets (adults ¥500) and reminding visitors to take their shoes off and carry bags in front' })
  if (when === 'closed') return castFrom(it, spots)
  const mid = rooms[1] ?? rooms[0]
  spots.push({ key: 'guide', at: [(mid.a0 + mid.a1) / 2 - 1, (hall.b0 + hall.b1) / 2], to: [(mid.a0 + mid.a1) / 2, mid.b1], y: RAISE, role: 'asakuraStaff', female: false, look: uniform('#6b5b45', '#3a3a3a'), job: 'a retired volunteer guide at the Kyu Asakura House, who knows its history and loves explaining the rooms and the garden' })
  const share = when === 'busy' ? 0.6 : 0.3
  plan.seats.forEach((s, i) => {
    const h = Math.abs(Math.sin(i * 6.17 + 3.3) * 43758.5) % 1
    if (h < share) spots.push({ key: `v${i}`, at: s.at, to: s.to, y: s.y, role: 'asakuraGuest', female: i % 2 === 0, group: s.g, sit: true })
  })
  // People walking slowly through the rooms.
  const walkers = when === 'busy' ? 4 : 2
  for (let k = 0; k < walkers; k++) {
    const rm = rooms[k % rooms.length]
    spots.push({ key: `w${k}`, at: [(rm.a0 + rm.a1) / 2 + (k % 2 ? 0.8 : -0.8), rm.b1 - 1.0], to: [(rm.a0 + rm.a1) / 2, room.b1 + 3], y: RAISE, role: 'asakuraGuest', female: k % 2 === 1, group: k < 2 ? 'pair' : undefined })
  }
  return castFrom(it, spots)
}
