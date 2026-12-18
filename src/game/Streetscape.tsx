import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { drape, ribbonsGeometry, type HeightFn } from './geometry'
import { tileGroundAt, type Flat, type MapTile } from './map'
import { crossingWidth } from './crossings'
import { offsetLine } from './traffic'
import { toyLift } from './Toy'
import { removeObstacles, setObstacles } from './bodies'
import { packInReach, reachSet } from './lod'
import { QUALITY } from './quality'

// The things that make a Tokyo street read as Tokyo, built from the road
// network alone so every area gets them:
//
// - a pale granite curb where the road meets a raised sidewalk,
// - the yellow tactile paving (点字ブロック) that runs along every sidewalk,
// - the white edge lines (路側帯) painted down both sides of the narrow
//   streets that have no sidewalk,
// - white guard pipes (ガードパイプ) and low planter hedges between the
//   sidewalk and the traffic on the bigger roads, open at junctions and
//   crosswalks,
// - and the overhead wires strung between the utility poles (the poles
//   themselves come from street photos, see Props.tsx).

type Road = MapTile['roads'][number]

/** Ground layers (see World.tsx): sidewalk 0.04, road 0.06, line 0.07. */
const Y = { curb: 0.05, tactile: 0.045, edge: 0.07 }

/** Road classes with guard rails or hedges along the curb. */
const BIG = new Set(['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link'])
/** Narrow streets that get painted edge lines. */
const NARROW = new Set(['residential', 'unclassified', 'living_street', 'service', 'tertiary'])

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** Road segments bucketed on a 16 m grid, for "is this point on a road". */
class SegGrid {
  private cells = new Map<number, number[][]>()
  add(ax: number, ay: number, bx: number, by: number, half: number, id: number) {
    const seg = [ax, ay, bx, by, half, id]
    const x0 = Math.floor((Math.min(ax, bx) - half) / 16)
    const x1 = Math.floor((Math.max(ax, bx) + half) / 16)
    const y0 = Math.floor((Math.min(ay, by) - half) / 16)
    const y1 = Math.floor((Math.max(ay, by) + half) / 16)
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++) {
        const k = x * 100003 + y
        const list = this.cells.get(k)
        if (list) list.push(seg)
        else this.cells.set(k, [seg])
      }
  }
  /** True if (x, y) is within a segment's half width plus pad, skipping segments of road `skip`. */
  hit(x: number, y: number, pad: number, skip?: number) {
    const list = this.cells.get(Math.floor(x / 16) * 100003 + Math.floor(y / 16))
    if (!list) return false
    for (const [ax, ay, bx, by, half, id] of list) {
      if (id === skip) continue
      const dx = bx - ax
      const dy = by - ay
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9)))
      if (Math.hypot(ax + t * dx - x, ay + t * dy - y) < half + pad) return true
    }
    return false
  }
}

/** Splits a line into the runs where keep() holds, walking it in small steps. */
function runs(line: Flat, keep: (x: number, y: number) => boolean, minLen: number, step = 0.5) {
  const out: Flat[] = []
  let run: number[] = []
  let len = 0
  const flush = () => {
    if (run.length >= 4 && len >= minLen) out.push(run)
    run = []
    len = 0
  }
  for (let i = 0; i + 3 < line.length; i += 2) {
    const ax = line[i]
    const ay = line[i + 1]
    const seg = Math.hypot(line[i + 2] - ax, line[i + 3] - ay)
    const n = Math.max(1, Math.ceil(seg / step))
    for (let k = i === 0 ? 0 : 1; k <= n; k++) {
      const x = ax + ((line[i + 2] - ax) * k) / n
      const y = ay + ((line[i + 3] - ay) * k) / n
      if (keep(x, y)) {
        if (run.length) len += Math.hypot(x - run[run.length - 2], y - run[run.length - 1])
        // Keep only corners and run ends: drop a point that's in line.
        if (run.length >= 4 && k > 1 && k < n) {
          run[run.length - 2] = x
          run[run.length - 1] = y
        } else run.push(x, y)
      } else flush()
    }
  }
  flush()
  return out
}

/** Points every `every` meters along a line, with the direction there. */
function along(line: Flat, every: number, start = every / 2) {
  const out: { x: number; y: number; dx: number; dy: number }[] = []
  let d = start
  let walked = 0
  for (let i = 0; i + 3 < line.length; i += 2) {
    const dx = line[i + 2] - line[i]
    const dy = line[i + 3] - line[i + 1]
    const seg = Math.hypot(dx, dy)
    if (seg < 1e-6) continue
    while (d <= walked + seg) {
      const t = (d - walked) / seg
      out.push({ x: line[i] + dx * t, y: line[i + 1] + dy * t, dx: dx / seg, dy: dy / seg })
      d += every
    }
    walked += seg
  }
  return out
}

export interface StreetBits {
  curbs: { p: Flat; w: number }[]
  tactile: { p: Flat; w: number }[]
  edges: { p: Flat; w: number }[]
  /** Guard pipe runs and hedge runs, as polylines. */
  rails: Flat[]
  hedges: Flat[]
  /** Overhead wires: pairs of pole positions with the pole headings. */
  spans: { ax: number; ay: number; bx: number; by: number }[]
}

export function streetBits(tile: MapTile): StreetBits {
  const roads = tile.roads.filter((r) => !r.b && r.p.length >= 4)
  const grid = new SegGrid()
  roads.forEach((r, id) => {
    for (let i = 0; i + 3 < r.p.length; i += 2) grid.add(r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], r.w / 2, id)
  })
  // Where people cross: crosswalk ways, and the sidewalks of side streets.
  const crossings = new SegGrid()
  for (const c of tile.paths) {
    if (c.t !== 'crossing' && c.t !== 'footway' && c.t !== 'steps' && c.t !== 'pedestrian') continue
    const half = c.t === 'crossing' ? crossingWidth(c.w) / 2 + 1.2 : Math.max(c.w, 2) / 2 + 0.9
    for (let i = 0; i + 3 < c.p.length; i += 2) crossings.add(c.p[i], c.p[i + 1], c.p[i + 2], c.p[i + 3], half, -1)
  }

  const curbs: StreetBits['curbs'] = []
  const tactile: StreetBits['tactile'] = []
  const edges: StreetBits['edges'] = []
  const rails: Flat[] = []
  const hedges: Flat[] = []
  roads.forEach((r: Road, id) => {
    if (r.s > 0) {
      curbs.push({ p: r.p, w: r.w + 0.5 })
      // The tactile line runs a little in from the curb on a wide
      // sidewalk, and down the middle of a narrow one.
      if (r.s >= 2) {
        const off = r.w / 2 + Math.min(1.4, r.s * 0.42)
        for (const side of [1, -1]) tactile.push({ p: offsetLine(r.p, off * side), w: 0.3 })
      }
      if (BIG.has(r.t) && r.s >= 2.5) {
        const off = r.w / 2 + 0.45
        for (const side of [1, -1]) {
          const line = offsetLine(r.p, off * side)
          // Open where another road joins (and its sidewalk), and at crossings.
          const keep = (x: number, y: number) => !grid.hit(x, y, 2.5, id) && !crossings.hit(x, y, 0)
          for (const run of runs(line, keep, 5)) {
            // Long stretches of the bigger avenues get planter hedges;
            // the rest white guard pipes.
            const wide = r.s >= 3.5 && (r.t.startsWith('primary') || r.t.startsWith('trunk') || r.t.startsWith('secondary'))
            const lenOk = run.length >= 4 && Math.hypot(run[run.length - 2] - run[0], run[run.length - 1] - run[1]) > 14
            if (wide && lenOk && hash(Math.round(run[0]), Math.round(run[1])) < 0.55) hedges.push(run)
            else rails.push(run)
          }
        }
      }
    } else if (NARROW.has(r.t) && r.w >= 4) {
      // 路側帯: a solid white line 40 cm in from each edge.
      const off = r.w / 2 - 0.4
      for (const side of [1, -1]) {
        const line = offsetLine(r.p, off * side)
        for (const run of runs(line, (x, y) => !grid.hit(x, y, 0.3, id) && !crossings.hit(x, y, 0), 2)) edges.push({ p: run, w: 0.14 })
      }
    }
  })

  // Overhead wires: each pole links to its nearest neighbor either way
  // along the street it stands by, and the wire has to stay over that
  // street (a wire never cuts across a block or a park).
  const corridor = new SegGrid()
  roads.forEach((r, id) => {
    for (let i = 0; i + 3 < r.p.length; i += 2) corridor.add(r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], r.w / 2 + r.s + 2.5, id)
  })
  const streetDir = (x: number, y: number) => {
    let best = Infinity
    let dx = 1
    let dy = 0
    for (const r of roads)
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const ax = r.p[i]
        const ay = r.p[i + 1]
        const ex = r.p[i + 2] - ax
        const ey = r.p[i + 3] - ay
        const l2 = ex * ex + ey * ey || 1e-9
        const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / l2))
        const d = Math.hypot(ax + t * ex - x, ay + t * ey - y)
        if (d < best) {
          best = d
          const l = Math.sqrt(l2)
          dx = ex / l
          dy = ey / l
        }
      }
    return best < 14 ? { dx, dy } : null
  }
  const poles = tile.props.filter((p) => p.k === 'pole')
  const spans: StreetBits['spans'] = []
  const seen = new Set<string>()
  poles.forEach((p, i) => {
    const dir0 = streetDir(p.x, p.y)
    if (!dir0) return
    for (const dir of [1, -1]) {
      let best = -1
      let bestD = 42
      poles.forEach((q, j) => {
        if (j === i) return
        const dx = q.x - p.x
        const dy = q.y - p.y
        const d = Math.hypot(dx, dy)
        if (d < 6 || d >= bestD) return
        if (((dx * dir0.dx + dy * dir0.dy) / d) * dir < 0.9) return
        for (const t of [0.25, 0.5, 0.75]) if (!corridor.hit(p.x + dx * t, p.y + dy * t, 0)) return
        best = j
        bestD = d
      })
      if (best < 0) continue
      const key = i < best ? `${i}-${best}` : `${best}-${i}`
      if (seen.has(key)) continue
      seen.add(key)
      const q = poles[best]
      spans.push({ ax: p.x, ay: p.y, bx: q.x, by: q.y })
    }
  })
  return { curbs, tactile, edges, rails, hedges, spans }
}

const RAIL_WHITE = '#f1f0ea'
const HEDGE_GREENS = ['#4f8f45', '#5a9a4c', '#468541', '#619f50']

/** Instanced boxes, each stretched between two points. */
function useStretched(mesh: React.RefObject<THREE.InstancedMesh | null>, items: { x: number; y: number; z: number; len: number; yaw: number; h: number; w: number }[]) {
  useLayoutEffect(() => {
    const m = mesh.current
    if (!m) return
    const mat = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    items.forEach((it, i) => {
      q.setFromAxisAngle(up, it.yaw)
      mat.compose(new THREE.Vector3(it.x, it.z, it.y), q, new THREE.Vector3(it.len, it.h, it.w))
      m.setMatrixAt(i, mat)
    })
    m.count = items.length
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [mesh, items])
}

function Rails({ tile, rails, clip }: { tile: MapTile; rails: Flat[]; clip: THREE.Plane[] }) {
  const { posts, bars } = useMemo(() => {
    const posts: { x: number; y: number; z: number; len: number; yaw: number; h: number; w: number }[] = []
    const bars: typeof posts = []
    for (const run of rails) {
      for (const p of along(run, 2, 0)) posts.push({ x: p.x, y: p.y, z: tileGroundAt(tile, p.x, p.y) + 0.42, len: 0.09, yaw: 0, h: 0.84, w: 0.09 })
      for (let i = 0; i + 3 < run.length; i += 2) {
        const ax = run[i]
        const ay = run[i + 1]
        const bx = run[i + 2]
        const by = run[i + 3]
        const len = Math.hypot(bx - ax, by - ay)
        if (len < 0.05) continue
        const mx = (ax + bx) / 2
        const my = (ay + by) / 2
        const g = tileGroundAt(tile, mx, my)
        const yaw = -Math.atan2(by - ay, bx - ax)
        bars.push({ x: mx, y: my, z: g + 0.8, len, yaw, h: 0.08, w: 0.08 })
        bars.push({ x: mx, y: my, z: g + 0.45, len, yaw, h: 0.065, w: 0.065 })
      }
    }
    return { posts, bars }
  }, [tile, rails])
  const postRef = useRef<THREE.InstancedMesh>(null)
  const barRef = useRef<THREE.InstancedMesh>(null)
  useStretched(postRef, posts)
  useStretched(barRef, bars)
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ color: toyLift(new THREE.Color(RAIL_WHITE), 0.05) }), [])
  useLayoutEffect(() => {
    mat.clippingPlanes = clip
  }, [mat, clip])
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat])
  if (!posts.length) return null
  return (
    <>
      <instancedMesh ref={postRef} args={[geo, mat, posts.length]} castShadow />
      <instancedMesh ref={barRef} args={[geo, mat, bars.length]} castShadow />
    </>
  )
}

function Hedges({ tile, hedges, clip }: { tile: MapTile; hedges: Flat[]; clip: THREE.Plane[] }) {
  const { boxes, bushes } = useMemo(() => {
    const boxes: { x: number; y: number; z: number; len: number; yaw: number; h: number; w: number }[] = []
    const bushes: { x: number; y: number; z: number; s: number; c: number; yaw: number }[] = []
    for (const run of hedges) {
      for (let i = 0; i + 3 < run.length; i += 2) {
        const ax = run[i]
        const ay = run[i + 1]
        const bx = run[i + 2]
        const by = run[i + 3]
        const len = Math.hypot(bx - ax, by - ay)
        if (len < 0.05) continue
        const mx = (ax + bx) / 2
        const my = (ay + by) / 2
        // A low granite planter curb, 90 cm wide.
        boxes.push({ x: mx, y: my, z: tileGroundAt(tile, mx, my) + 0.14, len: len + 0.2, yaw: -Math.atan2(by - ay, bx - ax), h: 0.28, w: 0.95 })
      }
      // Clipped azalea and boxwood: soft rounded blobs in a row.
      for (const p of along(run, 0.85, 0.4)) {
        const h = hash(p.x * 3.1, p.y * 1.7)
        bushes.push({ x: p.x, y: p.y, z: tileGroundAt(tile, p.x, p.y) + 0.42, s: 0.5 + h * 0.18, c: Math.floor(h * 997) % HEDGE_GREENS.length, yaw: h * 6.28 })
      }
    }
    return { boxes, bushes }
  }, [tile, hedges])
  // Thousands of bushes per tile: only those within reach of the player
  // (lod.ts) are drawn, like the facade parts.
  const sets = useMemo(() => {
    const mat = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const c = new THREE.Color()
    const bm = new Float32Array(boxes.length * 16)
    const half = new Float32Array(boxes.length)
    boxes.forEach((it, i) => {
      q.setFromAxisAngle(up, it.yaw)
      mat.compose(new THREE.Vector3(it.x, it.z, it.y), q, new THREE.Vector3(it.len, it.h, it.w))
      mat.toArray(bm, i * 16)
      half[i] = it.len / 2
    })
    const um = new Float32Array(bushes.length * 16)
    const uc = new Float32Array(bushes.length * 3)
    bushes.forEach((b, i) => {
      q.setFromAxisAngle(up, b.yaw)
      mat.compose(new THREE.Vector3(b.x, b.z, b.y), q, new THREE.Vector3(b.s * 1.25, b.s * 0.85, b.s))
      mat.toArray(um, i * 16)
      c.set(HEDGE_GREENS[b.c]).toArray(uc, i * 3)
    })
    return { boxes: reachSet(bm, null, half), bushes: reachSet(um, uc) }
  }, [boxes, bushes])
  const boxGeo = useMemo(() => new RoundedBoxGeometry(1, 1, 1, 1, 0.08), [])
  const bushGeo = useMemo(() => new THREE.IcosahedronGeometry(0.62, 1), [])
  const boxMat = useMemo(() => new THREE.MeshLambertMaterial({ color: toyLift(new THREE.Color('#c9c4b8'), 0.1) }), [])
  const bushMat = useMemo(() => new THREE.MeshLambertMaterial({ flatShading: true }), [])
  useLayoutEffect(() => {
    boxMat.clippingPlanes = clip
    bushMat.clippingPlanes = clip
  }, [boxMat, bushMat, clip])
  useEffect(() => () => (boxGeo.dispose(), bushGeo.dispose(), boxMat.dispose(), bushMat.dispose()), [boxGeo, bushGeo, boxMat, bushMat])
  const boxMesh = useMemo(() => {
    const m = new THREE.InstancedMesh(boxGeo, boxMat, Math.max(1, boxes.length))
    m.count = 0
    return m
  }, [boxGeo, boxMat, boxes])
  const bushMesh = useMemo(() => {
    const m = new THREE.InstancedMesh(bushGeo, bushMat, Math.max(1, bushes.length))
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, bushes.length) * 3), 3)
    m.count = 0
    return m
  }, [bushGeo, bushMat, bushes])
  useEffect(() => () => (boxMesh.dispose(), bushMesh.dispose()), [boxMesh, bushMesh])
  useFrame(() => {
    packInReach(boxMesh, sets.boxes)
    packInReach(bushMesh, sets.bushes)
  })
  if (!boxes.length) return null
  return (
    <>
      <primitive object={boxMesh} receiveShadow castShadow={QUALITY.detailShadows} />
      <primitive object={bushMesh} receiveShadow castShadow={QUALITY.detailShadows} />
    </>
  )
}

/** Wire heights on a pole (see the pole in Props.tsx): power lines on the
 *  top crossarm ends, then the lower arm, then the fat black telephone and
 *  fiber cables lower down. [height, sideways offset from the pole]. */
const WIRES: [number, number][] = [
  [9.6, 0.78],
  [9.6, -0.78],
  [8.9, 0.6],
  [6.6, 0.18],
]
const SAG = 24

function Wires({ tile, spans, clip, night }: { tile: MapTile; spans: StreetBits['spans']; clip: THREE.Plane[]; night: number }) {
  const geo = useMemo(() => {
    const pos: number[] = []
    for (const s of spans) {
      const dx = s.bx - s.ax
      const dy = s.by - s.ay
      const len = Math.hypot(dx, dy)
      // Across the street, for the crossarm offsets.
      const nx = -dy / len
      const ny = dx / len
      const ga = tileGroundAt(tile, s.ax, s.ay)
      const gb = tileGroundAt(tile, s.bx, s.by)
      const sag = Math.min(0.9, len / SAG)
      for (const [h, side] of WIRES) {
        const N = 8
        for (let k = 0; k < N; k++) {
          for (const t of [k / N, (k + 1) / N]) {
            const x = s.ax + dx * t + nx * side
            const y = s.ay + dy * t + ny * side
            const z = ga + (gb - ga) * t + h - sag * 4 * t * (1 - t)
            pos.push(x, z, y)
          }
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    return g
  }, [tile, spans])
  const mat = useMemo(() => new THREE.LineBasicMaterial({ color: '#3a3d44', transparent: true, opacity: 0.75 }), [])
  useLayoutEffect(() => {
    mat.clippingPlanes = clip
  }, [mat, clip])
  useLayoutEffect(() => {
    mat.color.set(night > 0.5 ? '#1c1e24' : '#3a3d44')
  }, [mat, night])
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat])
  if (!spans.length) return null
  return <lineSegments geometry={geo} material={mat} />
}

/** Curbs, tactile paving and edge lines: flat, draped over the terrain. */
function Markings({ tile, bits, clip, height, cell }: { tile: MapTile; bits: StreetBits; clip: THREE.Plane[]; height: HeightFn; cell: number }) {
  const geos = useMemo(
    () => ({
      curb: drape(ribbonsGeometry(bits.curbs, Y.curb), height, cell, tile),
      tactile: drape(ribbonsGeometry(bits.tactile, Y.tactile, false), height, cell, tile),
      edge: drape(ribbonsGeometry(bits.edges, Y.edge, false), height, cell, tile),
    }),
    [bits, height, cell, tile],
  )
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos])
  const mats = useMemo(
    () => ({
      // Pale granite curb stones, with a dark gutter line along the road edge.
      curb: curbMaterial(),
      tactile: tactileMaterial(),
      edge: new THREE.MeshLambertMaterial({ color: '#f4efe4', emissive: '#2a2824' }),
    }),
    [],
  )
  useLayoutEffect(() => {
    for (const m of Object.values(mats)) m.clippingPlanes = clip
  }, [mats, clip])
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])
  return (
    <>
      <mesh geometry={geos.curb} material={mats.curb} receiveShadow />
      <mesh geometry={geos.tactile} material={mats.tactile} receiveShadow />
      <mesh geometry={geos.edge} material={mats.edge} receiveShadow />
    </>
  )
}

/** Curb stones: 1 m blocks with thin joints, light on top. */
function curbMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: '#dcd8cf' })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCurbUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvCurbUv = uv;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCurbUv;').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float joint = step(0.96, abs(fract(vCurbUv.x) - 0.5) * 2.0);
        diffuseColor.rgb *= 1.0 - joint * 0.12;
      }`,
    )
  }
  m.customProgramCacheKey = () => 'curb'
  return m
}

/** Tactile paving: 30 cm yellow tiles with raised lines (guiding blocks). */
function tactileMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: '#efc63c' })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTacUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvTacUv = uv;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTacUv;').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float tile = step(0.92, fract(vTacUv.x / 0.3));
        float ridge = step(0.5, fract(vTacUv.y * 4.0));
        diffuseColor.rgb *= 1.0 - tile * 0.18 + ridge * 0.05;
      }`,
    )
  }
  m.customProgramCacheKey = () => 'tactile'
  return m
}

export function Streetscape({ tile, clip, height, cell, night }: { tile: MapTile; clip: THREE.Plane[]; height: HeightFn; cell: number; night: number }) {
  const bits = useMemo(() => streetBits(tile), [tile])
  // The guard pipes and planters can't be walked through (bodies.ts):
  // cross at the gaps, at the crossings and junctions, like everyone else.
  useEffect(() => {
    const segs: number[] = []
    // Only the part on this tile: that's the part it draws (a neighbor's
    // roads can leave a run unbroken where this tile has a gap).
    const on = (x: number, y: number) => x >= tile.x0 && x < tile.x1 && y >= tile.y0 && y < tile.y1
    const add = (runs: Flat[], half: number) => {
      for (const run of runs)
        for (let i = 0; i + 3 < run.length; i += 2) {
          const n = Math.max(1, Math.ceil(Math.hypot(run[i + 2] - run[i], run[i + 3] - run[i + 1])))
          for (let k = 0; k < n; k++) {
            const ax = run[i] + ((run[i + 2] - run[i]) * k) / n
            const ay = run[i + 1] + ((run[i + 3] - run[i + 1]) * k) / n
            const bx = run[i] + ((run[i + 2] - run[i]) * (k + 1)) / n
            const by = run[i + 1] + ((run[i + 3] - run[i + 1]) * (k + 1)) / n
            if (on((ax + bx) / 2, (ay + by) / 2)) segs.push(ax, ay, bx, by, half)
          }
        }
    }
    add(bits.rails, 0.06)
    add(bits.hedges, 0.48)
    const k = `rails:${tile.col}:${tile.row}`
    setObstacles(k, [], segs)
    return () => removeObstacles(k)
  }, [bits, tile])
  return (
    <group>
      <Markings tile={tile} bits={bits} clip={clip} height={height} cell={cell} />
      <Rails tile={tile} rails={bits.rails} clip={clip} />
      <Hedges tile={tile} hedges={bits.hedges} clip={clip} />
      <Wires tile={tile} spans={bits.spans} clip={clip} night={night} />
    </group>
  )
}
