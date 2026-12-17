import type { VehicleKind } from './vehicles'

type Footprint = { kind: VehicleKind; len: number; heading: number; x: number; y: number; z: number }

// Body widths from the vehicle models, plus clearance for trim and mirrors.
const halfWidth = { sedan: 0.96, taxi: 0.93, kei: 0.82, van: 0.93, truck: 1.11, bus: 1.33 }

/** Separating axes of both vehicles. A turn sweeps the corners sideways,
 *  even with no car directly in front of the driver. */
export function overlap(a: Footprint, b: Footprint) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const al = a.len / 2 + 0.12
  const bl = b.len / 2 + 0.12
  if (Math.abs(a.z - b.z) > 3 || dx * dx + dy * dy > (al + bl + 1) ** 2) return false
  const aw = halfWidth[a.kind]
  const bw = halfWidth[b.kind]
  const ax = Math.sin(a.heading), ay = Math.cos(a.heading)
  const bx = Math.sin(b.heading), by = Math.cos(b.heading)
  const cos = Math.abs(ax * bx + ay * by)
  const sin = Math.abs(ax * by - ay * bx)
  return Math.abs(dx * ax + dy * ay) < al + bl * cos + bw * sin &&
    Math.abs(dx * ay - dy * ax) < aw + bl * sin + bw * cos &&
    Math.abs(dx * bx + dy * by) < bl + al * cos + aw * sin &&
    Math.abs(dx * by - dy * bx) < bw + al * sin + aw * cos
}
