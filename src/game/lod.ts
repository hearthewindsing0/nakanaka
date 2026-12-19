// How far from the player the small stuff is drawn: facade parts (AC units,
// balconies, roof tanks) and the crowd. Past this the fog has mostly eaten
// them anyway, and drawing them all is what ran phones out of memory and
// triangles (100k+ facade parts and ~1,400 people over the loaded tiles).
//
// World keeps `near` up to date; anything that culls by it repacks its
// instances when `version` changes (the player moved a few meters or the
// camera zoomed), not every frame.
import * as THREE from 'three'
import { LENS } from './Player'
import { QUALITY } from './quality'

export const near = {
  x: 0,
  y: 0,
  /** Radius, in meters, of what gets drawn. */
  r: 140,
  /** Bumped whenever x, y or r moved enough to repack. */
  version: 0,
}

/** Fog starts at distance * LENS * 2.2 (App.tsx); detail goes a bit past it
 *  (a little less far on phones: parts there are a few pixels across). */
const REACH = QUALITY.reach
/** Smallest radius, so zooming right in still shows the block around you. */
const MIN_R = 90
/** Largest: zoomed right out, an AC unit or a person 200 m off is a pixel or
 *  two, and drawing the whole map's worth (160k parts) is too much. */
const MAX_R = 200
/** Repack after walking this far. */
const STEP = 8

export function updateNear(x: number, y: number, distance: number) {
  const r = Math.min(MAX_R, Math.max(MIN_R, distance * LENS * REACH))
  if (Math.hypot(x - near.x, y - near.y) < STEP && Math.abs(r - near.r) < 4) return
  near.x = x
  near.y = y
  near.r = r
  near.version++
}

/** The sun's shadow box (World.tsx Sun): a square `span` meters to each side
 *  of the light's axis through the player. Only small things inside it
 *  need to draw into the shadow map; the rest would land outside it. */
export const shadowBox = { x: 0, y: 0, z: 0, dx: 0, dy: 1, dz: 0, span: 70 }

/** Layer seen only by the sun's shadow camera: the shadow-only copies made
 *  by shadowTwins.ts live there, so the main camera never draws them. */
export const SHADOW_LAYER = 7

/** Called by the sun each frame. Moving with the player is covered by the
 *  margin in inShadow (shadow copies refresh with `near`); a turn of the sun or a new
 *  span repacks right away. */
export function updateShadowBox(x: number, y: number, z: number, dir: THREE.Vector3, span: number) {
  const b = shadowBox
  b.x = x
  b.y = y
  b.z = z
  if (span === b.span && dir.x * b.dx + dir.y * b.dy + dir.z * b.dz > 0.9995) return
  b.dx = dir.x
  b.dy = dir.y
  b.dz = dir.z
  b.span = span
  near.version++
}

/** Whether something at world (x, y, z) can cast into the shadow box: its
 *  distance from the light's axis through the box center is under the box's
 *  half-diagonal, plus a margin for its size and for the player walking up
 *  to a repack's worth before the next one. */
export function inShadow(x: number, y: number, z: number, margin = 0) {
  const b = shadowBox
  const vx = x - b.x
  const vy = y - b.y
  const vz = z - b.z
  const along = vx * b.dx + vy * b.dy + vz * b.dz
  const r = b.span * Math.SQRT2 + STEP + 4 + margin
  return vx * vx + vy * vy + vz * vz - along * along < r * r
}

/** Whether a point is in reach, with an extra margin. */
export const inReach = (x: number, y: number, margin = 0) => (x - near.x) ** 2 + (y - near.y) ** 2 < (near.r + margin) ** 2

/** Every instance of something small, kept on the CPU so only the ones in
 *  reach go to the GPU (see packInReach). */
export type ReachSet = {
  count: number
  /** 16 floats per instance; the position is at 12 (x) and 14 (z). */
  matrices: Float32Array
  /** 3 floats per instance, or none. */
  colors: Float32Array | null
  /** How far past the reach radius each instance still counts (its own
   *  half-length, for long ones), or none. */
  margins: Float32Array | null
  /** Bounds of the whole set, and the largest margin. */
  bounds: THREE.Sphere
  margin: number
}

export function reachSet(matrices: Float32Array, colors: Float32Array | null = null, margins: Float32Array | null = null): ReachSet {
  const count = matrices.length / 16
  const pts: THREE.Vector3[] = []
  for (let i = 0; i < count; i++) pts.push(new THREE.Vector3(matrices[i * 16 + 12], matrices[i * 16 + 13], matrices[i * 16 + 14]))
  const bounds = new THREE.Sphere().setFromPoints(pts)
  let margin = 0
  if (margins) for (const m of margins) margin = Math.max(margin, m)
  bounds.radius += margin + 2
  return { count, matrices, colors, margins, bounds, margin }
}

/** Packs the instances of `set` within reach to the front of the mesh's
 *  buffers and draws only those. Cheap to call every frame: it only does
 *  the work when `near` has moved (or the set changed). */
export function packInReach(mesh: THREE.InstancedMesh, set: ReachSet) {
  if (mesh.userData.version === near.version && mesh.userData.set === set) return
  mesh.userData.version = near.version
  mesh.userData.set = set
  const { matrices, colors, margins, bounds: b } = set
  const M = mesh.instanceMatrix.array as Float32Array
  const C = colors && mesh.instanceColor ? (mesh.instanceColor.array as Float32Array) : null
  let k = 0
  if (inReach(b.center.x, b.center.z, b.radius))
    for (let i = 0; i < set.count; i++) {
      if (!inReach(matrices[i * 16 + 12], matrices[i * 16 + 14], margins ? margins[i] : 0)) continue
      M.set(matrices.subarray(i * 16, i * 16 + 16), k * 16)
      if (C) C.set(colors!.subarray(i * 3, i * 3 + 3), k * 3)
      k++
    }
  for (const a of C ? [mesh.instanceMatrix, mesh.instanceColor!] : [mesh.instanceMatrix]) {
    a.clearUpdateRanges()
    a.addUpdateRange(0, k * a.itemSize)
    a.needsUpdate = true
  }
  mesh.count = k
  // Cull and shadow against what's drawn, not the whole set.
  mesh.boundingSphere ??= new THREE.Sphere()
  mesh.boundingSphere.center.set(near.x, b.center.y, near.y)
  mesh.boundingSphere.radius = near.r + set.margin + 20
}
