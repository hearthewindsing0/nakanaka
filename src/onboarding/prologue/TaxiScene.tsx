import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { presetFor, type Avatar } from '../../game/avatar'
import { Person3D } from '../../game/people3d/Person3D'
import { Blocks, Lamps, RainbowBridge, TokyoTower, blocksAlong } from './city'
import { damp, type Cue } from './cue'

// Prologue D, "Midnight taxi": the back seat of a Tokyo cab from Haneda
// to Roppongi, late at night. Mr Ishida, 64, drives and practises the
// English he learned from 80s movies. The cab crosses the Rainbow Bridge
// with Tokyo Tower ahead, and pulls up as the conversation ends.
//
// The road runs along -z at y = 0 the whole way (on the bridge too: the
// water is 50 m below); the cab and the camera move along it.

const SPEED = 24
const BRIDGE = { z: -1000, half: 240 }
const END_Z = -3400
/** Japan drives on the left: our lane, left of the median at x = 0. */
const LANE = -3.5

const ISHIDA: Avatar = {
  ...presetFor('man'),
  build: 'average',
  skin: '#e6bf9e',
  eyes: 'smile',
  hair: 'short',
  hairColor: '#b9b6b0',
  outfit: 'jacket',
  top: '#26324f',
  bottom: '#1f2533',
  accent: '#26324f',
  glasses: 'square',
  hat: 'none',
  backpack: false,
  name: 'Ishida',
  kana: 'いしだ',
}

/** A sky that's deep blue overhead and glows over the city at the horizon. */
function skyTexture() {
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 256
  const g = c.getContext('2d')!
  const grd = g.createLinearGradient(0, 0, 0, 256)
  grd.addColorStop(0, '#05071a')
  grd.addColorStop(0.42, '#141a44')
  grd.addColorStop(0.5, '#4a2f5e')
  grd.addColorStop(0.56, '#1a1630')
  grd.addColorStop(1, '#05060c')
  g.fillStyle = grd
  g.fillRect(0, 0, 4, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** The fare on the meter: ¥500 for the first km, ¥100 every 232 m, 20%
 *  more at night. The ride is shortened, so each metre counts as seven. */
const fareAt = (m: number) => {
  const d = m * 7
  return Math.round((500 + Math.max(0, Math.ceil((d - 1000) / 232)) * 100) * 1.2 / 10) * 10
}

function useMeter() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 96
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    let last = -1
    const draw = (yen: number) => {
      if (yen === last) return
      last = yen
      const g = c.getContext('2d')!
      g.fillStyle = '#0b0b10'
      g.fillRect(0, 0, 256, 96)
      g.fillStyle = '#ff4d4d'
      g.font = 'bold 22px "M PLUS 1", sans-serif'
      g.fillText('賃走  深夜', 12, 30)
      g.fillStyle = '#ff6a5a'
      g.font = 'bold 50px "M PLUS 1", monospace'
      g.textAlign = 'right'
      g.fillText(`¥${yen.toLocaleString('en-US')}`, 244, 82)
      g.textAlign = 'left'
      t.needsUpdate = true
    }
    return { t, draw }
  }, [])
}

function useCard() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 192
    c.height = 120
    const g = c.getContext('2d')!
    g.fillStyle = '#f4f1e8'
    g.fillRect(0, 0, 192, 120)
    g.fillStyle = '#1f2b4d'
    g.fillRect(0, 0, 192, 26)
    g.fillStyle = '#fff'
    g.font = 'bold 15px "M PLUS 1", sans-serif'
    g.fillText('乗務員証', 10, 18)
    g.fillStyle = '#c9b49a'
    g.fillRect(10, 36, 50, 64)
    g.fillStyle = '#222'
    g.font = 'bold 30px "M PLUS 1", sans-serif'
    g.fillText('石田', 72, 70)
    g.font = '15px "M PLUS 1", sans-serif'
    g.fillText('ISHIDA', 74, 96)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
}

const Box = ({ s, p, c, r }: { s: [number, number, number]; p: [number, number, number]; c: string; r?: [number, number, number] }) => (
  <mesh position={p} rotation={r}>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={0.8} />
  </mesh>
)

/** The inside of the cab, around you in the back left seat. Front is -z. */
function Cab({ cue, meter }: { cue: React.RefObject<Cue>; meter: THREE.Texture }) {
  const card = useCard()
  const driver = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (driver.current) driver.current.rotation.y = damp(driver.current.rotation.y, cue.current.talking ? Math.PI + 0.42 : Math.PI, 2.2, Math.min(dt, 0.05))
  })
  const dark = '#18191f'
  return (
    <group>
      {/* Floor, roof, the doors below the windows, the pillars. */}
      <Box s={[1.6, 0.05, 3.2]} p={[0, 0.25, -0.3]} c="#1a1b20" />
      <Box s={[1.6, 0.05, 2.6]} p={[0, 1.6, -0.1]} c="#5e5a52" />
      <Box s={[0.06, 0.62, 2.6]} p={[-0.78, 0.62, -0.1]} c="#2b2d33" />
      <Box s={[0.06, 0.62, 2.6]} p={[0.78, 0.62, -0.1]} c="#2b2d33" />
      <Box s={[0.08, 0.72, 0.1]} p={[-0.74, 1.26, -1.25]} r={[-0.5, 0, 0]} c={dark} />
      <Box s={[0.08, 0.72, 0.1]} p={[0.74, 1.26, -1.25]} r={[-0.5, 0, 0]} c={dark} />
      <Box s={[0.08, 0.68, 0.12]} p={[-0.77, 1.26, -0.15]} c={dark} />
      <Box s={[0.08, 0.68, 0.12]} p={[0.77, 1.26, -0.15]} c={dark} />
      <Box s={[0.08, 0.68, 0.14]} p={[-0.77, 1.26, 0.85]} c={dark} />
      <Box s={[0.08, 0.68, 0.14]} p={[0.77, 1.26, 0.85]} c={dark} />
      {/* The dashboard, with the meter and the driver's card. */}
      <Box s={[1.56, 0.22, 0.5]} p={[0, 0.88, -1.5]} c="#2a2c31" />
      <mesh position={[-0.12, 1.05, -1.3]} rotation={[-0.25, 0, 0]}>
        <planeGeometry args={[0.22, 0.083]} />
        <meshBasicMaterial map={meter} toneMapped={false} />
      </mesh>
      <mesh position={[-0.42, 1.04, -1.3]} rotation={[-0.3, 0.15, 0]}>
        <planeGeometry args={[0.13, 0.081]} />
        <meshBasicMaterial map={card} />
      </mesh>
      {/* The steering wheel (right-hand drive) and the mirror. */}
      <mesh position={[0.38, 1.0, -1.1]} rotation={[-1.1, 0, 0]}>
        <torusGeometry args={[0.17, 0.018, 8, 24]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      <Box s={[0.22, 0.06, 0.02]} p={[0, 1.42, -1.22]} c="#222" />
      {/* Front seats with their white lace covers, and the clear partition. */}
      {[-0.38, 0.38].map((x) => (
        <group key={x} position={[x, 0, -0.62]}>
          <Box s={[0.46, 0.5, 0.08]} p={[0, 0.72, 0]} r={[0.12, 0, 0]} c="#3a3f4c" />
          <Box s={[0.42, 0.22, 0.09]} p={[0, 0.86, 0.01]} r={[0.12, 0, 0]} c="#cfccc2" />
          <Box s={[0.2, 0.12, 0.08]} p={[0, 1.08, 0.02]} r={[0.12, 0, 0]} c="#cfccc2" />
          <Box s={[0.02, 0.1, 0.02]} p={[0, 1.0, 0.02]} c="#222" />
        </group>
      ))}
      <mesh position={[0, 1.3, -0.5]}>
        <planeGeometry args={[1.5, 0.5]} />
        <meshStandardMaterial color="#fff" transparent opacity={0.05} depthWrite={false} />
      </mesh>
      {/* The back seat you're on. */}
      <Box s={[1.4, 0.14, 0.55]} p={[0, 0.5, 0.35]} c="#3a3f4c" />
      <Suspense fallback={null}>
        <group ref={driver} position={[0.38, 0.3, -0.8]} rotation={[0, Math.PI, 0]} scale={0.8}>
          <Person3D avatar={ISHIDA} sit castShadow={false} drive={() => ({ talking: cue.current.talking, expression: cue.current.expression })} />
        </group>
      </Suspense>
      <pointLight position={[0, 1.4, -0.2]} color="#ffcf9a" intensity={0.7} distance={2.6} />
    </group>
  )
}

/** Other cars: tail lights ahead of us going our way, headlights coming
 *  the other way across the median. */
function Traffic({ cab }: { cab: React.RefObject<{ z: number; v: number }> }) {
  const cars = useMemo(
    () => [
      ...[60, 140, 230, 330, 470].map((d, i) => ({ x: i % 2 ? -1.75 - 3.5 : -1.75, d, v: SPEED * (0.86 + (i % 3) * 0.05), same: true })),
      ...[80, 260, 420, 600, 760, 900].map((d, i) => ({ x: i % 2 ? 1.75 : 1.75 + 3.5, d, v: -SPEED * 1.1, same: false })),
    ],
    [],
  )
  const refs = useRef<(THREE.Group | null)[]>([])
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const me = cab.current
    cars.forEach((c, i) => {
      // Positions relative to us; oncoming cars loop back far ahead.
      c.d += (c.v - me.v) * dt
      if (!c.same && c.d < -30) c.d += 1000
      if (c.same && c.d < 20) c.d += 500
      const g = refs.current[i]
      if (g) g.position.set(c.x, 0, me.z - c.d)
    })
  })
  return (
    <>
      {cars.map((c, i) => (
        <group key={i} ref={(g) => void (refs.current[i] = g)} rotation={[0, c.same ? 0 : Math.PI, 0]}>
          <mesh position={[0, 0.75, 0]}>
            <boxGeometry args={[1.75, 1.3, 4.3]} />
            <meshStandardMaterial color={['#e8e8ea', '#22242a', '#9aa0aa', '#3a3f6a'][i % 4]} roughness={0.5} />
          </mesh>
          {[-0.62, 0.62].map((x) => (
            <mesh key={x} position={[x, 0.75, 2.16]}>
              <planeGeometry args={[0.32, 0.16]} />
              <meshBasicMaterial color="#ff2a2a" toneMapped={false} />
            </mesh>
          ))}
          {[-0.62, 0.62].map((x) => (
            <mesh key={'h' + x} position={[x, 0.7, -2.16]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[0.34, 0.14]} />
              <meshBasicMaterial color="#fff6dc" toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  )
}

export function TaxiScene({ cue }: { cue: React.RefObject<Cue> }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const cab = useRef<THREE.Group>(null)
  const st = useRef({ z: 0, v: SPEED })
  const look = useRef(new THREE.Vector3(0, 0.95, -10))
  const meter = useMeter()
  const sky = useMemo(() => skyTexture(), [])
  useEffect(() => () => sky.dispose(), [sky])
  const before = useMemo(() => blocksAlong(3, -40, BRIDGE.z + BRIDGE.half * 1.7, 22, 220, 8, 45), [])
  const city = useMemo(() => blocksAlong(5, BRIDGE.z - BRIDGE.half * 1.7, END_Z - 600, 16, 260, 25, 170), [])
  const dashes = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 4), new THREE.MeshBasicMaterial({ color: '#d9d4c4' }), 2 * 260)
    const o = new THREE.Object3D()
    let i = 0
    for (let z = 0; z > END_Z - 400 && i < 520; z -= 14)
      for (const x of [-1.75, 1.75]) {
        o.position.set(x, 0.01, z)
        o.rotation.set(-Math.PI / 2, 0, 0)
        o.updateMatrix()
        m.setMatrixAt(i++, o.matrix)
      }
    m.count = i
    m.frustumCulled = false
    return m
  }, [])

  useEffect(() => {
    camera.fov = 58
    camera.near = 0.05
    camera.far = 9000
    camera.updateProjectionMatrix()
  }, [camera])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const c = cue.current
    c.t += dt
    const s = st.current
    // Slows to a stop at the end (or keeps cruising slowly near the end of
    // the road, if the talk runs long).
    const target = c.ending ? 0 : s.z < END_Z + 300 ? 6 : SPEED
    s.v = damp(s.v, target, c.ending ? 0.55 : 0.4, dt)
    s.z -= s.v * dt
    meter.draw(fareAt(-s.z))
    if (cab.current) cab.current.position.set(LANE, Math.sin(c.t * 9) * 0.004 * (s.v / SPEED), s.z)
    // Look ahead at the road, or over at Mr Ishida while he talks.
    const them = c.look === 'them' && !c.ending
    const want = them ? new THREE.Vector3(LANE + 0.38, 1.12, s.z - 0.9) : new THREE.Vector3(LANE + 0.05, 1.0, s.z - 12)
    look.current.lerp(want, 1 - Math.exp(-2.4 * dt))
    camera.position.set(LANE - 0.3, 1.2 + Math.sin(c.t * 9) * 0.004 * (s.v / SPEED), s.z + 0.45)
    camera.lookAt(look.current)
  })

  return (
    <>
      <fog attach="fog" args={['#120f26', 120, 3200]} />
      <ambientLight color="#5560a0" intensity={0.55} />
      <hemisphereLight args={['#6a78c4', '#1a1420', 0.5]} />
      <mesh>
        <sphereGeometry args={[8000, 24, 16]} />
        <meshBasicMaterial map={sky} side={THREE.BackSide} fog={false} />
      </mesh>

      {/* The road: three lanes each way (we're in the left ones), lamps,
          the city on land, the bay under the bridge. */}
      <mesh position={[0, 0, (END_Z - 400) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[16, -END_Z + 600]} />
        <meshStandardMaterial color="#26252c" roughness={0.95} />
      </mesh>
      <primitive object={dashes} />
      <Lamps z0={0} z1={END_Z - 400} x={8.2} y={8} />
      <mesh position={[0, 0.5, (END_Z - 400) / 2]}>
        <boxGeometry args={[0.4, 1, -END_Z + 600]} />
        <meshStandardMaterial color="#8a8a90" />
      </mesh>
      <mesh position={[0, -12, -1600]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9000, 9000]} />
        <meshStandardMaterial color="#0d0d16" roughness={1} />
      </mesh>
      <mesh position={[0, -49, BRIDGE.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9000, BRIDGE.half * 3.6]} />
        <meshStandardMaterial color="#0a1230" roughness={0.3} metalness={0.4} />
      </mesh>
      <group position={[0, -50, 0]}>
        <RainbowBridge z={BRIDGE.z} half={BRIDGE.half} deck={50} width={18} />
      </group>
      <Blocks blocks={before} seed={3} base={-12} />
      <Blocks blocks={city} seed={5} base={-12} />
      <TokyoTower position={[-240, -12, END_Z - 220]} />

      <Traffic cab={st} />
      <group ref={cab}>
        <Cab cue={cue} meter={meter.t} />
      </group>
    </>
  )
}
