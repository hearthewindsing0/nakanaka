import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { seeded } from './city'

// Living lights for the prologue's night Tokyo: streams of headlights and
// tail lights flowing along roads, red aviation beacons blinking on the
// rooftops, the lattice of Tokyo Tower, the Skytree, the Odaiba wheel,
// clouds lit from below, the moon and stars. Every light that moves or
// blinks is animated on the GPU, so thousands cost one draw call.

const POINT_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uScale;
  uniform float uSize;
  attribute vec3 aColor;
  attribute vec3 aDir;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aBlink;
  varying vec3 vColor;
  varying float vA;
  void main() {
    vec3 p = position + aDir * fract(aPhase + uTime * aSpeed);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max(1.6, uSize * uScale / -mv.z);
    vColor = aColor;
    // Blinkers flash once a second or so; the rest shine steadily.
    float b = pow(max(0.0, sin((uTime * 1.1 + aPhase * 6.283) )), 10.0);
    vA = mix(1.0, b * 1.4, aBlink);
  }
`
const POINT_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = 1.0 - smoothstep(0.04, 0.23, d);
    float halo = 1.0 - smoothstep(0.0, 0.5, d);
    float a = 1.14 * core + 0.52 * halo * halo;
    gl_FragColor = vec4(vColor * a * vA, 1.0);
  }
`

export interface LightPoint {
  p: [number, number, number]
  color: THREE.ColorRepresentation
  /** For moving lights: the run they loop along, and loops per second. */
  dir?: [number, number, number]
  speed?: number
  phase?: number
  blink?: boolean
}

/** Glowing points that may move along a run or blink. `size` is in metres
 *  (they shrink with distance, down to a pixel and a half). */
export function GlowPoints({ points, size = 4, intensity = 1 }: { points: LightPoint[]; size?: number; intensity?: number }) {
  const { gl, size: view } = useThree()
  const { geo, mat } = useMemo(() => {
    const n = points.length
    const pos = new Float32Array(n * 3)
    const col = new Float32Array(n * 3)
    const dir = new Float32Array(n * 3)
    const phase = new Float32Array(n)
    const speed = new Float32Array(n)
    const blink = new Float32Array(n)
    const c = new THREE.Color()
    points.forEach((q, i) => {
      pos.set(q.p, i * 3)
      c.set(q.color).multiplyScalar(intensity)
      col.set([c.r, c.g, c.b], i * 3)
      if (q.dir) dir.set(q.dir, i * 3)
      phase[i] = q.phase ?? 0
      speed[i] = q.speed ?? 0
      blink[i] = q.blink ? 1 : 0
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1))
    geo.setAttribute('aBlink', new THREE.BufferAttribute(blink, 1))
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 400 }, uSize: { value: size } },
      vertexShader: POINT_VERT,
      fragmentShader: POINT_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    return { geo, mat }
  }, [points, size, intensity])
  useEffect(
    () => () => {
      geo.dispose()
      mat.dispose()
    },
    [geo, mat],
  )
  useFrame((_, dt) => {
    mat.uniforms.uTime.value += Math.min(dt, 0.05)
    mat.uniforms.uScale.value = view.height * gl.getPixelRatio() * 0.5
  })
  return <points geometry={geo} material={mat} frustumCulled={false} />
}

/** Cars as light: along each road, white headlights coming one way and red
 *  tail lights going the other, bunched like real traffic. */
export function trafficStreams(roads: { a: [number, number, number]; b: [number, number, number]; cars?: number; lanes?: number }[], seed = 9): LightPoint[] {
  const r = seeded(seed)
  const out: LightPoint[] = []
  for (const road of roads) {
    const [ax, ay, az] = road.a
    const [bx, by, bz] = road.b
    const len = Math.hypot(bx - ax, bz - az)
    const ux = (bx - ax) / len
    const uz = (bz - az) / len
    // Right-hand normal, for lanes; Japan drives on the left.
    const nx = -uz
    const nz = ux
    const cars = road.cars ?? Math.round(len / 25)
    const lanes = road.lanes ?? 2
    for (let i = 0; i < cars; i++) {
      const way = r() < 0.5 ? 1 : -1
      const lane = (1 + Math.floor(r() * lanes)) * 3.2 * way
      // Bunch up: cars come in platoons.
      const phase = (Math.floor(r() * 9) + r() * 0.35) / 9
      const speed = (way > 0 ? 1 : 1) * (14 + r() * 8) / len
      const sx = way > 0 ? ax : bx
      const sz = way > 0 ? az : bz
      const sy = way > 0 ? ay : by
      const dir: [number, number, number] = [(bx - ax) * way, (by - ay) * way, (bz - az) * way]
      // Seen from the left side of the car in front: tail lights going away
      // from a viewer at `a`, headlights coming toward it.
      const color = way > 0 ? (r() < 0.85 ? '#ff2a1a' : '#ff8a2a') : r() < 0.7 ? '#fff4e0' : '#cfe2ff'
      for (const side of [-0.75, 0.75])
        out.push({ p: [sx - nx * lane + nx * side, sy + 0.8, sz - nz * lane + nz * side], color, dir, speed, phase })
    }
  }
  return out
}

/** Red aviation lights on the taller rooftops, blinking out of step. */
export function beacons(spots: { x: number; z: number; h: number }[], seed = 3): LightPoint[] {
  const r = seeded(seed)
  return spots.flatMap((s) => {
    const ph = r()
    return [-1, 1].map((k) => ({ p: [s.x + k * 4, s.h + 1.5, s.z] as [number, number, number], color: '#ff2a1a', blink: true, phase: ph }))
  })
}

// ---------------------------------------------------------------------------

/** A steel lattice: X bracing between horizontal ties, on a clear ground. */
function latticeTexture(color: string, rows = 8) {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64 * rows
  const g = c.getContext('2d')!
  g.strokeStyle = color
  g.lineCap = 'round'
  for (let i = 0; i < rows; i++) {
    const y = i * 64
    g.lineWidth = 5
    g.beginPath()
    g.moveTo(0, y + 2)
    g.lineTo(64, y + 2)
    g.stroke()
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(2, y)
    g.lineTo(62, y + 64)
    g.moveTo(62, y)
    g.lineTo(2, y + 64)
    g.stroke()
  }
  // Edge members (the tower's corners).
  g.lineWidth = 7
  g.beginPath()
  g.moveTo(2, 0)
  g.lineTo(2, c.height)
  g.moveTo(62, 0)
  g.lineTo(62, c.height)
  g.stroke()
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

function glowMaterial(color: string, boost: number, map?: THREE.Texture) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(boost), map: map ?? null, transparent: !!map, alphaTest: map ? 0.25 : 0, side: map ? THREE.DoubleSide : THREE.FrontSide, fog: false, toneMapped: false })
  return m
}

/** A four-sided tapering lattice section from y0 to y1. */
function Section({ y0, y1, r0, r1, mat, sides = 4 }: { y0: number; y1: number; r0: number; r1: number; mat: THREE.Material; sides?: number }) {
  return (
    <mesh position={[0, (y0 + y1) / 2, 0]} rotation={[0, Math.PI / sides, 0]} material={mat}>
      <cylinderGeometry args={[r1, r0, y1 - y0, sides, 1, true]} />
    </mesh>
  )
}

/** Tokyo Tower (333 m), in its orange Landmark Light: the splayed legs
 *  and arches, the two-storey Main Deck at 150 m, the Top Deck at 250 m
 *  and the antenna. `scale` 1 = life size. */
export function TokyoTowerLit({ position, scale = 1, light = true }: { position: [number, number, number]; scale?: number; light?: boolean }) {
  const m = useMemo(() => {
    const lat = latticeTexture('#ffffff', 6)
    const lat2 = lat.clone()
    lat2.repeat.set(1, 1.5)
    lat2.needsUpdate = true
    return {
      lat,
      lat2,
      legs: glowMaterial('#ff6a1f', 2.2, lat),
      upper: glowMaterial('#ff7a2a', 2.2, lat2),
      core: glowMaterial('#ff5a14', 0.55),
      deck: glowMaterial('#fff1cf', 2.6),
      deckDark: new THREE.MeshBasicMaterial({ color: '#2a1a14', fog: false }),
      red: glowMaterial('#ff2a1a', 3),
      white: glowMaterial('#ffffff', 3),
    }
  }, [])
  useEffect(
    () => () => {
      Object.values(m).forEach((v) => (v as { dispose?: () => void }).dispose?.())
    },
    [m],
  )
  return (
    <group position={position} scale={scale}>
      {/* Four legs, spread wide at the foot, meeting as one body. */}
      {[0, 1, 2, 3].map((k) => {
        const a = (k * Math.PI) / 2 + Math.PI / 4
        return (
          <mesh key={k} position={[Math.cos(a) * 34, 34, Math.sin(a) * 34]} rotation={[Math.sin(a) * -0.42, 0, Math.cos(a) * 0.42]} material={m.legs}>
            <boxGeometry args={[9, 76, 9]} />
          </mesh>
        )
      })}
      <Section y0={60} y1={145} r0={36} r1={18} mat={m.legs} />
      <Section y0={60} y1={145} r0={33} r1={16} mat={m.core} />
      {/* Main Deck: two lit storeys of windows. */}
      <mesh position={[0, 146, 0]} rotation={[0, Math.PI / 4, 0]} material={m.deck}>
        <cylinderGeometry args={[19, 19, 4, 4]} />
      </mesh>
      <mesh position={[0, 150, 0]} rotation={[0, Math.PI / 4, 0]} material={m.deckDark}>
        <cylinderGeometry args={[19.5, 19.5, 1.2, 4]} />
      </mesh>
      <mesh position={[0, 153, 0]} rotation={[0, Math.PI / 4, 0]} material={m.deck}>
        <cylinderGeometry args={[18, 18, 4, 4]} />
      </mesh>
      <Section y0={155} y1={248} r0={15} r1={6.5} mat={m.upper} />
      <Section y0={155} y1={248} r0={13} r1={5.5} mat={m.core} />
      <mesh position={[0, 250, 0]} rotation={[0, Math.PI / 4, 0]} material={m.deck}>
        <cylinderGeometry args={[7.5, 7.5, 4, 4]} />
      </mesh>
      <Section y0={252} y1={300} r0={4.5} r1={2.2} mat={m.upper} />
      <mesh position={[0, 316, 0]} material={m.white}>
        <cylinderGeometry args={[0.6, 1.6, 32, 6]} />
      </mesh>
      <mesh position={[0, 333, 0]} material={m.red}>
        <sphereGeometry args={[1.6, 8, 6]} />
      </mesh>
      {light && <pointLight position={[0, 90, 0]} color="#ff7a3a" intensity={4} distance={700} decay={1} />}
    </group>
  )
}

/** Tokyo Skytree (634 m), lit in its pale blue "Iki" light: the tapering
 *  lattice, the Tembo Deck at 350 m, the Galleria at 450 m, the mast. */
export function Skytree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const m = useMemo(() => {
    const lat = latticeTexture('#ffffff', 10)
    lat.repeat.set(3, 1)
    return {
      lat,
      body: glowMaterial('#9fd0ff', 1.8, lat),
      core: glowMaterial('#2a4a8a', 0.6),
      deck: glowMaterial('#e8f4ff', 2.6),
      ring: glowMaterial('#6ab0ff', 2.4),
      red: glowMaterial('#ff2a1a', 3),
    }
  }, [])
  useEffect(
    () => () => {
      Object.values(m).forEach((v) => (v as { dispose?: () => void }).dispose?.())
    },
    [m],
  )
  return (
    <group position={position} scale={scale}>
      <Section y0={0} y1={345} r0={34} r1={13} mat={m.body} sides={9} />
      <Section y0={0} y1={345} r0={30} r1={11} mat={m.core} sides={9} />
      <mesh position={[0, 352, 0]} material={m.deck}>
        <cylinderGeometry args={[21, 18, 14, 18]} />
      </mesh>
      <mesh position={[0, 362, 0]} material={m.ring}>
        <torusGeometry args={[19, 0.8, 6, 32]} />
      </mesh>
      <Section y0={360} y1={445} r0={12} r1={9} mat={m.body} sides={9} />
      <mesh position={[0, 450, 0]} material={m.deck}>
        <cylinderGeometry args={[13, 12, 9, 18]} />
      </mesh>
      <Section y0={455} y1={634} r0={6} r1={1.2} mat={m.body} sides={6} />
      {[500, 560, 634].map((y) => (
        <mesh key={y} position={[0, y, 0]} material={m.red}>
          <sphereGeometry args={[2.2, 8, 6]} />
        </mesh>
      ))}
    </group>
  )
}

/** The Odaiba Ferris wheel (115 m), its spokes lit in slow rainbow rings. */
export function FerrisWheel({ position, scale = 1, rotation = 0 }: { position: [number, number, number]; scale?: number; rotation?: number }) {
  const { rim, spokes, mats } = useMemo(() => {
    const rim = new THREE.TorusGeometry(50, 1.1, 6, 64)
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2
      pts.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a) * 50, Math.sin(a) * 50, 0))
    }
    const spokes = new THREE.BufferGeometry().setFromPoints(pts)
    const mats = {
      rim: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff4fa0').multiplyScalar(2.2), fog: false, toneMapped: false }),
      spoke: new THREE.LineBasicMaterial({ color: new THREE.Color('#7affd8').multiplyScalar(1.6), fog: false, toneMapped: false }),
      leg: new THREE.MeshBasicMaterial({ color: '#3a3f55', fog: false }),
    }
    return { rim, spokes, mats }
  }, [])
  useEffect(
    () => () => {
      rim.dispose()
      spokes.dispose()
      Object.values(mats).forEach((v) => v.dispose())
    },
    [rim, spokes, mats],
  )
  useFrame(({ clock }) => {
    // The light show: the rim walks slowly through the rainbow.
    const h = (clock.elapsedTime * 0.05) % 1
    mats.rim.color.setHSL(h, 1, 0.55).multiplyScalar(2.2)
    mats.spoke.color.setHSL((h + 0.5) % 1, 1, 0.6).multiplyScalar(1.6)
  })
  return (
    <group position={position} scale={scale} rotation={[0, rotation, 0]}>
      <group position={[0, 63, 0]}>
        <mesh geometry={rim} material={mats.rim} />
        <lineSegments geometry={spokes} material={mats.spoke} />
      </group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 14, 31, 0]} rotation={[0, 0, s * 0.42]} material={mats.leg}>
          <boxGeometry args={[2.5, 68, 2.5]} />
        </mesh>
      ))}
    </group>
  )
}

/** Clouds below the plane, lit warm from the city underneath. */
export function cloudTexture(seed = 2) {
  const r = seeded(seed)
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  for (let i = 0; i < 26; i++) {
    const x = 50 + r() * 156
    const y = 80 + r() * 96
    const rad = 26 + r() * 50
    const grd = g.createRadialGradient(x, y, 0, x, y, rad)
    grd.addColorStop(0, 'rgba(255,255,255,0.32)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 256, 256)
  }
  return new THREE.CanvasTexture(c)
}

/** Stars and a low moon on the sky dome. */
export function Stars({ radius = 9000, count = 1800, seed = 11 }: { radius?: number; count?: number; seed?: number }) {
  const pts = useMemo(() => {
    const r = seeded(seed)
    const out: LightPoint[] = []
    while (out.length < count) {
      const a = r() * Math.PI * 2
      const y = 0.08 + r() ** 0.7 * 0.92
      const k = Math.sqrt(1 - y * y)
      const b = r()
      out.push({ p: [Math.cos(a) * k * radius, y * radius, Math.sin(a) * k * radius], color: b > 0.92 ? '#cfe0ff' : b > 0.84 ? '#ffe6c8' : '#9aa6c8', blink: false })
    }
    return out
  }, [radius, count, seed])
  return <GlowPoints points={pts} size={radius * 0.0028} intensity={0.9} />
}

export function Moon({ position, size = 260 }: { position: [number, number, number]; size?: number }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    const halo = g.createRadialGradient(128, 128, 20, 128, 128, 128)
    halo.addColorStop(0, 'rgba(255,244,220,0.5)')
    halo.addColorStop(0.3, 'rgba(255,240,210,0.12)')
    halo.addColorStop(1, 'rgba(255,240,210,0)')
    g.fillStyle = halo
    g.fillRect(0, 0, 256, 256)
    const disc = g.createRadialGradient(120, 122, 4, 128, 128, 30)
    disc.addColorStop(0, '#fffaf0')
    disc.addColorStop(1, '#efe4cc')
    g.fillStyle = disc
    g.beginPath()
    g.arc(128, 128, 28, 0, Math.PI * 2)
    g.fill()
    // Maria.
    g.fillStyle = 'rgba(170,160,150,0.35)'
    for (const [x, y, rr] of [
      [118, 120, 8],
      [134, 132, 6],
      [128, 114, 5],
      [138, 120, 4],
    ])
      g.beginPath(), g.arc(x, y, rr, 0, Math.PI * 2), g.fill()
    return new THREE.CanvasTexture(c)
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <sprite position={position} scale={[size, size, 1]}>
      <spriteMaterial map={tex} transparent depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} />
    </sprite>
  )
}
