import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { LOW_POWER } from '../../game/quality'
import { Crossing } from './Crossing'
import { Cab } from './cab'
import { RainbowBridge, blocksAlong } from './city'
import { BayReflections, CityBlocks, Expressway, FujiTvLike, LANES, Traffic } from './expressway'
import { FerrisWheel, GlowPoints, Moon, Skytree, Stars, TokyoTowerLit, type LightPoint } from './lights'
import { LOOK, applyLook, damp, stepOf, turnToward, type Cue } from './cue'

// Prologue D, "Midnight taxi": the back seat of a Tokyo cab from Haneda
// to Roppongi, late at night. Mr Ishida, 64, drives and practises the
// English he learned from 80s movies. The cab crosses the Rainbow Bridge
// with Tokyo Tower ahead, and pulls up as the conversation ends.
//
// The road (the elevated Shuto Expressway) runs along -z at y = 0 the
// whole way (on the bridge too: the water is 50 m below); the cab and the
// camera move along it. Drag to look around. Parts: cab.tsx (the car),
// expressway.tsx (road, buildings, traffic), lights.tsx (landmarks).

const SPEED = 24
const BRIDGE = { z: -1000, half: 240 }
const END_Z = -3400
/** Japan drives on the left: our lane, left of the median at x = 0. */
const LANE = LANES[0]

/** A sky that's deep blue overhead and glows over the city at the horizon. */
function skyTexture() {
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 256
  const g = c.getContext('2d')!
  const grd = g.createLinearGradient(0, 0, 0, 256)
  grd.addColorStop(0, '#091326')
  grd.addColorStop(0.42, '#1a314c')
  grd.addColorStop(0.5, '#684351')
  grd.addColorStop(0.56, '#181e28')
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

/** Distance between street lamps (see Expressway), for the light that
 *  sweeps through the cab as each one passes. */
const LAMP_EVERY = 40

/** Skyline lights beyond the buildings we model: windows far off. */
function farGlow(z0: number, z1: number, seed: number): LightPoint[] {
  let s = seed
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
  return Array.from({ length: 2600 }, () => {
    const side = r() < 0.5 ? -1 : 1
    return { p: [side * (280 + r() * 1400), -12 + r() ** 2 * 140, z0 + (z1 - z0) * r()] as [number, number, number], color: r() < 0.7 ? '#ffd08a' : r() < 0.6 ? '#ffffff' : '#9fd0ff' }
  })
}

export function TaxiScene({ cue, atCrossing }: { cue: React.RefObject<Cue>; atCrossing: boolean }) {
  const narrow = useThree(({ size }) => size.width < size.height * 0.8)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const cab = useRef<THREE.Group>(null)
  const st = useRef({ z: 0, v: SPEED, fareDistance: 0, inTown: false, lean: 0 })
  const passing = useRef(0)
  const look = useRef(new THREE.Vector3(0.03, -0.01, -1).normalize())
  const targetPoint = useMemo(() => new THREE.Vector3(), [])
  const meter = useMeter()
  const card = useCard()
  const sky = useMemo(() => skyTexture(), [])
  useEffect(() => () => (sky.dispose(), card.dispose(), meter.t.dispose()), [sky, card, meter])
  const before = useMemo(() => blocksAlong(3, -40, BRIDGE.z + BRIDGE.half * 1.5, 18, 200, 8, 50), [])
  const city = useMemo(() => blocksAlong(5, BRIDGE.z - BRIDGE.half * 1.5, END_Z - 600, 14, 240, 22, 170), [])
  const far = useMemo(() => [...farGlow(200, BRIDGE.z + BRIDGE.half * 1.5, 3), ...farGlow(BRIDGE.z - BRIDGE.half * 1.5, END_Z - 1800, 8)], [])
  const necklace = useMemo(() => {
    const out: LightPoint[] = []
    const { z, half } = BRIDGE
    const deck = 0
    const top = 76
    for (const x of [-10, 10])
      for (let zz = -half * 1.6; zz <= half * 1.6; zz += 8) {
        const u = zz / half
        const y = Math.abs(u) <= 1 ? deck + 8 + (top - 8) * u * u : top - ((Math.abs(zz) - half) / (half * 0.6)) * top
        out.push({ p: [x, Math.max(deck + 1, y), z + zz], color: '#f2f8ff' })
      }
    for (const zz of [-half, half]) for (const x of [-11, 11]) out.push({ p: [x, 82, z + zz], color: '#ff2a1a', blink: true, phase: 0.2 })
    return out
  }, [])

  useLayoutEffect(() => {
    camera.fov = narrow ? 66 : 58
    camera.near = 0.05
    camera.far = 9000
    camera.updateProjectionMatrix()
  }, [camera, narrow])

  useFrame((_, dtRaw) => {
    const dt = stepOf(dtRaw)
    const c = cue.current
    c.t += dt
    const s = st.current
    if (atCrossing && !s.inTown) {
      s.inTown = true
      s.z = 26
      s.v = 6.5
    }
    if (atCrossing) {
      // Pull up short of the zebra stripes, even if the player waits
      // on the final dialogue. Keep the fare continuous across the cut.
      s.v = Math.min(s.v, Math.max(0, s.z - 0.1) * (c.ending ? 0.85 : 0.31))
    } else if (s.z < END_Z + 300) {
      // A player can leave a choice open indefinitely. Ease into the
      // traffic queue before reaching the end of the elevated road.
      s.v = Math.min(damp(s.v, 6, 0.4, dt), Math.max(0, s.z - END_Z) * 0.25)
    }
    s.z -= s.v * dt
    s.fareDistance += s.v * dt
    passing.current = atCrossing ? 0 : (((-s.z - 10) % LAMP_EVERY) + LAMP_EVERY) % LAMP_EVERY / LAMP_EVERY
    meter.draw(fareAt(s.fareDistance))
    // The road's texture: a small sway and the joints of the deck.
    const bump = Math.sin(c.t * 9) * 0.004 * (s.v / SPEED) + (((-s.z) % 18) < 0.4 ? 0.006 : 0) * (s.v / SPEED)
    if (cab.current) cab.current.position.set(LANE, bump, s.z)
    // Look ahead at the road, or over at Mr Ishida while he talks.
    const them = c.look === 'them' && !c.ending
    const want = them ? targetPoint.set(LANE + (narrow ? 0.219 : 0.134), 1.187, s.z - 0.96) : targetPoint.set(LANE + 0.27, 0.62, s.z - 12)
    s.lean = damp(s.lean, atCrossing && !them ? 0.29 : 0, 1.35, dt)
    camera.position.set(LANE - 0.195 + Math.sin(c.t * 0.7) * 0.012, 1.242 + bump - s.lean * 0.24, s.z + 0.385 - s.lean)
    if (atCrossing && !them) want.set(-19, 3.55, -21)
    turnToward(look.current, camera.position, want, 1 - Math.exp(-(atCrossing ? 1.4 : 2.4) * dt))
    camera.lookAt(targetPoint.copy(camera.position).add(look.current))
    applyLook(camera, c, dt, LOOK.taxi)
  })

  return (
    <>
      <fog attach="fog" args={['#140f2a', 160, 3600]} />
      <ambientLight color="#4a5090" intensity={0.35} />
      <directionalLight position={[3, 2, -4]} color="#739de5" intensity={1.1} />
      <hemisphereLight args={['#7889c4', '#664339', 0.58]} />
      <mesh>
        <sphereGeometry args={[8000, 24, 16]} />
        <meshBasicMaterial map={sky} side={THREE.BackSide} fog={false} />
      </mesh>
      <Stars radius={7000} count={LOW_POWER ? 300 : 700} />
      <Moon position={[-2600, 1500, -5200]} size={420} />

      {atCrossing ? (
        <Crossing />
      ) : (
        <>
          <Expressway z0={200} z1={END_Z - 400} bridge={BRIDGE} />
          {/* The ground under the expressway, and the bay under the bridge. */}
          {/* Leave an actual opening for the bay below the bridge. */}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[0, -12, BRIDGE.z + side * (BRIDGE.half * 1.7 + 2350)]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[9000, 4700]} />
              <meshStandardMaterial color="#0d0d16" roughness={1} />
            </mesh>
          ))}
          <mesh position={[0, -49.5, BRIDGE.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[9000, BRIDGE.half * 3.4]} />
            <meshStandardMaterial color="#070c22" roughness={0.15} metalness={0.6} />
          </mesh>
          <BayReflections z={BRIDGE.z} half={BRIDGE.half} y={-49.5} />
          <group position={[0, -50, 0]}>
            <RainbowBridge z={BRIDGE.z} half={BRIDGE.half} deck={50} width={18} />
          </group>
          <GlowPoints points={necklace} size={1.6} intensity={1.5} />
          <CityBlocks blocks={before} base={-12} seed={3} />
          <CityBlocks blocks={city} base={-12} seed={5} />
          <GlowPoints points={far} size={3} intensity={1.1} />
          {/* Odaiba on the left before the bridge; Tokyo Tower ahead, the
              Skytree far off to the right. */}
          <FerrisWheel position={[-330, -12, -420]} rotation={0.9} />
          <FujiTvLike position={[-260, -12, -640]} />
          <TokyoTowerLit position={[-240, -12, END_Z - 220]} />
          <Skytree position={[1900, -12, END_Z - 5200]} />

          <Traffic cab={st} />
        </>
      )}
      <group ref={cab}>
        <Cab cue={cue} meter={meter.t} card={card} passing={passing} />
      </group>
    </>
  )
}
