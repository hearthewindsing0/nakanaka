// Bodies: everyone's footprint on the ground, so nobody walks through
// anybody else, or through the street furniture.
//
// - People (the player, passers-by, the area's people, talking pairs, the
//   people in bars and shops) put their body in a grid every frame
//   (addBody). Everyone reads last frame's grid, so the order the systems
//   run in doesn't matter.
// - Street furniture that stands on the pavement (poles, signs, benches,
//   bins, post boxes, signal poles) and the guard pipes and hedges along
//   the curb are fixed obstacles, set once per tile (setObstacles).
// - Walkers keep to their walk lines and step aside to pass (steer): around
//   someone standing still, past someone slower, and, meeting someone head
//   on, each keeps to their own left, as people in Japan mostly do. With no
//   room to step aside, they slow down and wait.
// - The player is stopped by all of it (personBlocks, obstacleHit, and
//   carHit for the traffic).

import type { StreetChat } from './streetChat'
import type { Car } from './traffic'

/** How far from the player people bother steering around each other:
 *  further off, nobody can see a brush of shoulders. */
export const STEER_RANGE = 70
/** Body radius of a grown-up, meters (shoulders, a bag). */
export const BODY_R = 0.27
/** The space people leave between bodies when they pass. */
const GAP = 0.22
/** How far ahead walkers look for someone in their way, meters. */
const LOOK = 3.2
/** How far to the side of their line someone may step, meters. */
export const MAX_DODGE = 1.4

/** ?bodies=off (dev only): everything walks through everything again, as
 *  before, to compare. */
const OFF = import.meta.env.DEV && new URLSearchParams(location.search).get('bodies') === 'off'

const CELL = 2
const key = (cx: number, cy: number) => cx * 100003 + cy

class Grid {
  n = 0
  x: number[] = []
  y: number[] = []
  r: number[] = []
  /** Floor height below the street (a bar, a station), NaN on the street. */
  z: number[] = []
  vx: number[] = []
  vy: number[] = []
  /** A walker (even one stood waiting for room), not someone standing. */
  walker: boolean[] = []
  id: string[] = []
  cells = new Map<number, number[]>()
  clear() {
    this.n = 0
    this.cells.clear()
  }
  add(id: string, x: number, y: number, r: number, z: number, vx: number, vy: number, walker: boolean) {
    const i = this.n++
    this.walker[i] = walker
    this.x[i] = x
    this.y[i] = y
    this.r[i] = r
    this.z[i] = z
    this.vx[i] = vx
    this.vy[i] = vy
    this.id[i] = id
    const k = key(Math.floor(x / CELL), Math.floor(y / CELL))
    const list = this.cells.get(k)
    if (list) list.push(i)
    else this.cells.set(k, [i])
  }
  /** Calls fn with the index of each body within `rad` of (x, y) (a
   *  little more: whole cells). */
  near(x: number, y: number, rad: number, fn: (i: number) => void) {
    const x0 = Math.floor((x - rad) / CELL)
    const x1 = Math.floor((x + rad) / CELL)
    const y0 = Math.floor((y - rad) / CELL)
    const y1 = Math.floor((y + rad) / CELL)
    for (let cx = x0; cx <= x1; cx++)
      for (let cy = y0; cy <= y1; cy++) {
        const list = this.cells.get(key(cx, cy))
        if (list) for (const i of list) fn(i)
      }
  }
}

let cur = new Grid()
let next = new Grid()
let stamp = -1

/** Once per frame (any caller; only the first call of a frame counts):
 *  this frame's bodies become what everyone reads next frame. */
export function tickBodies(time: number) {
  if (time === stamp) return
  stamp = time
  const t = cur
  cur = next
  next = t
  next.clear()
}

/** Puts a body in this frame's grid. `z`: floor height below the street,
 *  or undefined on the street. `vx, vy`: how it's moving, m/s. `walker`:
 *  on their way somewhere, even if stood waiting for room right now
 *  (others don't go round them as if they were standing there). */
export function addBody(id: string, x: number, y: number, r = BODY_R, z?: number, vx = 0, vy = 0, walker = vx !== 0 || vy !== 0) {
  next.add(id, x, y, r, z ?? NaN, vx, vy, walker)
}

const sameFloor = (a: number, b: number) => (Number.isNaN(a) ? Number.isNaN(b) : !Number.isNaN(b) && Math.abs(a - b) < 1.5)

/** True if stepping from (x0, y0) to (x1, y1) would push the player (radius
 *  r) into someone. A step that moves away from someone already too close
 *  (they walked into you) is always allowed, so you can't get stuck. */
export function personBlocks(x0: number, y0: number, x1: number, y1: number, r: number, z?: number, skip?: (id: string) => boolean) {
  if (OFF) return false
  const zz = z ?? NaN
  let hit = false
  cur.near(x1, y1, r + 0.6, (i) => {
    if (hit || cur.id[i] === 'player' || !sameFloor(zz, cur.z[i]) || skip?.(cur.id[i])) return
    const min = r + cur.r[i]
    const d1 = Math.hypot(cur.x[i] - x1, cur.y[i] - y1)
    if (d1 >= min) return
    const d0 = Math.hypot(cur.x[i] - x0, cur.y[i] - y0)
    if (d1 < d0 - 1e-4) hit = true
  })
  return hit
}

/** Each body near (x, y) on the given floor, as last drawn. */
export function eachBodyNear(x: number, y: number, rad: number, z: number | undefined, fn: (b: { id: string; x: number; y: number; r: number }) => void) {
  const zz = z ?? NaN
  cur.near(x, y, rad, (i) => {
    if (!sameFloor(zz, cur.z[i])) return
    if (Math.hypot(cur.x[i] - x, cur.y[i] - y) > rad + cur.r[i]) return
    fn({ id: cur.id[i], x: cur.x[i], y: cur.y[i], r: cur.r[i] })
  })
}

// ---------------------------------------------------------------------------
// Fixed obstacles on the street.

interface ObstacleSet {
  /** Circles: x, y, r, flat. */
  circles: number[]
  /** Segments: ax, ay, bx, by, half width, flat. */
  segs: number[]
}
const sets = new Map<string, ObstacleSet>()
const OCELL = 4
/** Per 4 m cell: circle and segment offsets into their set's arrays. */
let index: Map<number, { set: ObstacleSet; c: number[]; s: number[] }[]> | null = null

/** Sets (or replaces) a group of fixed obstacles, by key (a tile's props,
 *  its guard rails, the signal poles). */
export function setObstacles(k: string, circles: number[], segs: number[] = []) {
  sets.set(k, { circles, segs })
  index = null
}

export function removeObstacles(k: string) {
  if (sets.delete(k)) index = null
}

function buildIndex() {
  const out = new Map<number, { set: ObstacleSet; c: number[]; s: number[] }[]>()
  const slot = (set: ObstacleSet, cx: number, cy: number) => {
    const k = key(cx, cy)
    let list = out.get(k)
    if (!list) out.set(k, (list = []))
    let e = list[list.length - 1]
    if (!e || e.set !== set) list.push((e = { set, c: [], s: [] }))
    return e
  }
  for (const set of sets.values()) {
    const c = set.circles
    for (let i = 0; i < c.length; i += 3) {
      for (let cx = Math.floor((c[i] - c[i + 2]) / OCELL); cx <= Math.floor((c[i] + c[i + 2]) / OCELL); cx++)
        for (let cy = Math.floor((c[i + 1] - c[i + 2]) / OCELL); cy <= Math.floor((c[i + 1] + c[i + 2]) / OCELL); cy++) slot(set, cx, cy).c.push(i)
    }
    const s = set.segs
    for (let i = 0; i < s.length; i += 5) {
      const h = s[i + 4]
      // Every cell the segment's box touches (segments are short).
      for (let cx = Math.floor((Math.min(s[i], s[i + 2]) - h) / OCELL); cx <= Math.floor((Math.max(s[i], s[i + 2]) + h) / OCELL); cx++)
        for (let cy = Math.floor((Math.min(s[i + 1], s[i + 3]) - h) / OCELL); cy <= Math.floor((Math.max(s[i + 1], s[i + 3]) + h) / OCELL); cy++) slot(set, cx, cy).s.push(i)
    }
  }
  return out
}

function segDist(px: number, py: number, s: number[], i: number) {
  const ax = s[i]
  const ay = s[i + 1]
  const dx = s[i + 2] - ax
  const dy = s[i + 3] - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1e-9)))
  return Math.hypot(ax + dx * t - px, ay + dy * t - py)
}

/** True if a circle of radius r at (x, y) overlaps a fixed obstacle.
 *  `segs`: whether the guard rails and hedges count (they do for the
 *  player; walkers keep to the pavement anyway). */
export function obstacleHit(x: number, y: number, r: number, segs = true) {
  if (OFF) return false
  index ??= buildIndex()
  const list = index.get(key(Math.floor(x / OCELL), Math.floor(y / OCELL)))
  // A circle near a cell edge can overlap things indexed in the next cell.
  const more = r > 0.05 ? neighbours(x, y, r) : null
  for (const l of more ?? (list ? [list] : [])) {
    for (const e of l) {
      const c = e.set.circles
      for (const i of e.c) if (Math.hypot(c[i] - x, c[i + 1] - y) < c[i + 2] + r) return true
      if (segs) {
        const s = e.set.segs
        for (const i of e.s) if (segDist(x, y, s, i) < s[i + 4] + r) return true
      }
    }
  }
  return false
}

function neighbours(x: number, y: number, r: number) {
  const out: { set: ObstacleSet; c: number[]; s: number[] }[][] = []
  for (let cx = Math.floor((x - r) / OCELL); cx <= Math.floor((x + r) / OCELL); cx++)
    for (let cy = Math.floor((y - r) / OCELL); cy <= Math.floor((y + r) / OCELL); cy++) {
      const l = index!.get(key(cx, cy))
      if (l) out.push(l)
    }
  return out
}

/** Each fixed round obstacle within `rad` of (x, y). */
function eachObstacleNear(x: number, y: number, rad: number, fn: (ox: number, oy: number, or: number) => void) {
  index ??= buildIndex()
  const seen = new Set<number>()
  for (const l of neighbours(x, y, rad))
    for (const e of l) {
      const c = e.set.circles
      for (const i of e.c) {
        // A big obstacle sits in several cells: once each.
        const h = i * 31 + c.length
        if (c[i + 2] > 1 && seen.has(h)) continue
        seen.add(h)
        fn(c[i], c[i + 1], c[i + 2])
      }
    }
}

// ---------------------------------------------------------------------------
// The traffic.

/** Half the width of each kind of vehicle, meters. */
const HALF_WIDTH: Record<string, number> = { sedan: 0.88, taxi: 0.86, kei: 0.74, van: 0.9, truck: 1.1, bus: 1.25 }

/** True if a circle of radius r at (x, y) overlaps a car. */
export function carHit(cars: Car[] | undefined, x: number, y: number, r: number, skip?: (c: Car) => boolean) {
  if (!cars || OFF) return false
  for (const c of cars) {
    const dx = x - c.x
    const dy = y - c.y
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) continue
    if (skip?.(c)) continue
    const hx = Math.sin(c.heading)
    const hy = Math.cos(c.heading)
    const along = dx * hx + dy * hy
    const side = dx * hy - dy * hx
    const ex = Math.max(0, Math.abs(along) - c.len / 2)
    const ey = Math.max(0, Math.abs(side) - (HALF_WIDTH[c.kind] ?? 0.9))
    if (Math.hypot(ex, ey) < r) return true
  }
  return false
}

// ---------------------------------------------------------------------------
// Steering.

/** A walker's sidestep: how far off their line they are now (along their
 *  sideways axis), how fast they're going (0..1 of their pace), and how
 *  long they've been stood waiting for room. */
export interface Dodge {
  o: number
  slow: number
  wait: number
}

export const newDodge = (): Dodge => ({ o: 0, slow: 1, wait: 0 })

/** Someone (or a pole) a walker might have to get past. */
interface Ahead {
  ahead: number
  lat: number
  need: number
  /** Their speed along the walker's way (negative: coming toward them). */
  theirs: number
  still: boolean
}
const found: Ahead[] = []

/**
 * One frame of stepping aside for a walker at (x, y) (where they're drawn,
 * sidestep included) going along (fx, fy) at `speed`, whose sideways axis
 * is (nx, ny) (unit, either way across). Updates `d`: `d.o` eases toward the
 * sidestep that clears whoever's ahead, `d.slow` toward a stop when there's
 * no way past. `open(dx, dy)` says if the ground a sidestep of (dx, dy)
 * away is walkable (no wall, curb or pole there). Returns 'turn' if a
 * conversation blocks the whole pavement and the walker can double back.
 */
export function steer(d: Dodge, id: string, x: number, y: number, fx: number, fy: number, nx: number, ny: number, speed: number, r: number, dt: number, open: (dx: number, dy: number) => boolean, chat: StreetChat | null = null) {
  if (OFF) return
  // Your own left, as you face (fx, fy) (y points south on the map): the
  // side you pass people on.
  const leftSign = fy * nx - fx * ny >= 0 ? 1 : -1
  found.length = 0
  let any = false
  const consider = (bx: number, by: number, br: number, bvx: number, bvy: number, still: boolean) => {
    const rx = bx - x
    const ry = by - y
    const ahead = rx * fx + ry * fy
    const theirs = still ? 0 : bvx * fx + bvy * fy
    // Look further ahead for someone coming toward you; and keep clear of
    // whoever's beside you until you're past them.
    if (ahead < -(r + br) || ahead > (theirs < -0.3 ? LOOK * 1.5 : LOOK)) return
    const lat = rx * nx + ry * ny
    const need = r + br + GAP
    if (Math.abs(lat) > need + 0.4) return
    any = true
    // Going your way no slower than you: they're not in your way.
    if (!still && theirs >= speed - 0.05 && ahead > 0.3) return
    // Overtaken by someone quicker: their job to go round.
    if (ahead < 0 && !still && theirs > speed) return
    found.push({ ahead, lat, need, theirs, still })
  }
  cur.near(x + fx * LOOK * 0.7, y + fy * LOOK * 0.7, LOOK * 0.9 + 1, (i) => {
    if (cur.id[i] === id || !Number.isNaN(cur.z[i])) return
    // The conversation is one obstacle, handled below. Dodging the
    // participants independently can send someone straight between them.
    if (chat && (cur.id[i] === 'player' || chat.ids.has(cur.id[i]))) return
    consider(cur.x[i], cur.y[i], cur.r[i], cur.vx[i], cur.vy[i], !cur.walker[i])
  })
  eachObstacleNear(x + fx * LOOK * 0.5, y + fy * LOOK * 0.5, LOOK * 0.5 + 1, (ox, oy, or) => consider(ox, oy, or, 0, 0, true))

  // The sidestep that clears everyone in the way: `flip` goes round the
  // other side of whoever you'd first pick to pass on the left of.
  const plan = (flip: boolean) => {
    let pos = 0 // the biggest sidestep wanted toward +n,
    let neg = 0 // and toward -n
    for (const a of found) {
      if (Math.abs(a.lat) >= a.need) continue
      // Sooner matters more: start easing out a couple of seconds off.
      const ttc = Math.max(0, a.ahead) / Math.max(0.4, speed - a.theirs)
      const w = Math.min(1, Math.max(0.3, 1.5 - ttc / 2))
      // Meeting head on: keep left. Otherwise go round on the side they
      // aren't (your left if they're dead ahead).
      let side: number
      if (a.theirs < -0.3) side = leftSign
      else if (Math.abs(a.lat) > 0.08) side = a.lat > 0 ? -1 : 1
      else side = leftSign
      if (flip) side = -side
      // Moving by s along n changes their offset by -s.
      const s = side > 0 ? a.lat + a.need : a.lat - a.need
      if (s > 0) pos = Math.max(pos, s * w)
      else neg = Math.min(neg, s * w)
    }
    // People on both sides: take the smaller step.
    const t = d.o + (pos > 0 && neg < 0 ? (pos < -neg ? pos : neg) : pos + neg)
    return Math.max(-MAX_DODGE, Math.min(MAX_DODGE, any ? t : 0))
  }
  let target = plan(false)
  // Don't step into a wall, a pole or the road: the other way round if
  // that's clear, else as far as the ground lets.
  const fits = (t: number) => Math.abs(t - d.o) <= 0.02 || open(nx * (t - d.o), ny * (t - d.o))
  if (!fits(target)) {
    const other = plan(true)
    if (fits(other)) target = other
    else target = fits((target + d.o) / 2) ? (target + d.o) / 2 : d.o
  }
  // Project the whole conversation onto the walker's line. Start the
  // detour early and hold the same side until past the last person.
  let passing = false
  let besideChat = false
  if (chat) {
    let first = Infinity
    let last = -Infinity
    let lo = Infinity
    let hi = -Infinity
    for (const p of chat.group) {
      const rx = p.x - x
      const ry = p.y - y
      const along = rx * fx + ry * fy
      const across = d.o + rx * nx + ry * ny
      first = Math.min(first, along)
      last = Math.max(last, along)
      lo = Math.min(lo, across)
      hi = Math.max(hi, across)
    }
    besideChat = first < LOOK + 1 && last > -LOOK - 1 && d.o > lo - 2 && d.o < hi + 2
    if (besideChat && last > -1.2 && target > lo - 1 && target < hi + 1) {
      // Keep opposing streams to their own left unless already passing
      // on the other side. Try a tighter squeeze before turning back.
      const sign = d.o <= lo - 0.6 ? -1 : d.o >= hi + 0.6 ? 1 : leftSign
      const lane = (side: number, gap: number) => {
        const offset = side > 0 ? hi + gap : lo - gap
        if (Math.abs(offset) > MAX_DODGE + 0.8 || !fits(offset)) return
        const step = offset - d.o
        const ahead = Math.max(0, first)
        // Check the crossing point as well as the immediate sidestep.
        if (!open(nx * step + fx * ahead, ny * step + fy * ahead)) return
        if (last > ahead && !open(nx * step + fx * last, ny * step + fy * last)) return
        return offset
      }
      const tight = r + BODY_R + 0.12
      const detour = lane(sign, 1) ?? lane(-sign, 1) ?? lane(sign, tight) ?? lane(-sign, tight)
      if (detour !== undefined) {
        target = detour
        passing = true
      } else if (first > 0.8 && first < 2.5) {
        // Ambient walkers already reverse at the ends of their paths.
        // Do the same here before they stack up behind a blocked group.
        return 'turn'
      }
    }
  }
  // About a step sideways a second; back to the line more slowly.
  const rate = passing ? 1.8 : any ? 1.4 : 0.45
  const o0 = d.o
  d.o += Math.max(-rate * dt, Math.min(rate * dt, target - d.o))
  const moved = d.o - o0

  // Anyone still right in your way once you've stepped: slow down behind
  // them, or stop and wait. After a long wait you squeeze past (nobody
  // stands face to face for ever), and in the end past anything.
  let slowTo = 1
  for (const a of found) {
    if (a.ahead <= 0) continue
    if (Math.abs(a.lat - moved) >= a.need - 0.04) continue
    if ((d.wait > 2.5 && !a.still) || d.wait > 6) continue
    const touch = a.need - GAP + 0.04
    let v = Math.max(0, Math.min(1, (a.ahead - touch) / 0.8))
    // Behind someone slower: fall in at their pace.
    if (a.theirs > 0) v = Math.max(v, Math.min(1, a.theirs / speed) * (a.ahead > touch ? 1 : 0))
    // On a shared detour a pair of walkers can each be waiting for the
    // other to move. Keep shuffling past, still yielding to fixed obstacles.
    if (besideChat && !a.still) v = Math.max(v, 0.6)
    slowTo = Math.min(slowTo, v)
  }
  d.slow += (slowTo - d.slow) * Math.min(1, dt * (slowTo < d.slow ? 12 : 2))
  d.wait = d.slow < 0.15 ? d.wait + dt : Math.max(0, d.wait - dt * 2)
}

/** For testing (dev hook): pairs of people on the street, near (x, y),
 *  whose bodies overlap now, and how many people there are. */
export function overlaps(x: number, y: number, rad: number) {
  let pairs = 0
  let people = 0
  const list: string[] = []
  cur.near(x, y, rad, (i) => {
    if (!Number.isNaN(cur.z[i])) return
    people++
    cur.near(cur.x[i], cur.y[i], 1, (j) => {
      if (j <= i || !Number.isNaN(cur.z[j])) return
      if (Math.hypot(cur.x[i] - cur.x[j], cur.y[i] - cur.y[j]) < cur.r[i] + cur.r[j] - 0.05) {
        pairs++
        if (list.length < 10) list.push(`${cur.id[i]}|${cur.id[j]}`)
      }
    })
  })
  return { pairs, people, list }
}

/** For testing (dev hook): each set of fixed obstacles, and its size. */
export const obstacleSets = () => [...sets].map(([k, s]) => `${k}: ${s.circles.length / 3} round, ${s.segs.length / 5} long`)
