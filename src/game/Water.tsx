import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { drape, polygonsGeometry, ribbonsGeometry, type HeightFn } from './geometry'
import { tileGroundAt, type Flat, type MapTile } from './map'
import type { GroundHole } from './patterns'
import { T } from './tiles'

// Water sits below the street, the way it does in Tokyo: rivers like the
// Meguro and Shibuya run three meters down in straight concrete channels
// with railings along the top and cherry trees leaning over; ponds and
// pools sit a little below a stone edge. The ground is cut open over the
// water (GroundHole, see patterns.ts) so you look down into the channel.

export interface WaterBody {
  p: Flat
  h: Flat[]
  /** River or canal (long and thin) rather than a pond or pool. */
  river: boolean
  depth: number
}

function ringArea(p: Flat) {
  let a = 0
  for (let i = 0, n = p.length / 2; i < n; i++) {
    const j = (i + 1) % n
    a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]
  }
  return Math.abs(a) / 2
}

function ringLength(p: Flat) {
  let l = 0
  for (let i = 0, n = p.length / 2; i < n; i++) {
    const j = (i + 1) % n
    l += Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1])
  }
  return l
}

/** The water areas of a tile, each sorted into river or pond. */
export function waterBodies(tile: MapTile): WaterBody[] {
  return tile.areas
    .filter((a) => a.t === T.WATER && a.p.length >= 6)
    .map((a) => {
      const area = ringArea(a.p)
      const per = ringLength(a.p)
      // Long and thin: a river channel (often cut into pieces at tile
      // edges, but each piece is still hundreds of meters round). 4πA/P² is 1
      // for a circle, about 0.2 for a 20 x 250 m strip; garden ponds are
      // smaller or rounder;
      // 2A/P is roughly the width of a strip.
      const width = (2 * area) / per
      const river = per > 220 && (4 * Math.PI * area) / (per * per) < 0.35 && width > 4 && width < 45
      return { p: a.p, h: a.h ?? [], river, depth: river ? 3.2 : 0.45 }
    })
}

/** The tile's water cells as a texture, for cutting holes in the ground. */
export function groundHole(tile: MapTile): GroundHole | null {
  let any = false
  const data = new Uint8Array(tile.gridW * tile.gridH)
  for (let i = 0; i < data.length; i++)
    if (tile.grid[i] === T.WATER) {
      data[i] = 255
      any = true
    }
  if (!any) return null
  const tex = new THREE.DataTexture(data, tile.gridW, tile.gridH, THREE.RedFormat, THREE.UnsignedByteType)
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return { tex, x0: tile.gx * tile.cell, z0: tile.gy * tile.cell, w: tile.gridW * tile.cell, h: tile.gridH * tile.cell }
}

/** Is (x, y) within `r` meters of a river channel's edge? (For the cherry
 *  trees that line Tokyo's rivers.) */
export function riverEdgeTest(bodies: WaterBody[], r: number) {
  const segs: number[] = []
  for (const b of bodies) {
    if (!b.river) continue
    for (const ring of [b.p, ...b.h]) for (let i = 0, n = ring.length / 2; i < n; i++) segs.push(ring[i * 2], ring[i * 2 + 1], ring[((i + 1) % n) * 2], ring[((i + 1) % n) * 2 + 1])
  }
  if (!segs.length) return () => false
  return (x: number, y: number) => {
    for (let i = 0; i < segs.length; i += 4) {
      const ax = segs[i]
      const ay = segs[i + 1]
      const dx = segs[i + 2] - ax
      const dy = segs[i + 3] - ay
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9)))
      if (Math.hypot(ax + t * dx - x, ay + t * dy - y) < r) return true
    }
    return false
  }
}

/** Walls down every edge of each body, with u along the edge and v the
 *  height above the water (meters). */
function wallsGeometry(tile: MapTile, bodies: WaterBody[], onBridge: (x: number, y: number) => boolean) {
  const pos: number[] = []
  const uv: number[] = []
  const rail: number[] = []
  for (const b of bodies) {
    for (const ring of [b.p, ...b.h]) {
      const n = ring.length / 2
      let u = 0
      for (let i = 0; i < n; i++) {
        const ax = ring[i * 2]
        const az = ring[i * 2 + 1]
        const bx = ring[((i + 1) % n) * 2]
        const bz = ring[((i + 1) % n) * 2 + 1]
        const len = Math.hypot(bx - ax, bz - az)
        if (len < 0.01) continue
        const ga = tileGroundAt(tile, ax, az)
        const gb = tileGroundAt(tile, bx, bz)
        const d = b.depth + 0.15
        // Two triangles, top edge at the ground, bottom under the water.
        pos.push(ax, ga + 0.03, az, bx, gb + 0.03, bz, ax, ga - d, az, ax, ga - d, az, bx, gb + 0.03, bz, bx, gb - d, bz)
        uv.push(u, d, u + len, d, u, 0, u, 0, u + len, d, u + len, 0)
        // Railing along the top of a river wall, except across bridges.
        if (b.river) {
          const steps = Math.max(1, Math.round(len / 1))
          for (let k = 0; k < steps; k++) {
            const t0 = k / steps
            const t1 = (k + 1) / steps
            const mx = ax + (bx - ax) * (t0 + t1) * 0.5
            const mz = az + (bz - az) * (t0 + t1) * 0.5
            if (onBridge(mx, mz)) continue
            rail.push(ax + (bx - ax) * t0, ga + (gb - ga) * t0, az + (bz - az) * t0, ax + (bx - ax) * t1, ga + (gb - ga) * t1, az + (bz - az) * t1)
          }
        }
        u += len
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return { walls: g, rail }
}

/** Concrete channel walls: board-formed concrete, darker and greener
 *  toward the water line. */
function wallMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: '#c3bfb4', side: THREE.DoubleSide })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWallUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvWallUv = uv;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWallUv;').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float h = vWallUv.y;
        // Panel joints every 3 m and a lift line every 1.5 m.
        float joint = step(0.97, fract(vWallUv.x / 3.0)) + step(0.97, fract(h / 1.5)) * 0.5;
        // Streaks running down from the top, and the green-brown water line.
        float streak = fract(sin(floor(vWallUv.x * 1.7) * 91.7) * 4375.5);
        vec3 c = diffuseColor.rgb * (1.0 - joint * 0.07) * (1.0 - streak * 0.06 * smoothstep(0.0, 2.5, h));
        c = mix(c, vec3(0.42, 0.47, 0.38), (1.0 - smoothstep(0.0, 0.9, h)) * 0.75);
        diffuseColor.rgb = c;
      }`,
    )
  }
  m.customProgramCacheKey = () => 'water-wall'
  return m
}

/** River water: murky green, with slow ripples and sky glints. */
function waterMaterial(river: boolean) {
  const m = new THREE.MeshLambertMaterial({ color: river ? '#4d8a83' : '#79bcd9', emissive: river ? '#0d2524' : '#14303c' })
  const uniforms = { uTime: { value: 0 } }
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWaterPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWaterPos = (modelMatrix * vec4(transformed, 1.0)).xz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWaterPos; uniform float uTime;').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        vec2 p = vWaterPos;
        float r = sin(p.x * 1.3 + uTime * 0.9) * sin(p.y * 1.1 - uTime * 0.7) + sin((p.x + p.y) * 2.3 + uTime * 1.6) * 0.5;
        diffuseColor.rgb *= 1.0 + r * 0.05;
        diffuseColor.rgb += vec3(0.9, 0.95, 1.0) * smoothstep(1.25, 1.45, r) * 0.18;
      }`,
    )
  }
  m.customProgramCacheKey = () => `water-${river}`
  return { m, uniforms }
}

export function Water({ tile, clip, cell, onBridge }: { tile: MapTile; clip: THREE.Plane[]; cell: number; onBridge: (x: number, y: number) => boolean }) {
  const bodies = useMemo(() => waterBodies(tile), [tile])
  const rivers = useMemo(() => bodies.filter((b) => b.river), [bodies])
  const ponds = useMemo(() => bodies.filter((b) => !b.river), [bodies])
  const geos = useMemo(() => {
    const sunk = (depth: number): HeightFn => (x, z) => tileGroundAt(tile, x, z) - depth
    const { walls, rail } = wallsGeometry(tile, bodies, onBridge)
    return {
      river: rivers.length ? drape(polygonsGeometry(rivers, 0), sunk(rivers[0].depth), cell, tile) : null,
      pond: ponds.length ? drape(polygonsGeometry(ponds, 0), sunk(ponds[0].depth), cell, tile) : null,
      walls,
      rail,
      // Coping stones along the top edge: concrete on a river, stone round
      // a pond. They also cover the ground cut's rough edge.
      coping: drape(
        ribbonsGeometry(
          bodies.flatMap((b) => [b.p, ...b.h].map((ring) => ({ p: [...ring, ring[0], ring[1]], w: b.river ? 1.1 : 0.8 }))),
          0.1,
        ),
        (x, z) => tileGroundAt(tile, x, z),
        cell,
        tile,
      ),
    }
  }, [tile, bodies, rivers, ponds, cell, onBridge])
  useEffect(() => () => (geos.river?.dispose(), geos.pond?.dispose(), geos.walls.dispose(), geos.coping.dispose()), [geos])

  const mats = useMemo(() => ({ wall: wallMaterial(), river: waterMaterial(true), pond: waterMaterial(false), coping: new THREE.MeshLambertMaterial({ color: '#cfcbc1' }) }), [])
  useLayoutEffect(() => {
    for (const m of [mats.wall, mats.river.m, mats.pond.m, mats.coping]) m.clippingPlanes = clip
  }, [mats, clip])
  useEffect(() => () => (mats.wall.dispose(), mats.river.m.dispose(), mats.pond.m.dispose(), mats.coping.dispose()), [mats])
  useEffect(() => {
    let raf = 0
    const tick = (t: number) => {
      mats.river.uniforms.uTime.value = t / 1000
      mats.pond.uniforms.uTime.value = t / 1000
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [mats])

  if (!bodies.length) return null
  return (
    <group>
      {geos.river && <mesh geometry={geos.river} material={mats.river.m} receiveShadow />}
      {geos.pond && <mesh geometry={geos.pond} material={mats.pond.m} receiveShadow />}
      <mesh geometry={geos.walls} material={mats.wall} receiveShadow />
      <mesh geometry={geos.coping} material={mats.coping} receiveShadow />
      <Railing tile={tile} segs={geos.rail} clip={clip} />
    </group>
  )
}

/** River railings: dark green iron, a post every 2 m and two rails. */
function Railing({ segs, clip }: { tile: MapTile; segs: number[]; clip: THREE.Plane[] }) {
  const mats = useMemo(() => {
    const out: THREE.Matrix4[] = []
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    let n = 0
    for (let i = 0; i < segs.length; i += 6) {
      const [ax, ay, az, bx, by, bz] = segs.slice(i, i + 6)
      const len = Math.hypot(bx - ax, bz - az)
      if (len < 0.05) continue
      q.setFromAxisAngle(up, -Math.atan2(bz - az, bx - ax))
      const mx = (ax + bx) / 2
      const my = (ay + by) / 2
      const mz = (az + bz) / 2
      out.push(new THREE.Matrix4().compose(new THREE.Vector3(mx, my + 1.1, mz), q, new THREE.Vector3(len + 0.02, 0.07, 0.07)))
      out.push(new THREE.Matrix4().compose(new THREE.Vector3(mx, my + 0.55, mz), q, new THREE.Vector3(len + 0.02, 0.05, 0.05)))
      if (n++ % 2 === 0) out.push(new THREE.Matrix4().compose(new THREE.Vector3(ax, ay + 0.55, az), q, new THREE.Vector3(0.07, 1.1, 0.07)))
    }
    return out
  }, [segs])
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    mats.forEach((x, i) => m.setMatrixAt(i, x))
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [mats])
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ color: '#56645a' }), [])
  useLayoutEffect(() => {
    mat.clippingPlanes = clip
  }, [mat, clip])
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat])
  if (!mats.length) return null
  return <instancedMesh ref={ref} args={[geo, mat, mats.length]} castShadow />
}
