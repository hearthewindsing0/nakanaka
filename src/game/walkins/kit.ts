// Shared parts for the walk-in places in this folder (Gonpachi, Ichiran,
// the crossing 7-Eleven, the Roastery, Ebisu Yokocho): finding the real
// building on the map, putting the door on the side that faces the
// street, fitting a room to the outline, turning a plan of boxes into a
// walkable layout, and laying out who's inside. No React here, so
// interior.ts and the casts can use it.
//
// A plan is in local meters from the door: `a` along the front (as you
// face the building, +a is to your left), `b` into the building, `y` up.
import { randomLook, type Look } from '../character'
import type { Interior, InteriorLayout, InteriorPlace } from '../interior'
import { tileGroundAt, type GameMap, type MapTile } from '../map'
import { hashId, type Role } from '../passersby'
import type { Hold } from '../people3d/hold'
import { buildingNear, fitRoom, inside, openWalls, ringOf, segDist, findPoi, type OpenWall, type Ring } from '../landmarks/common'
import { placeFrame, standable, type Figure } from '../interiors/people'

export type Building = MapTile['buildings'][number]

/** Where a place is: its point of interest by name, or a pin per map. */
export interface Where {
  poi?: RegExp
  pin: Record<string, [number, number]>
  /** How far from the pin the building may be. */
  r?: number
}

export interface Host {
  tile: MapTile
  b: Building
  ring: Ring
  pin: [number, number]
}

/** The building a place is in. */
export function findHost(map: GameMap, tiles: MapTile[], w: Where): Host | null {
  const hit = w.poi ? findPoi(tiles, w.poi) : null
  const pin: [number, number] | undefined = hit ? [hit.poi.x, hit.poi.y] : w.pin[map.id]
  if (!pin) return null
  let best: { tile: MapTile; b: Building; d: number } | null = null
  for (const tile of tiles) {
    if (pin[0] < tile.x0 - 30 || pin[1] < tile.y0 - 30 || pin[0] > tile.x1 + 30 || pin[1] > tile.y1 + 30) continue
    const b = buildingNear(tile, pin[0], pin[1], w.r ?? 12)
    if (!b) continue
    const ring = ringOf(b.p)
    let d = 0
    if (!inside(ring, pin[0], pin[1])) {
      d = Infinity
      for (let i = 0; i < ring.length; i++) d = Math.min(d, segDist(pin[0], pin[1], ...ring[i], ...ring[(i + 1) % ring.length]))
    }
    if (!best || d < best.d) best = { tile, b, d }
  }
  return best && { tile: best.tile, b: best.b, ring: ringOf(best.b.p), pin }
}

export interface DoorOpts {
  id: string
  /** Shortest wall that can be the front. */
  minLen?: number
  /** Where the door goes along the front: 0 the left end (seen from the
   *  street), 1 the right end, 'pin' nearest the place's point. */
  at?: number | 'pin'
  /** Room limits: half width either side of the door, and depth. */
  maxHalf?: number
  maxDepth?: number
  /** Prefer the open wall facing the widest road near it (a main street)
   *  over the one nearest the pin. */
  mainStreet?: boolean
  /** Or the open wall that faces most this way (map x, y), e.g. toward a
   *  river. */
  facing?: [number, number]
  /** Trade width for depth: narrow the room (keeping at least this
   *  width) if that lets it run much deeper into the building. */
  deep?: number
}

export interface Front {
  wall: OpenWall
  door: InteriorPlace
  host: Host
}

/** Width of the widest road passing in front of a wall. */
function roadIn(tile: MapTile, w: OpenWall) {
  const mx = (w.l[0] + w.r[0]) / 2 + w.n[0] * 8
  const my = (w.l[1] + w.r[1]) / 2 + w.n[1] * 8
  let best = 0
  for (const r of tile.roads) {
    for (let i = 0; i + 3 < r.p.length; i += 2) if (segDist(mx, my, r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3]) < 9 + r.w / 2) best = Math.max(best, r.w)
  }
  return best
}

/** The front door and the room behind it. */
export function frontOf(map: GameMap, host: Host, o: DoorOpts): Front | null {
  const { tile, b, ring, pin } = host
  if (ring.length < 3) return null
  const walls = openWalls(map, tile, b, 2.5)
  if (!walls.length) return null
  const dist = (w: OpenWall) => segDist(pin[0], pin[1], w.l[0], w.l[1], w.r[0], w.r[1])
  const long = walls.filter((w) => w.len >= (o.minLen ?? 5))
  const pool = long.length ? long : walls
  const wall = o.facing
    ? pool.reduce((a, w) => (w.n[0] * o.facing![0] + w.n[1] * o.facing![1] > a.n[0] * o.facing![0] + a.n[1] * o.facing![1] ? w : a))
    : o.mainStreet
    ? pool.reduce((a, w) => {
        const ra = roadIn(tile, a)
        const rw = roadIn(tile, w)
        return rw > ra + 0.5 || (Math.abs(rw - ra) <= 0.5 && dist(w) < dist(a)) ? w : a
      })
    : pool.reduce((a, w) => (dist(w) < dist(a) ? w : a))
  let t: number
  if (o.at === 'pin' || o.at === undefined) {
    const dx = wall.r[0] - wall.l[0]
    const dy = wall.r[1] - wall.l[1]
    t = ((pin[0] - wall.l[0]) * dx + (pin[1] - wall.l[1]) * dy) / (wall.len * wall.len)
  } else t = o.at
  const edge = Math.min(0.45, 1.3 / wall.len)
  t = Math.max(edge, Math.min(1 - edge, t))
  const at: [number, number] = [wall.l[0] + (wall.r[0] - wall.l[0]) * t, wall.l[1] + (wall.r[1] - wall.l[1]) * t]
  let room = fitRoom(ring, wall, at, o.maxHalf ?? 12, o.maxDepth ?? 20)
  if (o.deep) {
    // Narrower rooms either side of the door, kept if much deeper.
    let best = room
    for (let half = (o.maxHalf ?? 12) - 1; half * 2 >= o.deep; half -= 1) {
      const r = fitRoom(ring, wall, at, half, o.maxDepth ?? 20)
      if (r.a1 - r.a0 >= o.deep && r.depth >= best.depth + 2) best = r
    }
    room = best
  }
  const z = tileGroundAt(tile, at[0] + wall.n[0] * 1.2, at[1] + wall.n[1] * 1.2)
  return {
    wall,
    host,
    door: { id: o.id, x: at[0], y: at[1], z, ux: room.ux, uy: room.uy, front: wall.len, room: { a0: room.a0, a1: room.a1, depth: room.depth } },
  }
}

/** A box in a plan: center (a, b), half sizes, height; `y` is where it
 *  starts (a floor's height); `solid` false for things you can walk
 *  over or sit on (benches, tatami); `seat` for a seat's back side. */
export interface Box {
  kind: string
  a: number
  b: number
  ha: number
  hb: number
  h: number
  y?: number
  solid?: boolean
  /** Which way it faces (+1: +b, -1: -b), for seats and shelves. */
  face?: number
  /** Turned to face along a. */
  side?: boolean
  /** A color or variant. */
  v?: number
}

export interface Rect {
  a0: number
  a1: number
  b0: number
  b1: number
}

export interface PlanSign {
  key: string
  a: number
  b: number
  /** Height of its floor above the door. */
  y?: number
}

export interface Seat {
  at: [number, number]
  to: [number, number]
  y?: number
  where: string
  /** Seats at the same table share this. */
  g?: string
}

export interface Plan {
  room: Rect
  /** Walkable floors: rect, at height y over the door. */
  floors: (Rect & { y: number })[]
  /** Stairs: from (a, b0) at y0 to (a, b1) at y1, or along a when `alongA`. */
  stairs: { a: number; b0: number; b1: number; w: number; y0: number; y1: number; alongA?: boolean }[]
  boxes: Box[]
  signs: PlanSign[]
  seats: Seat[]
  door: { a0: number; a1: number }
}

/** Turn local (a, b) into map meters. */
export const frameOf = placeFrame

/** The walkable layout of a plan, in map meters. */
export function layoutOf(p: InteriorPlace, plan: Plan, signs: Record<string, { t: string; en: string; n: string }>, color = '#0a7fb6'): InteriorLayout {
  const toMap = placeFrame(p)
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const z = p.z
  const rect = (r: Rect) => [toMap(r.a0, r.b0), toMap(r.a1, r.b0), toMap(r.a1, r.b1), toMap(r.a0, r.b1)].flat()
  const [ax, ay] = toMap((plan.door.a0 + plan.door.a1) / 2, -0.7)
  const [bx, by] = toMap((plan.door.a0 + plan.door.a1) / 2, 1.2)
  const ramps: InteriorLayout['ramps'] = [{ kind: 'stairs', exit: 1, ax, ay, bx, by, w: plan.door.a1 - plan.door.a0, za: z, zb: z }]
  for (const s of plan.stairs) {
    const [sx, sy] = s.alongA ? toMap(s.b0, s.a) : toMap(s.a, s.b0)
    const [ex, ey] = s.alongA ? toMap(s.b1, s.a) : toMap(s.a, s.b1)
    ramps.push({ kind: 'stairs', ax: sx, ay: sy, bx: ex, by: ey, w: s.w, za: z + s.y0, zb: z + s.y1 })
  }
  return {
    z,
    floors: plan.floors.map((f) => ({ kind: 'concourse' as const, z: z + f.y, p: rect(f) })),
    ramps,
    blocks: plan.boxes
      .filter((s) => s.solid !== false)
      .map((s) => {
        const [x, y] = toMap(s.a, s.b)
        return { x, y, ax: ux, ay: uy, hl: s.ha, hd: s.hb, z: z + (s.y ?? 0) }
      }),
    signs: plan.signs.flatMap((s) => {
      const d = signs[s.key]
      if (!d) return []
      const [x, y] = toMap(s.a, s.b)
      return [{ x, y, z: z + (s.y ?? 0), r: 0, t: d.t, en: d.en, c: color, k: 'info' as const, n: d.n }]
    }),
  }
}

/** Tokyo weekday (0 Sunday) and minute of the day. */
export function tokyoTime(date: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? ''
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'))
  return { wd, m: Number(get('hour')) * 60 + Number(get('minute')) }
}

function seeded(seed: number) {
  let s = seed >>> 0 || 1
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
}

/** A customer's own clothes. */
export function guestLook(id: string, female: boolean): Look {
  const look = randomLook(seeded(hashId(id)))
  look.longHair = female
  look.height = female ? 0.93 + (hashId(id) % 6) / 100 : 1 + (hashId(id) % 6) / 100
  return look
}

/** Staff in a uniform top and dark trousers. */
export const uniform =
  (shirt: string, pants = '#1b1f27') =>
  (id: string, female: boolean): Look => ({ ...guestLook(id, female), shirt, pants, bag: shirt, backpack: false })

export interface Spot {
  key: string
  at: [number, number]
  to: [number, number]
  role: Role
  female: boolean
  y?: number
  group?: string
  sit?: boolean
  job?: string
  look?: (id: string, female: boolean) => Look
  /** Dancing (a number picks the moves). */
  dance?: boolean | number
  /** A cigar or a drink in hand. */
  hold?: Hold
  /** Who they are, where it's set (Figure.who). */
  who?: Figure['who']
  /** A high stool: how much higher than a chair, in m. */
  lift?: number
}

/** Local spots to figures, dropping any that land on something solid. */
export function castFrom(it: Interior, spots: Spot[]): Figure[] {
  const toMap = placeFrame(it.place)
  const out: Figure[] = []
  for (const s of spots) {
    const [x, y] = toMap(...s.at)
    const [tx, ty] = toMap(...s.to)
    const z = it.z + (s.y ?? 0)
    if (!standable(it, x, y, s.sit ? 0.05 : 0.15, z)) continue
    const id = `${it.id}:${s.key}`
    out.push({
      key: s.key,
      x,
      y,
      z,
      fx: tx - x,
      fy: ty - y,
      look: (s.look ?? guestLook)(id, s.female),
      role: s.role,
      female: s.female,
      ...(s.group ? { group: s.group } : {}),
      ...(s.sit ? { sit: true } : {}),
      ...(s.job ? { job: s.job } : {}),
      ...(s.dance ? { dance: s.dance } : {}),
      ...(s.hold ? { hold: s.hold } : {}),
      ...(s.who ? { who: s.who } : {}),
      ...(s.lift ? { lift: s.lift } : {}),
    })
  }
  return out
}

/** A seeded pick, stable per key. */
export function pick<T>(key: string, list: T[]): T {
  return list[hashId(key) % list.length]
}
