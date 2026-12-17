import type { InteriorPlace } from './interior'
import type { MapTile } from './map'
import { T } from './tiles'

type Prop = MapTile['props'][number]

/** Kinds that really are in the roadway. */
const IN_ROAD = new Set(['manhole'])

/** Where a prop pushed off the road stands, from the road's edge: just
 *  past the curb on the sidewalk, or on a street with none, just inside
 *  the white edge line, where Tokyo's back-street poles are. */
const edgeGap = (sidewalk: number) => (sidewalk > 0 ? Math.min(0.5, sidewalk * 0.3) : -0.3)
/** Kept clear either side of a walk-in's door, and how far out in front. */
const DOOR_HALF = 2.4
const DOOR_OUT = 3.5

/**
 * Street-photo props (signs, poles, lamps...) put where they can stand.
 *
 * Mapillary's positions are a few meters off at times, and the map build
 * only checks its coarse ground grid, so some land on the carriageway or
 * a zebra crossing. Those move straight out to the nearest sidewalk, just
 * past the curb, or go if there is none. Props right at a walk-in's door
 * go; ones a little further out in front of it step aside along the
 * building front. Moved props keep where they were seen (ox, oy), so a
 * sign stays the same kind of sign.
 */
export function placeProps(tile: MapTile, doors: InteriorPlace[]): Prop[] {
  // Road segments as [ax, ay, bx, by, distance from the centre line a
  // prop stands at]; bridges are drawn above the ground, so a prop under
  // one isn't in the road.
  const segs: number[][] = []
  for (const r of tile.roads) {
    if (r.b) continue
    for (let i = 0; i + 3 < r.p.length; i += 2) segs.push([r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], Math.max(0.5, r.w / 2 + edgeGap(r.s))])
  }
  const near = doors.filter((d) => d.x > tile.x0 - 30 && d.x < tile.x1 + 30 && d.y > tile.y0 - 30 && d.y < tile.y1 + 30)
  const building = (x: number, y: number) => {
    const gx = Math.floor(x / tile.cell) - tile.gx
    const gy = Math.floor(y / tile.cell) - tile.gy
    if (gx < 0 || gy < 0 || gx >= tile.gridW || gy >= tile.gridH) return false
    return tile.grid[gy * tile.gridW + gx] === T.BUILDING
  }
  /** The road segment the point is deepest inside, if any. */
  const inRoad = (x: number, y: number) => {
    let best: { nx: number; ny: number; d: number; edge: number } | null = null
    for (const [ax, ay, bx, by, edge] of segs) {
      const dx = bx - ax
      const dy = by - ay
      const len2 = dx * dx + dy * dy || 1e-9
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2))
      const cx = ax + t * dx
      const cy = ay + t * dy
      const d = Math.hypot(x - cx, y - cy)
      if (d >= edge - 0.05) continue
      if (best && edge - d <= best.edge - best.d) continue
      // Out from the centre line; a prop right on it goes to the left side.
      const nx = d > 1e-3 ? (x - cx) / d : -dy / Math.sqrt(len2)
      const ny = d > 1e-3 ? (y - cy) / d : dx / Math.sqrt(len2)
      best = { nx, ny, d, edge }
    }
    return best
  }
  const out: Prop[] = []
  for (const p of tile.props) {
    if (IN_ROAD.has(p.k)) {
      out.push(p)
      continue
    }
    let x = p.x
    let y = p.y
    let ok = true
    // A few steps, for corners where one road's sidewalk is another's lane.
    for (let step = 0; step < 4; step++) {
      const hit = inRoad(x, y)
      if (!hit) break
      const move = hit.edge - hit.d
      x += hit.nx * move
      y += hit.ny * move
      if (step === 3 && inRoad(x, y)) ok = false
    }
    if (!ok || ((x !== p.x || y !== p.y) && building(x, y))) continue
    for (const d of near) {
      // a along the front, b into the building.
      const rx = x - d.x
      const ry = y - d.y
      const a = rx * d.ux + ry * d.uy
      const b = -rx * d.uy + ry * d.ux
      const depth = d.room?.depth ?? 6
      if (Math.abs(a) >= DOOR_HALF || b < -DOOR_OUT || b > depth) continue
      // In the entrance, or hugging the front beside the door: it goes.
      if (b > -1.5) {
        ok = false
        break
      }
      const to = a < 0 ? -DOOR_HALF : DOOR_HALF
      x += d.ux * (to - a)
      y += d.uy * (to - a)
    }
    if (!ok) continue
    out.push(x === p.x && y === p.y ? p : { ...p, x, y, ox: p.x, oy: p.y })
  }
  return out
}
