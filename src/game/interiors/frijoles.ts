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
  kind: 'line' | 'register' | 'kitchen' | 'fridge' | 'napkins' | 'window' | 'table'
}

export interface FrijolesPlan {
  room: { a0: number; a1: number; b0: number; b1: number }
  boxes: Box[]
  /** Signs: [key, a, b]. */
  signs: [SignKey, number, number][]
  /** Where the line starts (order) and ends (pay), along a; the counter's b. */
  line: { start: number; end: number; b: number }
  /** +1 when the line runs toward +a (start at -a, pay at +a). */
  dir: 1 | -1
  /** Seats: where someone sits, and the table they face. */
  seats: { at: [number, number]; to: [number, number] }[]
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
  // The line runs toward the roomier side, so you pay near the seats there.
  const dir: 1 | -1 = room.a1 >= -room.a0 ? 1 : -1
  // The counter across the room, the kitchen behind it against the back wall.
  const cb = Math.max(2.8, Math.min(D - 1.9, 4.6 + (D - 7.5) * 0.3))
  const lo = room.a0 + 0.7
  const hi = room.a1 - 0.7
  const start = dir > 0 ? lo : hi
  const end = dir > 0 ? hi : lo
  // The register is the last 1.2 m; the food line before it.
  const regMid = end - dir * 0.6
  const lineEnd = end - dir * 1.2
  boxes.push({ kind: 'line', a: (start + lineEnd) / 2, b: cb, ha: Math.abs(lineEnd - start) / 2, hb: 0.4, h: 0.95 })
  boxes.push({ kind: 'register', a: regMid, b: cb, ha: 0.6, hb: 0.4, h: 1.0 })
  if (D - cb > 1.5) boxes.push({ kind: 'kitchen', a: (room.a0 + room.a1) / 2, b: D - 0.4, ha: (room.a1 - room.a0) / 2 - 0.3, hb: 0.35, h: 0.92 })
  const span = lineEnd - start
  signs.push(['start', start + span * 0.12, cb - 0.9])
  signs.push(['fillings', start + span * 0.38, cb - 0.9])
  signs.push(['toppings', start + span * 0.65, cb - 0.9])
  signs.push(['salsa', start + span * 0.88, cb - 0.9])
  signs.push(['pay', regMid, cb - 0.9])
  // The glass-door drinks fridge stands behind the counter at the register
  // end, against the side wall (photos).
  const wallEnd = dir > 0 ? room.a1 : room.a0
  if (D - cb > 2.2) boxes.push({ kind: 'fridge', a: wallEnd - dir * 0.35, b: cb + 0.95, ha: 0.3, hb: 0.4, h: 1.9 })
  signs.push(['drinks', end - dir * 0.2, cb - 1.7])
  // Napkins and hot sauce on a shelf on the other side wall.
  const wallStart = dir > 0 ? room.a0 : room.a1
  const napB = Math.max(1.6, cb - 2.6)
  boxes.push({ kind: 'napkins', a: wallStart + dir * 0.25, b: napB, ha: 0.2, hb: 0.45, h: 1.0 })
  signs.push(['napkins', wallStart + dir * 0.8, napB])
  // Window seats: a counter along the glass either side of the door, chairs
  // facing out at the courtyard.
  const seats: FrijolesPlan['seats'] = []
  const runs: [number, number][] = [
    [room.a0 + 0.3, door.a0 - 0.7],
    [door.a1 + 0.7, room.a1 - 0.3],
  ]
  for (const [w0, w1] of runs) {
    if (w1 - w0 < 1.4) continue
    boxes.push({ kind: 'window', a: (w0 + w1) / 2, b: 0.38, ha: (w1 - w0) / 2, hb: 0.24, h: 0.72 })
    for (let a = w0 + 0.45; a <= w1 - 0.35; a += 0.75) seats.push({ at: [a, 0.98], to: [a, 0] })
  }
  // Small round tables for two between the window seats and the queue
  // lane, if there's room.
  const tb = (1.55 + cb - 1.3) / 2
  if (cb - 1.3 - 1.55 >= 1.2) {
    const a0 = room.a0 + 1.4
    const a1 = room.a1 - 1.4
    for (let a = a0; a <= a1 + 1e-6; a += 2.0) {
      if (Math.abs(a) < 1.2 || Math.abs(a - wallEnd) < 1.2) continue
      boxes.push({ kind: 'table', a, b: tb, ha: 0.32, hb: 0.32, h: 0.72 })
      for (const k of [-1, 1]) seats.push({ at: [a + k * 0.75, tb], to: [a, tb] })
    }
  }
  signs.push(['seats', door.a0 - dir * 1.4, 1.5])
  signs.push(['exit', 0, 0.25])
  signs.push(['terrace', 0, -2.6])
  return {
    room,
    boxes,
    signs,
    line: { start, end, b: cb },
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
