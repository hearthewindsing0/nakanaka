import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { tileGroundAt, type MapTile, type Street } from './map'
import type { WaterBody } from './Water'
import { COLORS, T } from './tiles'
import { removeObstacles, setObstacles } from './bodies'
import { withChatCut } from './seeThrough'

// Tokyo's street and park trees, by kind and by month. Each spot keeps the
// same kind (picked from its position), in the mix you see around Minato
// and Meguro: zelkova (ケヤキ) and ginkgo (イチョウ) along the avenues,
// cherry (ソメイヨシノ) in parks and by rivers, and evergreen camphor and
// oak. Deciduous trees turn and drop their leaves with the real Tokyo
// month: ginkgo blaze yellow in late November and early December and carpet
// the pavement under them, zelkova go russet, cherries bloom pink in early
// April and stand bare in winter.

export type TreeKind = 'zelkova' | 'ginkgo' | 'cherry' | 'evergreen'
const KINDS: TreeKind[] = ['zelkova', 'ginkgo', 'cherry', 'evergreen']
/** Share of each kind (same order as KINDS). */
const SHARE = [0.33, 0.27, 0.18, 0.22]

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return s - Math.floor(s)
}

function treeKind(x: number, y: number): TreeKind {
  // Neighbors along a street tend to be the same kind (a 30 m cell picks
  // it), with a few odd ones out, as in a park.
  let h = hash(x * 7.13, y * 3.31) < 0.35 ? hash(x * 1.7, y * 2.9) : hash(Math.floor(x / 30), Math.floor(y / 30))
  for (let i = 0; i < KINDS.length; i++) {
    if (h < SHARE[i]) return KINDS[i]
    h -= SHARE[i]
  }
  return 'evergreen'
}

interface Look {
  /** Crown colors to pick from; null = bare. */
  colors: string[] | null
  /** Crown size, 1 = full. */
  size: number
  /** Fallen leaves on the ground under it. */
  litter?: string
}

const BARE: Look = { colors: null, size: 0.8 }

/** What a kind of tree looks like in a Tokyo month (1-12). */
function treeLook(kind: TreeKind, month: number): Look {
  switch (kind) {
    case 'ginkgo':
      if (month >= 4 && month <= 9) return { colors: ['#86c35a', '#7bbb52', '#91c962'], size: 1 }
      if (month === 10) return { colors: ['#a9c650', '#b8c94c'], size: 1 }
      if (month === 11) return { colors: ['#f2c531', '#f5cf3d', '#e9bb2a'], size: 1, litter: '#f0c843' }
      if (month === 12) return { colors: ['#f4cd42', '#efc134', '#f7d65a'], size: 0.78, litter: '#f2cb48' }
      return BARE
    case 'zelkova':
      if (month >= 4 && month <= 10) return { colors: ['#6aaa52', '#5f9f4b', '#74b35a'], size: 1 }
      if (month === 11) return { colors: ['#d38b3d', '#c97b38', '#dc9a47'], size: 0.95, litter: '#c98440' }
      if (month === 12) return { colors: ['#b9773e', '#a86b3a', '#c3854a'], size: 0.62, litter: '#b77a45' }
      return BARE
    case 'cherry':
      if (month === 4) return { colors: ['#f7c9d8', '#f9d5e1', '#f2b8cb'], size: 1, litter: '#f8d3df' }
      if (month === 3) return { colors: ['#e7b3c3', '#d9a3b4'], size: 0.55 }
      if (month >= 5 && month <= 9) return { colors: ['#5fa64e', '#68ad55', '#579c48'], size: 1 }
      if (month === 10 || month === 11) return { colors: ['#cf7a4a', '#d98d4e', '#c46a42'], size: 0.8, litter: '#cf8150' }
      return BARE
    default:
      return { colors: ['#4f9046', '#5a9a4e', '#47863f', '#62a052'], size: 1 }
  }
}

/** A soft round blob, darker underneath, for building crowns out of. */
function blob(r: number, x: number, y: number, z: number, sy = 1) {
  const g = new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z)
  const pos = g.getAttribute('position')
  const col: number[] = []
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - (y - r * sy)) / (2 * r * sy)
    // Keep shared vertices together while breaking up the perfect spheres.
    const dx = (pos.getX(i) - x) / r
    const dz = (pos.getZ(i) - z) / r
    const lobe = Math.sin(dx * 5 + y) * Math.cos(dz * 5 - t * 4)
    const k = 1 + lobe * 0.085
    pos.setXYZ(i, x + dx * r * k, y + (pos.getY(i) - y) * k, z + dz * r * k)
    const v = 0.56 + 0.62 * t + 0.09 * lobe
    col.push(v * (0.85 + 0.33 * t), v, v * (1.22 - 0.37 * t))
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return g
}

/** Crown shapes, at full size, per kind. */
const CROWNS: Record<TreeKind, () => THREE.BufferGeometry> = {
  // Zelkova: a broad vase that opens up top.
  zelkova: () =>
    mergeGeometries([
      blob(1.35, 0, 3.75, 0, 0.75),
      blob(0.85, 0.95, 3.25, 0.2),
      blob(0.85, -0.85, 3.3, -0.35),
      blob(0.8, 0.15, 3.2, 0.95),
      blob(0.8, -0.2, 3.25, -0.95),
    ]),
  // Ginkgo: tall and narrow, a rough cone.
  ginkgo: () =>
    mergeGeometries([blob(1.0, 0, 2.95, 0), blob(0.85, 0.3, 3.8, 0.15), blob(0.62, -0.1, 4.55, -0.05), blob(0.7, -0.55, 3.35, 0.3), blob(0.6, 0.45, 3.0, -0.5)]),
  // Cherry: low and spreading, wider than tall.
  cherry: () =>
    mergeGeometries([
      blob(1.05, 0, 3.0, 0, 0.7),
      blob(0.85, 1.15, 2.75, 0.3, 0.7),
      blob(0.85, -1.1, 2.8, -0.25, 0.7),
      blob(0.8, 0.3, 2.7, 1.1, 0.7),
      blob(0.8, -0.25, 2.75, -1.1, 0.7),
      blob(0.52, 0.74, 3.21, -0.63, 0.77),
      blob(0.54, -0.73, 3.15, 0.72, 0.77),
      blob(0.46, 1.05, 2.66, 0.99, 0.8),
      blob(0.44, -1.09, 2.69, -1.04, 0.79),
    ]),
  // Camphor / oak: a dense dome.
  evergreen: () => mergeGeometries([blob(1.3, 0, 3.15, 0, 0.9), blob(0.9, 0.85, 2.7, 0.35), blob(0.9, -0.8, 2.75, -0.3), blob(0.85, 0.1, 2.65, -0.9)]),
}

/** Trunk with a few branches, so bare winter trees still read as trees. */
function trunkGeometry() {
  const parts = [new THREE.CylinderGeometry(0.11, 0.17, 2.6, 7).translate(0, 1.3, 0)]
  const branch = (len: number, tilt: number, turn: number, at: number) =>
    new THREE.CylinderGeometry(0.035, 0.07, len, 5)
      .translate(0, len / 2, 0)
      .rotateZ(tilt)
      .rotateY(turn)
      .translate(0, at, 0)
  parts.push(branch(1.5, 0.6, 0, 2.2), branch(1.4, 0.65, 2.1, 2.4), branch(1.3, 0.55, 4.2, 2.1), branch(1.1, 0.2, 1.0, 2.5))
  return mergeGeometries(parts)
}

/** A handful of scattered petals per tree in a single instanced draw. */
function fallenLeaves() {
  const points: number[] = []
  for (let i = 0; i < 64; i++) {
    const a = i * 2.39996
    const r = Math.pow(hash(i, 5), 0.7)
    const x = r * Math.cos(a)
    const z = r * Math.sin(a)
    const angle = hash(i, 11) * Math.PI
    const u = Math.cos(angle) * 0.066
    const v = Math.sin(angle) * 0.066
    const p = [x + u, 0, z + v]
    const q = [x - u, 0, z - v]
    points.push(...p, x + v * 0.55, 0, z - u * 0.55, ...q, ...q, x - v * 0.55, 0, z + u * 0.55, ...p)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geo.computeVertexNormals()
  return geo
}

export function Trees({ tile: source, clip, month, byRiver, banks, onBridge, streets, night }: { banks?: WaterBody[]; onBridge: (x: number, z: number) => boolean; tile: MapTile; clip: THREE.Plane[]; month: number; streets: Street[]; night: number; byRiver?: (x: number, y: number) => boolean }) {
  // The map has the slope's centreline but gaps in its tree survey.
  // Fill just the curb strips, skipping crossings, driveways and poles.
  const { tile, keyaki, circles } = useMemo(() => {
    const keyaki: number[] = []
    const circles: number[] = []
    const trees = source.trees.slice()
    for (const street of streets) {
      if (street.name !== 'けやき坂') continue
      let next = 4
      for (let i = 1; i < street.pts.length; i++) {
        const [ax, az] = street.pts[i - 1]
        const [bx, bz] = street.pts[i]
        const len = Math.hypot(bx - ax, bz - az)
        if (len < 0.01) continue
        const dx = (bx - ax) / len
        const dz = (bz - az) / len
        for (; next < len; next += 7.5) {
          for (const offset of [-4.1, 4.1]) {
            const x = ax + dx * next - dz * offset
            const z = az + dz * next + dx * offset
            if (x < source.x0 || x >= source.x1 || z < source.y0 || z >= source.y1) continue
            const ix = Math.floor(x / source.cell) - source.gx
            const iz = Math.floor(z / source.cell) - source.gy
            if (source.grid[iz * source.gridW + ix] !== T.SIDEWALK) continue
            if (source.props.some((p) => Math.hypot(x - p.x, z - p.y) < 1.3)) continue
            let close = false
            for (let k = 0; k < trees.length; k += 3) {
              if (Math.hypot(x - trees[k], z - trees[k + 1]) < 3.4) close = true
            }
            if (close) continue
            const scale = 1.26 + hash(x, z) * 0.21
            keyaki.push(x, z, scale)
            trees.push(x, z, scale)
            circles.push(x, z, 0.22)
          }
        }
        next -= len
      }
    }
    // Fill unsurveyed stretches of the Meguro banks. Test both sides
    // of each edge against the land grid, regardless of winding.
    for (const body of banks ?? []) {
      if (!body.river) continue
      const p = body.p
      let next = 3
      for (let i = 0; i < p.length; i += 2) {
        const dx = p[(i + 2) % p.length] - p[i]
        const dz = p[(i + 3) % p.length] - p[i + 1]
        const len = Math.hypot(dx, dz)
        for (; next < len; next += 5.8) {
          const ax = p[i] + dx * next / len
          const az = p[i + 1] + dz * next / len
          if (onBridge(ax, az)) continue
          for (const offset of [0.93, -0.93]) {
            const x = ax - dz * offset / len
            const z = az + dx * offset / len
            if (x < source.x0 || x >= source.x1 || z < source.y0 || z >= source.y1) continue
            const ix = Math.floor(x / source.cell) - source.gx
            const iz = Math.floor(z / source.cell) - source.gy
            const t = source.grid[iz * source.gridW + ix]
            if (t !== T.GROUND && t !== T.GRASS && t !== T.SIDEWALK && t !== T.FOOTWAY) continue
            if (source.props.some((p) => Math.hypot(x - p.x, z - p.y) < 1.4)) continue
            let close = false
            for (let k = 0; k < trees.length; k += 3) {
              if (Math.hypot(x - trees[k], z - trees[k + 1]) < 3.7) close = true
            }
            if (close) continue
            trees.push(x, z, 1.23 + hash(x, z) * 0.27)
            circles.push(x, z, 0.22)
            break
          }
        }
        next -= len
      }
    }
    return { tile: circles.length ? { ...source, trees } : source, keyaki, circles }
  }, [source, streets, banks, onBridge])
  useEffect(() => {
    if (!circles.length) return
    const key = 'plantings:' + source.key
    setObstacles(key, circles)
    return () => removeObstacles(key)
  }, [source, circles])
  const groups = useMemo(() => {
    const by: Record<TreeKind, number[]> = { zelkova: [], ginkgo: [], cherry: [], evergreen: [] }
    for (let i = 0; i < tile.trees.length; i += 3) {
      const x = tile.trees[i]
      const y = tile.trees[i + 1]
      by[i >= source.trees.length && i < source.trees.length + keyaki.length ? 'zelkova' : byRiver?.(x, y) ? 'cherry' : treeKind(x, y)].push(i)
    }
    return by
  }, [tile, source, byRiver, keyaki])
  const count = tile.trees.length / 3

  const trunkGeo = useMemo(() => trunkGeometry(), [])
  const trunkMat = useMemo(() => withChatCut(new THREE.MeshLambertMaterial({ color: COLORS.trunk })), [])
  const crownMat = useMemo(() => withChatCut(new THREE.MeshLambertMaterial({ vertexColors: true })), [])
  const litterGeo = useMemo(() => fallenLeaves(), [])
  useLayoutEffect(() => {
    for (const m of [trunkMat, crownMat]) m.clippingPlanes = clip
  }, [trunkMat, crownMat, clip])
  useEffect(() => () => (trunkGeo.dispose(), trunkMat.dispose(), crownMat.dispose(), litterGeo.dispose()), [trunkGeo, trunkMat, crownMat, litterGeo])

  const trunks = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = trunks.current
    if (!mesh) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    // Shorter branches on low cherry crowns and thinning winter trees.
    const heights = new Float32Array(count)
    for (const kind of KINDS) {
      const look = treeLook(kind, month)
      const scale = (kind === 'cherry' ? 0.82 : 0.97) * (look.colors ? 0.36 + 0.64 * look.size : 1)
      for (const i of groups[kind]) heights[i / 3] = scale
    }
    for (let n = 0; n < count; n++) {
      const x = tile.trees[n * 3]
      const z = tile.trees[n * 3 + 1]
      const k = tile.trees[n * 3 + 2]
      q.setFromAxisAngle(up, hash(x, z) * Math.PI * 2)
      m.compose(new THREE.Vector3(x, tileGroundAt(tile, x, z), z), q, new THREE.Vector3(k, k * heights[n], k))
      mesh.setMatrixAt(n, m)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [tile, count, groups, month])

  return (
    <group>
      {keyaki.length > 0 && night > 0 && (month === 11 || month === 12) && <KeyakiLights tile={tile} trees={keyaki} night={night} />}
      <instancedMesh ref={trunks} args={[trunkGeo, trunkMat, count]} castShadow />
      {KINDS.map((kind) => (
        <Crowns key={kind} tile={tile} kind={kind} items={groups[kind]} month={month} mat={crownMat} litterGeo={litterGeo} clip={clip} />
      ))}
    </group>
  )
}

function Crowns({
  tile,
  kind,
  items,
  month,
  mat,
  litterGeo,
  clip,
}: {
  tile: MapTile
  kind: TreeKind
  items: number[]
  month: number
  mat: THREE.Material
  litterGeo: THREE.BufferGeometry
  clip: THREE.Plane[]
}) {
  const geo = useMemo(() => CROWNS[kind](), [kind])
  useEffect(() => () => geo.dispose(), [geo])
  const look = useMemo(() => treeLook(kind, month), [kind, month])
  const litterMat = useMemo(() => new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), [])
  useLayoutEffect(() => {
    litterMat.clippingPlanes = clip
  }, [litterMat, clip])
  useEffect(() => () => litterMat.dispose(), [litterMat])
  // Bare winter crowns: a see-through haze of twigs over the branches.
  const bareMat = useMemo(() => withChatCut(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false })), [])
  useLayoutEffect(() => {
    bareMat.clippingPlanes = clip
  }, [bareMat, clip])
  useEffect(() => () => bareMat.dispose(), [bareMat])
  const crowns = useRef<THREE.InstancedMesh>(null)
  const litter = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const c = new THREE.Color()
    const bare = new THREE.Color('#7d6a5c')
    const cm = crowns.current
    const lm = litter.current
    items.forEach((i, n) => {
      const x = tile.trees[i]
      const z = tile.trees[i + 1]
      const k = tile.trees[i + 2]
      const h = hash(x, z)
      const g = tileGroundAt(tile, x, z)
      q.setFromAxisAngle(up, h * Math.PI * 2)
      // Bare crowns shrink toward the branch tips, as a twiggy haze.
      const s = k * look.size * (0.9 + h * 0.2)
      const lift = (1 - look.size) * 1.2 * k
      m.compose(new THREE.Vector3(x, g + lift, z), q, new THREE.Vector3(s, k * look.size * (0.9 + h * 0.2), s))
      cm?.setMatrixAt(n, m)
      cm?.setColorAt(n, look.colors ? c.set(look.colors[Math.floor(h * 97) % look.colors.length]) : bare)
      if (lm && look.litter) {
        const r = k * (kind === 'cherry' ? 2.0 : 1.7) * (0.85 + h * 0.3)
        m.compose(new THREE.Vector3(x, g + 0.095, z), q, new THREE.Vector3(r, 1, r))
        lm.setMatrixAt(n, m)
      }
    })
    if (cm) {
      cm.instanceMatrix.needsUpdate = true
      if (cm.instanceColor) cm.instanceColor.needsUpdate = true
      cm.computeBoundingSphere()
    }
    if (lm) {
      lm.instanceMatrix.needsUpdate = true
      lm.computeBoundingSphere()
    }
  }, [tile, items, look, kind])
  useLayoutEffect(() => {
    litterMat.color.set(look.litter ?? '#ffffff')
  }, [litterMat, look.litter])
  if (!items.length) return null
  return (
    <>
      <instancedMesh key={`c-${look.colors ? 'leaf' : 'bare'}`} ref={crowns} args={[geo, look.colors ? mat : bareMat, items.length]} castShadow={!!look.colors} receiveShadow />
      {look.litter && <instancedMesh ref={litter} args={[litterGeo, litterMat, items.length]} receiveShadow />}
    </>
  )
}

/** Keyakizaka's winter display follows the actual trees beside the slope.
 *  One point batch per tile, with wraps on the trunks and icy branch tips. */
function KeyakiLights({ tile, trees, night }: { tile: MapTile; trees: number[]; night: number }) {
  const lights = useMemo(() => {
    const pos: number[] = []
    const colors: number[] = []
    for (let i = 0; i < trees.length; i += 3) {
      const [x, z, k] = trees.slice(i, i + 3)
      const ground = tileGroundAt(tile, x, z)
      for (let j = 0; j < 252; j++) {
        const turn = j * 2.4 + x
        const branch = j >= 54
        const radius = branch ? 0.49 + hash(x, j) * 0.81 : 0.19
        const y = branch ? 2.52 + hash(j, z) * 1.45 - 0.38 * radius : 0.32 + j * 0.04
        pos.push(x + Math.cos(turn) * radius * k, ground + y * k, z + Math.sin(turn) * radius * k)
        const white = hash(x + j, z) > 0.45
        colors.push(white ? 1.55 : 0.16, white ? 1.95 : 0.76, 2.6)
      }
    }
    return { pos: new Float32Array(pos), colors: new Float32Array(colors) }
  }, [tile, trees])
  const glow = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 32
    const ctx = canvas.getContext('2d')!
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.22, '#ffffffc9')
    g.addColorStop(0.48, '#ffffff35')
    g.addColorStop(1, '#ffffff00')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 32, 32)
    return new THREE.CanvasTexture(canvas)
  }, [])
  useEffect(() => () => glow.dispose(), [glow])
  if (!lights.pos.length) return null
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[lights.pos, 3]} />
        <bufferAttribute attach="attributes-color" args={[lights.colors, 3]} />
      </bufferGeometry>
      <pointsMaterial vertexColors map={glow} size={0.68} transparent depthWrite={false} opacity={night} blending={THREE.AdditiveBlending} />
    </points>
  )
}
