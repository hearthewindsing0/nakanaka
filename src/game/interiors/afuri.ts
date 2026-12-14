// AFURI 六本木交差点 (AFURI Roppongi Crossing), UF Building 4 1F, 4-9-4
// Roppongi, on Roppongi-dori a few doors east of the crossing: the yuzu
// shio ramen chain's late-night shop, opened 16 February 2014. Laid out
// from the designer's photos (eclary-design, 2014), a 2017 street photo
// and visit reports: a short flight of steps up from the pavement under a
// curved mint-green sign; inside, a long narrow room with one long wooden
// counter (thick, rounded orange-brown edge, dark front) that turns at the
// window end, black stools down a narrow aisle along a pale painted
// concrete wall, and behind the counter a big open stainless kitchen
// (noodle boilers, stock pots, the charcoal grill for the chāshū) under a
// black ceiling of ducts with bare Edison bulbs. 19 seats, all counter.
// Staff in black T-shirts and black caps. See afuri.json for the menu and
// sources.
//
// The room is fitted to the building outline in the game (see
// landmarks/Afuri.tsx): `a` runs along the front, `b` into the building,
// in meters from the door. The aisle side is a0; the kitchen is toward
// a1. The floor is RISE above the street, up the steps inside the door.
import type { InteriorLayout, InteriorPlace } from '../interior'
import { toMap } from './antnbee'
import data from './afuri.json'

export const AFURI = data

export type SignKey = keyof typeof data.signs

/** How far the shop floor is above the pavement (six steps up). */
export const RISE = 1.0
export const STEPS = 6

/** A box in the room: center (a, b), half sizes along a and b, height. */
export interface Box {
  a: number
  b: number
  ha: number
  hb: number
  h: number
  kind: 'counter' | 'ledge' | 'stool' | 'line' | 'boiler' | 'pots' | 'grill' | 'ticket' | 'water' | 'shelf'
}

export interface AfuriPlan {
  room: { a0: number; a1: number; b0: number; b1: number }
  boxes: Box[]
  signs: [SignKey, number, number][]
  door: { a0: number; a1: number }
  /** The steps up from the street, inside the door. */
  stairs: { a0: number; a1: number; b1: number }
  /** The counter: its front face along the aisle (a), from b0 to b1, and
   *  the window end's front face (b) from the aisle across to kEnd. */
  counter: { a: number; b0: number; b1: number; end: number; kEnd: number }
  /** The kitchen: between the counter and the far wall. */
  kitchen: { a0: number; a1: number; b0: number; b1: number }
  /** Where the stoves are along the far wall: boilers, stock pots, grill. */
  line: { boiler: number; pots: number; grill: number }
  /** Counter seats: where you sit, which way you face, and the seat number
   *  painted on the counter. */
  seats: { at: [number, number]; to: [number, number]; n: number; end?: boolean }[]
}

export function afuriPlan(p: InteriorPlace): AfuriPlan {
  const r = p.room ?? { a0: -0.7, a1: 3.4, depth: 10 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const W = room.a1 - room.a0
  const door = { a0: -0.5, a1: 0.5 }
  const stairs = { a0: -0.5, a1: 0.5, b1: 1.8 }
  const boxes: Box[] = []
  const signs: AfuriPlan['signs'] = []
  const seats: AfuriPlan['seats'] = []
  // Across the room: the aisle with the stools, then the counter, then the
  // kitchen. A narrow room keeps a narrower kitchen.
  const stoolA = room.a0 + 0.95
  const cA = room.a0 + 1.27
  const cDepth = 0.5
  const kA0 = cA + cDepth + 0.12
  // Along: the window end of the counter just past the top of the steps,
  // the long side to 1.6 m short of the back.
  const end = stairs.b1 + 0.2
  const cb1 = D - 1.6
  // Long side, and the window end across to the far wall.
  boxes.push({ kind: 'counter', a: cA + cDepth / 2, b: (end + cb1) / 2, ha: cDepth / 2, hb: (cb1 - end) / 2, h: 0.9 })
  const kEnd = room.a1 - 0.12
  boxes.push({ kind: 'counter', a: (cA + cDepth + kEnd) / 2, b: end + cDepth / 2, ha: (kEnd - cA - cDepth) / 2, hb: cDepth / 2, h: 0.9 })
  // The raised ledge on the kitchen side where the bowls are put up.
  boxes.push({ kind: 'ledge', a: cA + cDepth - 0.06, b: (end + cDepth + cb1) / 2, ha: 0.06, hb: (cb1 - end - cDepth) / 2, h: 1.14 })
  boxes.push({ kind: 'ledge', a: (cA + kEnd) / 2, b: end + cDepth - 0.06, ha: (kEnd - cA) / 2, hb: 0.06, h: 1.14 })
  // Stools down the long side, numbered from the window end.
  let n = 1
  for (let b = end + 0.55; b <= cb1 - 0.25; b += 0.6) {
    boxes.push({ kind: 'stool', a: stoolA, b, ha: 0.17, hb: 0.17, h: 0.62 })
    seats.push({ at: [stoolA + 0.02, b], to: [cA + 1, b], n: n++ })
  }
  // And along the window end, backs to the glass, facing the kitchen.
  const endStools: number[] = []
  for (let a = stairs.a1 + 0.95; a <= kEnd - 0.3; a += 0.6) endStools.push(a)
  for (const a of endStools) {
    boxes.push({ kind: 'stool', a, b: end - 0.32, ha: 0.17, hb: 0.17, h: 0.62 })
    seats.push({ at: [a, end - 0.3], to: [a, end + 1], n: n++, end: true })
  }
  // The ticket machine in the corner by the glass, beside the top step,
  // facing into the room.
  boxes.push({ kind: 'ticket', a: stairs.a1 + 0.38, b: 0.32, ha: 0.3, hb: 0.25, h: 1.75 })
  // The kitchen: the cooking line along the far wall (boilers by the
  // window, then the stock pots, the charcoal grill at the back), steel
  // work tables at the back.
  const kitchen = { a0: kA0, a1: room.a1, b0: end + cDepth, b1: D }
  const lineA = room.a1 - 0.38
  const span = D - 0.3 - (end + cDepth + 0.2)
  const line = { boiler: end + cDepth + 0.2 + span * 0.15, pots: end + cDepth + 0.2 + span * 0.45, grill: end + cDepth + 0.2 + span * 0.75 }
  boxes.push({ kind: 'line', a: lineA, b: (kitchen.b0 + 0.2 + D - 0.3) / 2, ha: 0.36, hb: (D - 0.3 - kitchen.b0 - 0.2) / 2, h: 0.88 })
  boxes.push({ kind: 'boiler', a: lineA, b: line.boiler, ha: 0.36, hb: 0.55, h: 0.92 })
  boxes.push({ kind: 'pots', a: lineA, b: line.pots, ha: 0.36, hb: 0.6, h: 0.5 })
  boxes.push({ kind: 'grill', a: lineA, b: line.grill, ha: 0.33, hb: 0.42, h: 0.9 })
  // Back of the kitchen: a steel table across, a shelf of bowls.
  if (W >= 3.6) boxes.push({ kind: 'shelf', a: (kA0 + lineA - 0.36) / 2, b: D - 0.35, ha: Math.max(0.2, (lineA - 0.36 - kA0) / 2 - 0.1), hb: 0.28, h: 0.88 })
  // Water and cups on the aisle wall at the back, by the restroom.
  boxes.push({ kind: 'water', a: room.a0 + 0.2, b: cb1 + 0.55, ha: 0.2, hb: 0.3, h: 1.05 })
  signs.push(['ticket', stairs.a1 + 0.38, 0.9])
  signs.push(['menu', room.a0 + 0.5, end + 1.6])
  signs.push(['counter', room.a0 + 0.5, (end + cb1) / 2 + 0.6])
  signs.push(['grill', (kA0 + lineA) / 2, line.grill])
  signs.push(['water', room.a0 + 0.5, cb1 + 0.4])
  signs.push(['toilet', room.a0 + 0.5, D - 0.5])
  signs.push(['exit', 0, 1.0])
  return { room, boxes, signs, door, stairs, counter: { a: cA, b0: end, b1: cb1, end, kEnd }, kitchen, line, seats }
}

/** What's on: closed 5:00 to 11:00; a lunch rush, a slow afternoon, the
 *  dinner rush, a steady evening, and the after-drinks rush when the bars
 *  and clubs round the crossing empty out (midnight to 3). */
export type RamenTime = 'closed' | 'lunch' | 'quiet' | 'steady' | 'dinner' | 'late'

export function ramenTime(date: Date): RamenTime {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const get = (t: string) => Number(parts.find((x) => x.type === t)?.value ?? 0)
  const m = get('hour') * 60 + get('minute')
  if (m >= 5 * 60 && m < 11 * 60) return 'closed'
  if (m >= 11 * 60 + 45 && m < 13 * 60 + 45) return 'lunch'
  if (m >= 14 * 60 && m < 18 * 60) return 'quiet'
  if (m >= 18 * 60 + 30 && m < 21 * 60) return 'dinner'
  if (m < 3 * 60 + 30) return 'late'
  return 'steady'
}

/** The walkable layout, in map meters. The floor is RISE up from the
 *  street; the steps come up inside the door. */
export function afuriLayout(p: InteriorPlace): InteriorLayout {
  const plan = afuriPlan(p)
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const z = p.z + RISE
  const { room, stairs } = plan
  const rect = (a0: number, b0: number, a1: number, b1: number) => [toMap(p, a0, b0), toMap(p, a1, b0), toMap(p, a1, b1), toMap(p, a0, b1)].flat()
  const [ax, ay] = toMap(p, 0, -0.45)
  const [bx, by] = toMap(p, 0, stairs.b1)
  return {
    z,
    floors: [
      // Past the top of the steps, all the way across; and beside the
      // steps, where the window seats and the ticket machine are.
      { kind: 'concourse', z, p: rect(room.a0, stairs.b1 - 0.05, room.a1, room.b1) },
      { kind: 'concourse', z, p: rect(stairs.a1 + 0.12, room.b0 + 0.08, room.a1, stairs.b1) },
    ],
    ramps: [{ kind: 'stairs', exit: 1, ax, ay, bx, by, w: stairs.a1 - stairs.a0, za: p.z, zb: z }],
    // The counter, the kitchen line and the machines are solid; the stools
    // aren't (the aisle is narrow, and people sit on them).
    blocks: plan.boxes
      .filter((s) => s.kind !== 'stool' && s.kind !== 'ledge')
      .map((s) => {
        const [x, y] = toMap(p, s.a, s.b)
        return { x, y, ax: ux, ay: uy, hl: s.ha, hd: s.hb, z }
      }),
    signs: plan.signs.map(([key, a, b]) => {
      const [x, y] = toMap(p, a, b)
      const s = data.signs[key]
      return { x, y, z, r: 0, t: s.t, en: s.en, c: '#2f8f74', k: 'info' as const, n: s.n }
    }),
  }
}
