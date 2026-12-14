import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { presetFor, type Avatar } from '../../game/avatar'
import { Person3D } from '../../game/people3d/Person3D'
import { CityLights, TokyoTower, seeded } from './city'
import { damp, type Cue } from './cue'

// Prologue A, "Window seat": the last minutes of a night flight into
// Haneda, seen from your window seat. Nodoka (c005, the Japan Foundation
// coordinator who has Tuesday lunch at Tonchan) is in the seat beside you.
// Tokyo's lights slide by below, and as the conversation ends the plane
// banks over the bay and Tokyo Tower comes into the window.
//
// Cabin space: floor y = 0, the plane flies toward -z, your seat is the
// left window seat at the origin, the wall with the windows at x = WALL.

const WALL = -0.62
const EYE = new THREE.Vector3(-0.38, 1.1, 0.06)
/** Window centers along the wall (z), one per row. */
const ROW = 0.95
const WIN_Z = Array.from({ length: 18 }, (_, k) => EYE.z - 0.07 - (k - 3) * ROW)
const WIN_W = 0.27
const WIN_H = 0.37
const WIN_Y = 1.14

/** The city repeats every TILE metres along the flight path; the bay
 *  (dark water with ships) lies beyond SHORE, out past the left wing. */
const TILE = 6000
const SHORE = -6500

const NODOKA: Avatar = {
  ...presetFor('woman'),
  build: 'slim',
  height: 'average',
  skin: '#f2cdb4',
  eyes: 'round',
  hair: 'bob',
  hairColor: '#2a1d1a',
  outfit: 'shirt',
  top: '#efe9df',
  bottom: '#2c3550',
  accent: '#7a5c48',
  glasses: 'none',
  hat: 'none',
  backpack: false,
  name: 'Nodoka',
  kana: 'のどか',
}
const OTHERS: Avatar[] = [
  { ...presetFor('man'), hair: 'side', hairColor: '#1d1a1a', top: '#3b4a6b', outfit: 'jacket', name: '', kana: '' },
  { ...presetFor('woman'), hair: 'ponytail', hairColor: '#4a3020', top: '#b85c6a', outfit: 'hoodie', name: '', kana: '' },
]

/** The window wall: a panel with the window holes cut out of it. */
function wallTexture() {
  const W = 16
  const H = 1.9
  const pxm = 128
  const c = document.createElement('canvas')
  c.width = W * pxm
  c.height = Math.round(H * pxm)
  const g = c.getContext('2d')!
  const grd = g.createLinearGradient(0, 0, 0, c.height)
  grd.addColorStop(0, '#d9d6e2')
  grd.addColorStop(0.55, '#c9c5d4')
  grd.addColorStop(1, '#9d98ad')
  g.fillStyle = grd
  g.fillRect(0, 0, c.width, c.height)
  // Panel seams.
  g.strokeStyle = 'rgba(80,76,100,0.25)'
  g.lineWidth = 2
  for (let i = 0; i < W / ROW + 2; i++) {
    const u = (3 - (WIN_Z[0] + ROW / 2 - i * ROW)) * pxm
    g.beginPath()
    g.moveTo(u, 0)
    g.lineTo(u, c.height)
    g.stroke()
  }
  const top = (y: number) => (H - (y - 0.25)) * pxm
  for (const z of WIN_Z) {
    const cx = (3 - z) * pxm
    const cy = top(WIN_Y)
    const rr = (w: number, h: number, r: number) => {
      g.beginPath()
      g.roundRect(cx - (w * pxm) / 2, cy - (h * pxm) / 2, w * pxm, h * pxm, r * pxm)
    }
    // The bezel around each window, then the hole.
    g.fillStyle = '#c4c1cf'
    rr(WIN_W + 0.1, WIN_H + 0.12, 0.12)
    g.fill()
    g.strokeStyle = 'rgba(60,56,80,0.35)'
    g.lineWidth = 3
    rr(WIN_W + 0.03, WIN_H + 0.04, 0.11)
    g.stroke()
    g.globalCompositeOperation = 'destination-out'
    rr(WIN_W, WIN_H, 0.1)
    g.fill()
    g.globalCompositeOperation = 'source-over'
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function Seat({ x, z, cover = true }: { x: number; z: number; cover?: boolean }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.42, -0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.48, 0.12, 0.5]} />
        <meshStandardMaterial color="#2d3352" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.85, 0.24]} rotation={[-0.12, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.48, 0.86, 0.12]} />
        <meshStandardMaterial color="#2d3352" roughness={0.9} />
      </mesh>
      {cover && (
        <mesh position={[0, 1.18, 0.205]} rotation={[-0.12, 0, 0]}>
          <boxGeometry args={[0.36, 0.2, 0.13]} />
          <meshStandardMaterial color="#e9e6dd" roughness={1} />
        </mesh>
      )}
      {/* The screen on the back of the seat. */}
      <mesh position={[0, 0.98, 0.31]} rotation={[-0.12, Math.PI, 0]}>
        <planeGeometry args={[0.24, 0.15]} />
        <meshBasicMaterial color="#20304e" />
      </mesh>
    </group>
  )
}

export function PlaneScene({ cue }: { cue: React.RefObject<Cue> }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const outside = useRef<THREE.Group>(null)
  const tower = useRef<THREE.Group>(null)
  const mate = useRef<THREE.Group>(null)
  const look = useRef(new THREE.Vector3(-1, -0.3, -0.25).add(EYE))
  const st = useRef({ alt: 1150, z: 0, bank: 0, end: 0, towerZ: -900 })
  const wall = useMemo(() => wallTexture(), [])
  useEffect(() => () => wall.dispose(), [wall])
  const sky = useMemo(() => {
    // Deep blue overhead, the city's orange glow along the horizon.
    const c = document.createElement('canvas')
    c.width = 4
    c.height = 256
    const g = c.getContext('2d')!
    const grd = g.createLinearGradient(0, 0, 0, 256)
    grd.addColorStop(0, '#03051a')
    grd.addColorStop(0.44, '#141c4a')
    grd.addColorStop(0.5, '#6a3f5e')
    grd.addColorStop(0.53, '#2a1a2a')
    grd.addColorStop(1, '#020208')
    g.fillStyle = grd
    g.fillRect(0, 0, 4, 256)
    const map = new THREE.CanvasTexture(c)
    map.colorSpace = THREE.SRGBColorSpace
    return new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false })
  }, [])
  // Ships in the bay.
  const ships = useMemo(() => {
    const r = seeded(4)
    return Array.from({ length: 14 }, () => [SHORE - 400 - r() * 4000, 0, (r() - 0.5) * TILE] as [number, number, number])
  }, [])

  useEffect(() => {
    camera.fov = 58
    camera.near = 0.05
    camera.far = 20000
    camera.updateProjectionMatrix()
  }, [camera])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const c = cue.current
    c.t += dt
    const s = st.current
    // Descending toward the bay; when the talk ends, the plane banks left
    // over the water and Tokyo Tower slides into the window.
    if (c.ending) s.end += dt
    s.alt = Math.max(c.ending ? 380 : 620, s.alt - dt * (c.ending ? 22 : 4.5))
    s.z += dt * 75
    s.bank = damp(s.bank, c.ending ? -0.2 : -0.07, 0.6, dt)
    if (outside.current) {
      outside.current.position.set(0, -s.alt, s.z % TILE)
      outside.current.rotation.z = s.bank
    }
    if (tower.current) {
      tower.current.visible = c.ending
      if (c.ending) tower.current.position.set(-1150, -s.alt + Math.tan(-s.bank) * 1150, -620 + s.end * 28)
    }
    // Where you look: out of the window, or at Nodoka. A little turbulence.
    const out = c.look === 'out' || (c.ending && s.end > 1.5)
    const want = out ? new THREE.Vector3(-1, -0.32 + (c.ending ? -0.08 : 0), -0.3).add(EYE) : new THREE.Vector3(0.3, 0.98, 0.02)
    look.current.lerp(want, 1 - Math.exp(-2.2 * dt))
    const bump = Math.sin(c.t * 7.3) * 0.0016 + Math.sin(c.t * 2.1) * 0.003
    camera.position.set(EYE.x, EYE.y + bump, EYE.z)
    camera.lookAt(look.current)
    camera.rotateZ(s.bank * 0.35)
    // Nodoka turns to you while she talks.
    if (mate.current) mate.current.rotation.y = damp(mate.current.rotation.y, c.look === 'them' && !(c.ending && s.end > 1.5) ? Math.PI + 1.15 : Math.PI + 0.35, 2.5, dt)
  })

  return (
    <>
      <fog attach="fog" args={['#0b1030', 30, 9000]} />
      <ambientLight color="#3a3560" intensity={0.8} />
      <hemisphereLight args={['#6f78b8', '#2a1f30', 0.35]} />
      {/* Nodoka's reading light, and the cool light from the windows. */}
      <spotLight position={[0.3, 2.05, 0.1]} angle={0.6} penumbra={0.7} intensity={14} distance={3.2} decay={1.4} color="#ffcf8a" castShadow target-position={[0.3, 0.6, 0.05]} />
      <pointLight position={[-0.5, 1.2, 0]} color="#8fa6ff" intensity={0.22} distance={2} />

      {/* The cabin: floor, ceiling and right side as one curved shell, the
          window wall, overhead bins and a ceiling light strip. */}
      <mesh position={[0.95, 2.45, -5]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, 18]} />
        <meshStandardMaterial color="#b9b4c8" roughness={0.95} />
      </mesh>
      <mesh position={[2.55, 1.2, -5]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[18, 2.5]} />
        <meshStandardMaterial color="#a9a4b8" roughness={0.95} />
      </mesh>
      <mesh position={[WALL + 0.12, 2.25, -5]} rotation={[0, Math.PI / 2, -0.6]}>
        <planeGeometry args={[18, 0.5]} />
        <meshStandardMaterial color="#c9c5d4" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0.6, 0.002, -5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.6, 18]} />
        <meshStandardMaterial color="#3a3550" roughness={1} />
      </mesh>
      <mesh position={[WALL, 1.2, -5]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[16, 1.9]} />
        <meshStandardMaterial map={wall} transparent alphaTest={0.5} side={THREE.DoubleSide} roughness={0.9} />
      </mesh>
      <mesh position={[-0.3, 2.02, -5]}>
        <boxGeometry args={[0.7, 0.34, 18]} />
        <meshStandardMaterial color="#e6e3ec" roughness={0.8} />
      </mesh>
      <mesh position={[0.62, 2.42, -5]}>
        <boxGeometry args={[0.06, 0.02, 18]} />
        <meshBasicMaterial color="#9fb4ff" />
      </mesh>
      {/* Rows of seats ahead (and yours and Nodoka's), and across the aisle. */}
      {Array.from({ length: 9 }, (_, i) => (
        <group key={i}>
          <Seat x={-0.3} z={-i * ROW} />
          <Seat x={0.3} z={-i * ROW} />
          <Seat x={1.3} z={-i * ROW} />
          <Seat x={1.82} z={-i * ROW} />
        </group>
      ))}
      {/* Your tray table, a paper cup on it. */}
      <mesh position={[-0.3, 0.74, -0.52]} castShadow>
        <boxGeometry args={[0.42, 0.02, 0.3]} />
        <meshStandardMaterial color="#9a96a8" />
      </mesh>
      <mesh position={[-0.2, 0.79, -0.5]}>
        <cylinderGeometry args={[0.035, 0.028, 0.09, 12]} />
        <meshStandardMaterial color="#f4f1ea" />
      </mesh>

      <Suspense fallback={null}>
        <group ref={mate} position={[0.3, 0.02, 0.06]} rotation={[0, Math.PI + 0.3, 0]} scale={0.82}>
          <Person3D avatar={NODOKA} sit castShadow drive={() => ({ talking: cue.current.talking, expression: cue.current.expression })} />
        </group>
        <group position={[1.3, 0.02, -ROW + 0.06]} rotation={[0, Math.PI, 0]} scale={0.82}>
          <Person3D avatar={OTHERS[0]} sit castShadow={false} />
        </group>
        <group position={[1.82, 0.02, -2 * ROW + 0.06]} rotation={[0, Math.PI, 0]} scale={0.82}>
          <Person3D avatar={OTHERS[1]} sit castShadow={false} />
        </group>
      </Suspense>

      {/* Outside: the night sky, the city's lights and the bay below. */}
      <mesh material={sky}>
        <sphereGeometry args={[15000, 24, 12]} />
      </mesh>
      <group ref={outside}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -3, 0]}>
          <planeGeometry args={[30000, 30000]} />
          <meshBasicMaterial color="#04050d" fog={false} />
        </mesh>
        <CityLights x0={SHORE} x1={2500} tile={TILE} count={90000} dot={18} />
        {ships.map((p, i) => (
          <mesh key={i} position={p}>
            <sphereGeometry args={[6, 6, 4]} />
            <meshBasicMaterial color={i % 3 ? '#ffd27a' : '#ff6464'} fog={false} />
          </mesh>
        ))}
      </group>
      <group ref={tower} visible={false}>
        <TokyoTower position={[0, 0, 0]} />
      </group>
    </>
  )
}
