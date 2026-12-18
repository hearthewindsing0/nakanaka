import { SoftBox } from '../../game/SoftBox'
import { Instance, Instances, RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { seeded } from './city'

// The airliner cabin for prologue A, built to be looked around in: seats
// with patterned fabric, white headrest covers, armrests, seat pockets
// with the in-flight magazine and seat-back screens showing the flight
// map; overhead bins with latches and row numbers; reading lights, air
// vents and the lit seat-belt sign; blue mood lighting; carpet with floor
// path lights; window shades at different heights; the galley curtain
// and exit sign ahead. All repeated parts are instanced.
//
// Cabin space: floor y = 0, the plane flies toward -z; window wall at
// x = WALL, seats in columns, rows every ROW metres, row 0 is yours.

export const WALL = -0.62
export const RIGHT_WALL = 2.62
export const ROW = 0.95
export const ROWS = 8
export const SEAT_X = [-0.27, 0.3, 1.25, 1.77, 2.29]
/** Seat back recline (radians) and the pivot it turns on (seat-local). */
const RECLINE = 0.12
const PIVOT_Y = 0.5
const PIVOT_Z = 0.22
const BULKHEAD_Z = -ROWS * ROW + 0.25
const YOUR_ROW = 31

/** A point on a seat back: `up` along it, `out` from its rear face. */
function onBack(x: number, z: number, up: number, out: number): [number, number, number] {
  const c = Math.cos(RECLINE)
  const s = Math.sin(RECLINE)
  return [x, PIVOT_Y + up * c - out * s, z + PIVOT_Z + up * s + out * c]
}

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Seat fabric: deep navy with a woven texture and a small diamond motif. */
function fabric() {
  const t = canvas(128, 128, (g) => {
    g.fillStyle = '#26305a'
    g.fillRect(0, 0, 128, 128)
    const r = seeded(5)
    for (let i = 0; i < 2400; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)'
      g.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1)
    }
    g.strokeStyle = 'rgba(120,150,220,0.22)'
    g.lineWidth = 1.5
    for (let y = 0; y < 128; y += 32)
      for (let x = (y / 32) % 2 ? 16 : 0; x < 128; x += 32) {
        g.beginPath()
        g.moveTo(x + 16, y + 10)
        g.lineTo(x + 22, y + 16)
        g.lineTo(x + 16, y + 22)
        g.lineTo(x + 10, y + 16)
        g.closePath()
        g.stroke()
      }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(2, 3)
  return t
}

/** Cabin carpet: charcoal blue with a flecked pattern and a lighter runner. */
function carpet() {
  const t = canvas(256, 256, (g) => {
    g.fillStyle = '#2b2a44'
    g.fillRect(0, 0, 256, 256)
    const r = seeded(8)
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = ['rgba(255,255,255,0.05)', 'rgba(0,0,0,0.12)', 'rgba(140,120,220,0.08)'][Math.floor(r() * 3)]
      g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2)
    }
    g.strokeStyle = 'rgba(160,150,230,0.12)'
    g.lineWidth = 3
    for (let y = 0; y < 256; y += 64) {
      g.beginPath()
      g.moveTo(0, y + 32)
      g.bezierCurveTo(64, y, 192, y + 64, 256, y + 32)
      g.stroke()
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(3, 16)
  return t
}

/** The seat-back flight map: dark ocean, Japan's coast, the route into
 *  Haneda with the little plane near the end, distance and time left. */
export function flightMap() {
  return canvas(256, 150, (g) => {
    const sea = g.createLinearGradient(0, 0, 0, 150)
    sea.addColorStop(0, '#0b2a5c')
    sea.addColorStop(1, '#06183a')
    g.fillStyle = sea
    g.fillRect(0, 0, 256, 150)
    g.fillStyle = '#2f6a4a'
    g.beginPath()
    // A loose Honshu around Tokyo Bay.
    g.moveTo(256, 18)
    g.bezierCurveTo(210, 30, 190, 44, 168, 56)
    g.bezierCurveTo(150, 66, 140, 62, 132, 70)
    g.bezierCurveTo(140, 82, 150, 96, 142, 108)
    g.bezierCurveTo(128, 104, 118, 92, 106, 96)
    g.bezierCurveTo(80, 104, 50, 98, 0, 112)
    g.lineTo(0, 0)
    g.lineTo(256, 0)
    g.closePath()
    g.fill()
    g.strokeStyle = 'rgba(160,230,190,0.5)'
    g.lineWidth = 1
    g.stroke()
    // Route.
    g.strokeStyle = '#ffd34a'
    g.setLineDash([4, 3])
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(256, 140)
    g.quadraticCurveTo(190, 120, 128, 86)
    g.stroke()
    g.setLineDash([])
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.arc(128, 86, 3, 0, Math.PI * 2)
    g.fill()
    g.font = 'bold 10px sans-serif'
    g.fillText('TOKYO 東京', 92, 80)
    // The plane.
    g.save()
    g.translate(150, 98)
    g.rotate(-2.6)
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.moveTo(0, -7)
    g.lineTo(2, 0)
    g.lineTo(8, 3)
    g.lineTo(2, 3)
    g.lineTo(1, 7)
    g.lineTo(-1, 7)
    g.lineTo(-2, 3)
    g.lineTo(-8, 3)
    g.lineTo(-2, 0)
    g.closePath()
    g.fill()
    g.restore()
    g.fillStyle = 'rgba(0,0,0,0.55)'
    g.fillRect(0, 128, 256, 22)
    g.fillStyle = '#dfe9ff'
    g.font = '11px sans-serif'
    g.fillText('Haneda 羽田   42 km   0:12', 8, 143)
  })
}

/** The lit sign over every row: fasten seat belts and no smoking. */
function beltSign() {
  return canvas(128, 48, (g) => {
    g.fillStyle = '#1a1714'
    g.fillRect(0, 0, 128, 48)
    g.fillStyle = '#ffd88a'
    g.strokeStyle = '#ffd88a'
    g.lineWidth = 3
    // No smoking: a cigarette in a crossed circle.
    g.beginPath()
    g.arc(34, 24, 15, 0, Math.PI * 2)
    g.stroke()
    g.fillRect(22, 22, 22, 5)
    g.beginPath()
    g.moveTo(23, 13)
    g.lineTo(45, 35)
    g.stroke()
    // Seat belt: a buckle.
    g.beginPath()
    g.arc(94, 24, 15, 0, Math.PI * 2)
    g.stroke()
    g.fillRect(80, 21, 28, 6)
    g.fillStyle = '#1a1714'
    g.fillRect(90, 18, 8, 12)
    g.strokeRect(90, 18, 8, 12)
  })
}

/** Row number and seat letters on the bin edge. */
function rowLabel(row: number, letters: string) {
  return canvas(96, 32, (g) => {
    g.fillStyle = '#e8e6ee'
    g.fillRect(0, 0, 96, 32)
    g.fillStyle = '#3a3a52'
    g.font = 'bold 20px sans-serif'
    g.fillText(String(row), 8, 24)
    g.font = '14px sans-serif'
    g.fillText(letters, 44, 23)
  })
}

/** Exit sign over the galley: 非常口 EXIT, glowing green. */
function exitSign() {
  return canvas(256, 64, (g) => {
    g.fillStyle = '#0d1a10'
    g.fillRect(0, 0, 256, 64)
    g.fillStyle = '#6bff9a'
    g.font = 'bold 34px sans-serif'
    g.fillText('非常口', 20, 46)
    g.fillText('EXIT', 150, 46)
  })
}

/** The disembarkation card on your tray, half filled in. */
export function landingCard() {
  return canvas(256, 170, (g) => {
    g.fillStyle = '#f4f1e8'
    g.fillRect(0, 0, 256, 170)
    g.fillStyle = '#7a2a3a'
    g.fillRect(0, 0, 256, 22)
    g.fillStyle = '#fff'
    g.font = 'bold 11px sans-serif'
    g.fillText('外国人入国記録  DISEMBARKATION CARD', 8, 15)
    g.strokeStyle = '#b8b2a4'
    g.lineWidth = 1
    g.fillStyle = '#6a6458'
    g.font = '8px sans-serif'
    const rows = ['氏名 Name', '生年月日 Date of Birth', '現住所 Home Address', '渡航目的 Purpose of Visit', '日本の連絡先 Address in Japan']
    rows.forEach((label, i) => {
      const y = 36 + i * 25
      g.fillText(label, 8, y)
      g.strokeRect(8, y + 3, 240, 14)
    })
    // Your handwriting so far: a name and a birthday.
    g.fillStyle = '#1d2a6a'
    g.font = 'italic 12px serif'
    g.fillText('— — — —', 14, 50)
    g.fillText('12 / 04 / 1995', 14, 75)
  })
}

/** Frost and specks on the outer window pane, clear in the middle. */
function frost() {
  return canvas(
    128,
    160,
    (g) => {
      const r = seeded(13)
      const grd = g.createRadialGradient(64, 80, 49, 64, 80, 100)
      grd.addColorStop(0, 'rgba(220,230,255,0)')
      grd.addColorStop(1, 'rgba(170,190,255,0.17)')
      g.fillStyle = grd
      g.fillRect(0, 0, 128, 160)
      for (let i = 0; i < 140; i++) {
        g.fillStyle = `rgba(230,240,255,${0.05 + r() * 0.14})`
        const x = r() * 128
        const y = 154 - r() * 10 - Math.pow(x / 64 - 1, 2) * 17
        g.beginPath()
        g.arc(x, y, 0.2 + r() * 0.6, 0, Math.PI * 2)
        g.fill()
      }
    },
    false,
  )
}

/** One cabin wall panel with its window hole, bezel and seams. */
export function wallTexture(winZ: number[], winY: number, winW: number, winH: number) {
  const W = 16
  const H = 1.9
  const pxm = 240
  return canvas(W * pxm, Math.round(H * pxm), (g) => {
    const grd = g.createLinearGradient(0, 0, 0, H * pxm)
    grd.addColorStop(0, '#dcd9e4')
    grd.addColorStop(0.55, '#ccc8d6')
    grd.addColorStop(1, '#a29db2')
    g.fillStyle = grd
    g.fillRect(0, 0, W * pxm, H * pxm)
    // A fine grain on the plastic.
    const r = seeded(21)
    for (let i = 0; i < 30000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'
      g.fillRect(r() * W * pxm, r() * H * pxm, 2, 2)
    }
    g.strokeStyle = 'rgba(80,76,100,0.28)'
    g.lineWidth = 2
    const top = (y: number) => (H - (y - 0.25)) * pxm
    for (const z of winZ) {
      const u = (3 - (z + ROW / 2)) * pxm
      g.beginPath()
      g.moveTo(u, 0)
      g.lineTo(u, H * pxm)
      g.stroke()
    }
    for (const z of winZ) {
      const cx = (3 - z) * pxm
      const cy = top(winY)
      const rr = (w: number, h: number, rad: number) => {
        g.beginPath()
        g.roundRect(cx - (w * pxm) / 2, cy - (h * pxm) / 2, w * pxm, h * pxm, rad * pxm)
      }
      // A soft shadow under the bezel, the bezel, its lip, then the hole.
      g.fillStyle = 'rgba(40,36,60,0.25)'
      rr(winW + 0.13, winH + 0.15, 0.13)
      g.fill()
      const bz = g.createLinearGradient(cx, cy - (winH * pxm) / 2, cx, cy + (winH * pxm) / 2)
      bz.addColorStop(0, '#d2cfdc')
      bz.addColorStop(1, '#b4b0c2')
      g.fillStyle = bz
      rr(winW + 0.1, winH + 0.12, 0.12)
      g.fill()
      g.strokeStyle = 'rgba(60,56,80,0.4)'
      g.lineWidth = 3
      rr(winW + 0.03, winH + 0.04, 0.11)
      g.stroke()
      // The shade's little finger grip, above the window.
      g.fillStyle = 'rgba(60,56,80,0.35)'
      g.fillRect(cx - 0.03 * pxm, cy - (winH / 2 + 0.045) * pxm, 0.06 * pxm, 0.012 * pxm)
      g.globalCompositeOperation = 'destination-out'
      g.fillStyle = '#000'
      rr(winW, winH, 0.1)
      g.fill()
      g.globalCompositeOperation = 'source-over'
    }
  })
}

// ---------------------------------------------------------------------------

/** Every seat in the cabin, instanced part by part. */
function Seats() {
  const tex = useMemo(() => ({ fabric: fabric(), map: flightMap() }), [])
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex])
  const seats = useMemo(() => {
    const out: { x: number; z: number; row: number; col: number }[] = []
    for (let row = -1; row < ROWS; row++) SEAT_X.forEach((x, col) => out.push({ x, z: -row * ROW, row, col }))
    return out
  }, [])
  const r = useMemo(() => seeded(17), [])
  const tilt: [number, number, number] = [RECLINE, 0, 0]
  const magazines = useMemo(() => seats.map(() => ['#c9473a', '#2f6db0', '#e8c547', '#3a8a5c'][Math.floor(r() * 4)]), [seats, r])
  return (
    <group>
      {/* Seat cushions and backs, in fabric. */}
      <Instances limit={seats.length} castShadow receiveShadow>
        <SoftBox args={[0.46, 0.13, 0.48]} />
        <meshStandardMaterial map={tex.fabric} roughness={0.95} />
        {seats.map((s, i) => (
          <Instance key={i} position={[s.x, 0.356, s.z - 0.02]} />
        ))}
      </Instances>
      <Instances limit={seats.length} castShadow receiveShadow>
        <SoftBox args={[0.46, 0.8, 0.11]} />
        <meshStandardMaterial map={tex.fabric} roughness={0.95} />
        {seats.map((s, i) => (
          <Instance key={i} position={onBack(s.x, s.z, 0.4, 0)} rotation={tilt} />
        ))}
      </Instances>
      {/* The hard plastic shell on the back of each seat. */}
      <Instances limit={seats.length} receiveShadow>
        <boxGeometry args={[0.47, 0.72, 0.03]} />
        <meshStandardMaterial color="#b9b6c4" roughness={0.6} />
        {seats.map((s, i) => (
          <Instance key={i} position={onBack(s.x, s.z, 0.38, 0.065)} rotation={tilt} />
        ))}
      </Instances>
      {/* Headrests with their wings, and the white covers. */}
      <Instances limit={seats.length} castShadow>
        <SoftBox args={[0.42, 0.22, 0.13]} />
        <meshStandardMaterial map={tex.fabric} roughness={0.95} />
        {seats.map((s, i) => (
          <Instance key={i} position={onBack(s.x, s.z, 0.92, 0)} rotation={tilt} />
        ))}
      </Instances>
      <Instances limit={seats.length}>
        <boxGeometry args={[0.38, 0.2, 0.02]} />
        <meshStandardMaterial color="#efece4" roughness={1} />
        {seats.map((s, i) => (
          <Instance key={i} position={onBack(s.x, s.z, 0.9, 0.075)} rotation={tilt} />
        ))}
      </Instances>
      {/* Stitched cover edge and the service light below each display. */}
      <Instances limit={seats.length}>
        <boxGeometry args={[0.38, 0.009, 0.004]} />
        <meshBasicMaterial color="#847ea3" />
        {seats.map((s, i) => (
          <Instance key={i} position={onBack(s.x, s.z, 0.826, 0.086)} rotation={tilt} />
        ))}
      </Instances>
      <Instances limit={seats.length}>
        <boxGeometry args={[0.042, 0.004, 0.003]} />
        <meshBasicMaterial color={new THREE.Color('#77b5ff').multiplyScalar(2)} toneMapped={false} />
        {seats.map((s, i) => (
          <Instance key={i} position={onBack(s.x + 0.084, s.z, 0.487, 0.084)} rotation={tilt} />
        ))}
      </Instances>
      {/* The screen: the flight map. */}
      <Instances limit={seats.length}>
        <planeGeometry args={[0.22, 0.13]} />
        <meshBasicMaterial map={tex.map} toneMapped={false} />
        {seats.map((s, i) => (
          <Instance key={i} position={onBack(s.x, s.z, 0.56, 0.082)} rotation={tilt} />
        ))}
      </Instances>
      <Instances limit={seats.length}>
        <boxGeometry args={[0.25, 0.16, 0.01]} />
        <meshStandardMaterial color="#1b1c24" roughness={0.3} />
        {seats.map((s, i) => (
          <Instance key={i} position={onBack(s.x, s.z, 0.56, 0.076)} rotation={tilt} />
        ))}
      </Instances>
      {/* Tray table (stowed), its latch, the seat pocket and the magazine. */}
      <Instances limit={seats.length}>
        <boxGeometry args={[0.38, 0.26, 0.012]} />
        <meshStandardMaterial color="#a9a6b6" roughness={0.5} />
        {seats.map((s, i) => (
          <Instance key={i} position={onBack(s.x, s.z, 0.27, 0.086)} rotation={tilt} />
        ))}
      </Instances>
      <Instances limit={seats.length}>
        <boxGeometry args={[0.05, 0.018, 0.02]} />
        <meshStandardMaterial color="#55536a" />
        {seats.map((s, i) => (
          <Instance key={i} position={onBack(s.x, s.z, 0.42, 0.095)} rotation={tilt} />
        ))}
      </Instances>
      <Instances limit={seats.length}>
        <boxGeometry args={[0.4, 0.16, 0.03]} />
        <meshStandardMaterial color="#3a3f5e" roughness={0.9} />
        {seats.map((s, i) => (
          <Instance key={i} position={onBack(s.x, s.z, 0.06, 0.095)} rotation={tilt} />
        ))}
      </Instances>
      <Instances limit={seats.length}>
        <boxGeometry args={[0.16, 0.05, 0.012]} />
        <meshStandardMaterial roughness={0.6} />
        {seats.map((s, i) => (
          <Instance key={i} position={onBack(s.x - 0.08, s.z, 0.15, 0.1)} rotation={tilt} color={magazines[i]} />
        ))}
      </Instances>
      {/* Armrests, each with its metal cap; legs and the floor track. */}
      <Instances limit={seats.length * 2}>
        <boxGeometry args={[0.05, 0.05, 0.42]} />
        <meshStandardMaterial color="#5a5870" roughness={0.6} />
        {seats.flatMap((s, i) => [-1, 1].map((k) => <Instance key={i * 2 + (k + 1) / 2} position={[s.x + k * 0.245, 0.64, s.z - 0.04]} />))}
      </Instances>
      <Instances limit={seats.length * 2}>
        <boxGeometry args={[0.055, 0.03, 0.06]} />
        <meshStandardMaterial color="#c8c8d4" metalness={0.8} roughness={0.3} />
        {seats.flatMap((s, i) => [-1, 1].map((k) => <Instance key={i * 2 + (k + 1) / 2} position={[s.x + k * 0.245, 0.66, s.z - 0.26]} />))}
      </Instances>
      <Instances limit={seats.length * 2}>
        <boxGeometry args={[0.04, 0.38, 0.04]} />
        <meshStandardMaterial color="#2a2a36" metalness={0.5} roughness={0.5} />
        {seats.flatMap((s, i) => [-1, 1].map((k) => <Instance key={i * 2 + (k + 1) / 2} position={[s.x + k * 0.18, 0.19, s.z - 0.05]} />))}
      </Instances>
    </group>
  )
}

/** The overhead bins on both sides, with the passenger service units
 *  (reading lights, vents, the seat-belt sign) underneath. */
function Bins() {
  const tex = useMemo(() => ({ belt: beltSign() }), [])
  const labels = useMemo(() => Array.from({ length: ROWS + 1 }, (_, i) => [rowLabel(YOUR_ROW - i, 'A B'), rowLabel(YOUR_ROW - i, 'D E F')]), [])
  useEffect(
    () => () => {
      tex.belt.dispose()
      labels.flat().forEach((t) => t.dispose())
    },
    [tex, labels],
  )
  const rows = useMemo(() => Array.from({ length: ROWS + 1 }, (_, i) => -i * ROW + 0.25), [])
  const lit = useMemo(() => {
    // A few reading lights on: someone's still reading.
    const r = seeded(29)
    return rows.map(() => [r() < 0.25, r() < 0.2, r() < 0.3])
  }, [rows])
  const sides = [
    { x: -0.18, w: 0.82, y: 2.0, psuX: 0.02 },
    { x: 1.96, w: 1.3, y: 2.0, psuX: 1.84 },
  ]
  return (
    <group>
      {sides.map((sd, k) => (
        <group key={k}>
          {/* Bin doors: rounded, one per row, with a latch. */}
          {rows.map((z, i) => (
            <group key={i}>
              <RoundedBox args={[sd.w, 0.36, ROW - 0.02]} radius={0.06} smoothness={3} position={[sd.x, sd.y + 0.08, z - ROW / 2]}>
                <meshStandardMaterial color="#ebe8f0" roughness={0.55} />
              </RoundedBox>
              <mesh position={[k ? sd.x - sd.w / 2 - 0.002 : sd.x + sd.w / 2 + 0.002, sd.y + 0.16, z - ROW / 2]} rotation={[0, k ? -Math.PI / 2 : Math.PI / 2, 0]}>
                <planeGeometry args={[0.16, 0.035]} />
                <meshStandardMaterial color="#8a889c" roughness={0.4} metalness={0.4} />
              </mesh>
              {/* Row number on the bin edge. */}
              <mesh position={[k ? sd.x - sd.w / 2 - 0.003 : sd.x + sd.w / 2 + 0.003, sd.y - 0.04, z - 0.12]} rotation={[0, k ? -Math.PI / 2 : Math.PI / 2, 0]}>
                <planeGeometry args={[0.1, 0.034]} />
                <meshBasicMaterial map={labels[i][k]} />
              </mesh>
            </group>
          ))}
          {/* The service unit strip under the bins. */}
          <mesh position={[sd.x, sd.y - 0.115, -ROWS * ROW * 0.5 + 0.25]} receiveShadow>
            <boxGeometry args={[sd.w * 0.92, 0.03, ROWS * ROW + ROW]} />
            <meshStandardMaterial color="#d6d3de" roughness={0.6} />
          </mesh>
          {rows.map((z, i) => (
            <group key={'p' + i} position={[sd.psuX, sd.y - 0.132, z - 0.35]}>
              {[-0.16, 0, 0.16].map((dx, j) => (
                <group key={j} position={[dx, 0, 0]}>
                  {/* Reading light lens: warm and bright when on. */}
                  <mesh rotation={[Math.PI / 2, 0, 0]}>
                    <circleGeometry args={[0.022, 16]} />
                    <meshBasicMaterial color={lit[i][j] ? new THREE.Color('#fff1c8').multiplyScalar(4) : '#bdbac8'} toneMapped={false} side={THREE.DoubleSide} />
                  </mesh>
                  {/* Air vent. */}
                  <mesh position={[0, -0.006, 0.07]}>
                    <cylinderGeometry args={[0.018, 0.022, 0.016, 12]} />
                    <meshStandardMaterial color="#9a98aa" metalness={0.5} roughness={0.35} />
                  </mesh>
                </group>
              ))}
              {/* Seat-belt sign, lit: we're landing. */}
              <mesh position={[0, -0.002, 0.18]} rotation={[Math.PI / 2, 0, k ? Math.PI : 0]}>
                <planeGeometry args={[0.12, 0.045]} />
                <meshBasicMaterial map={tex.belt} toneMapped={false} side={THREE.DoubleSide} color={new THREE.Color(1.6, 1.6, 1.6)} />
              </mesh>
              {/* The reading light's cone, when on. */}
              {lit[i].map((on, j) =>
                on ? <spotLight key={j} position={[[-0.16, 0, 0.16][j], -0.02, 0]} target-position={[sd.psuX + [-0.16, 0, 0.16][j], 0, z - 0.4]} angle={0.32} penumbra={0.8} intensity={1.6} distance={2.4} color="#ffe2b0" /> : null,
              )}
            </group>
          ))}
          {/* Blue mood light washing up from the top of the bins. */}
          <mesh position={[k ? sd.x - sd.w / 2 + 0.05 : sd.x + sd.w / 2 - 0.05, sd.y + 0.27, -ROWS * ROW * 0.5]}>
            <boxGeometry args={[0.02, 0.012, ROWS * ROW + ROW * 2]} />
            <meshBasicMaterial color={new THREE.Color('#7f7aff').multiplyScalar(2.6)} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Window shades (yours open, others at different heights) and the outer
 *  pane with frost in its corners, behind each hole in the wall. */
function Shades({ winZ, winY, winW, winH }: { winZ: number[]; winY: number; winW: number; winH: number }) {
  const fr = useMemo(() => frost(), [])
  useEffect(() => () => fr.dispose(), [fr])
  const shut = useMemo(() => {
    const r = seeded(31)
    return winZ.map((z) => (Math.abs(z) < 0.5 ? 0 : r() < 0.35 ? 0.4 + r() * 0.6 : r() < 0.2 ? 0.15 : 0))
  }, [winZ])
  return (
    <group>
      {winZ.map((z, i) => (
        <group key={i}>
          {shut[i] > 0 && (
            <mesh position={[WALL - 0.025, winY + winH / 2 - (winH * shut[i]) / 2, z]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[winW + 0.02, winH * shut[i]]} />
              <meshStandardMaterial color="#d8d4e2" roughness={0.8} />
            </mesh>
          )}
          {/* The window's tunnel, and the outer pane. */}
          <mesh position={[WALL - 0.001, winY, z]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[winW, winH]} />
            <meshBasicMaterial map={fr} transparent depthWrite={false} opacity={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** The floor: carpet, the aisle path lights, and the galley ahead with
 *  its curtain and glowing exit sign. */
function FloorAndGalley() {
  const tex = useMemo(() => ({ carpet: carpet(), exit: exitSign() }), [])
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex])
  const curtain = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    // The curtain sways with the plane.
    if (curtain.current) curtain.current.rotation.z = Math.sin(clock.elapsedTime * 0.9) * 0.015
  })
  return (
    <group>
      <mesh position={[(WALL + RIGHT_WALL) / 2, 0.002, -4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[RIGHT_WALL - WALL, 14]} />
        <meshStandardMaterial map={tex.carpet} roughness={1} />
      </mesh>
      {/* Floor path lighting along both sides of the aisle. */}
      {[0.6, 1.02].map((x) => (
        <mesh key={x} position={[x, 0.006, -4]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.012, 14]} />
          <meshBasicMaterial color={new THREE.Color('#ffe7b0').multiplyScalar(1.8)} toneMapped={false} />
        </mesh>
      ))}
      {/* Bulkhead with the galley curtain and the exit sign. */}
      <mesh position={[0.1, 1.2, BULKHEAD_Z - 0.4]}>
        <boxGeometry args={[1.6, 2.4, 0.08]} />
        <meshStandardMaterial color="#cfccd8" roughness={0.7} />
      </mesh>
      <mesh position={[2.15, 1.2, BULKHEAD_Z - 0.4]}>
        <boxGeometry args={[1.0, 2.4, 0.08]} />
        <meshStandardMaterial color="#cfccd8" roughness={0.7} />
      </mesh>
      <mesh ref={curtain} position={[1.22, 1.15, BULKHEAD_Z - 0.38]}>
        <planeGeometry args={[0.66, 1.9, 12, 1]} />
        <meshStandardMaterial color="#3d3a72" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[1.22, 2.25, BULKHEAD_Z - 0.35]}>
        <planeGeometry args={[0.32, 0.08]} />
        <meshBasicMaterial map={tex.exit} toneMapped={false} color={new THREE.Color(2, 2, 2)} />
      </mesh>
      {/* Warm galley light spilling out over the curtain. */}
      <pointLight position={[1.22, 2.1, BULKHEAD_Z - 0.6]} color="#ffd9a0" intensity={0.8} distance={2.5} />
    </group>
  )
}

const HIDE = import.meta.env.DEV ? (new URLSearchParams(location.search).get('hide') ?? '').split(',') : []
const shown = (k: string) => !HIDE.includes(k)

/** The cabin shell, everything but the seats' people. */
export function Cabin({ winZ, winY, winW, winH, wall }: { winZ: number[]; winY: number; winW: number; winH: number; wall: THREE.Texture }) {
  return (
    <group>
      {/* Ceiling, the right-hand wall, the curve over the window wall. */}
      <mesh position={[(WALL + RIGHT_WALL) / 2, 2.45, -4]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[RIGHT_WALL - WALL, 14]} />
        <meshStandardMaterial color="#c4c0d2" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      {/* A center ceiling light panel, dimmed for landing. */}
      <mesh position={[0.85, 2.44, -4]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.5, 14]} />
        <meshBasicMaterial color={new THREE.Color('#8e88d8').multiplyScalar(0.9)} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[RIGHT_WALL - 0.016, 1.89, -4]}>
        <boxGeometry args={[0.04, 0.026, 14]} />
        <meshBasicMaterial color={new THREE.Color('#96acff').multiplyScalar(1.7)} toneMapped={false} />
      </mesh>
      <mesh position={[RIGHT_WALL, 1.2, -4]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[14, 2.5]} />
        <meshStandardMaterial color="#55588f" roughness={0.95} />
      </mesh>
      <mesh position={[WALL + 0.12, 2.25, -4]} rotation={[0, Math.PI / 2, -0.6]}>
        <planeGeometry args={[14, 0.5]} />
        <meshStandardMaterial color="#c9c5d4" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      <mesh visible={shown('wall')} position={[WALL, 1.2, -5]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[16, 1.9]} />
        <meshStandardMaterial map={wall} alphaTest={0.5} side={THREE.DoubleSide} roughness={0.85} />
      </mesh>
      {/* The sidewall below the panel down to the carpet (the city showed
          through the gap under your tray). */}
      <mesh position={[WALL + 0.01, 0.14, -4]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[14, 0.3]} />
        <meshStandardMaterial color="#77749a" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      {/* The sidewall below the windows: a heater grille along the floor. */}
      <mesh position={[WALL + 0.02, 0.12, -4]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[14, 0.1]} />
        <meshStandardMaterial color="#5c586e" roughness={0.8} />
      </mesh>
      {shown('shades') && <Shades winZ={winZ} winY={winY} winW={winW} winH={winH} />}
      {shown('bins') && <Bins />}
      {shown('seats') && <Seats />}
      {shown('floor') && <FloorAndGalley />}
    </group>
  )
}

/** Your tray table: a cup of green tea, a wrapped rice cracker, the
 *  landing card with a pen. And Nodoka's paperback on her armrest. */
export function YourTray() {
  const card = useMemo(() => landingCard(), [])
  useEffect(() => () => card.dispose(), [card])
  return (
    <group>
      <mesh position={[-0.3, 0.74, -0.52]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.02, 0.3]} />
        <meshStandardMaterial color="#a19eb0" roughness={0.5} />
      </mesh>
      {/* Tea: paper cup, the green surface. */}
      <mesh position={[-0.42, 0.795, -0.58]} castShadow>
        <cylinderGeometry args={[0.035, 0.027, 0.09, 16, 1, true]} />
        <meshStandardMaterial color="#f4f1ea" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-0.42, 0.825, -0.58]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.033, 16]} />
        <meshStandardMaterial color="#9bb05a" roughness={0.2} />
      </mesh>
      {/* Senbei in its wrapper. */}
      <mesh position={[-0.42, 0.757, -0.45]} rotation={[0, 0.4, 0]}>
        <boxGeometry args={[0.07, 0.012, 0.05]} />
        <meshStandardMaterial color="#c0392b" roughness={0.4} metalness={0.2} />
      </mesh>
      {/* The landing card and a pen across it. */}
      <mesh position={[-0.24, 0.752, -0.5]} rotation={[-Math.PI / 2, 0, 0.12]}>
        <planeGeometry args={[0.15, 0.1]} />
        <meshStandardMaterial map={card} roughness={0.9} />
      </mesh>
      <mesh position={[-0.22, 0.757, -0.49]} rotation={[0, 0.9, Math.PI / 2]}>
        <cylinderGeometry args={[0.004, 0.004, 0.13, 8]} />
        <meshStandardMaterial color="#1d2a6a" roughness={0.3} />
      </mesh>
      {/* Nodoka's paperback, face down on the armrest between you. */}
      <mesh position={[0.02, 0.68, -0.12]} rotation={[0, 0.2, 0]}>
        <boxGeometry args={[0.08, 0.015, 0.12]} />
        <meshStandardMaterial color="#e3d7b8" roughness={0.9} />
      </mesh>
      <mesh position={[0.02, 0.69, -0.12]} rotation={[0, 0.2, 0]}>
        <boxGeometry args={[0.082, 0.004, 0.122]} />
        <meshStandardMaterial color="#7a3046" roughness={0.7} />
      </mesh>
    </group>
  )
}

/** The left wing, seen past the window: swept back, a winglet with the red
 *  navigation light, a white strobe flashing twice, flaps that run out for
 *  landing. In cabin space (it doesn't move with the city). */
export function Wing({ flaps }: { flaps: React.RefObject<number> }) {
  const strobe = useRef<THREE.Mesh>(null)
  const strobeLight = useRef<THREE.PointLight>(null)
  const flap = useRef<THREE.Group>(null)
  const geo = useMemo(() => {
    // Plan form: root at the fuselage, swept toward the tip.
    const s = new THREE.Shape()
    s.moveTo(0, 0) // root leading edge (x out, y = aft)
    s.lineTo(-15.5, 9.5) // tip leading edge
    s.lineTo(-15.8, 11) // tip trailing edge
    s.lineTo(-3.5, 7.2)
    s.lineTo(0, 7.2) // root trailing edge
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 })
    // Shape is in x/y; lay it flat with y → +z (aft), thickness up.
    g.rotateX(Math.PI / 2)
    return g
  }, [])
  useEffect(() => () => geo.dispose(), [geo])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime % 1.4
    const on = t < 0.05 || (t > 0.16 && t < 0.21)
    if (strobe.current) strobe.current.visible = on
    if (strobeLight.current) strobeLight.current.intensity = on ? 60 : 0
    if (flap.current) flap.current.rotation.x = -(flaps.current ?? 0) * 0.45
  })
  return (
    <group position={[-2.0, -0.55, -1.6]}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial color="#424969" roughness={0.43} metalness={0.27} />
      </mesh>
      {/* Panel lines and the walkway markings near the root. */}
      <mesh position={[-1.4, 0.1, 3.2]} rotation={[-Math.PI / 2, 0, 0.55]}>
        <planeGeometry args={[0.02, 6]} />
        <meshBasicMaterial color="#2a2d36" />
      </mesh>
      {/* Flaps along the inner trailing edge. */}
      <group ref={flap} position={[-1.8, -0.05, 7.2]}>
        <mesh position={[0, 0, 0.45]}>
          <boxGeometry args={[3.4, 0.12, 0.9]} />
          <meshStandardMaterial color="#20232b" roughness={0.5} metalness={0.3} />
        </mesh>
      </group>
      {/* Winglet. */}
      <mesh position={[-15.7, 0.9, 10.4]} rotation={[0, 0, -0.18]}>
        <boxGeometry args={[0.12, 2.0, 1.2]} />
        <meshStandardMaterial color="#424969" roughness={0.43} metalness={0.27} />
      </mesh>
      {/* Navigation light (red, left wing), strobe beside it. */}
      <mesh position={[-15.85, 0.12, 9.9]}>
        <sphereGeometry args={[0.12, 8, 6]} />
        <meshBasicMaterial color={new THREE.Color('#ff2a1a').multiplyScalar(5)} toneMapped={false} />
      </mesh>
      <pointLight position={[-15.6, 0.4, 9.9]} color="#ff3a2a" intensity={6} distance={6} />
      <mesh ref={strobe} position={[-15.9, 0.12, 10.5]}>
        <sphereGeometry args={[0.16, 8, 6]} />
        <meshBasicMaterial color={new THREE.Color('#ffffff').multiplyScalar(8)} toneMapped={false} />
      </mesh>
      <pointLight ref={strobeLight} position={[-15.2, 0.8, 10.4]} color="#ffffff" intensity={0} distance={14} />
      {/* The engine under the wing: only the top of its nacelle shows. */}
      <mesh position={[-5.2, -1.0, 2.6]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.05, 0.95, 4.2, 20]} />
        <meshStandardMaterial color="#4a4e5a" roughness={0.4} metalness={0.4} />
      </mesh>
    </group>
  )
}
