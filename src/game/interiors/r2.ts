// R2 Supperclub (アールツーサパークラブ), 7-14-23 Roppongi, the ground floor
// on the corner of Round Cross Roppongi, across the lane from Feria and
// Shamrock. Built as it was in the mid-2010s, before its 2016 refit (which
// kept the bar): from the photos of that time, one big dark room behind
// glass on two sides, a concrete floor, cream walls over dark panelling,
// a dark wood ceiling with little spotlights, and in the middle a large
// square bar you can sit at from three sides, bottles stacked on an island
// inside it; a big red painting on the solid wall over a run of leather
// banquettes; dining tables by the windows; jazz (later a DJ) in the back
// corner.
//
// Local meters from the door (landmarks/R2.tsx): `a` along the street
// front, `b` into the building; the corner (glass round it) is at one end
// of `a`, given by the place's `corner` spot.
import type { InteriorLayout, InteriorPlace } from '../interior'
import { toMap } from './antnbee'
import data from './r2.json'

export const R2 = data

export type SignKey = keyof typeof data.signs

export interface Box {
  kind: 'counter' | 'island' | 'backbar' | 'stool' | 'banquette' | 'table' | 'chair' | 'high' | 'dj' | 'piano' | 'plant'
  a: number
  b: number
  ha: number
  hb: number
  h: number
  /** Which way a seat or banquette faces, along a (±1) or b (±2). */
  face?: number
}

export type Seat = { at: [number, number]; to: [number, number]; zone: 'stool' | 'banquette' | 'dining' }

export interface R2Plan {
  room: { a0: number; a1: number; b0: number; b1: number }
  /** The glass side wall's a (the corner's end), and which way it is (±1). */
  win: number
  side: number
  door: { a0: number; a1: number }
  ramp: { b0: number; b1: number; w: number }
  /** The square bar: center, outer half size, counter depth; the staff gap
   *  is at its back corner on the window side. */
  bar: { a: number; b: number; h: number; d: number }
  boxes: Box[]
  seats: Seat[]
  signs: [SignKey, number, number][]
  /** The solid wall (banquettes, the painting). */
  solid: number
  dj: [number, number]
}

/** The corner's local a, from the place's `corner` spot. */
export function cornerA(p: InteriorPlace) {
  const len = Math.hypot(p.ux, p.uy) || 1
  const c = p.spots?.corner
  if (!c) return p.room?.a0 ?? -7
  return ((c[0] - p.x) * p.ux + (c[1] - p.y) * p.uy) / len
}

export function r2Plan(p: InteriorPlace): R2Plan {
  const r = p.room ?? { a0: -7, a1: 8, depth: 12 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const side = cornerA(p) < (r.a0 + r.a1) / 2 ? -1 : 1
  const win = side < 0 ? room.a0 : room.a1
  const solid = side < 0 ? room.a1 : room.a0
  const into = (wall: number, d: number) => wall - Math.sign(wall - (room.a0 + room.a1) / 2) * d
  const boxes: Box[] = []
  const seats: Seat[] = []
  // The square bar, a little toward the window from the middle so the
  // banquette side has room for tables.
  const H = Math.min(2.4, (D - 6) / 2)
  const d = 0.62
  const bar = { a: (room.a0 + room.a1) / 2 + side * 0.4, b: Math.max(H + 2.9, D * 0.47), h: H, d }
  const s = side
  // Counters: front, the solid side, the window side (stopping short of
  // the back for the staff gap), and the back bar across the back.
  boxes.push({ kind: 'counter', a: bar.a, b: bar.b - H + d / 2, ha: H, hb: d / 2, h: 1.08 })
  boxes.push({ kind: 'counter', a: bar.a - s * (H - d / 2), b: bar.b + d / 2, ha: d / 2, hb: H - d / 2, h: 1.08 })
  boxes.push({ kind: 'counter', a: bar.a + s * (H - d / 2), b: bar.b - 0.5 + d / 2, ha: d / 2, hb: H - d / 2 - 0.5, h: 1.08 })
  boxes.push({ kind: 'backbar', a: bar.a - s * 0.5, b: bar.b + H - 0.25, ha: H - 0.5, hb: 0.25, h: 0.95 })
  boxes.push({ kind: 'island', a: bar.a, b: bar.b + 0.1, ha: 0.55, hb: 0.55, h: 2.4 })
  // Stools round three sides.
  for (let a = bar.a - H + 0.45; a <= bar.a + H - 0.4; a += 0.68) {
    boxes.push({ kind: 'stool', a, b: bar.b - H - 0.5, ha: 0.17, hb: 0.17, h: 0.76 })
    seats.push({ at: [a, bar.b - H - 0.5], to: [a, bar.b - H], zone: 'stool' })
  }
  for (const k of [-1, 1]) {
    const aS = bar.a + k * s * (H + 0.5)
    const top = k > 0 ? bar.b + H - 1.5 : bar.b + H - 0.4
    for (let b = bar.b - H + 0.45; b <= top; b += 0.68) {
      boxes.push({ kind: 'stool', a: aS, b, ha: 0.17, hb: 0.17, h: 0.76 })
      seats.push({ at: [aS, b], to: [bar.a + k * s * H, b], zone: 'stool' })
    }
  }
  // Banquettes down the solid wall and along the back, low tables out
  // from them.
  const towardIn = -Math.sign(solid - bar.a)
  boxes.push({ kind: 'banquette', a: into(solid, 0.36), b: (1.4 + D - 0.2) / 2, ha: 0.36, hb: (D - 1.6) / 2, h: 0.45, face: towardIn })
  for (let b = 2.0; b < D - 1.0; b += 1.7) {
    boxes.push({ kind: 'table', a: into(solid, 1.15), b, ha: 0.35, hb: 0.45, h: 0.68 })
    for (const o of [-0.35, 0.35]) seats.push({ at: [into(solid, 0.42), b + o], to: [into(solid, 1.15), b + o], zone: 'banquette' })
    boxes.push({ kind: 'chair', a: into(solid, 1.95), b, ha: 0.22, hb: 0.22, h: 0.45, face: -towardIn })
    seats.push({ at: [into(solid, 1.95), b], to: [into(solid, 1.15), b], zone: 'dining' })
  }
  const backA0 = into(solid, 0.75)
  const backA1 = into(win, 3.2)
  const bMid = (backA0 + backA1) / 2
  const bHalf = Math.abs(backA1 - backA0) / 2
  if (bHalf > 0.8) {
    boxes.push({ kind: 'banquette', a: bMid, b: D - 0.36, ha: bHalf, hb: 0.36, h: 0.45, face: -2 })
    for (let k = -bHalf + 0.9; k < bHalf - 0.5; k += 1.7) {
      boxes.push({ kind: 'table', a: bMid + k, b: D - 1.15, ha: 0.45, hb: 0.35, h: 0.68 })
      for (const o of [-0.35, 0.35]) seats.push({ at: [bMid + k + o, D - 0.42], to: [bMid + k + o, D - 1.15], zone: 'banquette' })
    }
  }
  // Dining tables for two along the window wall.
  for (let b = 1.7; b < D - 3.4; b += 1.75) {
    const a = into(win, 1.0)
    boxes.push({ kind: 'table', a, b, ha: 0.38, hb: 0.38, h: 0.74 })
    for (const o of [-1, 1]) {
      boxes.push({ kind: 'chair', a, b: b + o * 0.62, ha: 0.21, hb: 0.21, h: 0.46, face: -o * 2 })
      seats.push({ at: [a, b + o * 0.62], to: [a, b], zone: 'dining' })
    }
  }
  // Two high tables in the front aisle, by the glass.
  for (const k of [-1, 1]) boxes.push({ kind: 'high', a: bar.a + k * 2.2, b: 1.25, ha: 0.3, hb: 0.3, h: 1.05 })
  // The music corner: a baby grand and the DJ's table.
  const dj: [number, number] = [into(win, 1.3), D - 1.0]
  boxes.push({ kind: 'piano', a: into(win, 1.6), b: D - 2.3, ha: 0.75, hb: 0.7, h: 1.0 })
  boxes.push({ kind: 'dj', a: dj[0], b: dj[1], ha: 0.6, hb: 0.3, h: 1.0 })
  boxes.push({ kind: 'plant', a: into(solid, 0.4), b: 0.6, ha: 0.3, hb: 0.3, h: 1.6 })
  const signs: R2Plan['signs'] = [
    ['bar', bar.a, bar.b - H - 1.1],
    ['dining', into(win, 1.0), 2.4],
    ['lounge', into(solid, 1.2), D * 0.45],
    ['music', dj[0], D - 2.0],
    ['art', into(solid, 0.6), D * 0.62],
    ['toilet', into(solid, 1.0), D - 0.6],
    ['exit', 0, 0.5],
  ]
  return {
    room,
    win,
    side,
    door: { a0: -0.8, a1: 0.8 },
    ramp: { b0: -0.7, b1: 1.0, w: 1.6 },
    bar,
    boxes,
    seats,
    signs,
    solid,
    dj,
  }
}

/** Open 16:00 to 4:00 (Sundays to 2:00). Early: a few for a drink and
 *  supper. Prime 20:00 to midnight: full, jazz from nine. Late: the bar
 *  crowd and, Fridays and Saturdays, a DJ. */
export type R2Time = 'closed' | 'early' | 'prime' | 'late'

export function r2Time(date: Date): R2Time {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? ''
  const wd = get('weekday')
  const m = Number(get('hour')) * 60 + Number(get('minute'))
  // After midnight it's still the night before: Sunday night shuts at 2.
  if (m < 4 * 60) return wd === 'Mon' && m >= 2 * 60 ? 'closed' : 'late'
  if (m < 16 * 60) return 'closed'
  if (m < 20 * 60) return 'early'
  return 'prime'
}

/** A DJ instead of the jazz: Friday and Saturday nights from 23:00. */
export function r2Dj(date: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const wd = parts.find((x) => x.type === 'weekday')?.value
  const h = Number(parts.find((x) => x.type === 'hour')?.value)
  return (h >= 23 && (wd === 'Fri' || wd === 'Sat')) || (h < 4 && (wd === 'Sat' || wd === 'Sun'))
}

/** The walkable layout, in map meters. */
export function r2Layout(p: InteriorPlace): InteriorLayout {
  const plan = r2Plan(p)
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const z = p.z
  const { room, ramp } = plan
  const rect = (a0: number, b0: number, a1: number, b1: number) => [toMap(p, a0, b0), toMap(p, a1, b0), toMap(p, a1, b1), toMap(p, a0, b1)].flat()
  const [ax, ay] = toMap(p, 0, ramp.b0)
  const [bx, by] = toMap(p, 0, ramp.b1)
  const block = (s: { a: number; b: number; ha: number; hb: number }) => {
    const [x, y] = toMap(p, s.a, s.b)
    return { x, y, ax: ux, ay: uy, hl: s.ha, hd: s.hb, z }
  }
  // Banquettes block only along their backs; stools and chairs not at all
  // (people sit on them).
  const back = (s: Box) =>
    Math.abs(s.face ?? 1) === 2 ? block({ a: s.a, b: s.b - Math.sign(s.face!) * (s.hb - 0.08), ha: s.ha, hb: 0.08 }) : block({ a: s.a - Math.sign(s.face ?? 1) * (s.ha - 0.08), b: s.b, ha: 0.08, hb: s.hb })
  return {
    z,
    floors: [{ kind: 'concourse', z, p: rect(room.a0 + 0.05, room.b0 + 0.05, room.a1 - 0.05, room.b1 - 0.05) }],
    ramps: [{ kind: 'stairs', exit: 1, ax, ay, bx, by, w: ramp.w, za: z, zb: z }],
    blocks: plan.boxes
      .filter((s) => s.kind !== 'banquette' && s.kind !== 'stool' && s.kind !== 'chair')
      .map(block)
      .concat(plan.boxes.filter((s) => s.kind === 'banquette').map(back)),
    signs: plan.signs.map(([key, a, b]) => {
      const [x, y] = toMap(p, a, b)
      const s = data.signs[key]
      return { x, y, z, r: 0, t: s.t, en: s.en, c: '#8a6a2a', k: 'info' as const, n: s.n }
    }),
  }
}
