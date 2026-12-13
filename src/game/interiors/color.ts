// ColoR. TOKYO NIGHT CAFE (カラー), ground floor of The Terrace, 5-10-25
// Roppongi, 2012 to the end of 2016: a café and Italian dining room in
// the afternoon and evening, then from 22:00 to 5:00 a club for up to
// 600-700 people. Laid out from the venue photos (Party Label's listing)
// and club guides (color.json for sources):
//
// - In the door, the doorman checks ID; 受付 (reception) takes the cover;
//   coin lockers (¥300) on the wall.
// - The café along the glass front, behind the terrace: white leather
//   sofas and low tables, high tables, a small bar with backlit shelves,
//   a zebra-print ceiling and antler chandeliers.
// - Behind it the club: the 20 m LED "sail" ceiling of glowing dots, a
//   long bar with a glowing white counter and backlit bottle shelves, the
//   DJ booth against an LED wall, wide dancing platforms beside it, red
//   VIP booths along the far wall (one kept for women, watched by
//   security), and round high tables with pink stools round the floor.
// - The restrooms in the back corner past the end of the bar: men's
//   (urinals, a stall, a sink) and women's (two stalls and a long lit
//   vanity mirror, with the usual line outside at peak).
//
// `a` runs along the front (toward the north-east end), `b` into the
// building, in meters from the door (see landmarks/Color.tsx).
import type { InteriorLayout, InteriorPlace } from '../interior'
import { toMap } from './antnbee'
import data from './color.json'

export const COLOR = data

export type SignKey = keyof typeof data.signs

/** A box in the room: center (a, b), half sizes along a and b, height. */
export interface Box {
  a: number
  b: number
  ha: number
  hb: number
  h: number
  /** Standing on something (the DJ booth on its riser). */
  y0?: number
  kind:
    | 'wall' | 'reception' | 'lockers' | 'cafebar' | 'shelves' | 'sofa' | 'low' | 'high' | 'bar' | 'backbar' | 'dj' | 'riser' | 'platform' | 'booth' | 'vipTable'
    | 'wcwall' | 'partition' | 'urinal' | 'toilet' | 'sink'
}

export interface ColorPlan {
  room: { a0: number; a1: number; b0: number; b1: number }
  boxes: Box[]
  signs: [SignKey, number, number][]
  door: { a0: number; a1: number }
  ramp: { b0: number; b1: number; w: number }
  /** The café's glass front (a range); the rest of the front is black wall. */
  window: { a0: number; a1: number }
  /** Where the café ends and the club begins (b), and the arch between. */
  split: number
  arch: { a0: number; a1: number }
  /** The lobby (between its two walls) and how deep it goes. */
  lobby: { a0: number; a1: number; b: number }
  /** The dance floor under the LED ceiling. */
  dance: { a0: number; a1: number; b0: number; b1: number }
  /** The DJ riser (the DJ stands on it, behind the booth). */
  riser: { a: number; b: number; h: number }
  /** The restrooms: men's from a0 to mid, women's from mid to a1, from b0
   *  to the back wall; each door's a range on the front wall. */
  wc: { a0: number; mid: number; a1: number; b0: number; menDoor: [number, number]; womenDoor: [number, number] }
  /** Seats: where someone sits and what they face. */
  seats: { at: [number, number]; to: [number, number]; zone: 'cafe' | 'vip' | 'ladies' }[]
}

/** What's on: the café (12:00-22:00), the club (22:00-5:00) or nothing. */
export type ColorMode = 'cafe' | 'club' | 'closed'

const tokyoHour = (now: Date) => ((now.getUTCHours() + 9) % 24) + now.getUTCMinutes() / 60

export function colorMode(now: Date): ColorMode {
  const h = tokyoHour(now)
  if (h >= data.cafe[0] && h < data.cafe[1]) return 'cafe'
  if (h >= data.club[0] || h < data.club[1] - 24) return 'club'
  return 'closed'
}

/** How full the club is, 0 to 1: a trickle from 22:00, busy after 1:00,
 *  peaking around 3:00, thinning before 5:00. Friday and Saturday nights
 *  (the night you went out, not the date after midnight) run fuller. */
export function colorCrowd(now: Date) {
  if (colorMode(now) !== 'club') return 0
  const h = tokyoHour(now)
  const t = h >= 22 ? h - 22 : h + 2 // hours since opening, 0..7
  const curve = t < 1 ? 0.2 : t < 3 ? 0.2 + (t - 1) * 0.4 : t < 5 ? 1 : t < 6.3 ? 0.75 : 0.45
  const night = new Date(now.getTime() + 9 * 3600e3 - (h < 5 ? 24 * 3600e3 : 0)).getUTCDay()
  const weekend = night === 5 || night === 6
  return Math.min(1, curve * (weekend ? 1 : 0.65))
}

/** The crowd in steps, so the people are only redone when it changes. */
export const colorCrowdStep = (now: Date) => Math.round(colorCrowd(now) * 4)

export function colorPlan(p: InteriorPlace): ColorPlan {
  const r = p.room ?? { a0: -10.3, a1: 23.3, depth: 17.8 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const boxes: Box[] = []
  const signs: ColorPlan['signs'] = []
  const door = { a0: -0.8, a1: 0.8 }
  const lobby = { a0: -3, a1: 3, b: 4.6 }
  const split = Math.min(7, D * 0.4)
  const arch = { a0: 8.5, a1: 11.5 }
  const wall = (a0: number, b0: number, a1: number, b1: number) => boxes.push({ kind: 'wall', a: (a0 + a1) / 2, b: (b0 + b1) / 2, ha: Math.max(0.1, (a1 - a0) / 2), hb: Math.max(0.1, (b1 - b0) / 2), h: 2.8 })
  // The lobby: its left wall (the bar's back is behind it), and the café
  // wall on the right with the coin lockers on it.
  wall(lobby.a0 - 0.1, 0.05, lobby.a0 + 0.1, lobby.b)
  wall(lobby.a1, 0.05, lobby.a1 + 0.2, split)
  boxes.push({ kind: 'lockers', a: lobby.a1 - 0.25, b: 2.4, ha: 0.25, hb: 1.3, h: 1.9 })
  boxes.push({ kind: 'reception', a: lobby.a0 + 1.0, b: 3.7, ha: 0.9, hb: 0.3, h: 1.05 })
  signs.push(['id', -1.6, 1.0], ['dress', 1.6, 0.7], ['cover', lobby.a0 + 1.0, 3.1], ['lockers', lobby.a1 - 0.9, 2.4], ['reception', lobby.a0 + 1.0, 4.4])
  // The café / club wall, with the arch through it.
  wall(lobby.a1 + 0.2, split - 0.1, arch.a0, split + 0.1)
  wall(arch.a1, split - 0.1, room.a1, split + 0.1)
  // The café: its bar against the far wall, sofa sets by the glass, high
  // tables behind them.
  const window = { a0: Math.min(11, room.a1 - 6), a1: room.a1 - 0.3 }
  boxes.push({ kind: 'cafebar', a: room.a1 - 1.7, b: split / 2, ha: 0.35, hb: Math.min(2.2, split / 2 - 0.9), h: 1.05 })
  boxes.push({ kind: 'shelves', a: room.a1 - 0.25, b: split / 2, ha: 0.2, hb: Math.min(2.2, split / 2 - 0.9), h: 2.2 })
  const seats: ColorPlan['seats'] = []
  for (let a = lobby.a1 + 2.5; a <= room.a1 - 3.6; a += 4) {
    boxes.push({ kind: 'sofa', a, b: 1.2, ha: 0.95, hb: 0.38, h: 0.75 })
    boxes.push({ kind: 'low', a, b: 2.45, ha: 0.5, hb: 0.4, h: 0.4 })
    for (const k of [-0.45, 0.45]) seats.push({ at: [a + k, 1.75], to: [a + k, 2.45], zone: 'cafe' })
    if (a + 2 <= room.a1 - 3) boxes.push({ kind: 'high', a: a + 2, b: split - 1.6, ha: 0.32, hb: 0.32, h: 1.05 })
  }
  signs.push(['cafe', (lobby.a1 + room.a1) / 2, split - 0.6], ['terrace', (window.a0 + window.a1) / 2, -1.6])
  // The club's long bar down the left end wall, from the front to well past
  // the dance floor; the bottle shelves behind it.
  // The restrooms take the back corner past the end of the bar.
  const wcD = Math.min(4.2, D * 0.24)
  const wc = { a0: room.a0, mid: room.a0 + 3.1, a1: room.a0 + 6.2, b0: D - wcD, menDoor: [room.a0 + 2.0, room.a0 + 2.9] as [number, number], womenDoor: [room.a0 + 3.3, room.a0 + 4.2] as [number, number] }
  const barB0 = 1.0
  const barB1 = wc.b0 - 0.45
  boxes.push({ kind: 'bar', a: room.a0 + 1.9, b: (barB0 + barB1) / 2, ha: 0.35, hb: (barB1 - barB0) / 2, h: 1.1 })
  boxes.push({ kind: 'backbar', a: room.a0 + 0.3, b: (barB0 + barB1) / 2, ha: 0.25, hb: (barB1 - barB0) / 2, h: 2.4 })
  signs.push(['bar', room.a0 + 3.0, (barB0 + barB1) / 2])
  // The DJ up on a riser in the middle of the back wall, behind a long
  // booth; dancing platforms either side.
  const djA = (room.a0 + room.a1) / 2 - 2
  const riser = { a: djA, b: D - 1.3, h: 0.45 }
  boxes.push({ kind: 'riser', a: djA, b: D - 1.3, ha: 2.6, hb: 1.3, h: riser.h })
  boxes.push({ kind: 'dj', a: djA, b: D - 2.05, ha: 1.7, hb: 0.38, h: 1.05, y0: riser.h })
  for (const k of [-1, 1]) boxes.push({ kind: 'platform', a: djA + k * 5.3, b: D - 1.1, ha: 1.8, hb: 0.8, h: 0.5 })
  signs.push(['dj', djA + 3.0, D - 2.9])
  // The restrooms: tiled walls, the men's with three urinals on the end
  // wall, a stall and a sink; the women's with two stalls along the back
  // and a vanity with a big mirror.
  const tile = (a0: number, b0: number, a1: number, b1: number) => boxes.push({ kind: 'wcwall', a: (a0 + a1) / 2, b: (b0 + b1) / 2, ha: Math.max(0.08, (a1 - a0) / 2), hb: Math.max(0.08, (b1 - b0) / 2), h: 2.8 })
  tile(wc.a0 + 0.1, wc.b0 - 0.08, wc.menDoor[0], wc.b0 + 0.08)
  tile(wc.menDoor[1], wc.b0 - 0.08, wc.womenDoor[0], wc.b0 + 0.08)
  tile(wc.womenDoor[1], wc.b0 - 0.08, wc.a1 + 0.08, wc.b0 + 0.08)
  tile(wc.mid - 0.07, wc.b0, wc.mid + 0.07, D - 0.1)
  tile(wc.a1 - 0.08, wc.b0, wc.a1 + 0.08, D - 0.1)
  for (const k of [0, 1, 2]) boxes.push({ kind: 'urinal', a: wc.a0 + 0.28, b: wc.b0 + 1.1 + k * 0.8, ha: 0.18, hb: 0.22, h: 1.1 })
  const stall = (a0: number, a1: number, b0: number) => {
    boxes.push({ kind: 'partition', a: a0 + 0.03, b: (b0 + D) / 2, ha: 0.03, hb: (D - b0) / 2 - 0.1, h: 2.0 })
    boxes.push({ kind: 'partition', a: a1 - 0.03, b: (b0 + D) / 2, ha: 0.03, hb: (D - b0) / 2 - 0.1, h: 2.0 })
    boxes.push({ kind: 'partition', a: a0 + 0.12, b: b0, ha: 0.12, hb: 0.03, h: 2.0 })
    boxes.push({ kind: 'partition', a: a1 - 0.12, b: b0, ha: 0.12, hb: 0.03, h: 2.0 })
    boxes.push({ kind: 'toilet', a: (a0 + a1) / 2, b: D - 0.45, ha: 0.2, hb: 0.3, h: 0.42 })
  }
  stall(wc.mid - 1.35, wc.mid - 0.07, D - 1.5)
  boxes.push({ kind: 'sink', a: wc.mid - 0.33, b: wc.b0 + 1.0, ha: 0.26, hb: 0.5, h: 0.85 })
  stall(wc.mid + 0.07, wc.mid + 1.5, D - 1.55)
  stall(wc.mid + 1.5, wc.a1 - 0.08, D - 1.55)
  boxes.push({ kind: 'sink', a: wc.a1 - 0.34, b: wc.b0 + 1.05, ha: 0.26, hb: 0.75, h: 0.85 })
  signs.push(['men', (wc.menDoor[0] + wc.menDoor[1]) / 2, wc.b0 - 0.5], ['women', (wc.womenDoor[0] + wc.womenDoor[1]) / 2, wc.b0 - 0.5])
  // VIP booths down the right end wall; the back one is the ladies' seats.
  const booths: number[] = []
  for (let b = split + 2; b <= D - 1.6; b += 3.2) booths.push(b)
  booths.forEach((b, i) => {
    boxes.push({ kind: 'booth', a: room.a1 - 0.6, b, ha: 0.45, hb: 1.3, h: 0.8 })
    boxes.push({ kind: 'vipTable', a: room.a1 - 1.9, b, ha: 0.35, hb: 0.5, h: 0.45 })
    for (const k of [-0.6, 0.6]) seats.push({ at: [room.a1 - 1.25, b + k], to: [room.a1 - 1.9, b + k * 0.5], zone: i === booths.length - 1 ? 'ladies' : 'vip' })
  })
  if (booths.length) {
    signs.push(['vip', room.a1 - 2.6, booths[0]])
    if (booths.length > 1) signs.push(['ladies', room.a1 - 2.6, booths[booths.length - 1]])
  }
  // The dance floor, and high tables round it.
  const dance = { a0: wc.a1 + 0.8, a1: room.a1 - 3.2, b0: split + 1.6, b1: D - 2.7 }
  for (const [a, b] of [
    [room.a0 + 3.4, split + 1.2],
    [room.a1 - 3.6, split + 1.2],
    [lobby.a1 + 2.2, split + 1.2],
  ] as [number, number][])
    boxes.push({ kind: 'high', a, b, ha: 0.32, hb: 0.32, h: 1.05 })
  signs.push(['floor', (dance.a0 + dance.a1) / 2, (dance.b0 + dance.b1) / 2], ['toilet', wc.a1 + 0.9, wc.b0 - 0.3], ['exit', 0, 0.9])
  return { room, boxes, signs, door, ramp: { b0: -0.7, b1: 1.2, w: door.a1 - door.a0 }, window, split, arch, lobby, dance, riser, wc, seats }
}

/** The walkable layout, in map meters. */
export function colorLayout(p: InteriorPlace): InteriorLayout {
  const plan = colorPlan(p)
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
      // Stools round the high tables take room too.
      const pad = s.kind === 'high' ? 0.2 : 0
      return { x, y, ax: ux, ay: uy, hl: s.ha + pad, hd: s.hb + pad, z: z + (s.y0 ?? 0) }
    }),
    signs: plan.signs
      .filter(([key]) => key !== 'terrace')
      .map(([key, a, b]) => {
        const [x, y] = toMap(p, a, b)
        const s = data.signs[key]
        return { x, y, z, r: 0, t: s.t, en: s.en, c: '#14141a', k: 'info' as const, n: s.n }
      }),
  }
}
