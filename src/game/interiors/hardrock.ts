// ハードロックカフェ 東京 (Hard Rock Cafe Tokyo), 5-4-20 Roppongi: the
// chain's fourth café (1983), on the lane behind the Roa Building, as it
// looked in the mid-2010s after the 2012 makeover. From the 2015 photos
// (Japan Travel, Tom Roseveare): a ground floor with a wood plank floor,
// black damask wallpaper, a long red tufted leather banquette under big
// lit memorabilia cases in dark frames, red velvet curtains and TV screens;
// a bar with a glossy red back bar, lit bottle niches, a rack of hanging
// glasses and tall brass taps; the Rock Shop by the door (grey damask, a
// guitar-shaped pin display, framed jacket, ROCK SHOP letters); stairs up
// to the first floor, where the walls turn orange-brown damask under a
// sloping wood ceiling, black crystal chandeliers hang over tan leather
// banquettes, the floor is black and white stripes, and a second bar has
// brass gooseneck taps. Gurunavi lists a stage and around 140 seats.
//
// The room is fitted to the building outline in the game (see
// landmarks/HardRock.tsx): `a` runs along the front, `b` into the
// building, in meters from the door. The door is near the guitar end; the
// café runs the other way (`side`).
import type { InteriorLayout, InteriorPlace } from '../interior'
import { toMap } from './antnbee'
import data from './hardrock.json'

export const HARDROCK = data

export type SignKey = keyof typeof data.signs

/** The first floor is this far above the ground floor. */
export const UP = 3.8

/** A box in the room: center (a, b), half sizes along a and b, height. */
export interface Box {
  a: number
  b: number
  ha: number
  hb: number
  h: number
  kind: 'host' | 'tees' | 'pins' | 'shopcase' | 'partition' | 'counter' | 'backbar' | 'stool' | 'table' | 'chair' | 'banquette' | 'stairs' | 'rail' | 'stage' | 'amp' | 'drums'
  /** Which way a seat faces: +1 +b, -1 -b (or along a for `side`). */
  face?: number
  side?: boolean
}

/** Something on a wall: a lit memorabilia case, a TV, a curtain. At (a, b)
 *  on the wall, facing into the room along `n` ([na, nb]). */
export interface WallThing {
  kind: 'case' | 'tv' | 'curtain' | 'logo' | 'shopsign'
  a: number
  b: number
  y: number
  w: number
  h: number
  n: [number, number]
  /** Which memorabilia picture. */
  pic?: number
}

export interface Seat {
  at: [number, number]
  to: [number, number]
  where: 'banquette' | 'chair' | 'stool'
  /** The table it's at (people at one table are out together). */
  t: string
}

export interface Floor {
  boxes: Box[]
  signs: [SignKey, number, number][]
  wall: WallThing[]
  seats: Seat[]
  /** The bar: counter front a, and its b extent. */
  bar: { a: number; b0: number; b1: number; taps: number[] }
}

export interface HardRockPlan {
  room: { a0: number; a1: number; b0: number; b1: number }
  door: { a0: number; a1: number }
  ramp: { b0: number; b1: number; w: number }
  /** +1: the café runs toward +a from the door; the shop is the other way. */
  side: number
  /** The near wall (shop side) and the far wall (bar side). */
  near: number
  far: number
  /** The stairs up, along b at `a`, from b0 (ground) to b1 (upstairs). */
  stair: { a: number; b0: number; b1: number; w: number }
  ground: Floor
  upper: Floor
}

export function hardrockPlan(p: InteriorPlace): HardRockPlan {
  const r = p.room ?? { a0: -2.9, a1: 10.5, depth: 11 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const side = room.a1 >= -room.a0 ? 1 : -1
  const near = side > 0 ? room.a0 : room.a1
  const far = side > 0 ? room.a1 : room.a0
  /** d meters from the near wall toward the far wall. */
  const fromNear = (d: number) => near + side * d
  const fromFar = (d: number) => far - side * d
  // Double doors: wide enough to walk straight in past the guitar
  // without catching a shoulder on the frame.
  const door = { a0: -1.2, a1: 1.2 }
  // The stairs face the door, just past the host stand, beside the Rock
  // Shop's back partition, climbing toward the back of the building.
  const stair = { a: -side * 0.35, b0: Math.min(5.2, D - 5.6), b1: Math.min(10.0, D - 1.0), w: 1.2 }
  const ground = groundFloor(room, side, near, fromNear, fromFar, stair)
  const upper = upperFloor(room, side, near, fromNear, fromFar, stair)
  return { room, door, ramp: { b0: -0.7, b1: 1.0, w: door.a1 - door.a0 }, side, near, far, stair, ground, upper }
}

type Room = HardRockPlan['room']
type Stair = HardRockPlan['stair']

/** A table for `n` (2 or 4) with chairs, at (a, b), long along a. Chairs
 *  on the b sides (and the a ends for 4 when `ends`). */
function tableSet(boxes: Box[], seats: Seat[], a: number, b: number, n: 2 | 4, onlyFront = false) {
  const ha = n === 4 ? 0.55 : 0.38
  boxes.push({ kind: 'table', a, b, ha, hb: 0.38, h: 0.74 })
  const xs = n === 4 ? [a - 0.28, a + 0.28] : [a]
  for (const f of onlyFront ? [-1] : [-1, 1])
    for (const x of xs) {
      const cb = b + f * 0.86
      boxes.push({ kind: 'chair', a: x, b: cb, ha: 0.22, hb: 0.22, h: 0.46, face: -f })
      seats.push({ at: [x, cb], to: [x, b], where: 'chair', t: `t${a.toFixed(1)},${b.toFixed(1)}` })
    }
}

function groundFloor(room: Room, side: number, near: number, fromNear: (d: number) => number, fromFar: (d: number) => number, stair: Stair): Floor {
  const D = room.b1
  const boxes: Box[] = []
  const signs: Floor['signs'] = []
  const wall: WallThing[] = []
  const seats: Seat[] = []
  const lo = (x: number, y: number) => Math.min(x, y)
  const hi = (x: number, y: number) => Math.max(x, y)
  const mid = (x: number, y: number) => (x + y) / 2
  // The Rock Shop: the strip between the near wall and the door, its back
  // closed off by a damask partition with ROCK SHOP over it. T-shirts on
  // the near wall, the guitar-shaped pin case, a glass counter with the
  // clerk behind it.
  const shopEnd = -side * 1.0
  const shopW = Math.abs(shopEnd - near)
  if (shopW >= 1.7) {
    boxes.push({ kind: 'tees', a: fromNear(0.22), b: 2.4, ha: 0.22, hb: 1.9, h: 2.2 })
    boxes.push({ kind: 'pins', a: fromNear(Math.min(1.5, shopW - 0.5)), b: 0.75, ha: 0.32, hb: 0.12, h: 1.9 })
    const ca = mid(fromNear(0.75), shopEnd)
    boxes.push({ kind: 'shopcase', a: ca, b: 3.55, ha: Math.abs(shopEnd - fromNear(0.75)) / 2, hb: 0.3, h: 1.0 })
    boxes.push({ kind: 'partition', a: mid(near, shopEnd), b: 4.85, ha: shopW / 2, hb: 0.08, h: 2.7 })
    wall.push({ kind: 'shopsign', a: mid(near, shopEnd), b: 4.75, y: 2.35, w: Math.min(2.4, shopW - 0.2), h: 0.42, n: [0, -1] })
    wall.push({ kind: 'case', a: mid(near, shopEnd) + side * 0.4, b: 4.74, y: 1.55, w: 0.8, h: 1.0, n: [0, -1], pic: 1 })
    signs.push(['shop', mid(near, shopEnd), 2.0])
  }
  // The host stand just inside, on the café side of the way in.
  boxes.push({ kind: 'host', a: side * 1.5, b: 1.7, ha: 0.3, hb: 0.25, h: 1.1 })
  signs.push(['host', side * 1.5, 1.2])
  // The bar down the far wall: the red back bar against it, the counter
  // 1.7 m out, brass taps at the near end, stools out front.
  const bb0 = 1.6
  const bb1 = Math.min(D - 3.4, 7.8)
  boxes.push({ kind: 'backbar', a: fromFar(0.3), b: mid(bb0, bb1), ha: 0.3, hb: (bb1 - bb0) / 2, h: 1.0 })
  const ca = fromFar(1.85)
  boxes.push({ kind: 'counter', a: ca, b: mid(bb0 + 0.3, bb1), ha: 0.32, hb: (bb1 - bb0 - 0.3) / 2, h: 1.08 })
  const taps = [bb0 + 1.1, bb0 + 1.55]
  for (let b = bb0 + 2.1; b < bb1 - 0.2; b += 0.72) {
    boxes.push({ kind: 'stool', a: fromFar(2.55), b, ha: 0.18, hb: 0.18, h: 0.74 })
    seats.push({ at: [fromFar(2.55), b], to: [ca, b], where: 'stool', t: 'bar' })
  }
  signs.push(['bar', fromFar(2.9), bb0 + 0.6])
  // TVs over the back bar, facing the room.
  for (const b of [bb0 + 0.9, bb1 - 0.9]) wall.push({ kind: 'tv', a: fromFar(0.12), b, y: 2.2, w: 0.75, h: 0.45, n: [-side, 0] })
  // The red banquette along the back wall, from past the stairs to the
  // bar's end, with tables for two in front.
  const q0 = stair.a + side * (stair.w / 2 + 0.35)
  const q1 = fromFar(0.5)
  const qa0 = lo(q0, q1)
  const qa1 = hi(q0, q1)
  boxes.push({ kind: 'banquette', a: mid(qa0, qa1), b: D - 0.4, ha: (qa1 - qa0) / 2, hb: 0.4, h: 0.46, face: -1 })
  const n = Math.max(1, Math.floor((qa1 - qa0) / 1.7))
  const pitch = (qa1 - qa0) / n
  for (let k = 0; k < n; k++) {
    const a = qa0 + pitch * (k + 0.5)
    boxes.push({ kind: 'table', a, b: D - 1.35, ha: 0.42, hb: 0.38, h: 0.74 })
    for (const s of [-0.24, 0.24]) seats.push({ at: [a + s, D - 0.62], to: [a + s, D - 2], where: 'banquette', t: `q${k}` })
    boxes.push({ kind: 'chair', a, b: D - 2.2, ha: 0.22, hb: 0.22, h: 0.46, face: 1 })
    seats.push({ at: [a, D - 2.2], to: [a, D - 1.35], where: 'chair', t: `q${k}` })
  }
  // Memorabilia cases over the banquette, and red curtains between.
  const cases = Math.max(1, Math.floor((qa1 - qa0) / 2.6))
  for (let k = 0; k < cases; k++) {
    const a = qa0 + ((qa1 - qa0) / cases) * (k + 0.5)
    wall.push({ kind: 'case', a, b: D - 0.06, y: 1.85, w: 1.25, h: 1.05, n: [0, -1], pic: (k * 3 + 2) % 7 })
  }
  // Red velvet curtains at the front windows.
  for (const a of [fromNear(0.5), side * 2.6, side * 5.6, side * 8.6, fromFar(0.6)])
    if (a - room.a0 > 0.4 && room.a1 - a > 0.4 && Math.abs(a) > 1.2 && side * (fromFar(0.6) - a) > -0.01) wall.push({ kind: 'curtain', a, b: 0.08, y: 1.5, w: 0.7, h: 2.8, n: [0, 1] })
  // The logo over the way in from the shop partition side, facing the door.
  wall.push({ kind: 'logo', a: mid(fromNear(1.45), fromFar(2.4)), b: D - 0.06, y: 2.55, w: 1.5, h: 0.62, n: [0, -1] })
  // Free tables in the middle: fours down the room, twos by the windows.
  const m0 = lo(stair.a + side * (stair.w / 2 + 0.9), ca - side * 1.6)
  const m1 = hi(stair.a + side * (stair.w / 2 + 0.9), ca - side * 1.6)
  for (let b = 3.6; b <= D - 3.6; b += 2.4)
    for (let a = m0 + 0.7; a <= m1 - 0.6; a += 2.0) tableSet(boxes, seats, a, b, 4)
  // The side of the stairs: a black rail, and the damask under them.
  boxes.push({ kind: 'stairs', a: stair.a, b: mid(stair.b0, stair.b1), ha: stair.w / 2, hb: (stair.b1 - stair.b0) / 2, h: UP })
  boxes.push({ kind: 'rail', a: stair.a + side * (stair.w / 2 + 0.05), b: mid(stair.b0, stair.b1), ha: 0.04, hb: (stair.b1 - stair.b0) / 2, h: 1.0 })
  boxes.push({ kind: 'rail', a: stair.a - side * (stair.w / 2 + 0.05), b: mid(stair.b0, stair.b1), ha: 0.04, hb: (stair.b1 - stair.b0) / 2, h: 1.0 })
  signs.push(['stairs', stair.a, stair.b0 - 0.5])
  // Behind the shop, between the near wall and the stairs: the restrooms.
  signs.push(['toilet', mid(near, stair.a - side * 0.7), mid(stair.b0, stair.b1)])
  signs.push(['menu', side * 3.2, 2.6])
  signs.push(['memorabilia', mid(qa0, qa1), D - 2.8])
  // Beside the host's sign, not on top of it.
  signs.push(['service', side * 2.9, 0.9])
  // Wall cases on the near wall past the stairs and on the far wall past
  // the bar.
  wall.push({ kind: 'case', a: fromFar(0.06), b: mid(bb1, D - 0.8), y: 1.7, w: 1.1, h: 1.0, n: [-side, 0], pic: 4 })
  return { boxes, signs, wall, seats, bar: { a: ca, b0: bb0 + 0.3, b1: bb1, taps } }
}

/** Upstairs: orange-brown damask under a sloping wood ceiling, black
 *  chandeliers, a black and white striped floor, tan banquettes along the
 *  back, the second bar with brass gooseneck taps on the far side, and the
 *  small stage in the front corner past it. */
function upperFloor(room: Room, side: number, near: number, fromNear: (d: number) => number, fromFar: (d: number) => number, stair: Stair): Floor {
  const D = room.b1
  const boxes: Box[] = []
  const signs: Floor['signs'] = []
  const wall: WallThing[] = []
  const seats: Seat[] = []
  const lo = (x: number, y: number) => Math.min(x, y)
  const hi = (x: number, y: number) => Math.max(x, y)
  const mid = (x: number, y: number) => (x + y) / 2
  // Round the stairwell: rails down both sides and across its front end.
  for (const k of [-1, 1]) boxes.push({ kind: 'rail', a: stair.a + k * (stair.w / 2 + 0.05), b: mid(stair.b0, stair.b1), ha: 0.04, hb: (stair.b1 - stair.b0) / 2, h: 1.0 })
  boxes.push({ kind: 'rail', a: stair.a, b: stair.b0 - 0.05, ha: stair.w / 2 + 0.1, hb: 0.04, h: 1.0 })
  // The stage in the front corner on the far side: amps, a drum kit, a
  // mic stand.
  const sw = 3.4
  const sa = fromFar(sw / 2 + 0.05)
  boxes.push({ kind: 'stage', a: sa, b: 1.45, ha: sw / 2, hb: 1.4, h: 0.32 })
  boxes.push({ kind: 'drums', a: sa, b: 0.9, ha: 0.55, hb: 0.45, h: 1.0 })
  boxes.push({ kind: 'amp', a: sa - 1.15, b: 0.55, ha: 0.32, hb: 0.22, h: 1.1 })
  boxes.push({ kind: 'amp', a: sa + 1.15, b: 0.55, ha: 0.32, hb: 0.22, h: 1.1 })
  signs.push(['stage', sa, 3.3])
  // The bar on the far side behind the stage: brass gooseneck taps, black
  // top, stools.
  const bb0 = 3.7
  const bb1 = Math.min(7.9, D - 2.9)
  boxes.push({ kind: 'backbar', a: fromFar(0.3), b: mid(bb0, bb1), ha: 0.3, hb: (bb1 - bb0) / 2, h: 1.0 })
  const ca = fromFar(1.75)
  boxes.push({ kind: 'counter', a: ca, b: mid(bb0, bb1), ha: 0.3, hb: (bb1 - bb0) / 2, h: 1.08 })
  for (let b = bb0 + 1.3; b < bb1 - 0.2; b += 0.72) {
    boxes.push({ kind: 'stool', a: fromFar(2.4), b, ha: 0.18, hb: 0.18, h: 0.74 })
    seats.push({ at: [fromFar(2.4), b], to: [ca, b], where: 'stool', t: 'bar' })
  }
  signs.push(['bar', fromFar(2.8), bb0 + 0.4])
  wall.push({ kind: 'tv', a: fromFar(0.12), b: mid(bb1, D - 0.6), y: 2.0, w: 0.9, h: 0.52, n: [-side, 0] })
  // Tan banquettes along the back wall, tables in front.
  const q0 = fromNear(0.4)
  const q1 = fromFar(0.4)
  const qa0 = lo(q0, q1)
  const qa1 = hi(q0, q1)
  boxes.push({ kind: 'banquette', a: mid(qa0, qa1), b: D - 0.4, ha: (qa1 - qa0) / 2, hb: 0.4, h: 0.46, face: -1 })
  const n = Math.max(1, Math.floor((qa1 - qa0) / 1.7))
  const pitch = (qa1 - qa0) / n
  for (let k = 0; k < n; k++) {
    const a = qa0 + pitch * (k + 0.5)
    // Not in front of the top of the stairs.
    if (Math.abs(a - stair.a) < stair.w / 2 + 0.6) continue
    boxes.push({ kind: 'table', a, b: D - 1.35, ha: 0.42, hb: 0.38, h: 0.74 })
    for (const s of [-0.24, 0.24]) seats.push({ at: [a + s, D - 0.62], to: [a + s, D - 2], where: 'banquette', t: `q${k}` })
  }
  const cases = Math.max(1, Math.floor((qa1 - qa0) / 2.8))
  for (let k = 0; k < cases; k++) {
    const a = qa0 + ((qa1 - qa0) / cases) * (k + 0.5)
    wall.push({ kind: 'case', a, b: D - 0.06, y: 1.75, w: 1.05, h: 1.2, n: [0, -1], pic: (k * 2 + 5) % 7 })
  }
  wall.push({ kind: 'logo', a: mid(qa0, qa1), b: D - 0.06, y: 2.75, w: 1.3, h: 0.55, n: [0, -1] })
  // Grey curtains at the front windows.
  for (const a of [fromNear(0.5), side * 2.2, side * 5.2, fromFar(sw + 0.5)])
    if (a - room.a0 > 0.4 && room.a1 - a > 0.4) wall.push({ kind: 'curtain', a, b: 0.08, y: 1.4, w: 0.7, h: 2.6, n: [0, 1] })
  // Tables in the middle, between the stairwell and the bar.
  const m0 = lo(stair.a + side * (stair.w / 2 + 1.0), ca - side * 1.5)
  const m1 = hi(stair.a + side * (stair.w / 2 + 1.0), ca - side * 1.5)
  const stageEdge = sa - side * (sw / 2)
  for (let b = 1.4; b <= D - 3.6; b += 2.3)
    for (let a = m0 + 0.6; a <= m1 - 0.6; a += 2.0) {
      // Keep clear of the stage's front and side.
      if (b < 2.85 + 1.4 && side * (stageEdge - a) < 1.6) continue
      tableSet(boxes, seats, a, b, 4)
    }
  // Over the shop, between the near wall and the stairwell: tables for two.
  const strip = Math.abs(stair.a - side * (stair.w / 2 + 0.1) - near)
  if (strip >= 1.5) for (let b = 1.3; b <= stair.b1 - 1.0; b += 2.0) tableSet(boxes, seats, mid(near, stair.a - side * (stair.w / 2 + 0.1)), b, 2)
  signs.push(['memorabilia', mid(qa0, qa1), D - 2.6])
  return { boxes, signs, wall, seats, bar: { a: ca, b0: bb0, b1: bb1, taps: [bb0 + 0.5, bb0 + 0.9] } }
}

/** What time it is for the café: closed (2:00, or 4:00 on Friday and
 *  Saturday nights, to 11:30), lunch, the quiet afternoon, dinner (busy),
 *  and late (the bar crowd). */
export type CafeTime = 'closed' | 'lunch' | 'afternoon' | 'dinner' | 'late'

export function cafeTime(date: Date): CafeTime {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? ''
  const wd = get('weekday')
  const m = Number(get('hour')) * 60 + Number(get('minute'))
  // After midnight belongs to the night before: Friday and Saturday nights
  // (so early Saturday and Sunday) run to 4:00.
  const lateClose = wd === 'Sat' || wd === 'Sun' ? 240 : 120
  if (m < lateClose) return 'late'
  if (m < 11 * 60 + 30) return 'closed'
  if (m < 15 * 60) return 'lunch'
  if (m < 18 * 60) return 'afternoon'
  if (m < 22 * 60 + 30) return 'dinner'
  return 'late'
}

/** The walkable layout, in map meters. */
export function hardrockLayout(p: InteriorPlace): InteriorLayout {
  const plan = hardrockPlan(p)
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const z = p.z
  const zu = z + UP
  const { room, ramp, stair, side } = plan
  const rect = (a0: number, b0: number, a1: number, b1: number) => [toMap(p, a0, b0), toMap(p, a1, b0), toMap(p, a1, b1), toMap(p, a0, b1)].flat()
  const [ax, ay] = toMap(p, 0, ramp.b0)
  const [bx, by] = toMap(p, 0, ramp.b1)
  const [sx0, sy0] = toMap(p, stair.a, stair.b0)
  const [sx1, sy1] = toMap(p, stair.a, stair.b1)
  // Upstairs: all of the floor but the stairwell.
  const wellNear = stair.a - side * (stair.w / 2 + 0.1)
  const wellFar = stair.a + side * (stair.w / 2 + 0.1)
  const nearSpan = [Math.min(plan.near, wellNear), Math.max(plan.near, wellNear)]
  const farSpan = [Math.min(wellFar, plan.far), Math.max(wellFar, plan.far)]
  // Seats stay walkable (people sit on them): only the banquettes' backs
  // and the solid things block.
  const solid = (s: Box) => s.kind !== 'chair' && s.kind !== 'banquette' && s.kind !== 'stairs' && s.kind !== 'stool'
  const box = (zz: number) => (s: Box) => {
    const [x, y] = toMap(p, s.a, s.b)
    const pad = s.kind === 'table' ? 0.05 : 0
    return { x, y, ax: ux, ay: uy, hl: s.ha + pad, hd: s.hb + pad, z: zz }
  }
  const backs = (zz: number) => (s: Box) => {
    const [x, y] = toMap(p, s.a, s.b - (s.face ?? 1) * (s.hb - 0.1))
    return { x, y, ax: ux, ay: uy, hl: s.ha, hd: 0.1, z: zz }
  }
  const g = plan.ground
  const u = plan.upper
  return {
    z,
    floors: [
      { kind: 'concourse', z, p: rect(room.a0, room.b0 + 0.05, room.a1, room.b1) },
      { kind: 'concourse', z: zu, p: rect(room.a0, stair.b1 - 0.02, room.a1, room.b1) },
      { kind: 'concourse', z: zu, p: rect(farSpan[0], room.b0 + 0.05, farSpan[1], stair.b1) },
      { kind: 'concourse', z: zu, p: rect(nearSpan[0], room.b0 + 0.05, nearSpan[1], stair.b1) },
      // In front of the stairwell, over the host stand.
      { kind: 'concourse', z: zu, p: rect(Math.min(wellNear, wellFar), room.b0 + 0.05, Math.max(wellNear, wellFar), stair.b0 - 0.1) },
    ],
    ramps: [
      { kind: 'stairs', exit: 1, ax, ay, bx, by, w: ramp.w, za: z, zb: z },
      { kind: 'stairs', ax: sx0, ay: sy0, bx: sx1, by: sy1, w: stair.w, za: z, zb: zu },
    ],
    blocks: [
      ...g.boxes.filter(solid).map(box(z)),
      ...g.boxes.filter((s) => s.kind === 'banquette').map(backs(z)),
      ...u.boxes.filter(solid).map(box(zu)),
      ...u.boxes.filter((s) => s.kind === 'banquette').map(backs(zu)),
    ],
    signs: [...g.signs.map((sg) => [sg, z] as const), ...u.signs.map((sg) => [sg, zu] as const)].map(([[key, a, b], zz]) => {
      const [x, y] = toMap(p, a, b)
      const s = data.signs[key]
      return { x, y, z: zz, r: 0, t: s.t, en: s.en, c: '#b3121b', k: 'info' as const, n: s.n }
    }),
  }
}
