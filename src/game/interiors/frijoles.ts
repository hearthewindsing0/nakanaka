// Frijoles (フリホーレス) Roppongi, ground floor of the Piramide building
// (6-6-9), facing its courtyard: a burrito and taco counter since 2011.
// Laid out the way the reviews and photos describe it: a cafeteria line
// along white counters behind a chrome sneeze guard, where you order at one
// end, pick fillings and toppings as you move along, and pay at the other;
// the kitchen (grill, rice and beans) behind, the drinks fridge on the
// staff side; a wooden counter along the glass with aluminium chairs, small
// round tables, and the terrace outside (frijoles.json for sources; Japan
// Travel's 2011 photo gallery and the shop's 2024 Tabelog photos).
//
// The room is fitted to the building outline in the game (see
// landmarks/Frijoles.tsx): `a` runs along the front, `b` into the building,
// in meters from the door.
import type { InteriorLayout, InteriorPlace } from '../interior'
import { toMap } from './antnbee'
import data from './frijoles.json'

export const FRIJOLES = data

export type SignKey = keyof typeof data.signs

/** A box in the room: center (a, b), half sizes along a and b, height. */
export interface Box {
  a: number
  b: number
  ha: number
  hb: number
  h: number
  kind: 'line' | 'corner' | 'leg' | 'register' | 'bar' | 'kitchen' | 'fridge' | 'napkins' | 'window' | 'table'
}

export interface FrijolesPlan {
  room: { a0: number; a1: number; b0: number; b1: number }
  boxes: Box[]
  /** Signs: [key, a, b]. */
  signs: [SignKey, number, number][]
  /** The food line across the front of the room, a few meters in from the
   *  glass: where it starts at the side wall (order) and where it turns,
   *  along a; its b. */
  line: { start: number; end: number; b: number }
  /** The leg that runs back into the room after the curve, in line with
   *  the door: its a, where it starts and ends (b), the register's middle,
   *  and the two-seat counter behind it, from the register to the side
   *  wall (its two ends along a, at b = reg). */
  leg: { a: number; top: number; end: number; reg: number; bar: [number, number] | null }
  /** The curve's radius (its center is at (line.end, line.b + R)). */
  R: number
  /** +1 when the line runs toward +a (start at -a, pay at +a); customers
   *  are on the -b side of the line and the +dir side of the leg. */
  dir: 1 | -1
  /** Seats: where someone sits, and the table they face. */
  seats: { kind: 'window' | 'table' | 'bar'; at: [number, number]; to: [number, number] }[]
  door: { a0: number; a1: number }
  ramp: { b0: number; b1: number; w: number }
}

/** Is the place open (11:00 to 21:00, every day; Tokyo time)? */
export function frijolesOpen(now: Date) {
  const h = ((now.getUTCHours() + 9) % 24) + now.getUTCMinutes() / 60
  return h >= data.open[0] && h < data.open[1]
}

/** Lunch rush: a longer line. */
export function frijolesRush(now: Date) {
  const h = ((now.getUTCHours() + 9) % 24) + now.getUTCMinutes() / 60
  return (h >= 11.75 && h < 13.5) || (h >= 18.5 && h < 19.5)
}

export function frijolesPlan(p: InteriorPlace): FrijolesPlan {
  const r = p.room ?? { a0: -4.5, a1: 4.5, depth: 8 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const boxes: Box[] = []
  const signs: FrijolesPlan['signs'] = []
  const door = { a0: -0.6, a1: 0.6 }
  // Henry's sketch of the real place (2026-12-13): the counter starts at
  // the side wall a couple of meters in from the glass, runs across the
  // room toward the door's line, curves, and runs straight back into the
  // room, in line with the door, to the register; past the register a bit
  // of counter where two people sit. Staff work inside the bend (and at
  // the kitchen along the back wall); customers queue along the outside.
  // The line starts on the narrower side, so the seats get the roomier one.
  const dir: 1 | -1 = room.a1 >= -room.a0 ? 1 : -1
  const wallStart = dir > 0 ? room.a0 : room.a1
  const wallEnd = dir > 0 ? room.a1 : room.a0
  const R = 0.8
  const cb = Math.max(2.1, Math.min(2.6, D * 0.27))
  const legA = dir > 0 ? Math.max(0, wallStart + 3.2) : Math.min(0, wallStart - 3.2)
  const turn = legA - dir * R
  const start = wallStart + dir * 0.7
  const legB0 = cb + R
  const regB = Math.min(D - 2.4, legB0 + 3.2)
  const legB1 = regB - 0.6
  // The two-seat counter runs from the register back to the side wall
  // (Henry's second sketch), the two seats on its far side.
  const barA0 = legA - dir * 0.45
  const barA1 = wallStart + dir * 0.05
  boxes.push({ kind: 'line', a: (wallStart + dir * 0.05 + turn) / 2, b: cb, ha: Math.abs(turn - wallStart - dir * 0.05) / 2, hb: 0.4, h: 0.95 })
  boxes.push({ kind: 'corner', a: turn + (dir * R) / 2, b: cb + R / 2, ha: R / 2 + 0.2, hb: R / 2 + 0.2, h: 0.95 })
  if (legB1 - legB0 > 0.3) boxes.push({ kind: 'leg', a: legA, b: (legB0 + legB1) / 2, ha: 0.4, hb: (legB1 - legB0) / 2, h: 0.95 })
  boxes.push({ kind: 'register', a: legA, b: regB, ha: 0.4, hb: 0.6, h: 1.0 })
  const hasBar = Math.abs(barA1 - barA0) >= 2.5 && regB + 1.5 < D - 0.75
  if (hasBar) boxes.push({ kind: 'bar', a: (barA0 + barA1) / 2, b: regB, ha: Math.abs(barA1 - barA0) / 2, hb: 0.4, h: 0.75 })
  // The kitchen along the back wall on the staff side of the leg.
  const k0 = wallStart + dir * 0.3
  const k1 = legA - dir * 0.55
  if (Math.abs(k1 - k0) > 1.5) boxes.push({ kind: 'kitchen', a: (k0 + k1) / 2, b: D - 0.4, ha: Math.abs(k1 - k0) / 2, hb: 0.35, h: 0.92 })
  const span = turn - start
  signs.push(['start', start + span * 0.1, cb - 0.9])
  signs.push(['fillings', start + span * 0.6, cb - 0.9])
  signs.push(['toppings', legA + dir * 0.9, legB0 + 0.3])
  signs.push(['salsa', legA + dir * 0.9, (legB0 + legB1) / 2 + 0.6])
  signs.push(['pay', legA + dir * 0.95, regB])
  // The glass-door drinks fridge on the staff side, against the side wall.
  boxes.push({ kind: 'fridge', a: wallStart + dir * 0.35, b: Math.min(D - 1.6, cb + 2.2), ha: 0.3, hb: 0.4, h: 1.9 })
  signs.push(['drinks', wallStart + dir * 0.9, Math.min(D - 1.6, cb + 2.2)])
  // A counter with stools along the seats' side wall, from the window
  // counter back to about the register (Henry's second sketch); napkins and
  // hot sauce on a shelf past its far end.
  const wb0 = 2.0
  const wb1 = Math.min(D - 1.6, regB + 0.8)
  const wallBar = wb1 - wb0 >= 1.5
  if (wallBar) boxes.push({ kind: 'window', a: wallEnd - dir * 0.25, b: (wb0 + wb1) / 2, ha: 0.25, hb: (wb1 - wb0) / 2, h: 0.72 })
  const napB = wallBar ? Math.min(D - 0.9, wb1 + 0.7) : Math.min(D - 1.5, cb + 1.8)
  boxes.push({ kind: 'napkins', a: wallEnd - dir * 0.25, b: napB, ha: 0.2, hb: 0.45, h: 1.0 })
  signs.push(['napkins', wallEnd - dir * 0.8, napB])
  const seats: FrijolesPlan['seats'] = []
  // Two seats at the counter behind the register, on its far side.
  if (hasBar) for (const k of [2.0, 3.0]) seats.push({ kind: 'bar', at: [legA - dir * k, regB + 0.95], to: [legA - dir * k, regB] })
  // Stools along the wall counter, facing the wall.
  if (wallBar) for (let b = wb0 + 0.45; b <= wb1 - 0.35; b += 0.8) seats.push({ kind: 'window', at: [wallEnd - dir * 0.95, b], to: [wallEnd, b] })
  // A wooden counter along the glass on the seats' side of the door; the
  // queue has the glass on the other side.
  const w0 = dir > 0 ? door.a1 + 0.7 : room.a0 + 0.3
  const w1 = dir > 0 ? room.a1 - 0.3 : door.a0 - 0.7
  if (w1 - w0 >= 1.4) {
    boxes.push({ kind: 'window', a: (w0 + w1) / 2, b: 0.38, ha: (w1 - w0) / 2, hb: 0.24, h: 0.72 })
    for (let a = w0 + 0.45; a <= w1 - 0.35; a += 0.75) seats.push({ kind: 'window', at: [a, 0.98], to: [a, 0] })
  }
  // Small round tables for two between the leg's queue and the wall
  // counter, the two chairs either side along b.
  const ta = legA + dir * 2.2
  if (dir * (wallEnd - ta) >= 1.9)
    for (let b = 2.7; b + 0.75 < D - 1.0; b += 1.9) {
      boxes.push({ kind: 'table', a: ta, b, ha: 0.32, hb: 0.32, h: 0.72 })
      for (const k of [-1, 1]) seats.push({ kind: 'table', at: [ta, b + k * 0.72], to: [ta, b] })
    }
  signs.push(['seats', legA + dir * 2.6, 1.55])
  signs.push(['exit', 0, 0.25])
  signs.push(['terrace', 0, -2.6])
  return {
    room,
    boxes,
    signs,
    line: { start, end: turn, b: cb },
    leg: { a: legA, top: legB0, end: legB1, reg: regB, bar: hasBar ? [barA0, barA1] : null },
    R,
    dir,
    seats,
    door,
    ramp: { b0: -0.7, b1: 1.2, w: door.a1 - door.a0 },
  }
}

/** The walkable layout, in map meters. */
export function frijolesLayout(p: InteriorPlace): InteriorLayout {
  const plan = frijolesPlan(p)
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const z = p.z
  const { room, ramp } = plan
  const rect = (a0: number, b0: number, a1: number, b1: number) => [toMap(p, a0, b0), toMap(p, a1, b0), toMap(p, a1, b1), toMap(p, a0, b1)].flat()
  const [ax, ay] = toMap(p, 0, ramp.b0)
  const [bx, by] = toMap(p, 0, ramp.b1)
  return {
    z,
    floors: [{ kind: 'concourse', z, p: rect(room.a0, room.b0 + 0.05, room.a1, room.b1) }],
    ramps: [{ kind: 'stairs', exit: 1, ax, ay, bx, by, w: ramp.w, za: z, zb: z }],
    blocks: plan.boxes.map((s) => {
      const [x, y] = toMap(p, s.a, s.b)
      return { x, y, ax: ux, ay: uy, hl: s.ha, hd: s.hb, z }
    }),
    signs: plan.signs
      .filter(([key]) => key !== 'terrace')
      .map(([key, a, b]) => {
        const [x, y] = toMap(p, a, b)
        const s = data.signs[key]
        return { x, y, z, r: 0, t: s.t, en: s.en, c: '#7a1f1f', k: 'info' as const, n: s.n }
      }),
  }
}
