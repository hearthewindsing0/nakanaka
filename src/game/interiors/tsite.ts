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
  kind: 'wall' | 'shelf' | 'table' | 'mags' | 'counter' | 'stairs' | 'armchair' | 'lowtable' | 'lamp' | 'bar' | 'backbar' | 'magwall' | 'stool' | 'rug'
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
 *  night. Brown leather armchairs in pairs round low wooden tables, each
 *  with a brown-shaded floor lamp; walls of lit shelves holding old
 *  Japanese magazines (the 1960s and 70s), pulled down and read in the
 *  chairs; a long bar counter at the back with bottles behind it. */
function anjinPlan(room: TSitePlan['room'], stair: TSitePlan['stair']): TSitePlan['upper'] {
  const boxes: Box[] = []
  const signs: TSitePlan['upper']['signs'] = []
  const W = room.a1 - room.a0
  // The bar, along the back wall, right of centre.
  const barA = (room.a0 + room.a1) / 2 + W * 0.12
  const barHa = Math.min(4, W * 0.2)
  boxes.push({ kind: 'backbar', a: barA, b: room.b1 - 0.3, ha: barHa + 0.6, hb: 0.25, h: 2.5 })
  boxes.push({ kind: 'bar', a: barA, b: room.b1 - 1.7, ha: barHa, hb: 0.35, h: 1.05 })
  for (let k = 0; k < 5; k++) boxes.push({ kind: 'stool', a: barA - barHa + 0.6 + k * ((barHa * 2 - 1.2) / 4), b: room.b1 - 2.45, ha: 0.2, hb: 0.2, h: 0.72 })
  signs.push(['anjinBar', barA, room.b1 - 1.2])
  // Magazine walls: the right side wall all along, the left one behind the
  // stairwell, and the back wall left of the bar.
  boxes.push({ kind: 'magwall', a: room.a1 - 0.25, b: (0.8 + room.b1 - 0.6) / 2, ha: 0.25, hb: (room.b1 - 1.4) / 2, h: 2.6 })
  const lb0 = stair.b1 + 1.2
  if (room.b1 - 0.6 - lb0 > 2) boxes.push({ kind: 'magwall', a: room.a0 + 0.25, b: (lb0 + room.b1 - 0.6) / 2, ha: 0.25, hb: (room.b1 - 0.6 - lb0) / 2, h: 2.6 })
  const ba1 = barA - barHa - 1.0
  if (ba1 - (room.a0 + 0.6) > 2) boxes.push({ kind: 'magwall', a: (room.a0 + 0.6 + ba1) / 2, b: room.b1 - 0.25, ha: (ba1 - room.a0 - 0.6) / 2, hb: 0.25, h: 2.6 })
  signs.push(['anjinMags', room.a1 - 1.2, room.b1 / 2])
  // Armchairs in twos and threes round low round tables, each group on its
  // own rug with a floor lamp, set at easy angles rather than in rows.
  const rand = (n: number) => Math.abs(Math.sin(n * 91.345 + 3.7) * 43758.5453) % 1
  const a0 = stair.a + stair.w / 2 + 2.6
  const a1 = room.a1 - 2.4
  const b1 = room.b1 - 4.8
  const RUGS = ['#7a2e24', '#8a5a2b', '#3f4a3c', '#5b2f3c', '#6b5a3a']
  let k = 0
  for (let b = 2.0; b <= b1; b += 4.0)
    for (let a = a0 + (Math.round(b) % 2) * 2.2; a <= a1; a += 4.6) {
      const n = k++
      const ta = a + (rand(n) - 0.5) * 0.9
      const tb = b + (rand(n + 7) - 0.5) * 0.8
      const th = rand(n + 13) * Math.PI * 2
      const three = rand(n + 21) > 0.6
      boxes.push({ kind: 'rug', a: ta, b: tb, ha: 1.5, hb: 1.2, h: 0.01, color: RUGS[n % RUGS.length], face: th })
      boxes.push({ kind: 'lowtable', a: ta, b: tb, ha: 0.35, hb: 0.35, h: 0.45 })
      const seats = three ? [0, 2.1, 4.2] : [0, 2.6]
      seats.forEach((d, j) => {
        const ang = th + d
        const ca = ta + Math.cos(ang) * 1.0
        const cb = tb + Math.sin(ang) * 1.0
        boxes.push({ kind: 'armchair', a: ca, b: cb, ha: 0.42, hb: 0.42, h: 0.85, face: Math.cos(ang) < 0 ? 1 : -1, to: [ta, tb] })
        if (j === 0) boxes.push({ kind: 'lamp', a: ta + Math.cos(ang - 0.6) * 1.55, b: tb + Math.sin(ang - 0.6) * 1.55, ha: 0.15, hb: 0.15, h: 1.55 })
      })
    }
  signs.push(['anjinWelcome', stair.a + 1.6, stair.b1 + 0.6])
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
      ...upper.boxes.filter((s) => s.kind !== 'armchair' && s.kind !== 'lamp' && s.kind !== 'stool' && s.kind !== 'rug').map(box(zu)),
    ],
    signs: [...plan.signs.map((sg) => [sg, z] as const), ...upper.signs.map((sg) => [sg, zu] as const)].map(([[key, a, b], zz]) => {
      const [x, y] = toMap(p, a, b)
      const s = data.signs[key]
      return { x, y, z: zz, r: 0, t: s.t, en: s.en, c: '#2b2b2b', k: 'info' as const, n: s.n }
    }),
  }
}
