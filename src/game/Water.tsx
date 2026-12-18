import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { drape, polygonsGeometry, ribbonsGeometry, type HeightFn } from './geometry'
import { tileGroundAt, type Flat, type MapTile } from './map'
import type { GroundHole } from './patterns'
import { STREET_GLSL, type StreetLights } from './streetLights'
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
function waterMaterial(river: boolean, lights: StreetLights) {
  const m = new THREE.MeshLambertMaterial({ color: river ? '#306167' : '#477e91', emissive: river ? '#07131b' : '#0c1e2e' })
  const uniforms = { ...lights.uniforms, uTime: { value: 0 } }
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWaterPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWaterPos = (modelMatrix * vec4(transformed, 1.0)).xz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vWaterPos; uniform float uTime; ${STREET_GLSL}`).replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        vec2 p = vWaterPos;
        float swell = sin(p.x * 1.24 + uTime * 0.65) + sin(p.y * 1.6 - uTime * 0.72);
        float ripples = sin(p.y * 9.0 + swell * 1.7 + uTime) + sin(dot(p, vec2(3.1, 4.7)) - uTime);
        float current = sin(dot(p, vec2(0.71, 1.4)) + 0.52 * uTime + swell);
        ripples += 0.55 * sin(p.x * 5.7 + p.y * 13.2 + current * 3.0);
        float sparkle = smoothstep(1.58, 2.44, ripples) * (0.55 + current * 0.42) * (1.0 - smoothstep(0.09, 0.35, length(fwidth(p))));
        vec3 eye = inverseTransformDirection(normalize(vViewPosition), viewMatrix);
        float sky = 1.0 - abs(eye.y);
        diffuseColor.rgb *= 1.0 + swell * 0.1 + current * 0.06;
        diffuseColor.rgb += vec3(0.46, 0.81, 0.94) * (0.23 * sky + sparkle * 0.62);
        // The same lights visible along the bank, broken by the current.
        if (uStreetNight > 0.) {
          vec2 offset = eye.xz * (4.5 + 0.55 * swell) + 0.25 * vec2(ripples, current);
          vec3 glint = streetLight(p - offset).rgb + 0.55 * streetLight(p - 2.0 * offset).rgb;
          totalEmissiveRadiance += glint * (0.13 + 0.44 * sparkle + 0.085 * abs(ripples));
        }
      }`,
    )
  }
  m.customProgramCacheKey = () => `water-${river}`
  return { m, update(time: number) { uniforms.uTime.value = time } }
}

export function Water({ lights, tile, clip, cell, onBridge, lanterns, night }: { lights: StreetLights; lanterns: boolean; night: number; tile: MapTile; clip: THREE.Plane[]; cell: number; onBridge: (x: number, y: number) => boolean }) {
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

  useLayoutEffect(() => {
    if (lanterns && geos.rail.length) return lights.registerLanterns(geos.rail)
  }, [lights, geos.rail, lanterns])
  const mats = useMemo(() => ({
    wall: wallMaterial(), river: waterMaterial(true, lights), pond: waterMaterial(false, lights),
    coping: new THREE.MeshLambertMaterial({ color: '#a9adb0' }),
  }), [lights])
  useLayoutEffect(() => {
    for (const m of [mats.wall, mats.river.m, mats.pond.m, mats.coping]) m.clippingPlanes = clip
  }, [mats, clip])
  useEffect(() => () => (mats.wall.dispose(), mats.river.m.dispose(), mats.pond.m.dispose(), mats.coping.dispose()), [mats])
  useFrame(({ clock }) => {
    mats.river.update(clock.elapsedTime)
    mats.pond.update(clock.elapsedTime * 0.55)
  })

  if (!bodies.length) return null
  return (
    <group>
      {geos.river && <mesh geometry={geos.river} material={mats.river.m} receiveShadow />}
      {geos.pond && <mesh geometry={geos.pond} material={mats.pond.m} receiveShadow />}
      <mesh geometry={geos.walls} material={mats.wall} receiveShadow />
      <mesh geometry={geos.coping} material={mats.coping} receiveShadow />
      <Railing segs={geos.rail} clip={clip} />
      {lanterns && geos.rail.length > 0 && <Festival segs={geos.rail} clip={clip} night={night} />}
    </group>
  )
}

/** River railings: dark green iron, a post every 2 m and two rails. */
function Railing({ segs, clip }: { segs: number[]; clip: THREE.Plane[] }) {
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
      for (const t of [0.25, 0.75]) {
        out.push(new THREE.Matrix4().compose(new THREE.Vector3(ax + (bx - ax) * t, my + 0.57, az + (bz - az) * t), q, new THREE.Vector3(0.035, 1, 0.035)))
      }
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
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ color: '#32464b' }), [])
  useLayoutEffect(() => {
    mat.clippingPlanes = clip
  }, [mat, clip])
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat])
  if (!mats.length) return null
  return <instancedMesh ref={ref} args={[geo, mat, mats.length]} castShadow />
}

/** Nakameguro blossom festival. Hang pink paper lanterns on the same
 *  spans as the river fence, leaving the bridge openings clear. */
function Festival({ segs, clip, night }: { segs: number[]; clip: THREE.Plane[]; night: number }) {
  const paper = useRef<THREE.InstancedMesh>(null)
  const frame = useRef<THREE.InstancedMesh>(null)
  const { lamps, wire } = useMemo(() => {
    const lamps: THREE.Matrix4[] = []
    const wire: THREE.Matrix4[] = []
    const xAxis = new THREE.Vector3(1, 0, 0)
    for (let i = 0; i < segs.length; i += 6) {
      const [x, y, z, bx, by, bz] = segs.slice(i, i + 6)
      const dir = new THREE.Vector3(bx - x, by - y, bz - z)
      const len = dir.length()
      if (len < 0.05) continue
      const rot = new THREE.Quaternion().setFromUnitVectors(xAxis, dir.normalize())
      const center = new THREE.Vector3((x + bx) / 2, (y + by) / 2 + 3.05, (z + bz) / 2)
      wire.push(new THREE.Matrix4().compose(center, rot, new THREE.Vector3(len, 0.027, 0.027)))
      if (i % 36 === 0) wire.push(new THREE.Matrix4().makeScale(0.05, 2, 0.05).setPosition(x, y + 2.07, z))
      if (i % 12 === 0) {
        lamps.push(new THREE.Matrix4().makeTranslation(x, y + 2.78, z))
        for (const h of [2.54, 3.02]) wire.push(new THREE.Matrix4().makeScale(0.2, 0.065, 0.2).setPosition(x, y + h, z))
      }
    }
    return { lamps, wire }
  }, [segs])
  useLayoutEffect(() => {
    for (const [mesh, matrices] of [[paper.current, lamps], [frame.current, wire]] as const) {
      if (!mesh) continue
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [lamps, wire])
  return (
    <>
      <instancedMesh ref={paper} args={[undefined, undefined, lamps.length]}>
        <cylinderGeometry args={[0.205, 0.105, 0.46, 10]} />
        <meshLambertMaterial color="#ff8b85" emissive="#ff5347" emissiveIntensity={0.15 + 1.45 * night} clippingPlanes={clip} />
      </instancedMesh>
      <instancedMesh ref={frame} args={[undefined, undefined, wire.length]}>
        <boxGeometry />
        <meshLambertMaterial color="#4a3033" clippingPlanes={clip} />
      </instancedMesh>
    </>
  )
}
