// Buildings that stood in the mid-2010s (the game's Roppongi is Henry's,
// from then) but are gone from today's map data. OpenStreetMap only has
// what stands now, so these are put back into their tile when it loads:
// the outline drawn like any building, and its ground made solid so you
// walk round it (and in through its door, if it has a walk-in place).
//
// The Terrace (EXけやき坂ビル R棟), 5-10-25 Roppongi: a three-storey block
// of black walls and gold-lit glass on the corner where the street from
// Keyakizaka meets 環状三号線, home to the club ColoR. Tokyo Night Cafe on
// its ground floor (2012-2016). It was pulled down for the Roppongi
// 5-chome west redevelopment; today the spot is a car park in OSM, which
// is the outline used here: the building's front stands 3.5 m back from
// the car park's street edge (room for Color's terrace), along the edge
// from its west corner. See landmarks/Color.tsx.
import type { Flat, MapTile } from './map'
import { T } from './tiles'

export interface RestoredBuilding {
  id: string
  /** Outline, map meters (x, y pairs, counter-clockwise or not). */
  p: Flat
  h: number
  /** Wall and roof colors (sRGB 0-255). */
  c: [number, number, number]
  rc: [number, number, number]
}

/** The Terrace, from the car park's street edge: its west corner P, the
 *  edge's direction U (toward the north-east end) and inward normal N. */
export const TERRACE = (() => {
  const P: [number, number] = [871, 1339]
  const E: [number, number] = [913, 1294]
  const len = Math.hypot(E[0] - P[0], E[1] - P[1])
  const U: [number, number] = [(E[0] - P[0]) / len, (E[1] - P[1]) / len]
  const N: [number, number] = [-U[1], U[0]]
  // N must point into the lot (south-east); flip if the edge runs the other way.
  if (N[0] < 0) {
    N[0] = -N[0]
    N[1] = -N[1]
  }
  /** Map meters at s along the edge and b in from it. */
  const at = (s: number, b: number): [number, number] => [P[0] + U[0] * s + N[0] * b, P[1] + U[1] * s + N[1] * b]
  return { P, U, N, at, s0: 1.5, s1: 35.5, b0: 3.5, b1: 21.5 }
})()

const BUILDINGS: Record<string, RestoredBuilding[]> = {
  roppongi: [
    {
      id: 'the-terrace',
      p: [TERRACE.at(TERRACE.s0, TERRACE.b0), TERRACE.at(TERRACE.s1, TERRACE.b0), TERRACE.at(TERRACE.s1, TERRACE.b1), TERRACE.at(TERRACE.s0, TERRACE.b1)].flat(),
      h: 8,
      c: [34, 33, 35],
      rc: [52, 52, 55],
    },
  ],
}

export const restoredBuildings = (mapId: string | undefined) => (mapId && BUILDINGS[mapId]) || []

/** Buildings OpenStreetMap has too low for what's inside: the one at the
 *  point gets at least this height. UJS (3-3-29) has classrooms up to 5F
 *  (interiors/ujs.ts, 2.8 m storeys), but OSM has no levels for it. */
const TALLER: Record<string, { x: number; y: number; h: number }[]> = {
  roppongi: [{ x: 1405, y: 1163, h: 14.5 }],
}

function inRing(p: Flat, x: number, y: number) {
  let hit = false
  const n = p.length / 2
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = p[2 * i]
    const yi = p[2 * i + 1]
    const xj = p[2 * j]
    const yj = p[2 * j + 1]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

/** Puts a map's restored buildings into a freshly loaded tile: added to its
 *  buildings (marked `lm`, so no generic balconies or signs get hung on
 *  them) and their ground cells made solid. */
export function restoreInto(mapId: string | undefined, tile: MapTile) {
  for (const t of (mapId && TALLER[mapId]) || []) {
    if (t.x < tile.x0 || t.y < tile.y0 || t.x > tile.x1 || t.y > tile.y1) continue
    const b = tile.buildings.find((o) => inRing(o.p, t.x, t.y))
    if (b && b.h < t.h) b.h = t.h
  }
  for (const r of restoredBuildings(mapId)) {
    const xs = r.p.filter((_, i) => i % 2 === 0)
    const ys = r.p.filter((_, i) => i % 2 === 1)
    const x0 = Math.min(...xs)
    const x1 = Math.max(...xs)
    const y0 = Math.min(...ys)
    const y1 = Math.max(...ys)
    if (x1 < tile.x0 || y1 < tile.y0 || x0 > tile.x1 || y0 > tile.y1) continue
    tile.buildings.push({ p: r.p, h: r.h, v: 0, c: r.c, rc: r.rc, lm: 1 })
    const c = tile.cell
    for (let gy = Math.floor(y0 / c); gy <= Math.floor(y1 / c); gy++)
      for (let gx = Math.floor(x0 / c); gx <= Math.floor(x1 / c); gx++) {
        const cx = gx - tile.gx
        const cy = gy - tile.gy
        if (cx < 0 || cy < 0 || cx >= tile.gridW || cy >= tile.gridH) continue
        if (inRing(r.p, (gx + 0.5) * c, (gy + 0.5) * c)) tile.grid[cy * tile.gridW + cx] = T.BUILDING
      }
  }
  return tile
}
