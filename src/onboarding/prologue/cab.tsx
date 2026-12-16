import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { presetFor, type Avatar } from '../../game/avatar'
import { Person3D } from '../../game/people3d/Person3D'
import { seeded } from './city'
import { damp, type Cue } from './cue'

// The inside of Mr Ishida's cab for prologue D, seen from the back left
// seat: the black hood with its fender mirrors out front, wipers at rest,
// the dashboard with the navigation screen and the radio, the fare meter
// and his driver card, the IC card reader and stickers on the clear
// partition, white lace on every seat, an omamori charm swinging from the
// mirror, door panels with their switches and chrome handles, and the
// light of each passing street lamp sweeping through the car.
//
// Cab space: floor y ≈ 0.25, front is -z, right-hand drive (driver at +x).

export const ISHIDA: Avatar = {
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

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** White crocheted lace for the seat covers: holes in a flowery grid. */
function lace() {
  const t = canvas(128, 128, (g) => {
    g.fillStyle = '#f3f0e8'
    g.fillRect(0, 0, 128, 128)
    g.fillStyle = 'rgba(120,115,105,0.28)'
    for (let y = 4; y < 128; y += 8)
      for (let x = (y / 8) % 2 ? 8 : 4; x < 128; x += 8) {
        g.beginPath()
        g.arc(x, y, 1.6, 0, Math.PI * 2)
        g.fill()
      }
    g.strokeStyle = 'rgba(180,170,150,0.6)'
    g.lineWidth = 1
    for (let i = 0; i < 128; i += 32) {
      g.beginPath()
      g.arc(i + 16, 16, 10, 0, Math.PI * 2)
      g.stroke()
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(2, 2)
  return t
}

/** The car's grey moquette upholstery. */
function moquette() {
  const t = canvas(64, 64, (g) => {
    g.fillStyle = '#3c3f4a'
    g.fillRect(0, 0, 64, 64)
    const r = seeded(3)
    for (let i = 0; i < 900; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.1)'
      g.fillRect(r() * 64, r() * 64, 1, 1)
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(4, 4)
  return t
}

/** The navigation screen: night map, the route in blue, distance to go. */
function navScreen() {
  return canvas(256, 160, (g) => {
    g.fillStyle = '#0c1424'
    g.fillRect(0, 0, 256, 160)
    g.strokeStyle = '#26344e'
    g.lineWidth = 3
    const r = seeded(9)
    for (let i = 0; i < 18; i++) {
      g.beginPath()
      const x = r() * 256
      g.moveTo(x, 0)
      g.lineTo(x + (r() - 0.5) * 80, 160)
      g.stroke()
      const y = r() * 160
      g.beginPath()
      g.moveTo(0, y)
      g.lineTo(256, y + (r() - 0.5) * 60)
      g.stroke()
    }
    g.fillStyle = '#16325a'
    g.beginPath()
    g.moveTo(0, 110)
    g.bezierCurveTo(60, 100, 90, 140, 140, 160)
    g.lineTo(0, 160)
    g.fill()
    g.strokeStyle = '#3aa0ff'
    g.lineWidth = 7
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(128, 150)
    g.lineTo(128, 96)
    g.quadraticCurveTo(130, 60, 176, 40)
    g.lineTo(220, 22)
    g.stroke()
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.moveTo(128, 120)
    g.lineTo(119, 138)
    g.lineTo(128, 132)
    g.lineTo(137, 138)
    g.closePath()
    g.fill()
    g.fillStyle = 'rgba(0,0,0,0.6)'
    g.fillRect(0, 0, 256, 26)
    g.fillStyle = '#e6f0ff'
    g.font = 'bold 14px sans-serif'
    g.fillText('六本木  7.2km  0:14', 10, 18)
    g.fillStyle = '#7fc8ff'
    g.fillText('首都高 C1', 170, 18)
  })
}

/** The radio's display: AM 954, the time. */
function radio() {
  return canvas(128, 32, (g) => {
    g.fillStyle = '#05130c'
    g.fillRect(0, 0, 128, 32)
    g.fillStyle = '#6dffb0'
    g.font = 'bold 18px monospace'
    g.fillText('AM 954', 8, 23)
    g.font = '12px monospace'
    g.fillText('0:47', 88, 22)
  })
}

/** On the partition: the fare table, 禁煙 and a payment sticker. */
function stickers() {
  return canvas(256, 96, (g) => {
    g.clearRect(0, 0, 256, 96)
    g.fillStyle = 'rgba(250,248,240,0.92)'
    g.fillRect(0, 0, 120, 96)
    g.fillStyle = '#1f2b4d'
    g.font = 'bold 11px sans-serif'
    g.fillText('運賃 FARE', 8, 15)
    g.font = '9px sans-serif'
    g.fillText('初乗 1.052km  ¥500', 8, 32)
    g.fillText('加算 233m    ¥100', 8, 46)
    g.fillText('深夜 22-5時  2割増', 8, 60)
    g.fillText('Late night +20%', 8, 74)
    // No smoking.
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.arc(160, 48, 30, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#d0202a'
    g.lineWidth = 6
    g.stroke()
    g.fillStyle = '#d0202a'
    g.font = 'bold 18px sans-serif'
    g.fillText('禁煙', 142, 55)
    // Pay by IC card.
    g.fillStyle = '#ffffff'
    g.fillRect(200, 18, 52, 60)
    g.fillStyle = '#1aa05a'
    g.font = 'bold 22px sans-serif'
    g.fillText('IC', 212, 50)
    g.font = '9px sans-serif'
    g.fillText('カード OK', 204, 68)
  })
}

/** The omamori: a red brocade charm with a gold knot, 交通安全 (road safety). */
function omamori() {
  return canvas(48, 80, (g) => {
    g.fillStyle = '#b3122a'
    g.fillRect(0, 0, 48, 80)
    g.strokeStyle = '#e9c45a'
    g.lineWidth = 2
    g.strokeRect(3, 3, 42, 74)
    g.fillStyle = '#f2d27a'
    g.font = 'bold 11px serif'
    for (const [i, ch] of [...'交通安全'].entries()) g.fillText(ch, 18, 18 + i * 15)
  })
}

const M = ({ c, r = 0.8, m = 0, map }: { c: string; r?: number; m?: number; map?: THREE.Texture }) => <meshStandardMaterial color={c} roughness={r} metalness={m} map={map} />

/** Everything inside (and the hood) of the cab. */
export function Cab({ cue, meter, card, passing }: { cue: React.RefObject<Cue>; meter: THREE.Texture; card: THREE.Texture; passing: React.RefObject<number> }) {
  const tex = useMemo(() => ({ lace: lace(), moq: moquette(), nav: navScreen(), radio: radio(), stickers: stickers(), omamori: omamori() }), [])
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex])
  const driver = useRef<THREE.Group>(null)
  const charm = useRef<THREE.Group>(null)
  const sweep = useRef<THREE.PointLight>(null)
  const swing = useRef({ a: 0, v: 0 })
  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    if (driver.current) driver.current.rotation.y = damp(driver.current.rotation.y, cue.current.talking ? Math.PI + 0.42 : Math.PI, 2.2, dt)
    // The charm swings with the road: a little pendulum, kicked by bumps.
    const s = swing.current
    s.v += (-s.a * 18 + Math.sin(clock.elapsedTime * 1.3) * 0.6 + Math.sin(clock.elapsedTime * 4.1) * 0.25) * dt
    s.v *= 1 - 0.8 * dt
    s.a += s.v * dt
    if (charm.current) charm.current.rotation.set(s.a * 0.5, 0, s.a)
    // Each street lamp's light runs over the car from front to back.
    const ph = passing.current ?? 0
    if (sweep.current) {
      sweep.current.position.set(0.9, 2.2, 1.6 - ph * 5.5)
      sweep.current.intensity = Math.max(0, Math.sin(ph * Math.PI)) ** 2 * 2.4
    }
  })
  const glass = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#9fb4c8', transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0, depthWrite: false }), [])
  useEffect(() => () => glass.dispose(), [glass])
  return (
    <group>
      {/* Floor, roof lining, the doors below the windows. */}
      <mesh position={[0, 0.25, -0.3]}>
        <boxGeometry args={[1.6, 0.05, 3.2]} />
        <M c="#1a1b20" r={1} />
      </mesh>
      <mesh position={[0, 1.6, -0.1]}>
        <boxGeometry args={[1.6, 0.05, 2.6]} />
        <M c="#6e6a62" r={1} />
      </mesh>
      {/* Grab handles over the doors and the dome light. */}
      {[-0.7, 0.7].map((x) => (
        <mesh key={x} position={[x, 1.5, 0.3]}>
          <boxGeometry args={[0.04, 0.03, 0.2]} />
          <M c="#4a4a52" />
        </mesh>
      ))}
      <mesh position={[0, 1.57, -0.2]}>
        <boxGeometry args={[0.2, 0.02, 0.1]} />
        <meshStandardMaterial color="#d8d4c8" emissive="#ffe8c0" emissiveIntensity={0.08} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.78, 0.62, -0.1]}>
            <boxGeometry args={[0.06, 0.62, 2.6]} />
            <M c="#2b2d33" />
          </mesh>
          {/* Door panel trim: armrest, chrome handle, window switch. */}
          <mesh position={[s * 0.73, 0.78, 0.35]}>
            <boxGeometry args={[0.08, 0.05, 0.5]} />
            <M c="#3a3c44" r={0.6} />
          </mesh>
          <mesh position={[s * 0.745, 0.9, 0.05]}>
            <boxGeometry args={[0.02, 0.025, 0.12]} />
            <M c="#d8dbe2" r={0.2} m={0.9} />
          </mesh>
          <mesh position={[s * 0.735, 0.81, 0.48]}>
            <boxGeometry args={[0.03, 0.012, 0.05]} />
            <M c="#111" r={0.4} />
          </mesh>
          {/* Pillars: windshield, middle, rear. */}
          <mesh position={[s * 0.74, 1.26, -1.25]} rotation={[-0.5, 0, 0]}>
            <boxGeometry args={[0.08, 0.72, 0.1]} />
            <M c="#18191f" />
          </mesh>
          <mesh position={[s * 0.77, 1.26, -0.15]}>
            <boxGeometry args={[0.08, 0.68, 0.12]} />
            <M c="#18191f" />
          </mesh>
          <mesh position={[s * 0.77, 1.26, 0.85]}>
            <boxGeometry args={[0.08, 0.68, 0.16]} />
            <M c="#18191f" />
          </mesh>
          {/* Side windows (glass). */}
          <mesh position={[s * 0.79, 1.24, 0.35]} rotation={[0, Math.PI / 2, 0]} material={glass}>
            <planeGeometry args={[0.95, 0.62]} />
          </mesh>
        </group>
      ))}
      {/* The rear window behind you, and the parcel shelf. */}
      <mesh position={[0, 1.24, 1.02]} rotation={[0.5, 0, 0]} material={glass}>
        <planeGeometry args={[1.5, 0.6]} />
      </mesh>
      <mesh position={[0, 0.98, 0.98]}>
        <boxGeometry args={[1.5, 0.03, 0.3]} />
        <M c="#22232a" r={1} />
      </mesh>

      {/* Out front: the black hood, chrome trim, the fender mirrors on
          their stalks, wipers resting at the bottom of the windshield. */}
      <mesh position={[0, 0.92, -2.15]} rotation={[0.06, 0, 0]}>
        <boxGeometry args={[1.68, 0.06, 1.5]} />
        <meshStandardMaterial color="#0d0f14" roughness={0.18} metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.96, -2.88]}>
        <boxGeometry args={[1.5, 0.02, 0.04]} />
        <M c="#d8dbe2" r={0.15} m={1} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={'fm' + s} position={[s * 0.72, 0.98, -2.55]}>
          <mesh position={[0, 0.07, 0]}>
            <cylinderGeometry args={[0.008, 0.01, 0.14, 6]} />
            <M c="#111" />
          </mesh>
          <mesh position={[s * 0.02, 0.16, 0]} rotation={[0, s * 0.3, 0]}>
            <boxGeometry args={[0.07, 0.05, 0.03]} />
            <meshStandardMaterial color="#0d0f14" roughness={0.2} metalness={0.6} />
          </mesh>
        </group>
      ))}
      {[-0.25, 0.4].map((x) => (
        <mesh key={'w' + x} position={[x, 0.99, -1.48]} rotation={[0, 0.12, 0]}>
          <boxGeometry args={[0.55, 0.015, 0.02]} />
          <M c="#0a0a0a" />
        </mesh>
      ))}

      {/* The dashboard: a long padded top, vents, the navigation screen and
          radio in the middle, the meter and the driver card on top. */}
      <RoundedBox args={[1.56, 0.24, 0.55]} radius={0.06} smoothness={3} position={[0, 0.88, -1.52]}>
        <M c="#24262c" r={0.7} map={tex.moq} />
      </RoundedBox>
      <mesh position={[0.06, 0.86, -1.245]} rotation={[-0.15, 0, 0]}>
        <planeGeometry args={[0.2, 0.125]} />
        <meshBasicMaterial map={tex.nav} toneMapped={false} color={new THREE.Color(1.3, 1.3, 1.3)} />
      </mesh>
      <mesh position={[0.06, 0.86, -1.25]} rotation={[-0.15, 0, 0]}>
        <boxGeometry args={[0.23, 0.15, 0.01]} />
        <M c="#0a0a0c" r={0.3} />
      </mesh>
      <mesh position={[0.06, 0.765, -1.235]} rotation={[-0.15, 0, 0]}>
        <planeGeometry args={[0.1, 0.025]} />
        <meshBasicMaterial map={tex.radio} toneMapped={false} />
      </mesh>
      {[-0.55, -0.2, 0.32, 0.62].map((x) => (
        <mesh key={'v' + x} position={[x, 0.93, -1.245]}>
          <boxGeometry args={[0.12, 0.05, 0.01]} />
          <M c="#0f1014" r={0.5} />
        </mesh>
      ))}
      <mesh position={[-0.12, 1.05, -1.3]} rotation={[-0.25, 0, 0]}>
        <planeGeometry args={[0.22, 0.083]} />
        <meshBasicMaterial map={meter} toneMapped={false} color={new THREE.Color(1.6, 1.6, 1.6)} />
      </mesh>
      <mesh position={[-0.12, 1.05, -1.31]} rotation={[-0.25, 0, 0]}>
        <boxGeometry args={[0.25, 0.1, 0.03]} />
        <M c="#15161a" r={0.4} />
      </mesh>
      <mesh position={[-0.42, 1.04, -1.3]} rotation={[-0.3, 0.15, 0]}>
        <planeGeometry args={[0.13, 0.081]} />
        <meshStandardMaterial map={card} roughness={0.6} />
      </mesh>
      {/* Steering wheel (right-hand drive), its column, the gear lever. */}
      <mesh position={[0.38, 1.0, -1.1]} rotation={[-1.1, 0, 0]}>
        <torusGeometry args={[0.17, 0.018, 8, 28]} />
        <M c="#111" r={0.5} />
      </mesh>
      <mesh position={[0.38, 0.96, -1.2]} rotation={[-1.1, 0, 0]}>
        <cylinderGeometry args={[0.03, 0.04, 0.2, 10]} />
        <M c="#141518" />
      </mesh>
      <mesh position={[0.08, 0.62, -0.95]}>
        <cylinderGeometry args={[0.01, 0.012, 0.18, 8]} />
        <M c="#222" />
      </mesh>
      <mesh position={[0.08, 0.72, -0.95]}>
        <sphereGeometry args={[0.025, 10, 8]} />
        <M c="#2a2a2a" r={0.3} />
      </mesh>
      {/* Rear-view mirror with the omamori swinging under it. */}
      <mesh position={[0, 1.42, -1.22]}>
        <boxGeometry args={[0.22, 0.06, 0.02]} />
        <M c="#222" />
      </mesh>
      <mesh position={[0, 1.42, -1.209]}>
        <planeGeometry args={[0.2, 0.045]} />
        <meshStandardMaterial color="#1b2333" roughness={0.05} metalness={0.9} />
      </mesh>
      <group ref={charm} position={[0.02, 1.39, -1.22]}>
        <mesh position={[0, -0.04, 0]}>
          <cylinderGeometry args={[0.0015, 0.0015, 0.08, 4]} />
          <M c="#e9c45a" />
        </mesh>
        <mesh position={[0, -0.1, 0]}>
          <planeGeometry args={[0.03, 0.05]} />
          <meshStandardMaterial map={tex.omamori} side={THREE.DoubleSide} roughness={0.6} />
        </mesh>
      </group>

      {/* Front seats in moquette, with lace covers, and the partition. */}
      {[-0.38, 0.38].map((x) => (
        <group key={x} position={[x, 0, -0.62]}>
          <mesh position={[0, 0.72, 0]} rotation={[0.12, 0, 0]}>
            <boxGeometry args={[0.46, 0.5, 0.08]} />
            <M c="#3c3f4a" map={tex.moq} r={1} />
          </mesh>
          <mesh position={[0, 0.84, 0.045]} rotation={[0.12, 0, 0]}>
            <boxGeometry args={[0.42, 0.26, 0.01]} />
            <meshStandardMaterial map={tex.lace} roughness={1} color="#d6d2c8" />
          </mesh>
          <mesh position={[0, 1.08, 0.02]} rotation={[0.12, 0, 0]}>
            <boxGeometry args={[0.2, 0.12, 0.08]} />
            <M c="#3c3f4a" map={tex.moq} r={1} />
          </mesh>
          <mesh position={[0, 1.08, 0.065]} rotation={[0.12, 0, 0]}>
            <boxGeometry args={[0.21, 0.13, 0.008]} />
            <meshStandardMaterial map={tex.lace} roughness={1} color="#d6d2c8" />
          </mesh>
          <mesh position={[0, 1.0, 0.02]}>
            <boxGeometry args={[0.02, 0.1, 0.02]} />
            <M c="#888" m={0.8} r={0.3} />
          </mesh>
          {/* Seat-back pocket with a pamphlet. */}
          <mesh position={[0, 0.58, 0.07]} rotation={[0.12, 0, 0]}>
            <boxGeometry args={[0.36, 0.16, 0.015]} />
            <M c="#2a2c33" r={1} />
          </mesh>
          <mesh position={[0.06, 0.66, 0.075]} rotation={[0.12, 0, 0]}>
            <boxGeometry args={[0.12, 0.05, 0.006]} />
            <M c={x < 0 ? '#e8b23a' : '#3a8ad0'} r={0.7} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.22, -0.5]}>
        <planeGeometry args={[1.5, 0.62]} />
        <meshPhysicalMaterial color="#ffffff" transparent opacity={0.06} roughness={0.05} depthWrite={false} />
      </mesh>
      <mesh position={[-0.5, 0.98, -0.495]}>
        <planeGeometry args={[0.2, 0.075]} />
        <meshStandardMaterial map={tex.stickers} transparent roughness={0.8} />
      </mesh>
      {/* The IC card reader for you, glowing blue. */}
      <group position={[-0.2, 0.9, -0.47]}>
        <mesh>
          <boxGeometry args={[0.1, 0.07, 0.03]} />
          <M c="#1c1d22" r={0.4} />
        </mesh>
        <mesh position={[0, 0.005, 0.016]}>
          <planeGeometry args={[0.07, 0.04]} />
          <meshBasicMaterial color={new THREE.Color('#3aa6ff').multiplyScalar(2)} toneMapped={false} />
        </mesh>
      </group>
      {/* The back seat you're on, its lace, the seatbelt buckle. */}
      <mesh position={[0, 0.5, 0.35]}>
        <boxGeometry args={[1.4, 0.14, 0.55]} />
        <M c="#3c3f4a" map={tex.moq} r={1} />
      </mesh>
      <mesh position={[0, 0.85, 0.66]} rotation={[-0.2, 0, 0]}>
        <boxGeometry args={[1.4, 0.6, 0.1]} />
        <M c="#3c3f4a" map={tex.moq} r={1} />
      </mesh>
      <mesh position={[0, 0.9, 0.6]} rotation={[-0.2, 0, 0]}>
        <boxGeometry args={[1.3, 0.3, 0.01]} />
        <meshStandardMaterial map={tex.lace} roughness={1} color="#d6d2c8" />
      </mesh>
      <mesh position={[-0.05, 0.6, 0.15]}>
        <boxGeometry args={[0.04, 0.05, 0.02]} />
        <M c="#c8c8d0" m={0.8} r={0.3} />
      </mesh>

      <Suspense fallback={null}>
        <group ref={driver} position={[0.38, 0.3, -0.8]} rotation={[0, Math.PI, 0]} scale={0.8}>
          <Person3D avatar={ISHIDA} sit castShadow={false} drive={() => ({ talking: cue.current.talking, expression: cue.current.expression })} />
        </group>
      </Suspense>
      {/* Warm interior glow, and the passing lamps' light. */}
      <pointLight position={[0, 1.4, -0.2]} color="#ffcf9a" intensity={0.7} distance={2.6} />
      <pointLight position={[0.06, 0.95, -1.1]} color="#4a90ff" intensity={0.25} distance={1.2} />
      <pointLight ref={sweep} color="#ffb366" intensity={0} distance={4.5} decay={1.6} />
    </group>
  )
}
