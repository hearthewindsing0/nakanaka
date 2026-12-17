// ソフトバンク六本木, the SoftBank shop on the ground floor of the MUFG
// bank building (4-9-7 Roppongi) on the corner of Roppongi Crossing. Laid
// out like a mid-2010s SoftBank shop: white and silver, Pepper the robot
// by the door, the reception (受付) with the number-ticket machine on one
// side, display tables of demo phones by the window, a wall of cases and
// chargers, rows of waiting chairs, the "now calling" screen, and the
// numbered counters across the back where you sit down with a clerk.
//
// You buy your phone or SIM here (PhoneShop.tsx), at the reception or a
// counter: see `atDesk`.
//
// Fitted to the building's outline: `a` along the front, `b` in.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace } from '../interior'
import { placeFrame } from '../interiors/people'
import data from './softbank.json'
import { castFrom, findHost, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Spot } from './kit'
import type { Figure } from '../interiors/people'

export const SOFTBANK = data
export const SOFTBANK_H = 2.8

const WHERE = { poi: /^ソフトバンクショップ|^ソフトバンク六本木/, pin: { roppongi: [1111.8, 930.2] as [number, number] }, r: 10 }

export function softbankFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'softbank', at: 'pin', maxHalf: 5.5, maxDepth: 11, minLen: 6 }) : null
}

export const softbankDoor = (map: GameMap | null, tiles: MapTile[]) => softbankFront(map, tiles)?.door ?? null

export interface SoftbankPlan extends Plan {
  /** Reception side (+1: +a). */
  side: number
  reception: { a: number; b: number }
  /** The counters across the back: center a of each, and the b of the
   *  counter top. */
  counters: number[]
  counterB: number
}

export function softbankPlan(p: InteriorPlace): SoftbankPlan {
  const r = p.room ?? { a0: -5, a1: 5, depth: 10 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: Math.max(6.5, Math.min(r.depth, 11)) }
  const D = room.b1
  const W = room.a1 - room.a0
  const mid = (room.a0 + room.a1) / 2
  const door = { a0: -0.9, a1: 0.9 }
  // Reception on the side with more room; display tables on the other.
  const side = room.a1 > -room.a0 ? 1 : -1
  const wallR = side > 0 ? room.a1 : room.a0
  const wallC = side > 0 ? room.a0 : room.a1
  const boxes: Box[] = []
  const signs: Plan['signs'] = []
  // Pepper, just inside the door on the display side.
  boxes.push({ kind: 'pepper', a: -side * 1.5, b: 0.9, ha: 0.25, hb: 0.25, h: 1.2, face: -1 })
  signs.push({ key: 'pepper', a: -side * 1.5, b: 1.3 })
  // Reception: a white podium facing the door, ticket machine beside it.
  const recA = side * Math.min(2.4, Math.abs(wallR) - 1.4)
  const reception = { a: recA, b: 2.0 }
  boxes.push({ kind: 'reception', a: recA, b: 2.0, ha: 0.75, hb: 0.3, h: 1.05, face: -1 })
  boxes.push({ kind: 'ticket', a: recA - side * 1.15, b: 1.9, ha: 0.22, hb: 0.2, h: 1.3, face: -1 })
  signs.push({ key: 'reception', a: recA, b: 1.4 })
  signs.push({ key: 'ticket', a: recA - side * 1.15, b: 1.3 })
  // Counters across the back: 1.7 m booths, the clerk behind, a stool in
  // front.
  const counterB = D - 1.25
  const booths = Math.max(2, Math.min(4, Math.floor((W - 0.6) / 1.75)))
  const counters: number[] = []
  const c0 = mid - ((booths - 1) * 1.75) / 2
  for (let k = 0; k < booths; k++) counters.push(c0 + k * 1.75)
  boxes.push({ kind: 'counter', a: mid, b: counterB, ha: (booths * 1.75) / 2, hb: 0.35, h: 0.72, face: -1 })
  for (let k = 0; k <= booths; k++) boxes.push({ kind: 'divider', a: c0 - 0.875 + k * 1.75, b: counterB - 0.1, ha: 0.03, hb: 0.42, h: 0.5, y: 0.72, solid: false })
  counters.forEach((a, k) => boxes.push({ kind: 'stool', a, b: counterB - 0.85, ha: 0.24, hb: 0.24, h: 0.46, solid: false, v: k }))
  boxes.push({ kind: 'backwall', a: mid, b: D - 0.12, ha: W / 2 - 0.05, hb: 0.1, h: SOFTBANK_H - 0.05, solid: false })
  signs.push({ key: 'counter', a: mid, b: counterB - 2.3 })
  // The "now calling" screen, on the back wall over the counters (drawn),
  // read from the waiting chairs.
  signs.push({ key: 'screen', a: mid + side * 1.6, b: counterB - 2.2 })
  // Waiting chairs: two rows of linked seats facing the counters, on the
  // reception side, in the middle of the floor.
  const seatsA = side * Math.min(1.9, Math.abs(wallR) - 1.6)
  const rowW = Math.min(2.4, Math.abs(wallR - seatsA) * 2 - 0.8, W / 2 - 0.4)
  const rows = D >= 8.5 ? [counterB - 2.9, counterB - 4.1] : [counterB - 2.9]
  rows.filter((b) => b > 3.2).forEach((b, k) => boxes.push({ kind: 'chairs', a: seatsA, b, ha: rowW / 2, hb: 0.28, h: 0.45, solid: false, face: 1, v: k }))
  signs.push({ key: 'waiting', a: seatsA, b: rows[0] - 0.7 })
  // Demo phones: two low white tables by the window, display side.
  const tA = wallC + side * 1.5
  boxes.push({ kind: 'table', a: tA, b: 2.4, ha: 0.55, hb: 0.85, h: 0.9 })
  if (D >= 8) boxes.push({ kind: 'table', a: tA, b: 4.6, ha: 0.55, hb: 0.85, h: 0.9 })
  signs.push({ key: 'phones', a: tA + side * 0.9, b: 3.0 })
  // Accessories on the wall behind the tables.
  const accB1 = Math.min(D - 2.4, 7.5)
  boxes.push({ kind: 'accessories', a: wallC + side * 0.22, b: (1.2 + accB1) / 2, ha: 0.2, hb: (accB1 - 1.2) / 2, h: 2.1, face: side })
  signs.push({ key: 'accessories', a: wallC + side * 1.0, b: accB1 - 0.6 })
  return {
    room,
    floors: [{ ...room, b0: 0.05, y: 0 }],
    stairs: [],
    boxes,
    signs,
    seats: [],
    door,
    side,
    reception,
    counters,
    counterB,
  }
}

export function softbankLayout(p: InteriorPlace) {
  return layoutOf(p, softbankPlan(p), data.signs, '#9aa3ad')
}

/** Whether a map point is at the reception or in front of the counters,
 *  where you can buy a phone. */
export function atDesk(it: Interior, x: number, y: number) {
  const plan = softbankPlan(it.place)
  const [a, b] = localOf(it, x, y)
  const rec = Math.hypot(a - plan.reception.a, b - (plan.reception.b - 0.9)) < 1.3
  const counter = b > plan.counterB - 1.9 && a > plan.counters[0] - 1.1 && a < plan.counters[plan.counters.length - 1] + 1.1
  return rec || counter
}

/** The counter you get called to: its index (clerk key `clerk-<k>`), the
 *  number over it, and where you stand at it (local a, b). */
export function calledCounter(plan: SoftbankPlan) {
  const k = Math.min(1, plan.counters.length - 1)
  return { k, n: plan.counters.length - k, at: [plan.counters[k], plan.counterB - 1.4] as [number, number] }
}

/** Map points to walk from (x, y) to your counter: round the waiting
 *  chairs, down the aisle in the middle. */
export function walkToCounter(it: Interior, x: number, y: number): [number, number][] {
  const plan = softbankPlan(it.place)
  const toMap = placeFrame(it.place)
  const { at } = calledCounter(plan)
  const aisle = (plan.room.a0 + plan.room.a1) / 2 - plan.side * 0.3
  const [, b] = localOf(it, x, y)
  const path: [number, number][] = []
  if (b < plan.counterB - 2.2) {
    // From the reception: out in front of it first (the ticket machine is
    // beside it), then up the aisle.
    path.push(toMap(aisle, b < 2.6 ? 0.8 : b))
    path.push(toMap(aisle, plan.counterB - 1.8))
  }
  path.push(toMap(at[0], at[1]))
  return path
}

function localOf(it: Interior, x: number, y: number): [number, number] {
  const p = it.place
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const dx = x - p.x
  const dy = y - p.y
  return [dx * ux + dy * uy, -dx * uy + dy * ux]
}

/** Open 10:00 to 20:00. Busier at lunch, after work and at weekends. */
export type SoftbankTime = 'closed' | 'quiet' | 'busy'

export function softbankTime(date: Date): SoftbankTime {
  const { wd, m } = tokyoTime(date)
  if (m < 600 || m >= 1200) return 'closed'
  if (wd === 0 || wd === 6 || (m >= 720 && m < 810) || m >= 1050) return 'busy'
  return 'quiet'
}

export const softbankOpen = (date: Date) => softbankTime(date) !== 'closed'

/** Staff in white shirts and dark vests; customers at the counters, in
 *  the chairs with their number, trying the demo phones. */
export function softbankCast(it: Interior, now: Date): Figure[] {
  const plan = softbankPlan(it.place)
  const when = softbankTime(now)
  if (when === 'closed') return []
  const { reception, counters, counterB, side, room } = plan
  const look = uniform('#f4f5f7', '#22262d')
  const vest = (id: string, female: boolean) => ({ ...look(id, female), bag: '#2b2f36' })
  const spots: Spot[] = [
    { key: 'reception', at: [reception.a, reception.b + 0.65], to: [reception.a, 0], role: 'softbankStaff', female: true, look: vest },
  ]
  const yours = calledCounter(plan).k
  counters.forEach((a, k) => {
    // Every counter staffed when busy; when quiet every other one, always
    // with yours (the one you get called to), which stays free for you.
    if (when === 'quiet' && k % 2 !== yours % 2) return
    spots.push({ key: `clerk-${k}`, at: [a, counterB + 0.7], to: [a, counterB - 2], role: 'softbankStaff', female: k % 2 === 0, look: vest })
    if (k !== yours) spots.push({ key: `customer-${k}`, at: [a, counterB - 0.85], to: [a, counterB], role: 'softbankGuest', female: k % 2 === 1, sit: true })
  })
  const chairs = plan.boxes.filter((b) => b.kind === 'chairs')
  const waiting = when === 'busy' ? 4 : 1
  for (let k = 0; k < waiting && chairs.length; k++) {
    const c = chairs[k % chairs.length]
    const a = c.a - c.ha + 0.35 + Math.floor(k / chairs.length) * 1.1 + (k % 2) * 0.55
    spots.push({ key: `wait-${k}`, at: [Math.min(c.a + c.ha - 0.3, a), c.b], to: [Math.min(c.a + c.ha - 0.3, a), counterB], role: 'softbankGuest', female: k % 2 === 0, sit: true })
  }
  const tables = plan.boxes.filter((b) => b.kind === 'table')
  const wallC = side > 0 ? room.a0 : room.a1
  tables.slice(0, when === 'busy' ? 2 : 1).forEach((t, k) => spots.push({ key: `try-${k}`, at: [t.a + side * (t.ha + 0.45), t.b + 0.2], to: [t.a, t.b], role: 'softbankGuest', female: k === 0 }))
  if (when === 'busy') spots.push({ key: 'cases', at: [wallC + side * 1.0, 6.0], to: [wallC, 6.0], role: 'softbankGuest', female: false })
  return castFrom(it, spots)
}
