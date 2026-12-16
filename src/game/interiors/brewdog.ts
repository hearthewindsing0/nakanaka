// ブリュードッグ 六本木 (BrewDog Roppongi), 5-3-2 Roppongi, Saito Building
// 1F: the Scottish brewery's first bar in Asia (March 2014 to December
// 2025), laid out from the opening photos (Phile-web, March 2014) and
// reviews. A long, narrow room behind a glass front with a wooden deck:
// a bar over 7 m long faced in British brick runs down one side with the
// taps near the door, tall black tap towers with the blue shield, and the
// beers painted on planks; booths in blue and purple along the other side,
// under bare Edison bulbs on perforated steel trays; a big red leather
// Chesterfield and old Sheffield cinema seats shipped from the UK; a cold
// room clad in old floorboards with a porthole door; and at the back a
// dark brick room with a long red banquette and the neon LOVE HOPS LIVE
// THE DREAM. See brewdog.json for the taps and sources.
//
// The room is fitted to the building outline in the game (see
// landmarks/BrewDog.tsx): `a` runs along the front, `b` into the building,
// in meters from the door.
import type { InteriorLayout, InteriorPlace } from '../interior'
import { toMap } from './antnbee'
import data from './brewdog.json'

export const BREWDOG = data

export type SignKey = keyof typeof data.signs

/** A box in the room: center (a, b), half sizes along a and b, height. */
export interface Box {
  a: number
  b: number
  ha: number
  hb: number
  h: number
  kind: 'counter' | 'backbar' | 'stool' | 'table' | 'bench' | 'back' | 'chesterfield' | 'coffee' | 'cinema' | 'cold' | 'banquette' | 'high'
  /** Which way a seat faces (+1: +b, -1: -b; or along a for `side`). */
  face?: number
  /** Seats facing along a instead of b. */
  side?: boolean
}

export interface BrewDogPlan {
  room: { a0: number; a1: number; b0: number; b1: number }
  boxes: Box[]
  /** Signs: [key, a, b]. */
  signs: [SignKey, number, number][]
  door: { a0: number; a1: number }
  ramp: { b0: number; b1: number; w: number }
  /** The side the booths are on (+1: +a); the bar is on the other. */
  side: number
  /** The bar wall's a, and the counter's front a. */
  wall: number
  counter: { a: number; b0: number; b1: number }
  /** Tap towers along the counter: b of each. */
  taps: number[]
  /** The plank board and the guest board on the bar wall: center b. */
  board: number
  guest: number
  /** Seats people can sit on: [a, b, facing a, facing b]. */
  seats: { at: [number, number]; to: [number, number]; where: 'booth' | 'chesterfield' | 'banquette' | 'cinema' }[]
  /** Where the back room starts. */
  backB: number
}

export function brewdogPlan(p: InteriorPlace): BrewDogPlan {
  const r = p.room ?? { a0: -1.2, a1: 6, depth: 16 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const door = { a0: -0.75, a1: 0.75 }
  // The door is near one end of the front: the booths start on that side,
  // past the door; the bar runs down the other wall.
  const side = room.a1 < -room.a0 ? 1 : -1
  const q = -side
  const wall = q > 0 ? room.a1 : room.a0
  const near = side > 0 ? room.a1 : room.a0
  const inBar = (d: number) => wall - q * d
  const inBooth = (d: number) => near - side * d
  const W = room.a1 - room.a0
  const boxes: Box[] = []
  const signs: BrewDogPlan['signs'] = []
  const seats: BrewDogPlan['seats'] = []
  // The back room takes the last 4.5 m when the room is deep enough.
  const backB = D >= 13 ? D - 4.6 : D
  // The bar: from just inside the door, over 7 m, faced in brick, the back
  // bar against the wall and the bartenders' lane between.
  const cb0 = 2.4
  const cb1 = Math.min(cb0 + 7.4, backB - (D >= 13 ? 2.8 : 0.8))
  const counterA = inBar(1.85)
  boxes.push({ kind: 'backbar', a: inBar(0.3), b: (cb0 + cb1) / 2 + 0.2, ha: 0.3, hb: (cb1 - cb0) / 2 + 0.2, h: 1.0 })
  boxes.push({ kind: 'counter', a: counterA, b: (cb0 + cb1) / 2, ha: 0.35, hb: (cb1 - cb0) / 2, h: 1.05 })
  // Ten tap towers (two taps each) on the front end of the counter.
  const taps: number[] = []
  for (let k = 0; k < 10; k++) taps.push(cb0 + 0.45 + k * 0.32)
  // Stools down the rest of it.
  for (let b = taps[taps.length - 1] + 0.8; b < cb1 - 0.3; b += 0.75) boxes.push({ kind: 'stool', a: inBar(2.55), b, ha: 0.18, hb: 0.18, h: 0.75 })
  const board = cb0 + 3.9
  const guest = Math.min(cb1 - 1.2, cb0 + 5.9)
  signs.push(['taps', counterA - q * 0.9, cb0 + 1.6])
  signs.push(['order', counterA - q * 0.9, cb0 + 0.4])
  signs.push(['board', inBar(0.4), board])
  signs.push(['guest', inBar(0.4), guest])
  // The cold room at the far end of the bar: old floorboards, a porthole.
  if (D >= 13) {
    boxes.push({ kind: 'cold', a: inBar(1.2), b: cb1 + 1.4, ha: 1.2, hb: 1.15, h: 2.5 })
    signs.push(['food', inBar(2.7), cb1 + 0.6])
  }
  // Booths along the other side: a table out from the wall, a bench either
  // side with a high back, two people a bench.
  const bw = Math.min(1.3, W - 4.6)
  const boothA = inBooth(bw / 2 + 0.05)
  if (bw >= 1.0) {
    for (let b = 2.6; b + 2.0 <= backB - 1.6; b += 2.2) {
      const tb = b + 1.0
      boxes.push({ kind: 'table', a: boothA, b: tb, ha: bw / 2, hb: 0.35, h: 0.74 })
      for (const f of [-1, 1]) {
        // Bench (to sit on) and its back; the backs are what you bump.
        boxes.push({ kind: 'bench', a: boothA, b: tb + f * 0.72, ha: bw / 2, hb: 0.22, h: 0.44, face: -f })
        boxes.push({ kind: 'back', a: boothA, b: tb + f * 0.98, ha: bw / 2, hb: 0.07, h: 1.15 })
        for (const k of [0.27, 0.73]) {
          const a = inBooth(bw * k + 0.05)
          seats.push({ at: [a, tb + f * 0.72], to: [a, tb], where: 'booth' })
        }
      }
    }
    signs.push(['seats', inBooth(bw + 0.7), 4.6])
  }
  // By the glass on the bar side of the door: the red Chesterfield, its
  // back to the window, and a low table, before the bar starts.
  const chA = q * (door.a1 + 0.8)
  const chEnd = q > 0 ? Math.min(wall - 0.4, chA + 2.2) : Math.max(wall + 0.4, chA - 2.2)
  const cha = (chA + chEnd) / 2
  const chW = Math.abs(chEnd - chA)
  if (chW >= 1.4) {
    boxes.push({ kind: 'chesterfield', a: cha, b: 0.7, ha: chW / 2, hb: 0.42, h: 0.75, face: 1 })
    boxes.push({ kind: 'coffee', a: cha, b: 1.75, ha: Math.min(0.5, chW / 2 - 0.2), hb: 0.3, h: 0.42 })
    seats.push({ at: [cha - chW / 4, 0.82], to: [cha - chW / 4, 2], where: 'chesterfield' })
    seats.push({ at: [cha + chW / 4, 0.82], to: [cha + chW / 4, 2], where: 'chesterfield' })
  }
  // The back room: the long red banquette under the neon, tables in front,
  // stools on the near side; a high table where it opens out; the old
  // cinema seats against the booth wall at the way in.
  if (D >= 13) {
    const ba0 = room.a0 + 0.3
    const ba1 = room.a1 - 0.3
    boxes.push({ kind: 'banquette', a: (ba0 + ba1) / 2, b: D - 0.4, ha: (ba1 - ba0) / 2, hb: 0.4, h: 0.44, face: -1 })
    const n = Math.max(1, Math.floor((ba1 - ba0) / 2.1))
    const pitch = (ba1 - ba0) / n
    for (let k = 0; k < n; k++) {
      const a = ba0 + pitch * (k + 0.5)
      boxes.push({ kind: 'table', a, b: D - 1.35, ha: 0.55, hb: 0.38, h: 0.74 })
      for (const s of [-0.3, 0.3]) seats.push({ at: [a + s, D - 0.62], to: [a + s, D - 2], where: 'banquette' })
      for (const s of [-0.3, 0.3]) boxes.push({ kind: 'stool', a: a + s, b: D - 2.1, ha: 0.17, hb: 0.17, h: 0.46 })
    }
    boxes.push({ kind: 'high', a: (room.a0 + room.a1) / 2 - side * 0.4, b: backB + 0.9, ha: 0.45, hb: 0.45, h: 1.05 })
    boxes.push({ kind: 'cinema', a: inBooth(0.35), b: backB - 0.6, ha: 0.3, hb: 0.85, h: 0.95, face: q, side: true })
    for (const d of [-0.55, 0, 0.55]) seats.push({ at: [inBooth(0.42), backB - 0.6 + d], to: [inBooth(2), backB - 0.6 + d], where: 'cinema' })
    signs.push(['neon', (room.a0 + room.a1) / 2, D - 1.0])
    signs.push(['toilet', inBooth(0.8), backB + 1.6])
  }
  signs.push(['smoking', side * -0.2, 1.0])
  signs.push(['dogs', (door.a0 + door.a1) / 2 + side * 1.2, -1.0])
  signs.push(['exit', 0, 0.9])
  return {
    room,
    boxes,
    signs,
    door,
    ramp: { b0: -0.7, b1: 1.2, w: door.a1 - door.a0 },
    side,
    wall,
    counter: { a: counterA, b0: cb0, b1: cb1 },
    taps,
    board,
    guest,
    seats,
    backB,
  }
}

/** What's open: closed outside the hours (weekdays 17:00, weekends 15:00,
 *  to midnight), quiet for the first two hours, then busy. */
export type PubTime = 'closed' | 'quiet' | 'busy'

export function pubTime(date: Date): PubTime {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? ''
  const wd = get('weekday')
  const m = Number(get('hour')) * 60 + Number(get('minute'))
  const open = (wd === 'Sat' || wd === 'Sun' ? 15 : 17) * 60
  if (m < open) return 'closed'
  return m < open + 120 ? 'quiet' : 'busy'
}

/** The walkable layout, in map meters. */
export function brewdogLayout(p: InteriorPlace): InteriorLayout {
  const plan = brewdogPlan(p)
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
    // Bench seats stay walkable (people sit on them); everything else, and
    // the space round the stools and tables, is solid.
    blocks: plan.boxes
      .filter((s) => s.kind !== 'bench' && s.kind !== 'banquette' && s.kind !== 'chesterfield' && s.kind !== 'cinema')
      .map((s) => {
        const [x, y] = toMap(p, s.a, s.b)
        const pad = s.kind === 'stool' ? 0.05 : 0
        return { x, y, ax: ux, ay: uy, hl: s.ha + pad, hd: s.hb + pad, z }
      })
      .concat(
        // Seats you can't walk through: only their backs.
        plan.boxes
          .filter((s) => s.kind === 'banquette' || s.kind === 'chesterfield' || s.kind === 'cinema')
          .map((s) => {
            const back = s.side ? { a: s.a - (s.face ?? 1) * (s.ha - 0.08), b: s.b, ha: 0.08, hb: s.hb } : { a: s.a, b: s.b - (s.face ?? 1) * (s.hb - 0.1), ha: s.ha, hb: 0.1 }
            const [x, y] = toMap(p, back.a, back.b)
            return { x, y, ax: ux, ay: uy, hl: back.ha, hd: back.hb, z }
          }),
      ),
    signs: plan.signs
      .filter(([key]) => key !== 'dogs')
      .map(([key, a, b]) => {
        const [x, y] = toMap(p, a, b)
        const s = data.signs[key]
        return { x, y, z, r: 0, t: s.t, en: s.en, c: '#0a7fb6', k: 'info' as const, n: s.n }
      }),
  }
}
