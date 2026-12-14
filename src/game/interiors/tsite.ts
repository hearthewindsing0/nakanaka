// 代官山 蔦屋書店, Building 2 (2号館), ground floor: the Daikanyama
// T-Site's art, design, architecture, photography and fashion books, and
// the Magazine Street, the long aisle of magazines that runs through the
// three pavilions. From the shop's own photos: dark wood floor, tall dark
// wood bookcases to the ceiling along the walls, low dark tables in the
// middle heaped with books laid face up, cream genre signs hanging over
// the shelves, warm downlights, a slim register counter, the stairs up to
// the Anjin lounge, and leather armchairs where people sit and read books
// they haven't bought (you're allowed to).
//
// Sizes are relative to the room the pavilion's outline leaves (see
// landmarks/TSite.tsx): `a` runs along the front, `b` into the building,
// in meters from the door.
import type { InteriorLayout, InteriorPlace } from '../interior'
import { toMap } from './antnbee'
import data from './tsite.json'

export const TSITE = data

type SignKey = keyof typeof data.signs

export const SHELF_H = 2.5
/** Anjin, the lounge upstairs, is this far above the shop floor (the top
 *  of the ground floor's glass outside). */
export const UP = 4.4

export interface Box {
  a: number
  b: number
  ha: number
  hb: number
  h: number
  kind: 'wall' | 'shelf' | 'table' | 'mags' | 'counter' | 'stairs' | 'armchair' | 'lowtable' | 'lamp' | 'bar' | 'backbar' | 'magwall' | 'stool' | 'rug' | 'lowcase' | 'pillar' | 'roundtable' | 'woodchair' | 'sofa' | 'booklamp' | 'screen' | 'piano'
  /** Which genre's books. */
  genre?: SignKey
  /** Armchairs: which way the sitter faces along a (+1 toward +a). */
  face?: number
  /** Armchairs: the point (a, b) the sitter looks at, if not along a. */
  to?: [number, number]
  /** Rugs: their colour. */
  color?: string
}

export interface TSitePlan {
  room: { a0: number; a1: number; b0: number; b1: number }
  boxes: Box[]
  /** Hanging genre signs: [key, a, b, turned to face along a]. */
  signs: [SignKey, number, number, boolean?][]
  door: { a0: number; a1: number }
  ramp: { b0: number; b1: number; w: number }
  /** The Magazine Street: the aisle between the two long shelf rows. */
  street: { b0: number; b1: number }
  /** The stairs up: along b at `a`, from b0 (shop floor) to b1 (Anjin). */
  stair: { a: number; b0: number; b1: number; w: number }
  /** Anjin, upstairs: its furniture and signs (heights from its floor). */
  upper: { boxes: Box[]; signs: [SignKey, number, number, boolean?][] }
}

const GENRES: SignKey[] = ['art', 'design', 'architecture', 'photo', 'fashion', 'foreign']

/** Where everything goes, from the room the pavilion has room for. */
export function tsitePlan(p: InteriorPlace): TSitePlan {
  const r = p.room ?? { a0: -10, a1: 10, depth: 16 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const W = room.a1 - room.a0
  const D = room.b1 - room.b0
  const boxes: Box[] = []
  const signs: TSitePlan['signs'] = []
  const door = { a0: -1.4, a1: 1.4 }

  // Bookcases to the ceiling along the back wall and both side walls.
  boxes.push({ kind: 'wall', a: (room.a0 + room.a1) / 2, b: room.b1 - 0.25, ha: W / 2, hb: 0.25, h: SHELF_H + 0.5, genre: 'foreign' })
  const sideB0 = Math.min(4, D * 0.3)
  boxes.push({ kind: 'wall', a: room.a0 + 0.25, b: (sideB0 + room.b1 - 0.5) / 2, ha: 0.25, hb: (room.b1 - 0.5 - sideB0) / 2, h: SHELF_H + 0.5, genre: 'art' })
  boxes.push({ kind: 'wall', a: room.a1 - 0.25, b: (sideB0 + room.b1 - 0.5) / 2, ha: 0.25, hb: (room.b1 - 0.5 - sideB0) / 2, h: SHELF_H + 0.5, genre: 'fashion' })

  // The Magazine Street: two long rows of shelves running along the front,
  // an aisle between them with magazine racks facing in, gaps to walk
  // through at the door's line and near each end.
  const rowA = Math.max(4.2, D * 0.38)
  const rowB = Math.min(room.b1 - 2.6, rowA + 4.2)
  const street = { b0: rowA + 0.35, b1: rowB - 0.35 }
  const ends = [room.a0 + 2.2, room.a1 - 2.2]
  const gap = 1.3
  let g = 0
  for (const [b, kind] of [
    [rowA, 'shelf'],
    [rowB, 'shelf'],
  ] as const) {
    for (const [s0, s1] of [
      [ends[0], -gap],
      [gap, ends[1]],
    ]) {
      if (s1 - s0 < 1.5) continue
      // In 3 m bays, each its own genre.
      const n = Math.max(1, Math.round((s1 - s0) / 3))
      const len = (s1 - s0) / n
      for (let k = 0; k < n; k++) {
        const a = s0 + (k + 0.5) * len
        const genre = GENRES[g++ % GENRES.length]
        boxes.push({ kind, a, b, ha: len / 2 - 0.05, hb: 0.3, h: SHELF_H - 0.3, genre })
        signs.push([genre, a, b])
      }
    }
  }
  // Magazine racks down the middle of the street, face-out covers.
  const sb = (street.b0 + street.b1) / 2
  for (const [s0, s1] of [
    [ends[0] + 0.6, -gap - 0.6],
    [gap + 0.6, ends[1] - 0.6],
  ])
    if (s1 - s0 > 1.6) boxes.push({ kind: 'mags', a: (s0 + s1) / 2, b: sb, ha: (s1 - s0) / 2, hb: 0.4, h: 1.25, genre: 'magazines' })
  signs.push(['magazines', 0, sb, true])

  // In front: low dark tables of new books laid face up, by the door.
  const front = Math.min(rowA - 0.9, 3.2)
  for (const a of [-4.2, 4.2])
    if (a - 1.1 > room.a0 + 0.8 && a + 1.1 < room.a1 - 0.8) boxes.push({ kind: 'table', a, b: front, ha: 1.1, hb: 0.6, h: 0.78, genre: 'new' })
  signs.push(['new', -4.2, front - 0.2])
  // Past the street, more tables (photo books, design).
  const deep = (rowB + room.b1 - 0.5) / 2
  if (room.b1 - 0.5 - rowB > 2.6)
    for (const a of [-3.5, 3.5])
      if (a - 1.1 > room.a0 + 0.8 && a + 1.1 < room.a1 - 0.8) boxes.push({ kind: 'table', a, b: deep, ha: 1.1, hb: 0.6, h: 0.78, genre: a < 0 ? 'photo' : 'design' })

  // The register: a slim counter to the right of the door, along the
  // front, the clerk standing behind it facing the shop.
  const regA = Math.min(room.a1 - 2.6, 6.8)
  boxes.push({ kind: 'counter', a: regA, b: 1.4, ha: 1.5, hb: 0.35, h: 1.0 })
  signs.push(['register', regA, 0.9])
  // Stairs up to Anjin, front left corner, climbing toward the back.
  const stA = room.a0 + 1.15
  const stair = { a: stA, b0: 0.5, b1: 6.1, w: 1.2 }
  boxes.push({ kind: 'stairs', a: stA, b: (stair.b0 + stair.b1) / 2, ha: stair.w / 2, hb: (stair.b1 - stair.b0) / 2, h: UP })
  signs.push(['anjin', stA + 1.3, 0.8])
  // A reading corner by the window: two leather armchairs and a low table,
  // with a brown-shaded floor lamp.
  const c0 = room.a0 + 1.9
  const c1 = -4.2 - 1.4
  const ca = (c0 + c1) / 2
  if (c1 - c0 > 2.6) {
    boxes.push({ kind: 'lowtable', a: ca, b: 1.5, ha: 0.35, hb: 0.35, h: 0.45 })
    boxes.push({ kind: 'armchair', a: ca - 0.95, b: 1.5, ha: 0.42, hb: 0.42, h: 0.85, face: 1 })
    boxes.push({ kind: 'armchair', a: ca + 0.95, b: 1.5, ha: 0.42, hb: 0.42, h: 0.85, face: -1 })
    boxes.push({ kind: 'lamp', a: ca, b: 0.6, ha: 0.15, hb: 0.15, h: 1.55 })
  }
  signs.push(['starbucks', room.a1 - 1.2, (rowA + rowB) / 2])
  return { room, boxes, signs, door, ramp: { b0: -0.7, b1: 1.0, w: door.a1 - door.a0 }, street, stair, upper: anjinPlan(room, stair) }
}

/** Anjin (アンジン): the lounge over the shop, a café by day and a bar at
 *  night, from the shop's own photos: a rust woven carpet; white walls of
 *  lit black floating shelves holding books and objects; a long straight
 *  bar whose front is built of stacked books, tall high-backed dark stools
 *  and brown-shaded lamps along it, bottles behind; round wooden tables
 *  with wooden armchairs on grey cushions; a sitting area of red leather
 *  sofas with gold paper lamps standing on stacks of books; a black grand
 *  piano before a huge gold painted screen; and the stairwell open below a
 *  skylight, ringed by a rail and a low bookcase of magazines. */
function anjinPlan(room: TSitePlan['room'], stair: TSitePlan['stair']): TSitePlan['upper'] {
  const boxes: Box[] = []
  const signs: TSitePlan['upper']['signs'] = []
  const W = room.a1 - room.a0
  const D = room.b1 - room.b0
  // The long bar down the right-hand side, bottles on the wall behind it,
  // stools on the room side.
  const barA = room.a1 - 2.4
  const barB0 = 2.0
  const barB1 = room.b1 - 2.4
  boxes.push({ kind: 'backbar', a: room.a1 - 0.25, b: (barB0 + barB1) / 2, ha: 0.25, hb: (barB1 - barB0) / 2 + 0.6, h: 2.5 })
  boxes.push({ kind: 'bar', a: barA, b: (barB0 + barB1) / 2, ha: 0.4, hb: (barB1 - barB0) / 2, h: 1.1 })
  for (let b = barB0 + 0.5; b <= barB1 - 0.4; b += 0.8) boxes.push({ kind: 'stool', a: barA - 0.8, b, ha: 0.22, hb: 0.22, h: 0.78, to: [barA, b] })
  signs.push(['anjinBar', barA - 1.4, barB0 + 1.2])
  // White shelf walls: the back wall and the left wall behind the stairwell.
  boxes.push({ kind: 'magwall', a: (room.a0 + room.a1 - 1.2) / 2, b: room.b1 - 0.2, ha: (W - 1.2) / 2, hb: 0.2, h: 2.7 })
  const lb0 = stair.b1 + 0.4
  boxes.push({ kind: 'magwall', a: room.a0 + 0.2, b: (lb0 + room.b1 - 0.4) / 2, ha: 0.2, hb: (room.b1 - 0.4 - lb0) / 2, h: 2.7 })
  signs.push(['anjinMags', room.a0 + 1.4, (lb0 + room.b1) / 2])
  // Round the stairwell: a low bookcase of magazines along its open side.
  const hole = stair.a + stair.w / 2 + 0.1
  boxes.push({ kind: 'lowcase', a: hole + 0.2, b: (stair.b0 + stair.b1) / 2, ha: 0.2, hb: (stair.b1 - stair.b0) / 2, h: 0.8 })
  boxes.push({ kind: 'pillar', a: hole + 0.25, b: stair.b1 + 0.25, ha: 0.25, hb: 0.25, h: 3 })
  // Round wooden tables with wooden armchairs, in the front half.
  const x0 = hole + 2.2
  const x1 = barA - 2.6
  let n = 0
  for (let b = 2.2; b <= D * 0.5; b += 3.2)
    for (let a = x0 + (n % 2) * 0.8; a <= x1; a += 3.4) {
      const k = n++
      boxes.push({ kind: 'roundtable', a, b, ha: 0.45, hb: 0.45, h: 0.72 })
      const seats = k % 3 === 2 ? 2 : 3
      for (let j = 0; j < seats; j++) {
        const ang = (k * 0.7 + (j * Math.PI * 2) / seats) % (Math.PI * 2)
        boxes.push({ kind: 'woodchair', a: a + Math.cos(ang) * 0.95, b: b + Math.sin(ang) * 0.95, ha: 0.35, hb: 0.35, h: 0.8, to: [a, b] })
      }
    }
  // The red leather sofas, back left: two facing pairs round low tables,
  // gold lamps on stacks of books beside them.
  const sb = D * 0.5 + 2.2
  const sa0 = hole + 1.6
  for (let k = 0; k < 2; k++) {
    const a = sa0 + 1.4 + k * 4.2
    if (a + 1.6 > x1 + 1) break
    const b = sb + 1.6
    boxes.push({ kind: 'lowtable', a, b, ha: 0.55, hb: 0.4, h: 0.42 })
    boxes.push({ kind: 'sofa', a, b: b - 1.1, ha: 0.95, hb: 0.42, h: 0.8, to: [a, b] })
    boxes.push({ kind: 'sofa', a, b: b + 1.1, ha: 0.95, hb: 0.42, h: 0.8, to: [a, b] })
    boxes.push({ kind: 'booklamp', a: a + 1.35, b: b - 1.1, ha: 0.25, hb: 0.25, h: 0.6 })
  }
  // The grand piano and the gold screen behind it, at the back.
  const pa = Math.min(x1 - 0.5, sa0 + 9.2)
  boxes.push({ kind: 'screen', a: pa, b: room.b1 - 0.7, ha: 2.6, hb: 0.08, h: 2.2 })
  boxes.push({ kind: 'piano', a: pa - 0.6, b: room.b1 - 2.4, ha: 0.75, hb: 0.95, h: 1.0 })
  signs.push(['anjinWelcome', hole + 1.4, stair.b1 + 1.0])
  return { boxes, signs }
}

/** Open 7:00 to 26:00 (2 am): busier in the afternoon and evening. */
export type ShopTime = 'closed' | 'quiet' | 'busy'
export function shopTime(date: Date): ShopTime {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const h = Number(parts.find((x) => x.type === 'hour')?.value ?? 12)
  if (h >= 2 && h < 7) return 'closed'
  return h >= 12 && h < 22 ? 'busy' : 'quiet'
}

/** When who's in the shop and in Anjin changes: opening, the busy hours,
 *  and Anjin turning from café to bar at 18:00. */
export function tsiteBucket(date: Date) {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', hourCycle: 'h23' }).format(date))
  return `${shopTime(date)}${h >= 18 || h < 2 ? 'bar' : 'cafe'}`
}

/** The walkable layout, in map meters. */
export function tsiteLayout(p: InteriorPlace): InteriorLayout {
  const plan = tsitePlan(p)
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const z = p.z
  const { room, ramp } = plan
  const rect = (a0: number, b0: number, a1: number, b1: number) => [toMap(p, a0, b0), toMap(p, a1, b0), toMap(p, a1, b1), toMap(p, a0, b1)].flat()
  const [ax, ay] = toMap(p, 0, ramp.b0)
  const [bx, by] = toMap(p, 0, ramp.b1)
  const { stair, upper } = plan
  const [sx0, sy0] = toMap(p, stair.a, stair.b0)
  const [sx1, sy1] = toMap(p, stair.a, stair.b1)
  const hole = stair.a + stair.w / 2 + 0.1
  const zu = z + UP
  const box = (zz: number) => (s: Box) => {
    const [x, y] = toMap(p, s.a, s.b)
    return { x, y, ax: ux, ay: uy, hl: s.ha, hd: s.hb, z: zz }
  }
  return {
    z,
    floors: [
      { kind: 'concourse', z, p: rect(room.a0, room.b0 + 0.05, room.a1, room.b1) },
      // Anjin: all of the floor but the stairwell.
      { kind: 'concourse', z: zu, p: rect(room.a0, stair.b1 - 0.02, room.a1, room.b1) },
      { kind: 'concourse', z: zu, p: rect(hole, room.b0 + 0.05, room.a1, stair.b1) },
    ],
    ramps: [
      { kind: 'stairs', exit: 1, ax, ay, bx, by, w: ramp.w, za: z, zb: z },
      { kind: 'stairs', ax: sx0, ay: sy0, bx: sx1, by: sy1, w: stair.w, za: z, zb: zu },
    ],
    // Armchairs stay walkable (people sit in them); the rest is solid.
    blocks: [
      ...plan.boxes.filter((s) => s.kind !== 'armchair' && s.kind !== 'lamp' && s.kind !== 'stairs').map(box(z)),
      ...upper.boxes.filter((s) => s.kind !== 'woodchair' && s.kind !== 'stool' && s.kind !== 'sofa' && s.kind !== 'booklamp').map(box(zu)),
    ],
    signs: [...plan.signs.map((sg) => [sg, z] as const), ...upper.signs.map((sg) => [sg, zu] as const)].map(([[key, a, b], zz]) => {
      const [x, y] = toMap(p, a, b)
      const s = data.signs[key]
      return { x, y, z: zz, r: 0, t: s.t, en: s.en, c: '#2b2b2b', k: 'info' as const, n: s.n }
    }),
  }
}
