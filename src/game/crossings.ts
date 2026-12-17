import type { MapTile } from './map'

export const crossingWidth = (width: number) => Math.max(width, 4)

/** Crosswalks cut to the part over the roadway: OpenStreetMap's crossing
 *  ways often run onto the sidewalks, where nobody paints stripes. */
export function crossingsOnRoad(tile: Pick<MapTile, 'roads' | 'paths'>) {
  // Road segments as [ax, ay, bx, by, half width].
  const segs: number[][] = []
  for (const r of tile.roads) {
    if (r.b) continue
    for (let i = 0; i + 3 < r.p.length; i += 2) segs.push([r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], r.w / 2])
  }
  let near: number[][] = []
  const onRoad = (x: number, y: number) => {
    for (const [ax, ay, bx, by, half] of near) {
      const dx = bx - ax
      const dy = by - ay
      const len2 = dx * dx + dy * dy || 1e-9
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2))
      // Leave a margin for the gap between samples and the polygonal road caps.
      if (Math.hypot(ax + t * dx - x, ay + t * dy - y) < half - 0.25) return true
    }
    return false
  }
  const out: { p: number[]; w: number }[] = []
  const STEP = 0.25
  for (const c of tile.paths) {
    if (c.t !== 'crossing') continue
    const w = crossingWidth(c.w)
    // Only the roads around this crossing, including its outer edges.
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (let i = 0; i < c.p.length; i += 2) {
      x0 = Math.min(x0, c.p[i])
      x1 = Math.max(x1, c.p[i])
      y0 = Math.min(y0, c.p[i + 1])
      y1 = Math.max(y1, c.p[i + 1])
    }
    x0 -= w / 2
    y0 -= w / 2
    x1 += w / 2
    y1 += w / 2
    near = segs.filter(([ax, ay, bx, by, half]) => Math.max(ax, bx) + half > x0 && Math.min(ax, bx) - half < x1 && Math.max(ay, by) + half > y0 && Math.min(ay, by) - half < y1)
    let run: number[] = []
    const flush = () => {
      if (run.length >= 4 && Math.hypot(run[run.length - 2] - run[0], run[run.length - 1] - run[1]) > 1.5) out.push({ p: run, w })
      run = []
    }
    for (let i = 0; i + 3 < c.p.length; i += 2) {
      const ax = c.p[i]
      const ay = c.p[i + 1]
      const len = Math.hypot(c.p[i + 2] - ax, c.p[i + 3] - ay)
      if (!len) continue
      // A centreline test leaves corners sticking out at oblique crossings.
      // Check the entire bar, including the gap between adjacent roads.
      const nx = -(c.p[i + 3] - ay) / len
      const ny = (c.p[i + 2] - ax) / len
      const across = Math.ceil(w / STEP)
      const fits = (x: number, y: number) => {
        for (let j = 0; j <= across; j++) {
          const d = w * (j / across - 0.5)
          if (!onRoad(x + nx * d, y + ny * d)) return false
        }
        return true
      }
      if (run.length && !fits(ax, ay)) flush()
      const n = Math.ceil(len / STEP)
      for (let k = run.length ? 1 : 0; k <= n; k++) {
        const x = ax + ((c.p[i + 2] - ax) * k) / n
        const y = ay + ((c.p[i + 3] - ay) * k) / n
        if (fits(x, y)) run.push(x, y)
        else flush()
      }
    }
    flush()
  }
  return out
}
