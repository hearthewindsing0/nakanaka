// A lighter version of each body part for people who are small on screen.
//
// A modeled person is about 65k triangles (the hair alone 25-31k, the head
// 17k) in about 30 draws, and up to 31 of them are on screen at once. From
// the usual overhead camera a person is ~50 px tall, where a tenth of that
// detail looks the same.
//
// Every person shares the loaded model's geometry, so the lighter version
// lives in the same geometry: meshoptimizer simplifies each part's
// triangles over the same vertices (skinning and face/body morphs still
// apply), and the simplified triangles are appended to the index buffer.
// Each mesh then picks its slice of the index buffer right before it's
// drawn (onBeforeRender), so one person can be full detail and the next
// light, with no extra vertex data or morph textures. The shadow pass
// always uses the light slice.
//
// Parts are simplified lazily, the first time a person wants them light,
// a few milliseconds' worth per frame.
import { MeshoptSimplifier } from 'meshoptimizer'
import * as THREE from 'three'

/** Aim for this share of the triangles... */
const RATIO = 0.14
/** ...without moving the surface more than this (relative to the part). */
const MAX_ERROR = 0.015
/** Parts smaller than this stay as they are (eyes, decals, buttons). */
const MIN_TRIANGLES = 1500
/** Time spent simplifying per frame, in ms. */
const BUDGET_MS = 6

type Lod = { full: number; start: number; count: number }
const lods = new WeakMap<THREE.BufferGeometry, Lod | 'queued' | 'none'>()
const queue: THREE.BufferGeometry[] = []
let wasmReady = false
void MeshoptSimplifier.ready.then(() => (wasmReady = true))
let lastFrame = -1

function build(g: THREE.BufferGeometry) {
  const index = g.index
  const pos = g.attributes.position
  // Multi-material parts draw by groups, which a slice can't follow.
  if (!index || !pos || g.groups.length > 0 || index.count / 3 < MIN_TRIANGLES) return void lods.set(g, 'none')
  const n = index.count
  const indices = new Uint32Array(n)
  for (let i = 0; i < n; i++) indices[i] = index.getX(i)
  // Positions may be quantized (KHR_mesh_quantization): read them as floats.
  const positions = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    positions[i * 3] = pos.getX(i)
    positions[i * 3 + 1] = pos.getY(i)
    positions[i * 3 + 2] = pos.getZ(i)
  }
  const target = Math.max(3, Math.floor((n * RATIO) / 3) * 3)
  const [out] = MeshoptSimplifier.simplify(indices, positions, 3, target, MAX_ERROR)
  if (out.length === 0 || out.length > n * 0.7) return void lods.set(g, 'none')
  const merged = pos.count > 65535 ? new Uint32Array(n + out.length) : new Uint16Array(n + out.length)
  merged.set(indices)
  merged.set(out, n)
  g.setIndex(new THREE.BufferAttribute(merged, 1))
  g.setDrawRange(0, n)
  lods.set(g, { full: n, start: n, count: out.length })
}

/** Simplifies queued parts for a few ms. Call every frame (once per frame
 *  is enough; extra calls do nothing). */
export function buildQueued(frame: number) {
  if (!wasmReady || frame === lastFrame || !queue.length) return
  lastFrame = frame
  const t = performance.now()
  while (queue.length && performance.now() - t < BUDGET_MS) build(queue.shift()!)
}

function lodOf(g: THREE.BufferGeometry): Lod | null {
  const l = lods.get(g)
  if (l === undefined) {
    lods.set(g, 'queued')
    queue.push(g)
    return null
  }
  return typeof l === 'string' ? null : l
}

/** Lets a mesh draw its light slice when `mesh.userData.far` is set, and
 *  always in the shadow pass. */
export function hookLod(mesh: THREE.Mesh) {
  if (mesh.userData.lodHooked) return
  mesh.userData.lodHooked = true
  const light = (g: THREE.BufferGeometry) => {
    const l = lodOf(g)
    if (l) g.setDrawRange(l.start, l.count)
  }
  const full = (g: THREE.BufferGeometry) => {
    const l = lods.get(g)
    if (l && typeof l !== 'string') g.setDrawRange(0, l.full)
  }
  mesh.onBeforeRender = (_r, _s, _c, g) => {
    if (mesh.userData.far) light(g)
  }
  mesh.onAfterRender = (_r, _s, _c, g) => full(g)
  mesh.onBeforeShadow = (_r, _o, _c, _sc, g) => light(g)
  mesh.onAfterShadow = (_r, _o, _c, _sc, g) => full(g)
}
