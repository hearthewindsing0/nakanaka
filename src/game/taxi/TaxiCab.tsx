import { SoftBox } from '../SoftBox'
import { useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Person3D } from '../people3d/Person3D'
import { SetPalette } from '../SetPalette'
import type { Focus } from '../World'
import { isSpeaking } from '../speech'
import { yen } from '../shop'
import { COMPANY, type Driver } from './lines'
import { driverAvatar, taxiLive, tickTaxi, useTaxi } from './ride'

// The player's taxi, drawn whole: a tall, boxy Tokyo cab like the JPN Taxi
// (deep indigo, a roof lamp, a sliding rear door on the left), with an
// inside to ride in: seats, the driver at the wheel on the right, the meter
// on the dashboard, the clear partition behind the front seats, the payment
// screen on the back of the passenger seat and the driver's ID card on the
// dash. Model space as in vehicles.ts: front +z, left +x, ground y = 0.

const PAINT = '#1f2b4d'
const TRIM = '#2b2d33'
const SEAT = '#3a3f4c'
const SEAT_COVER = '#f2f0ea'
const DASH = '#2a2c31'
const GLASS = '#a9c4d6'

/** Text on a canvas, for the meter, the screens and the lamps. */
function useCanvas(w: number, h: number) {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return { c, t, g: c.getContext('2d')! }
  }, [w, h])
}

const FONT = '"M PLUS 1", "Hiragino Sans", "Noto Sans JP", sans-serif'

function Box({ s, p, c, r, mat, shadow = true }: { s: [number, number, number]; p: [number, number, number]; c?: string; r?: [number, number, number]; mat?: THREE.Material; shadow?: boolean }) {
  return (
    <mesh position={p} rotation={r} castShadow={shadow} receiveShadow={shadow} material={mat}>
      <SoftBox args={s} />
      {!mat && <meshStandardMaterial color={c} roughness={0.7} />}
    </mesh>
  )
}

/** A screen or label: a plane with a canvas on it, facing +z unless turned. */
function Panel({ size, p, r, map, glow = 1 }: { size: [number, number]; p: [number, number, number]; r?: [number, number, number]; map: THREE.Texture; glow?: number }) {
  return (
    <mesh position={p} rotation={r}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={map} toneMapped={false} color={new THREE.Color(glow, glow, glow)} />
    </mesh>
  )
}

export function TaxiCab({ focus }: { focus: React.RefObject<Focus> }) {
  const phase = useTaxi((s) => s.phase)
  const driver = useTaxi((s) => s.driver)
  const root = useRef<THREE.Group>(null)
  const door = useRef<THREE.Group>(null)
  const wheels = useRef<THREE.Group>(null)

  const glass = useMemo(() => new THREE.MeshStandardMaterial({ color: GLASS, transparent: true, opacity: 0.09, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide }), [])
  const acrylic = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.035, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }), [])
  const paint = useMemo(() => new THREE.MeshStandardMaterial({ color: PAINT, roughness: 0.45, metalness: 0.1 }), [])
  useEffect(() => () => [glass, acrylic, paint].forEach((m) => m.dispose()), [glass, acrylic, paint])

  // The meter (料金メーター), the vacancy sign (空車/賃走), the roof lamp,
  // the payment screen and the driver's card.
  const meter = useCanvas(256, 96)
  const sign = useCanvas(128, 64)
  const lamp = useCanvas(256, 96)
  const screen = useCanvas(256, 160)
  const card = useCanvas(192, 120)
  const doorName = useCanvas(256, 64)

  // Things that only change with the ride: the lamp, the names, the card.
  useEffect(() => {
    const { g, c, t } = lamp
    g.fillStyle = '#fff6d8'
    g.fillRect(0, 0, c.width, c.height)
    g.fillStyle = '#2f7d4a'
    g.beginPath()
    g.arc(40, 48, 26, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#fff'
    g.beginPath()
    g.arc(30, 38, 7, 0, Math.PI * 2)
    g.arc(50, 38, 7, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#1f2b4d'
    g.font = `bold 40px ${FONT}`
    g.textBaseline = 'middle'
    g.fillText(COMPANY.ja, 76, 50)
    t.needsUpdate = true
    const n = doorName
    n.g.clearRect(0, 0, 256, 64)
    n.g.fillStyle = '#f4efe2'
    n.g.font = `bold 34px ${FONT}`
    n.g.textBaseline = 'middle'
    n.g.fillText(COMPANY.ja, 10, 34)
    n.t.needsUpdate = true
  }, [lamp, doorName])
  useEffect(() => {
    if (!driver) return
    const { g, t } = card
    g.fillStyle = '#f7f5ee'
    g.fillRect(0, 0, 192, 120)
    g.fillStyle = '#1f2b4d'
    g.fillRect(0, 0, 192, 22)
    g.fillStyle = '#fff'
    g.font = `bold 14px ${FONT}`
    g.fillText('乗務員証', 8, 16)
    g.fillStyle = '#c9ccd4'
    g.fillRect(10, 32, 52, 70)
    g.fillStyle = driver.look.skin
    g.beginPath()
    g.arc(36, 60, 16, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#1f2b4d'
    g.fillRect(16, 82, 40, 20)
    g.fillStyle = '#222'
    g.font = `12px ${FONT}`
    g.fillText(driver.kana, 72, 46)
    g.font = `bold 26px ${FONT}`
    g.fillText(`${driver.family} ${driver.given}`, 72, 78)
    g.font = `11px ${FONT}`
    g.fillText(COMPANY.ja, 72, 100)
    t.needsUpdate = true
  }, [card, driver])

  // The meter and sign follow the fare and the phase.
  const shown = useRef('')
  const drawMeter = (fare: number, on: boolean, arrived: boolean) => {
    const key = `${fare}:${on}:${arrived}:${phase}`
    if (shown.current === key) return
    shown.current = key
    const m = meter.g
    m.fillStyle = '#121418'
    m.fillRect(0, 0, 256, 96)
    m.fillStyle = on ? '#3bd16f' : arrived ? '#ffb84d' : '#e8473f'
    m.font = `bold 22px ${FONT}`
    m.fillText(on ? '賃走' : arrived ? '支払' : '空車', 12, 30)
    m.fillStyle = '#ff6a3d'
    m.font = `bold 46px ${FONT}`
    m.textAlign = 'right'
    m.fillText(on || arrived ? yen(fare).replace('¥', '') : '', 210, 76)
    m.font = `bold 22px ${FONT}`
    m.fillText(on || arrived ? '円' : '', 244, 76)
    m.textAlign = 'left'
    meter.t.needsUpdate = true
    const s = sign.g
    s.fillStyle = '#16181c'
    s.fillRect(0, 0, 128, 64)
    s.fillStyle = on ? '#3bd16f' : arrived ? '#ffb84d' : '#ff3b30'
    s.font = `bold 40px ${FONT}`
    s.textAlign = 'center'
    s.fillText(on ? '賃走' : arrived ? '支払' : '空車', 64, 47)
    s.textAlign = 'left'
    sign.t.needsUpdate = true
    const p = screen.g
    p.fillStyle = '#0f1726'
    p.fillRect(0, 0, 256, 160)
    if (arrived) {
      p.fillStyle = '#fff'
      p.font = `bold 20px ${FONT}`
      p.fillText('お支払い  Payment', 14, 32)
      p.font = `bold 44px ${FONT}`
      p.fillStyle = '#ffd27a'
      p.fillText(yen(fare), 14, 88)
      p.fillStyle = '#9fd6ff'
      p.font = `16px ${FONT}`
      p.fillText('ICカードをタッチしてください', 14, 122)
      p.fillText('Touch your IC card here', 14, 144)
    } else {
      // An ad, as the screens show between payments.
      const grd = p.createLinearGradient(0, 0, 256, 160)
      grd.addColorStop(0, '#273c75')
      grd.addColorStop(1, '#6d214f')
      p.fillStyle = grd
      p.fillRect(0, 0, 256, 160)
      p.fillStyle = '#fff'
      p.font = `bold 24px ${FONT}`
      p.fillText('ようこそ東京へ', 14, 48)
      p.font = `16px ${FONT}`
      p.fillText('Welcome to Tokyo', 14, 74)
      p.fillStyle = '#ffe08a'
      p.font = `bold 18px ${FONT}`
      p.fillText('シートベルトをお締めください', 14, 118)
      p.fillStyle = '#ddd'
      p.font = `13px ${FONT}`
      p.fillText('Please fasten your seat belt', 14, 140)
    }
    screen.t.needsUpdate = true
  }

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1)
    tickTaxi(dt, focus)
    const car = taxiLive.car
    const g = root.current
    if (!g) return
    g.visible = !!car
    if (!car) return
    g.position.set(car.x, car.z + 0.02, car.y)
    g.rotation.y = car.heading
    // The rear door slides out, then back.
    const d = taxiLive.door
    if (door.current) {
      const side = car.curbSide ?? 1
      door.current.position.set(side * Math.min(1, d * 4) * 0.1, 0, -d * 0.82)
      door.current.scale.x = side
    }
    if (wheels.current) for (const w of wheels.current.children) w.rotation.x += (car.v * dt) / 0.31
    const st = useTaxi.getState()
    taxiLive.talking = isSpeaking() && st.phase === 'aboard'
    // Paying: stopped where you were going, the meter stopped.
    drawMeter(st.fare, st.meterOn, !!st.dest && st.arrived && st.phase === 'aboard' && !st.meterOn)
  })

  if (phase === 'idle') return null
  return (
    <group ref={root}>
      <SetPalette>
        {/* Floor, sides, nose and tail. */}
        <Box s={[1.6, 0.06, 4.2]} p={[0, 0.36, 0]} c={TRIM} />
        <Box s={[0.06, 0.62, 2.25]} p={[-0.82, 0.66, 1.07]} mat={paint} />
        <Box s={[0.06, 0.62, 3.25]} p={[-0.82, 0.66, -0.58]} mat={paint} />
        <Box s={[0.06, 0.62, 2.25]} p={[0.82, 0.66, 1.07]} mat={paint} />
        <Box s={[0.06, 0.62, 1.0]} p={[0.82, 0.66, -1.7]} mat={paint} />
        <Box s={[1.66, 0.12, 1.0]} p={[0, 0.94, 1.7]} mat={paint} />
        <Box s={[1.7, 0.56, 0.12]} p={[0, 0.62, 2.16]} mat={paint} />
        <Box s={[1.72, 0.18, 0.1]} p={[0, 0.42, 2.22]} c="#6b6e75" />
        <Box s={[1.66, 0.1, 0.32]} p={[0, 0.96, -2.02]} mat={paint} />
        <Box s={[1.7, 0.62, 0.1]} p={[0, 0.66, -2.16]} mat={paint} />
        <Box s={[1.72, 0.18, 0.1]} p={[0, 0.42, -2.22]} c="#6b6e75" />
        {/* Lamps. */}
        {[-0.56, 0.56].map((x) => (
          <group key={x}>
            <Box s={[0.34, 0.14, 0.05]} p={[x, 0.82, 2.23]} c="#fff4d2" shadow={false} />
            <Box s={[0.3, 0.14, 0.05]} p={[x, 0.84, -2.23]} c="#e3262b" shadow={false} />
          </group>
        ))}
        {/* Roof, pillars and glass. */}
        <Box s={[1.6, 0.07, 2.05]} p={[0, 1.72, -0.28]} mat={paint} />
        {[-0.79, 0.79].map((x) => (
          <group key={x}>
            <Box s={[0.07, 0.8, 0.08]} p={[x, 1.33, 1.0]} r={[-0.72, 0, 0]} mat={paint} />
            <Box s={[0.07, 0.76, 0.1]} p={[x, 1.34, 0.0]} mat={paint} />
            <Box s={[0.07, 0.76, 0.12]} p={[x, 1.34, -1.28]} mat={paint} />
            <Box s={[0.07, 0.8, 0.08]} p={[x, 1.32, -1.65]} r={[0.82, 0, 0]} mat={paint} />
          </group>
        ))}
        <Box s={[1.56, 0.86, 0.02]} p={[0, 1.33, 1.0]} r={[-0.72, 0, 0]} mat={glass} shadow={false} />
        <Box s={[1.56, 0.8, 0.02]} p={[0, 1.32, -1.65]} r={[0.82, 0, 0]} mat={glass} shadow={false} />
        <Box s={[0.02, 0.7, 1.0]} p={[0.8, 1.33, 0.5]} mat={glass} shadow={false} />
        <Box s={[0.02, 0.7, 1.0]} p={[-0.8, 1.33, 0.5]} mat={glass} shadow={false} />
        <Box s={[0.02, 0.7, 1.15]} p={[-0.8, 1.33, -0.62]} mat={glass} shadow={false} />
        {/* The sliding rear door on the left (mirrored to the right on a
            one-way street where the fare stands on the right). */}
        <group ref={door}>
          <Box s={[0.06, 0.62, 1.15]} p={[0.82, 0.66, -0.62]} mat={paint} />
          <Box s={[0.02, 0.7, 1.15]} p={[0.8, 1.33, -0.62]} mat={glass} shadow={false} />
          <Box s={[0.03, 0.04, 0.18]} p={[0.86, 0.86, -0.2]} c="#c9ccd0" shadow={false} />
        </group>
        {/* Company name on the front doors. */}
        <Panel size={[0.7, 0.18]} p={[0.857, 0.72, 0.6]} r={[0, Math.PI / 2, 0]} map={doorName.t} />
        <Panel size={[0.7, 0.18]} p={[-0.857, 0.72, 0.6]} r={[0, -Math.PI / 2, 0]} map={doorName.t} />
        {/* The roof lamp (行灯). */}
        <Box s={[0.52, 0.18, 0.2]} p={[0, 1.85, 0.1]} c="#fff6d8" shadow={false} />
        <Panel size={[0.5, 0.17]} p={[0, 1.85, 0.202]} map={lamp.t} />
        <Panel size={[0.5, 0.17]} p={[0, 1.85, -0.002]} r={[0, Math.PI, 0]} map={lamp.t} />
        {/* Wheels. */}
        <group ref={wheels}>
          {[
            [0.76, 1.4],
            [-0.76, 1.4],
            [0.76, -1.4],
            [-0.76, -1.4],
          ].map(([x, z]) => (
            <mesh key={`${x}${z}`} position={[x, 0.31, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.31, 0.31, 0.22, 16]} />
              <meshStandardMaterial color="#2e2f34" roughness={0.9} />
              <mesh position-y={-Math.sign(x) * 0.112}>
                <cylinderGeometry args={[0.177, 0.177, 0.018, 16]} />
                <meshStandardMaterial color="#abb7c4" roughness={0.43} metalness={0.23} />
              </mesh>
            </mesh>
          ))}
        </group>

        {/* Inside: the dashboard, the wheel, the meter and the signs. */}
        <Box s={[1.56, 0.24, 0.5]} p={[0, 0.98, 1.08]} c={DASH} />
        <Box s={[1.5, 0.08, 0.14]} p={[0, 1.12, 0.86]} c="#34373e" />
        <mesh position={[-0.4, 1.06, 0.68]} rotation={[-1.05, 0, 0]}>
          <torusGeometry args={[0.17, 0.025, 8, 24]} />
          <meshStandardMaterial color="#1b1c20" roughness={0.6} />
        </mesh>
        <Box s={[0.05, 0.05, 0.3]} p={[-0.4, 0.98, 0.82]} r={[-0.5, 0, 0]} c="#1b1c20" shadow={false} />
        <Box s={[0.26, 0.11, 0.1]} p={[0.0, 1.19, 0.9]} c="#18191c" shadow={false} />
        <Panel size={[0.24, 0.09]} p={[0.0, 1.19, 0.849]} r={[0, Math.PI, 0]} map={meter.t} />
        {/* 空車 / 賃走, behind the windscreen on the passenger side. */}
        <Box s={[0.24, 0.12, 0.03]} p={[0.5, 1.18, 1.05]} c="#16181c" shadow={false} />
        <Panel size={[0.22, 0.11]} p={[0.5, 1.18, 1.067]} map={sign.t} />
        {/* The driver's ID card, facing the back seat. */}
        <Box s={[0.2, 0.13, 0.01]} p={[0.36, 1.2, 0.86]} r={[-0.25, 0, 0]} c="#f7f5ee" shadow={false} />
        <Panel size={[0.19, 0.12]} p={[0.36, 1.2, 0.853]} r={[-0.25, Math.PI, 0]} map={card.t} />

        {/* Seats: two in front, a bench behind, white seat covers. */}
        {[-0.4, 0.4].map((x) => (
          <group key={x}>
            <Box s={[0.48, 0.14, 0.5]} p={[x, 0.58, 0.32]} c={SEAT} />
            <Box s={[0.46, 0.54, 0.11]} p={[x, 0.9, 0.05]} r={[-0.12, 0, 0]} c={SEAT} />
            <Box s={[0.36, 0.16, 0.115]} p={[x, 1.06, 0.03]} r={[-0.12, 0, 0]} c={SEAT_COVER} shadow={false} />
            <Box s={[0.22, 0.13, 0.08]} p={[x, 1.27, 0.01]} c={SEAT_COVER} />
            <Box s={[0.03, 0.08, 0.03]} p={[x - 0.06, 1.19, 0.01]} c="#9aa0a8" shadow={false} />
            <Box s={[0.03, 0.08, 0.03]} p={[x + 0.06, 1.19, 0.01]} c="#9aa0a8" shadow={false} />
          </group>
        ))}
        <Box s={[1.5, 0.14, 0.55]} p={[0, 0.58, -0.85]} c={SEAT} />
        <Box s={[1.5, 0.66, 0.12]} p={[0, 0.96, -1.17]} r={[0.14, 0, 0]} c={SEAT} />
        <Box s={[1.3, 0.22, 0.125]} p={[0, 1.16, -1.15]} r={[0.14, 0, 0]} c={SEAT_COVER} shadow={false} />
        {/* The clear partition behind the front seats. */}
        <Box s={[1.4, 0.42, 0.012]} p={[0, 1.38, -0.06]} mat={acrylic} shadow={false} />
        <Box s={[1.42, 0.018, 0.018]} p={[0, 1.59, -0.06]} c="#9aa0a8" shadow={false} />
        {/* The payment screen on the back of the passenger seat. */}
        <Box s={[0.22, 0.14, 0.025]} p={[0.4, 0.95, -0.02]} r={[-0.12, 0, 0]} c="#111" shadow={false} />
        <Panel size={[0.2, 0.125]} p={[0.4, 0.95, -0.036]} r={[-0.12, Math.PI, 0]} map={screen.t} />
        {/* The card reader under it. */}
        <Box s={[0.1, 0.035, 0.06]} p={[0.4, 0.84, -0.06]} c="#2d6cdf" shadow={false} />
        {/* A soft light inside, so the cab isn't a dark box. */}
        <pointLight position={[0, 1.6, -0.3]} intensity={0.5} distance={3} decay={1.5} color="#fff2dc" />
      </SetPalette>
      {driver && <DriverSeat driver={driver} />}
    </group>
  )
}

/** The driver, sitting at the wheel on the right. */
function DriverSeat({ driver }: { driver: Driver }) {
  const avatar = useMemo(() => driverAvatar(driver), [driver])
  return (
    <group position={[-0.4, 0.2, 0.3]} scale={0.8}>
      <Suspense fallback={null}>
        <Person3D avatar={avatar} castShadow={false} sit drive={() => ({ talking: taxiLive.talking })} />
      </Suspense>
    </group>
  )
}
