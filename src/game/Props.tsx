import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { withChatCut } from './seeThrough'
import { toyLift } from './Toy'
import { removeObstacles, setObstacles } from './bodies'
import { tileGroundAt, type MapTile, type PropKind, type Slope } from './map'

// Street furniture, drawn where Mapillary's detectors found it in street
// photos. Each kind is built from a few simple parts; every part is one
// instanced mesh, so thousands of props cost a handful of draw calls.
//
// Parts are modeled facing +X (toward the road), then turned by the prop's
// rotation.

interface Part {
  geo: () => THREE.BufferGeometry
  color: string
  at: [number, number, number]
  basic?: boolean
}

// Diorama: chunky, rounded-off toy pieces.
const cyl = (r: number, h: number, seg = 12) => () => new THREE.CylinderGeometry(r * 1.3, r * 1.3, h, seg)
const box = (x: number, y: number, z: number) => () => new RoundedBoxGeometry(x, y, z, 1, Math.min(0.08, Math.min(x, y, z) / 2 - 0.005))

const disc = (r: number) => () => new THREE.CylinderGeometry(r, r, 0.05, 24).rotateZ(Math.PI / 2)
const tri = (r: number) => () => new THREE.CylinderGeometry(r, r, 0.05, 3).rotateZ(Math.PI / 2).rotateX(Math.PI / 2)

/** The other road signs a street-photo "sign" can be, picked by position. */
const SIGN_KINDS: { share: number; parts: Part[] }[] = [
  // 最高速度 / 駐車禁止: a white disc in a red ring.
  {
    share: 0.32,
    parts: [
      { geo: cyl(0.04, 2.7), color: '#9aa0a6', at: [0, 1.35, 0] },
      { geo: disc(0.3), color: '#d7262e', at: [0.05, 2.45, 0] },
      { geo: disc(0.23), color: '#f6f4ee', at: [0.08, 2.45, 0], basic: true },
      { geo: box(0.02, 0.16, 0.2), color: '#2a55b5', at: [0.11, 2.45, 0], basic: true },
    ],
  },
  // 止まれ: the red upside-down triangle at minor junctions.
  {
    share: 0.18,
    parts: [
      { geo: cyl(0.04, 2.4), color: '#9aa0a6', at: [0, 1.2, 0] },
      { geo: tri(0.42), color: '#d7262e', at: [0.05, 2.3, 0] },
      { geo: box(0.02, 0.06, 0.34), color: '#ffffff', at: [0.09, 2.36, 0], basic: true },
    ],
  },
  // 横断歩道: a blue square with a white triangle, at crosswalks.
  {
    share: 0.2,
    parts: [
      { geo: cyl(0.04, 2.9), color: '#9aa0a6', at: [0, 1.45, 0] },
      { geo: box(0.05, 0.6, 0.6), color: '#2f63c9', at: [0.05, 2.65, 0] },
      { geo: tri(0.24), color: '#ffffff', at: [0.09, 2.6, 0], basic: true },
    ],
  },
]

const PARTS: Record<PropKind, Part[]> = {
  // Minato-ku's slope signs: a short stone post with the name on a plate.
  slopesign: [
    { geo: box(0.22, 1.25, 0.22), color: '#b9b2a3', at: [0, 0.62, 0] },
    { geo: box(0.06, 0.55, 0.42), color: '#3b4a5e', at: [0.13, 0.92, 0] },
    { geo: box(0.07, 0.42, 0.3), color: '#f1ede2', at: [0.15, 0.92, 0], basic: true },
  ],
  streetlight: [
    { geo: cyl(0.07, 7), color: '#8e9399', at: [0, 3.5, 0] },
    { geo: box(1.6, 0.08, 0.08), color: '#8e9399', at: [0.8, 6.95, 0] },
    { geo: box(0.55, 0.14, 0.26), color: '#fff3c4', at: [1.5, 6.85, 0], basic: true },
  ],
  // Japan's concrete utility poles, with a crossarm and a transformer.
  // The crossarms run across the street; the wires along it (Streetscape.tsx).
  // At the foot, the yellow-and-black sleeve that warns drivers off.
  pole: [
    { geo: () => new THREE.CylinderGeometry(0.15, 0.2, 10.5, 12), color: '#a3a29b', at: [0, 5.25, 0] },
    { geo: box(1.8, 0.12, 0.12), color: '#6f6f6a', at: [0, 9.6, 0] },
    { geo: box(1.4, 0.12, 0.12), color: '#6f6f6a', at: [0, 8.9, 0] },
    { geo: cyl(0.28, 0.9), color: '#8d9196', at: [0, 7.6, 0.36] },
    { geo: cyl(0.06, 0.25, 8), color: '#e9e6dc', at: [0.75, 9.73, 0] },
    { geo: cyl(0.06, 0.25, 8), color: '#e9e6dc', at: [-0.75, 9.73, 0] },
    { geo: () => new THREE.CylinderGeometry(0.235, 0.235, 0.36, 12), color: '#f2c230', at: [0, 1.62, 0] },
    { geo: () => new THREE.CylinderGeometry(0.24, 0.24, 0.36, 12), color: '#2c2c2e', at: [0, 1.26, 0] },
    { geo: () => new THREE.CylinderGeometry(0.245, 0.245, 0.36, 12), color: '#f2c230', at: [0, 0.9, 0] },
    { geo: () => new THREE.CylinderGeometry(0.25, 0.25, 0.36, 12), color: '#2c2c2e', at: [0, 0.54, 0] },
    // Most back-street poles carry the street's LED lamp on a short arm.
    { geo: box(1.0, 0.07, 0.07), color: '#8e9399', at: [0.5, 6.15, 0] },
    { geo: box(0.42, 0.1, 0.18), color: '#fff3d6', at: [0.95, 6.08, 0], basic: true },
  ],
  // Lights the map doesn't know the timing of (the working ones are in
  // Signals.tsx): shown unlit.
  trafficlight: [
    { geo: cyl(0.1, 5.2), color: '#8e9399', at: [0, 2.6, 0] },
    { geo: box(2.2, 0.1, 0.1), color: '#8e9399', at: [1.1, 5.1, 0] },
    { geo: box(0.3, 0.35, 1.1), color: '#3a3d42', at: [2.1, 5.05, 0] },
  ],
  // Road signs come in the few kinds Japan has everywhere (see SIGN_KINDS);
  // this is the default, the blue 指定方向 disc.
  sign: [
    { geo: cyl(0.04, 2.7), color: '#9aa0a6', at: [0, 1.35, 0] },
    { geo: disc(0.3), color: '#2f63c9', at: [0.05, 2.45, 0] },
    { geo: box(0.02, 0.32, 0.07), color: '#ffffff', at: [0.1, 2.45, 0], basic: true },
  ],
  bench: [
    { geo: box(0.45, 0.07, 1.6), color: '#9b6b43', at: [0, 0.45, 0] },
    { geo: box(0.4, 0.42, 0.08), color: '#55585c', at: [0, 0.21, -0.7] },
    { geo: box(0.4, 0.42, 0.08), color: '#55585c', at: [0, 0.21, 0.7] },
  ],
  bin: [{ geo: cyl(0.25, 0.85, 12), color: '#5d7a63', at: [0, 0.43, 0] }],
  hydrant: [
    { geo: cyl(0.13, 0.65, 10), color: '#d4312f', at: [0, 0.33, 0] },
    { geo: () => new THREE.SphereGeometry(0.13, 10, 8), color: '#d4312f', at: [0, 0.66, 0] },
  ],
  // Japan Post's red post box.
  postbox: [
    { geo: box(0.45, 1.1, 0.42), color: '#d32630', at: [0, 0.55, 0] },
    { geo: () => new THREE.CylinderGeometry(0.21, 0.21, 0.45, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), color: '#d32630', at: [0, 1.1, 0] },
  ],
  bikerack: [{ geo: box(0.3, 0.12, 2.2), color: '#8e9399', at: [0, 0.3, 0] }],
  manhole: [{ geo: () => new THREE.CylinderGeometry(0.32, 0.32, 0.02, 16), color: '#4b4d52', at: [0, 0.1, 0] }],
  phonebooth: [
    { geo: box(0.95, 2.2, 0.95), color: '#a8d5b5', at: [0, 1.1, 0] },
    { geo: box(1.05, 0.12, 1.05), color: '#5f9e72', at: [0, 2.26, 0] },
  ],
}

/** What each kind takes up on the ground, for walking into it: circles
 *  (local x toward the road, local z along the curb, radius). */
const FOOTPRINT: Partial<Record<PropKind, [number, number, number][]>> = {
  slopesign: [[0, 0, 0.18]],
  streetlight: [[0, 0, 0.12]],
  pole: [[0, 0, 0.25]],
  trafficlight: [[0, 0, 0.14]],
  sign: [[0, 0, 0.07]],
  bench: [
    [0, -0.55, 0.26],
    [0, 0, 0.26],
    [0, 0.55, 0.26],
  ],
  bin: [[0, 0, 0.3]],
  hydrant: [[0, 0, 0.16]],
  postbox: [[0, 0, 0.3]],
  bikerack: [
    [0, -0.8, 0.2],
    [0, 0, 0.2],
    [0, 0.8, 0.2],
  ],
  phonebooth: [[0, 0, 0.62]],
}

/** Diorama paint: every color lifted a little toward warm white. */
const toyPaint = (c: string) => toyLift(new THREE.Color(c), 0.18)

function PropKindMesh({ tile, items, parts, clip }: { tile: MapTile; items: MapTile['props']; parts: Part[]; clip: THREE.Plane[] }) {
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  const geos = useMemo(() => parts.map((p) => p.geo()), [parts])

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const local = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    parts.forEach((part, pi) => {
      const mesh = refs.current[pi]
      if (!mesh) return
      items.forEach((it, i) => {
        // Map rotation is measured with y pointing down the screen, which is
        // world +Z; Three's Y rotation turns +X toward -Z, so negate it.
        q.setFromAxisAngle(up, -it.r)
        m.compose(new THREE.Vector3(it.x, tileGroundAt(tile, it.x, it.y), it.y), q, new THREE.Vector3(1, 1, 1))
        local.makeTranslation(...part.at)
        mesh.setMatrixAt(i, m.clone().multiply(local))
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    })
  }, [tile, items, parts])

  useLayoutEffect(() => () => geos.forEach((g) => g.dispose()), [geos])

  return (
    <>
      {parts.map((part, pi) => (
        <instancedMesh
          key={pi}
          ref={(el) => {
            refs.current[pi] = el
          }}
          args={[geos[pi], undefined, items.length]}
          castShadow={!part.basic}
        >
          {part.basic ? (
            <meshBasicMaterial color={part.color} clippingPlanes={clip} />
          ) : (
            <meshLambertMaterial color={toyPaint(part.color)} clippingPlanes={clip} onUpdate={part.at[1] > 0.7 ? withChatCut : undefined} />
          )}
        </instancedMesh>
      ))}
    </>
  )
}

/** Whether a utility pole has a lamp, the same every visit. */
const poleLit = (x: number, y: number) => {
  const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return h - Math.floor(h) < 0.34
}

/** Pools of warm light under street lights, fading in after dark. */
function LampGlow({ tile, night }: { tile: MapTile; night: number }) {
  // Street lights, and only some utility poles (about one in three carries
  // a lamp): a pool under every pole stacked into bright blotches.
  const lamps = useMemo(() => tile.props.filter((p) => p.k === 'streetlight' || (p.k === 'pole' && poleLit(p.x, p.y))), [tile])
  const on = night >= 0.05
  const mesh = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => new THREE.CircleGeometry(4.5, 24).rotateX(-Math.PI / 2), [])
  const mat = useMemo(() => {
    // Bright in the middle, fading to nothing at the edge.
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uAlpha: { value: 0 } },
      vertexShader: `
        varying vec2 vP;
        void main() {
          vP = position.xz / 4.5;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uAlpha;
        varying vec2 vP;
        void main() {
          float r = dot(vP, vP);
          float f = max(0.0, 1.0 - r);
          vec3 amber = mix(vec3(1.0, 0.84, 0.62), vec3(1.0, 0.52, 0.26), smoothstep(0.0, 0.6, r));
          gl_FragColor = vec4(amber * f * f * f * uAlpha, 1.0);
        }`,
    })
    return m
  }, [])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    lamps.forEach((it, i) => {
      // The lamp head hangs out from the pole, toward the road.
      const out = it.k === 'pole' ? 0.95 : 1.5
      const x = it.x + Math.cos(it.r) * out
      const y = it.y + Math.sin(it.r) * out
      // Tilt the pool with the pavement instead of slicing into hills.
      const h = tileGroundAt(tile, x, y)
      m.makeShear((tileGroundAt(tile, x + 1, y) - tileGroundAt(tile, x - 1, y)) / 2, 0, 0, 0, 0,
        (tileGroundAt(tile, x, y + 1) - tileGroundAt(tile, x, y - 1)) / 2)
      m.setPosition(x, h + 0.12, y)
      mesh.current?.setMatrixAt(i, m)
    })
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true
  }, [tile, lamps, on])
  useLayoutEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat])
  // Softer than it was (0.46): with bloom, overlapping pools read as discs.
  mat.uniforms.uAlpha.value = night * 0.34
  if (!on) return null
  return <instancedMesh ref={mesh} args={[geo, mat, lamps.length]} frustumCulled={false} />
}

export function Props({ tile, slopes, clip, night = 0 }: { tile: MapTile; slopes: Slope[]; clip: THREE.Plane[]; night?: number }) {
  const byKind = useMemo(() => {
    const out = new Map<string, MapTile['props']>()
    // Slope signs come with the map, not the tile: draw the ones on it.
    const slopeSigns = slopes
      .flatMap((s) => s.signs.map((g) => ({ k: 'slopesign' as const, ...g })))
      .filter((g) => g.x >= tile.x0 && g.x < tile.x1 && g.y >= tile.y0 && g.y < tile.y1)
    // Traffic lights near the ones the cars obey are drawn working, by
    // Signals.tsx: leave out the street photos' ones there.
    const lights: number[] = []
    for (const r of tile.roads) for (const i of r.sg ?? []) lights.push(r.p[i * 2], r.p[i * 2 + 1])
    const byLight = (x: number, y: number) => {
      for (let i = 0; i < lights.length; i += 2) if (Math.hypot(lights[i] - x, lights[i + 1] - y) < 35) return true
      return false
    }
    for (const p of [...tile.props, ...slopeSigns]) {
      if (!PARTS[p.k]) continue
      if (p.k === 'trafficlight' && byLight(p.x, p.y)) continue
      let key: string = p.k
      if (p.k === 'sign') {
        // Same sign every time for the same spot (where it was seen, if
        // propSpots.ts moved it).
        const seen = p as { ox?: number; oy?: number }
        let h = Math.sin((seen.ox ?? p.x) * 12.9898 + (seen.oy ?? p.y) * 78.233) * 43758.5453
        h -= Math.floor(h)
        for (let i = 0; i < SIGN_KINDS.length; i++) {
          if (h < SIGN_KINDS[i].share) {
            key = `sign${i}`
            break
          }
          h -= SIGN_KINDS[i].share
        }
      }
      out.set(key, [...(out.get(key) ?? []), p])
    }
    return [...out.entries()]
  }, [tile, slopes])
  // Nobody walks through them (bodies.ts).
  useEffect(() => {
    const circles: number[] = []
    for (const [, list] of byKind)
      for (const p of list)
        for (const [lx, lz, r] of FOOTPRINT[p.k] ?? []) {
          const c = Math.cos(p.r)
          const s = Math.sin(p.r)
          circles.push(p.x + c * lx - s * lz, p.y + s * lx + c * lz, r)
        }
    const k = `props:${tile.col}:${tile.row}`
    setObstacles(k, circles)
    return () => removeObstacles(k)
  }, [byKind, tile])
  return (
    <group>
      {byKind.map(([kind, list]) => (
        <PropKindMesh key={kind} tile={tile} items={list} parts={kind.startsWith('sign') && kind !== 'sign' ? SIGN_KINDS[Number(kind.slice(4))].parts : PARTS[kind as PropKind]} clip={clip} />
      ))}
      <LampGlow tile={tile} night={night} />
    </group>
  )
}
