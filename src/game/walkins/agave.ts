// アガヴェ (Agave), the tequila bar in the basement of the DM Building,
// 7-18-11 Roppongi, on Roppongi-dori next to the Izumo Taisha shrine
// (open since October 1998). From Time Out, Tabelog, Gurunavi and
// Precious (2019) and their photos: a dim staircase lit red down from the
// street to a heavy carved wooden door; a room "surprisingly high and deep
// for a basement" with orange stone walls; a long wooden bar down one
// side, the back bar and the end wall lit warm and lined with about 450
// tequilas and 120 mezcals, an agave plant standing in the middle of the
// counter; the rest of the room a lounge of Mexican equipal chairs (pigskin
// on woven cedar) round tiled tables, a carved wooden settee, a copy of a
// Frida Kahlo portrait and a round red neon sign. About 50 seats, 8 to 10
// of them at the counter. Smoking allowed, cigars from the humidor.
//
// The room is below the street, so it isn't fitted to the building's
// outline (the basement runs under the neighbors, as basements do): the
// door is found on the building's street side, the rest is a fixed plan.
// `a` along the front (+a on your left as you face the building), `b` in,
// `y` up from the pavement.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace } from '../interior'
import data from './agave.json'
import { castFrom, findHost, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Seat, type Spot } from './kit'
import type { Figure } from '../interiors/people'
import type { Hold } from '../people3d/hold'

export const AGAVE = data

/** The bar's floor below the pavement, and the room's height. */
export const DEPTH = 3.0
export const ROOM_H = 3.2

/** The DM Building (DMビル) by the shrine, on the north side of
 *  Roppongi-dori (its front faces +y on the map, the road). Roppongi map
 *  meters. */
const WHERE = { poi: /^DMビル$/, pin: { roppongi: [776.0, 922.0] as [number, number] }, r: 10 }

export function agaveFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'agave', facing: [0, 1], at: 0.5, maxHalf: 5, maxDepth: 16, minLen: 5 }) : null
}

export const agaveDoor = (map: GameMap | null, tiles: MapTile[]) => agaveFront(map, tiles)?.door ?? null

export interface AgavePlan extends Plan {
  /** The stairs down: centered on a, from b0 at the street to b1. */
  stair: { a: number; b0: number; b1: number; w: number }
  /** The bar: the counter's front edge (a), its length, the back bar's. */
  bar: { front: number; b0: number; b1: number; back: number }
  stools: [number, number][]
}

export function agavePlan(_p: InteriorPlace): AgavePlan {
  const y = -DEPTH
  const stair = { a: 0, b0: 1.2, b1: 5.4, w: 1.3 }
  const room = { a0: -4.8, a1: 4.8, b0: stair.b1, b1: stair.b1 + 12.4 }
  const D = room.b1
  const door = { a0: -0.7, a1: 0.7 }
  const boxes: Box[] = []
  const seats: Seat[] = []
  const signs: Plan['signs'] = []
  const floors: Plan['floors'] = [
    // The top landing inside the street door.
    { a0: -0.75, a1: 0.75, b0: 0.05, b1: stair.b0 + 0.05, y: 0 },
    { ...room, b0: room.b0 - 0.05, y },
  ]
  const stairs: Plan['stairs'] = [{ a: stair.a, b0: stair.b0, b1: stair.b1, w: stair.w - 0.1, y0: 0, y1: y }]
  // The bar down the left (+a) wall: the back bar shelves on the wall, the
  // bartenders' lane, the counter, stools.
  const bar = { back: room.a1 - 0.3, front: room.a1 - 1.85, b0: room.b0 + 1.4, b1: D - 2.4 }
  boxes.push({ kind: 'backbar', a: room.a1 - 0.25, b: (room.b0 + 0.3 + D - 0.3) / 2, ha: 0.25, hb: (D - room.b0 - 0.6) / 2, h: 2.9, y })
  boxes.push({ kind: 'counter', a: bar.front + 0.33, b: (bar.b0 + bar.b1) / 2, ha: 0.33, hb: (bar.b1 - bar.b0) / 2, h: 1.05, y })
  // The end of the lane toward the door is shut by a low cabinet.
  boxes.push({ kind: 'cabinet', a: (bar.front + bar.back) / 2 + 0.1, b: bar.b0 - 0.25, ha: (bar.back - bar.front) / 2 - 0.1, hb: 0.25, h: 1.05, y })
  // The agave plant halfway down the counter.
  boxes.push({ kind: 'agave', a: bar.front + 0.33, b: (bar.b0 + bar.b1) / 2, ha: 0.25, hb: 0.25, h: 1.0, y: y + 1.05, solid: false })
  signs.push({ key: 'agave', a: bar.front - 0.4, b: (bar.b0 + bar.b1) / 2, y })
  signs.push({ key: 'tequila', a: bar.front - 0.6, b: bar.b0 + 1.6, y })
  signs.push({ key: 'mezcal', a: bar.front - 0.6, b: bar.b1 - 1.4, y })
  const stools: [number, number][] = []
  for (let b = bar.b0 + 0.45; b < bar.b1 - 0.2; b += 0.78) {
    stools.push([bar.front - 0.42, b])
    boxes.push({ kind: 'stool', a: bar.front - 0.42, b, ha: 0.2, hb: 0.2, h: 0.72, y, solid: false })
    seats.push({ at: [bar.front - 0.42, b], to: [bar.front + 0.4, b], y, where: 'counter', g: `c${b.toFixed(1)}` })
  }
  // The bottle wall across the back, behind the bar's end.
  boxes.push({ kind: 'bottlewall', a: (bar.front - 0.6 + room.a1) / 2, b: D - 0.25, ha: (room.a1 - bar.front + 0.6) / 2, hb: 0.25, h: 2.9, y })
  // The humidor: a glass cabinet by the foot of the stairs.
  boxes.push({ kind: 'humidor', a: room.a0 + 0.45, b: room.b0 + 0.8, ha: 0.4, hb: 0.55, h: 1.9, y, face: 1 })
  signs.push({ key: 'humidor', a: room.a0 + 1.4, b: room.b0 + 0.8, y })
  signs.push({ key: 'stairs', a: stair.a, b: room.b0 + 0.6, y })
  // The lounge: a carved settee along the right wall, low tiled tables in
  // front of it with equipal chairs; a second row of tables mid-room.
  const benchA = room.a0 + 0.32
  boxes.push({ kind: 'settee', a: benchA, b: (room.b0 + 2.4 + D - 1.8) / 2, ha: 0.32, hb: (D - 1.8 - room.b0 - 2.4) / 2, h: 0.45, y, solid: false, face: 1 })
  boxes.push({ kind: 'settee-back', a: room.a0 + 0.06, b: (room.b0 + 2.4 + D - 1.8) / 2, ha: 0.06, hb: (D - 1.8 - room.b0 - 2.4) / 2, h: 1.05, y })
  let t = 0
  for (let b = room.b0 + 3.2; b < D - 2.0; b += 2.6) {
    t++
    const ta = room.a0 + 1.25
    boxes.push({ kind: 'table', a: ta, b, ha: 0.38, hb: 0.38, h: 0.5, y, v: t })
    seats.push({ at: [benchA, b - 0.45], to: [ta, b], y, where: 'settee', g: `t${t}` })
    seats.push({ at: [benchA, b + 0.45], to: [ta, b], y, where: 'settee', g: `t${t}` })
    for (const db of [-0.55, 0.55]) {
      boxes.push({ kind: 'equipal', a: ta + 0.85, b: b + db, ha: 0.3, hb: 0.3, h: 0.42, y, solid: false, face: -1, side: true })
      seats.push({ at: [ta + 0.85, b + db], to: [ta, b], y, where: 'lounge', g: `t${t}` })
    }
  }
  for (let b = room.b0 + 4.4; b < D - 2.6; b += 3.4) {
    t++
    const ta = (room.a0 + bar.front) / 2 + 0.55
    boxes.push({ kind: 'table', a: ta, b, ha: 0.38, hb: 0.38, h: 0.5, y, v: t })
    for (const [da, db] of [[0, -0.85], [0, 0.85], [-0.85, 0]] as const) {
      boxes.push({ kind: 'equipal', a: ta + da, b: b + db, ha: 0.3, hb: 0.3, h: 0.42, y, solid: false, face: da ? 1 : db > 0 ? -1 : 1, side: !!da })
      seats.push({ at: [ta + da, b + db], to: [ta, b], y, where: 'lounge', g: `t${t}` })
    }
  }
  signs.push({ key: 'lounge', a: room.a0 + 1.8, b: room.b0 + 3.0, y })
  // The restrooms behind a door at the back right.
  boxes.push({ kind: 'wc', a: room.a0 + 0.9, b: D - 0.6, ha: 0.9, hb: 0.6, h: 2.3, y })
  signs.push({ key: 'toilet', a: room.a0 + 0.9, b: D - 1.6, y })
  signs.push({ key: 'sangrita', a: bar.front - 0.6, b: bar.b1 + 0.6, y })
  return { room, floors, stairs, boxes, signs, seats, door, stair, bar, stools }
}

export function agaveLayout(p: InteriorPlace) {
  return layoutOf(p, agavePlan(p), data.signs, '#c2541f')
}

/** Shut (from 2 am, 4 am at the weekend, to 6:30 pm, and Sundays), the
 *  early quiet, the evening, and late. */
export type AgaveTime = 'closed' | 'early' | 'evening' | 'late'

export function agaveTime(date: Date): AgaveTime {
  const { wd, m } = tokyoTime(date)
  // After midnight it's still the night before: Saturday night runs into
  // Sunday morning, and Sunday night is shut.
  const night = m < 6 * 60 ? (wd + 6) % 7 : wd
  if (night === 0) return 'closed'
  const close = night === 5 || night === 6 ? 4 * 60 : 2 * 60
  if (m < 6 * 60) return m < close ? 'late' : 'closed'
  if (m < 18 * 60 + 30) return 'closed'
  if (m < 21 * 60) return 'early'
  return 'evening'
}

const agaveShare = (when: AgaveTime) => (when === 'early' ? 0.3 : when === 'evening' ? 0.75 : 0.55)
const hash01 = (x: number) => Math.abs(Math.sin(x) * 43758.5) % 1

/** Who's on the counter stools right now, what each has in hand, and the
 *  glass in front of them on the bar. Not everyone holds something: some
 *  have a cigar going, some a drink at their lips, the rest have their
 *  tequila standing on the bar (so the row doesn't move as one). The room
 *  draws the glasses on the bar from this too. */
export function agaveCounter(plan: AgavePlan, when: AgaveTime): { i: number; seat: Seat; hold?: Hold; glass?: Hold }[] {
  if (when === 'closed') return []
  const share = agaveShare(when)
  const out: { i: number; seat: Seat; hold?: Hold; glass?: Hold }[] = []
  plan.seats
    .filter((s) => s.where === 'counter')
    .forEach((seat, i) => {
      if (hash01(i * 9.17 + 1.3) >= share) return
      const k = hash01(i * 4.7 + 0.9)
      const drink: Hold = hash01(i * 2.3 + 5.1) < 0.6 ? 'shot' : hash01(i * 2.3 + 5.1) < 0.9 ? 'rocks' : 'beer'
      if (k < 0.3) out.push({ i, seat, hold: 'cigar', glass: drink })
      else if (k < 0.6) out.push({ i, seat, hold: drink })
      else out.push({ i, seat, glass: drink })
    })
  return out
}

/** What a guest has in hand: a tequila (a tall caballito, or something
 *  older on the rocks), a cigar from the humidor, now and then a beer. */
function agaveHold(seed: number): Hold {
  const h = Math.abs(Math.sin(seed * 78.233 + 2.1) * 43758.5) % 1
  return h < 0.35 ? 'cigar' : h < 0.75 ? 'shot' : h < 0.93 ? 'rocks' : 'beer'
}

/** Two bartenders behind the bar (black shirts, aprons), a quiet counter
 *  early on, the lounge filling up through the evening: couples, after
 *  work groups, the tequila nerds at the counter, a cigar or two. */
export function agaveCast(it: Interior, now: Date): Figure[] {
  const plan = agavePlan(it.place)
  const when = agaveTime(now)
  const { bar } = plan
  const y = -DEPTH
  const black = uniform('#17130f', '#17130f')
  const spots: Spot[] = []
  if (when === 'closed') {
    spots.push({ key: 'bartender-1', at: [(bar.front + bar.back) / 2 + 0.1, bar.b0 + 2], to: [bar.front, bar.b0 + 2], y, role: 'agaveStaff', female: false, look: black, job: 'the bartender at Agave, the tequila bar on Roppongi-dori, polishing glasses and restocking before opening at 6:30 pm' })
    return castFrom(it, spots)
  }
  const lane = (bar.front + bar.back) / 2 + 0.1
  spots.push({ key: 'bartender-1', at: [lane, bar.b0 + 1.6], to: [bar.front, bar.b0 + 1.6], y, role: 'agaveStaff', female: false, look: black })
  // The second bartender grew up in Jalisco, where tequila comes from.
  const mx = when !== 'early'
  spots.push({
    key: 'bartender-2',
    at: [lane, bar.b1 - 1.8],
    to: [bar.front, bar.b1 - 1.8],
    y,
    role: 'agaveStaff',
    female: mx,
    look: black,
    who: mx ? { name: 'マリアナ', nameEn: 'Mariana', age: 34, occupation: 'bartender at Agave', spanish: 'native', english: 'conversational' } : { name: 'ハビエル', nameEn: 'Javier', age: 41, occupation: 'bartender at Agave', spanish: 'native', english: 'conversational' },
    job: `${mx ? 'Mariana (マリアナ)' : 'Javier (ハビエル)'}, a bartender at Agave in Roppongi who looks after the humidor and loves talking cigars as much as tequila. You grew up in Guadalajara, Jalisco, where tequila comes from, and came to Tokyo about ten years ago; you speak warm, good Japanese with a little accent, and Spanish is your own language`,
  })
  const share = agaveShare(when)
  // At the counter: alone or in twos.
  for (const c of agaveCounter(plan, when)) {
    const s = c.seat
    spots.push({ key: `counter-${c.i}`, at: s.at, to: s.to, y, role: 'agaveGuest', female: c.i % 3 === 1, sit: true, lift: 0.3, group: `c${Math.floor(c.i / 2)}`, ...(c.hold ? { hold: c.hold } : {}) })
  }
  // The lounge, a table at a time.
  const tables = new Map<string, Seat[]>()
  for (const s of plan.seats) if (s.where !== 'counter') tables.set(s.g!, [...(tables.get(s.g!) ?? []), s])
  let g = 0
  for (const [k, seats] of tables) {
    g++
    const h = Math.abs(Math.sin(g * 12.9898 + 7.7) * 43758.5) % 1
    if (h > share) continue
    const n = Math.min(seats.length, 2 + Math.floor(h * 10) % 3)
    seats.slice(0, n).forEach((s, i) => spots.push({ key: `${k}-${i}`, at: s.at, to: s.to, y, role: 'agaveGuest', female: (g + i) % 2 === 0, sit: true, group: k, hold: agaveHold(g * 5.3 + i * 1.7) }))
  }
  return castFrom(it, spots)
}
