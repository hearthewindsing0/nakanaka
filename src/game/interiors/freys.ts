// フレイズ フェイマス ピッツェリア (Frey's Famous Pizzeria), 4-5-15
// Roppongi, City Roppongi Daiichi Building 1F, open since April 2011:
// a small Neapolitan pizzeria "from Naples by way of New York". Laid out
// from the 2015 OpenKyoto photos, Tabelog's interior photos and reviews:
// 18 seats (ten at a high counter, two tables for four); white plaster
// walls and a wooden floor; a long counter with a pale wood top and cream
// metal stools with navy seats; behind it, along the wall, the kitchen: a
// marble bench for the dough, a chrome lever espresso machine and open
// white shelves, and in the back corner the brick wood-fired oven
// with its firewood stacked underneath; a glass case of toppings on the
// counter by the oven; and two little tables by the window. See freys.json.
//
// The room is fitted to the building outline in the game (see
// landmarks/Freys.tsx): `a` runs along the front, `b` into the building,
// in meters from the door.
import type { InteriorLayout, InteriorPlace } from '../interior'
import { toMap } from './antnbee'
import data from './freys.json'

export const FREYS = data

export type SignKey = keyof typeof data.signs

/** A box in the room: center (a, b), half sizes along a and b, height. */
export interface Box {
  a: number
  b: number
  ha: number
  hb: number
  h: number
  kind: 'counter' | 'kitchen' | 'marble' | 'stool' | 'table' | 'chair' | 'ledge' | 'oven' | 'case' | 'espresso' | 'shelf' | 'wc'
  /** Which way a chair faces (+1: +b, -1: -b). */
  face?: number
}

export interface FreysPlan {
  room: { a0: number; a1: number; b0: number; b1: number }
  boxes: Box[]
  /** Signs: [key, a, b]. */
  signs: [SignKey, number, number][]
  door: { a0: number; a1: number }
  ramp: { b0: number; b1: number; w: number }
  /** The side the kitchen is on (+1: +a); the tables are on the other. */
  side: number
  /** The kitchen wall's a, and the counter's front (guest side) a. */
  wall: number
  counter: { a: number; front: number; b0: number; b1: number }
  /** The oven: center and radius. */
  oven: { a: number; b: number; r: number }
  /** Seats: where a guest sits and what they face, and how high the seat is. */
  seats: { at: [number, number]; to: [number, number]; where: 'counter' | 'window' | 'table'; lift: number; table?: number }[]
}

export function freysPlan(p: InteriorPlace): FreysPlan {
  const r = p.room ?? { a0: -2.6, a1: 2.6, depth: 9 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const door = { a0: -0.5, a1: 0.5 }
  // The counter and kitchen are on your right as you walk in, the tables
  // down the left wall (as Henry remembers it). +a is always on your left
  // looking in (into the building is (-uy, ux) on a y-down map), so right
  // is -a.
  const side = -1
  const wall = side > 0 ? room.a1 : room.a0
  const other = side > 0 ? room.a0 : room.a1
  const inK = (d: number) => wall - side * d
  const inT = (d: number) => other + side * d
  const boxes: Box[] = []
  const signs: FreysPlan['signs'] = []
  const seats: FreysPlan['seats'] = []
  // The oven in the back corner of the kitchen side.
  const ovenR = Math.min(0.8, (D - 6) / 2.5 + 0.55)
  const oven = { a: inK(ovenR + 0.15), b: D - ovenR - 0.15, r: ovenR }
  boxes.push({ kind: 'oven', a: oven.a, b: oven.b, ha: ovenR, hb: ovenR, h: 2.1 })
  // The counter: from 2.3 m in, to just short of the oven; the kitchen
  // bench along the wall behind it, the staff lane between.
  const cb0 = 2.3
  const cb1 = Math.max(cb0 + 2.5, oven.b - ovenR - 0.25)
  const ca = inK(1.75)
  const front = ca - side * 0.32
  boxes.push({ kind: 'counter', a: ca, b: (cb0 + cb1) / 2, ha: 0.32, hb: (cb1 - cb0) / 2, h: 1.02 })
  // The kitchen bench: espresso and shelves by the front, marble for the
  // dough by the oven.
  const kb1 = oven.b - ovenR - 0.1
  const marble0 = Math.max(cb0 + 0.6, kb1 - 1.6)
  boxes.push({ kind: 'kitchen', a: inK(0.32), b: (1.2 + marble0) / 2, ha: 0.32, hb: (marble0 - 1.2) / 2, h: 0.9 })
  boxes.push({ kind: 'marble', a: inK(0.38), b: (marble0 + kb1) / 2, ha: 0.38, hb: (kb1 - marble0) / 2, h: 0.88 })
  boxes.push({ kind: 'espresso', a: inK(0.3), b: 1.75, ha: 0.25, hb: 0.38, h: 0.5 })
  boxes.push({ kind: 'shelf', a: inK(0.12), b: (1.2 + marble0) / 2 + 0.3, ha: 0.12, hb: Math.min(1.1, (marble0 - 1.2) / 2), h: 0.02 })
  // The glass case of toppings on the counter at the oven end.
  boxes.push({ kind: 'case', a: ca, b: cb1 - 0.55, ha: 0.26, hb: 0.42, h: 0.32 })
  // High stools down the guest side of the counter.
  const sa = front - side * 0.42
  for (let b = cb0 + 0.45; b <= cb1 - 0.3; b += 0.56) {
    boxes.push({ kind: 'stool', a: sa, b, ha: 0.17, hb: 0.17, h: 0.74 })
    seats.push({ at: [sa, b], to: [ca, b], where: 'counter', lift: 0.3 })
  }
  signs.push(['order', front - side * 0.6, cb0 + 0.2])
  signs.push(['menu', inK(0.1), (cb0 + cb1) / 2 - 0.4])
  signs.push(['oven', oven.a - side * 0.4, oven.b - ovenR - 0.6])
  signs.push(['beer', front - side * 0.6, cb0 + 2.2])
  // A ledge along the glass on the kitchen side of the door, two stools.
  const l0 = side > 0 ? door.a1 + 0.35 : inK(0.15)
  const l1 = side > 0 ? inK(0.15) : door.a0 - 0.35
  if (l1 - l0 >= 0.9) {
    boxes.push({ kind: 'ledge', a: (l0 + l1) / 2, b: 0.22, ha: (l1 - l0) / 2, hb: 0.17, h: 1.0 })
    const n = Math.max(1, Math.min(3, Math.floor((l1 - l0) / 0.6)))
    for (let k = 0; k < n; k++) {
      const a = l0 + ((l1 - l0) * (k + 0.5)) / n
      boxes.push({ kind: 'stool', a, b: 0.72, ha: 0.17, hb: 0.17, h: 0.74 })
      seats.push({ at: [a, 0.72], to: [a, -1], where: 'window', lift: 0.3 })
    }
  }
  signs.push(['takeout', (l0 + l1) / 2, 0.6])
  // Two tables for four down the other wall, long side out from it, a
  // pair of chairs each side.
  const tableBs = [1.95, 4.15].filter((b) => b + 1.0 < D - 1.0)
  tableBs.forEach((tb, ti) => {
    const ta = inT(0.62)
    boxes.push({ kind: 'table', a: ta, b: tb, ha: 0.55, hb: 0.38, h: 0.72 })
    for (const f of [-1, 1])
      for (const d of [-0.28, 0.28]) {
        const a = ta + d
        boxes.push({ kind: 'chair', a, b: tb + f * 0.7, ha: 0.2, hb: 0.2, h: 0.45, face: -f })
        seats.push({ at: [a, tb + f * 0.66], to: [a, tb], where: 'table', lift: 0, table: ti })
      }
  })
  if (tableBs.length) signs.push(['seats', inT(1.4), tableBs[0] - 0.2])
  // The restroom door on the back wall, table side.
  boxes.push({ kind: 'wc', a: inT(0.7), b: D - 0.06, ha: 0.45, hb: 0.06, h: 2.0 })
  signs.push(['smoking', inT(0.9), D - 1.6])
  signs.push(['exit', 0, 0.9])
  return {
    room,
    boxes,
    signs,
    door,
    ramp: { b0: -0.7, b1: 1.2, w: door.a1 - door.a0 },
    side,
    wall,
    counter: { a: ca, front, b0: cb0, b1: cb1 },
    oven,
    seats,
  }
}

/** What's going on: shut on Mondays and at night; the chef getting the
 *  oven going before and between services; open 11:30–14:30 and
 *  17:30–22:00, with the office lunch rush from Midtown and a full
 *  counter after seven. */
export type PizzaTime = 'shut' | 'prep' | 'quiet' | 'busy'

export function pizzaTime(date: Date): PizzaTime {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? ''
  if (get('weekday') === 'Mon') return 'shut'
  const m = Number(get('hour')) * 60 + Number(get('minute'))
  const at = (h: number, min = 0) => h * 60 + min
  if (m >= at(11, 30) && m < at(14, 30)) return m >= at(12) && m < at(13, 20) ? 'busy' : 'quiet'
  if (m >= at(17, 30) && m < at(22)) return m >= at(19) && m < at(21) ? 'busy' : 'quiet'
  if (m >= at(10) && m < at(23)) return 'prep'
  return 'shut'
}

/** The walkable layout, in map meters. */
export function freysLayout(p: InteriorPlace): InteriorLayout {
  const plan = freysPlan(p)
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
    // Stools and chairs stay walkable (people sit on them); the rest is
    // solid. Things on top of other things (case, espresso, shelf) and
    // the restroom door are part of what they stand on.
    blocks: plan.boxes
      .filter((s) => s.kind !== 'stool' && s.kind !== 'chair' && s.kind !== 'case' && s.kind !== 'espresso' && s.kind !== 'shelf' && s.kind !== 'wc')
      .map((s) => {
        const [x, y] = toMap(p, s.a, s.b)
        return { x, y, ax: ux, ay: uy, hl: s.ha, hd: s.hb, z }
      }),
    signs: plan.signs.map(([key, a, b]) => {
      const [x, y] = toMap(p, a, b)
      const s = data.signs[key]
      return { x, y, z, r: 0, t: s.t, en: s.en, c: '#c8102e', k: 'info' as const, n: s.n }
    }),
  }
}
