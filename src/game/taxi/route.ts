// Finding a taxi's way through the streets: the shortest drive (by time,
// not distance) from where it is to where the fare wants to go, over the
// real road network, keeping to one-way streets and never turning round in
// the road. Roads beyond the loaded tiles count too: the tiles between the
// two ends are fetched (they're cached queries) just to plan the route.
import { queryClient } from '../../query/client'
import { tileQuery } from '../../query/queries'
import type { GameMap, MapTile } from '../map'
import { buildNetwork, key, type Network, type RouteLeg, type Way } from '../traffic'

/** How much slower each kind of road feels to a driver who knows the
 *  city: they keep to the main roads unless the side streets save time. */
const PACE = { main: 1, mid: 1.15, minor: 1.7, expressway: Infinity } as const
/** Back streets (裏道) when the passenger says yes to a shortcut. */
const BACKSTREETS = { main: 1.25, mid: 1.05, minor: 1.1, expressway: Infinity } as const

export type Prefer = 'usual' | 'backstreets' | 'main'

/** A spot on a road: distance along it, and which way a car there faces. */
export interface RoadSpot {
  way: Way
  d: number
  dir: 1 | -1
}

/** Ways of the tiles around a box, for planning. Their idx numbers are
 *  kept clear of the traffic's own network (see Traffic.onLiveWays). */
export async function routeNetwork(map: GameMap, x0: number, y0: number, x1: number, y1: number, margin = 260): Promise<Network> {
  const lo = { x: Math.min(x0, x1) - margin, y: Math.min(y0, y1) - margin }
  const hi = { x: Math.max(x0, x1) + margin, y: Math.max(y0, y1) + margin }
  const want = map.index.filter(([c, r]) => (c + 1) * map.tile >= lo.x && c * map.tile <= hi.x && (r + 1) * map.tile >= lo.y && r * map.tile <= hi.y)
  const tiles: MapTile[] = []
  for (const [c, r] of want) {
    const loaded = map.tiles.get(`${c}_${r}`)
    if (loaded) tiles.push(loaded)
    else {
      try {
        tiles.push(await queryClient.fetchQuery(tileQuery(map, c, r)))
      } catch {
        // A tile that won't load: plan without its streets.
      }
    }
  }
  const net = buildNetwork(tiles, null)
  for (const w of net.ways) w.idx += 1_000_000
  return net
}

/** The nearest spot on a drivable road (not the expressway) to a point,
 *  and how far that is from the road's edge. */
export function nearestRoad(net: Network, x: number, y: number, maxDist = 40) {
  let best: { way: Way; d: number; dist: number; side: number } | null = null
  for (const w of net.ways) {
    if (w.cls === 'expressway' || w.z) continue
    for (let i = 0; i + 3 < w.p.length; i += 2) {
      const ax = w.p[i]
      const ay = w.p[i + 1]
      const dx = w.p[i + 2] - ax
      const dy = w.p[i + 3] - ay
      const l2 = dx * dx + dy * dy || 1e-9
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2))
      const qx = ax + t * dx
      const qy = ay + t * dy
      const dist = Math.hypot(x - qx, y - qy)
      if (dist < maxDist && (!best || dist < best.dist)) {
        const l = Math.sqrt(l2)
        // Which side of the center line the point is on, as seen going
        // along the points: > 0 left (map y points south).
        const side = (dx * (y - ay) - dy * (x - ax)) / l
        best = { way: w, d: w.len[i / 2] + t * l, dist, side: -side }
      }
    }
  }
  return best
}

/** Half the width of a road's carriageway. */
export const halfWidth = (w: Way) => (w.oneway ? (w.lanes * w.laneW) / 2 : w.lanes * w.laneW)

// A small binary heap of [cost, state].
class Heap {
  a: [number, number][] = []
  push(c: number, s: number) {
    const a = this.a
    a.push([c, s])
    let i = a.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (a[p][0] <= a[i][0]) break
      ;[a[p], a[i]] = [a[i], a[p]]
      i = p
    }
  }
  pop() {
    const a = this.a
    const top = a[0]
    const last = a.pop()!
    if (a.length) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = i * 2 + 1
        const r = l + 1
        let m = i
        if (l < a.length && a[l][0] < a[m][0]) m = l
        if (r < a.length && a[r][0] < a[m][0]) m = r
        if (m === i) break
        ;[a[m], a[i]] = [a[i], a[m]]
        i = m
      }
    }
    return top
  }
  get size() {
    return this.a.length
  }
}

/**
 * The quickest drive from `from` (facing its dir) to `to` (either side of
 * the road where it's two-way, unless `arriveDir` says which way to come
 * in, so the car pulls up on the right side), as legs a car can follow (traffic.ts
 * RouteLeg). Null when there's no way there on the loaded roads.
 *
 * States are "at point i of way w, heading dir". From one, a car drives on
 * to the next point of the same way, or at a junction turns onto another
 * way through the same point (any way but straight back).
 */
export function planRoute(net: Network, from: RoadSpot, to: { way: Way; d: number }, prefer: Prefer = 'usual', arriveDir?: 1 | -1): RouteLeg[] | null {
  const pace = prefer === 'backstreets' ? BACKSTREETS : prefer === 'main' ? { ...PACE, minor: 3, mid: 1.4 } : PACE
  const ways = net.ways
  const index = new Map<Way, number>()
  ways.forEach((w, i) => index.set(w, i))
  // State id: (way index, point, dir) packed into one number.
  const N = 1 << 12
  const id = (wi: number, i: number, dir: 1 | -1) => (wi * N + i) * 2 + (dir > 0 ? 1 : 0)
  const un = (s: number) => {
    const dir: 1 | -1 = s & 1 ? 1 : -1
    const r = s >> 1
    return { wi: Math.floor(r / N), i: r % N, dir }
  }
  const segCost = (w: Way, meters: number) => meters / (w.vmax / pace[w.cls])

  const cost = new Map<number, number>()
  const prev = new Map<number, number>()
  const heap = new Heap()
  const fi = index.get(from.way)
  const ti = index.get(to.way)
  if (fi === undefined || ti === undefined) return null
  // The start: from its spot to the next point ahead.
  {
    const w = from.way
    const n = w.p.length / 2
    let i = 0
    while (i < n - 1 && w.len[i + 1] <= from.d) i++
    const nextI = from.dir > 0 ? i + 1 : w.len[i] < from.d ? i : i - 1
    if (nextI >= 0 && nextI < n) {
      const s = id(fi, nextI, from.dir)
      const c = segCost(w, Math.abs(w.len[nextI] - from.d))
      cost.set(s, c)
      prev.set(s, -1)
      heap.push(c, s)
    }
  }
  // The end: a car on the goal's stretch heading toward it.
  const goalW = to.way
  let gi = 0
  while (gi < goalW.p.length / 2 - 2 && goalW.len[gi + 1] < to.d) gi++
  // Same way, already heading to it: no search needed.
  if (from.way === goalW && (to.d - from.d) * from.dir > 2 && (!arriveDir || arriveDir === from.dir)) return [{ way: goalW, dir: from.dir, from: from.d, to: to.d, turn: 0 }]

  let best = Infinity
  let bestState = -1
  /** Unit direction of the segment leaving point i in dir. */
  const tangent = (w: Way, i: number, dir: 1 | -1) => {
    const n = w.p.length / 2
    const a = dir > 0 ? Math.max(0, Math.min(i, n - 2)) : Math.max(1, Math.min(i, n - 1))
    const b = a + dir
    const dx = w.p[b * 2] - w.p[a * 2]
    const dy = w.p[b * 2 + 1] - w.p[a * 2 + 1]
    const l = Math.hypot(dx, dy) || 1
    return [dx / l, dy / l]
  }
  /** ...and of the segment arriving at it. */
  const arriving = (w: Way, i: number, dir: 1 | -1) => tangent(w, i - dir, dir)
  let guard = 0
  while (heap.size && guard++ < 400000) {
    const [c, s] = heap.pop()
    if (c > (cost.get(s) ?? Infinity) || c >= best) continue
    const { wi, i, dir } = un(s)
    const w = ways[wi]
    // Reached the goal's stretch, heading toward it?
    if (wi === ti) {
      const reach = (dir > 0 ? i === gi : i === gi + 1) && (!arriveDir || dir === arriveDir)
      if (reach) {
        const total = c + segCost(w, Math.abs(to.d - w.len[i]))
        if (total < best) {
          best = total
          bestState = s
        }
      }
    }
    const relax = (ns: number, nc: number) => {
      if (nc < (cost.get(ns) ?? Infinity)) {
        cost.set(ns, nc)
        prev.set(ns, s)
        heap.push(nc, ns)
      }
    }
    // On along the same way.
    const n = w.p.length / 2
    const ni = i + dir
    if (ni >= 0 && ni < n) relax(id(wi, ni, dir), c + segCost(w, Math.abs(w.len[ni] - w.len[i])))
    // Or turn onto another way through this point.
    const [hx, hy] = arriving(w, i, dir)
    for (const l of net.at.get(key(w.p[i * 2], w.p[i * 2 + 1])) ?? []) {
      if (l.way === w || l.way.cls === 'expressway') continue
      const oi = index.get(l.way)
      if (oi === undefined) continue
      const m = l.way.p.length / 2
      for (const nd of [1, -1] as const) {
        if (nd < 0 && l.way.oneway) continue
        if ((nd > 0 && l.i >= m - 1) || (nd < 0 && l.i <= 0)) continue
        const [tx, ty] = tangent(l.way, l.i, nd)
        const cos = hx * tx + hy * ty
        if (cos < -0.5) continue // no U-turns
        // Turning costs a little time (slowing, waiting to turn).
        const turn = cos > 0.85 ? 0 : cos > 0 ? 6 : 9
        relax(id(oi, l.i, nd), c + turn)
      }
    }
  }
  if (bestState < 0) return null

  // Back from the goal to the start, then into legs.
  const states: number[] = []
  for (let s = bestState; s !== -1; s = prev.get(s) ?? -1) states.push(s)
  states.reverse()
  const legs: RouteLeg[] = []
  let cur: RouteLeg = { way: from.way, dir: from.dir, from: from.d, to: from.d, turn: 0 }
  let pw = from.way
  let pi = 0
  let pd = from.dir
  for (const s of states) {
    const { wi, i, dir } = un(s)
    const w = ways[wi]
    if (w === cur.way && dir === cur.dir) cur.to = w.len[i]
    else {
      // A turn onto another way here.
      legs.push(cur)
      const [ax, ay] = arriving(pw, pi, pd)
      const [tx, ty] = tangent(w, i, dir)
      cur = { way: w, dir, from: w.len[i], to: w.len[i], turn: Math.acos(Math.max(-1, Math.min(1, ax * tx + ay * ty))) }
    }
    pw = w
    pi = i
    pd = dir
  }
  cur.to = to.d
  legs.push(cur)
  // Drop empty legs (a junction passed through), keeping their turn.
  const out: RouteLeg[] = []
  let carry = 0
  legs.forEach((l, k) => {
    if (k < legs.length - 1 && Math.abs(l.to - l.from) <= 0.05) {
      carry = Math.max(carry, l.turn)
      return
    }
    out.push({ ...l, turn: Math.max(l.turn, carry) })
    carry = 0
  })
  return out
}

/** How long a route is, in meters. */
export const routeLength = (legs: RouteLeg[]) => legs.reduce((n, l) => n + Math.abs(l.to - l.from), 0)
