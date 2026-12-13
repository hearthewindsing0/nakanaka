import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { liftView } from '../elevator'
import { randomLook } from '../character'
import { Person } from './RoomPeople'
import { CLUB_D, CLUB_LEVEL, FLOOR_H, KAMASUTRA, clubTime, kamasutraPlan, type KamasutraPlan, type PlanSign } from './kamasutra'
import type { Focus } from '../World'

// Inside KAMASUTRA: the little hall off the street with the mailboxes, the
// building's directory and the elevator; and up on 4F the club, dark, with
// the round stage and its pole in the middle under a pink spot, round
// booths in black leather open toward it, the bar along the back glowing
// blue, the two private rooms behind velvet curtains, the restroom in the
// corner, and the register by the elevator. No ceilings over the rooms
// (seen only from below), so the camera above can look in.

const WALL_H = 2.6
const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", sans-serif'
const PINK = '#ff2e88'

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat = false) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d')!)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** Black tiles with a faint shine. */
const floorTex = () =>
  canvasTexture(
    256,
    256,
    (c) => {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const n = Math.abs(Math.sin((i * 7 + j) * 12.9898) * 43758.5) % 1
          c.fillStyle = `rgb(${18 + n * 10},${14 + n * 8},${22 + n * 10})`
          c.fillRect(i * 64, j * 64, 64, 64)
        }
      c.fillStyle = 'rgba(255,255,255,0.05)'
      for (let k = 0; k <= 256; k += 64) {
        c.fillRect(k, 0, 1, 256)
        c.fillRect(0, k, 256, 1)
      }
    },
    true,
  )

/** Deep plum walls with a damask-ish pattern. */
const wallTex = () =>
  canvasTexture(
    256,
    256,
    (c) => {
      c.fillStyle = '#2a0f22'
      c.fillRect(0, 0, 256, 256)
      c.strokeStyle = 'rgba(200,120,170,0.12)'
      c.lineWidth = 3
      for (let x = 0; x < 256; x += 64)
        for (let y = 0; y < 256; y += 64) {
          c.beginPath()
          c.ellipse(x + 32, y + 32, 14, 24, 0, 0, Math.PI * 2)
          c.stroke()
        }
      c.fillStyle = '#120610'
      c.fillRect(0, 236, 256, 20)
    },
    true,
  )

/** The building's directory by the elevator (テナント案内). */
const tenantsTex = () =>
  canvasTexture(256, 384, (c) => {
    c.fillStyle = '#1b1b1b'
    c.fillRect(0, 0, 256, 384)
    c.fillStyle = '#e8e8e8'
    c.textAlign = 'center'
    c.font = `700 26px ${GOTHIC}`
    c.fillText('テナント案内', 128, 44)
    const rows: [string, string, string?][] = [
      ['5F', 'BAR 楓'],
      ['4F', 'KAMASUTRA', PINK],
      ['3F', 'スナック 和'],
      ['2F', '居酒屋 ほたる'],
      ['1F', '空室'],
    ]
    rows.forEach(([f, n, col], i) => {
      const y = 104 + i * 58
      c.fillStyle = '#444'
      c.fillRect(16, y - 34, 224, 50)
      c.fillStyle = '#e8e8e8'
      c.textAlign = 'left'
      c.font = `800 26px ${GOTHIC}`
      c.fillText(f, 28, y)
      c.fillStyle = col ?? '#e8e8e8'
      c.font = `700 24px ${GOTHIC}`
      c.fillText(n, 82, y)
    })
  })

/** The price system board by the register (料金システム). */
const systemTex = () =>
  canvasTexture(256, 384, (c) => {
    c.fillStyle = '#0d0d0d'
    c.fillRect(0, 0, 256, 384)
    c.strokeStyle = '#d4af37'
    c.lineWidth = 4
    c.strokeRect(8, 8, 240, 368)
    c.fillStyle = '#d4af37'
    c.textAlign = 'center'
    c.font = `800 28px ${GOTHIC}`
    c.fillText('料金システム', 128, 52)
    c.font = `600 18px ${GOTHIC}`
    c.fillStyle = '#f2e6c4'
    ;['SET 60分 ¥5,000', '(飲み放題)', '延長 30分 ¥3,000', 'LADY DRINK ¥1,500', 'VIP ROOM 30分 ¥10,000', 'CHAMPAGNE ¥30,000〜'].forEach((t, i) => c.fillText(t, 128, 104 + i * 38))
    c.font = `500 14px ${GOTHIC}`
    c.fillStyle = '#9a8f78'
    c.fillText('別途サービス料20%・TAX 8%', 128, 350)
  })

/** The back bar: shelves of lit bottles. */
const backBarTex = () =>
  canvasTexture(512, 256, (c) => {
    c.fillStyle = '#05060c'
    c.fillRect(0, 0, 512, 256)
    for (const y of [70, 150, 230]) {
      const g = c.createLinearGradient(0, y - 60, 0, y)
      g.addColorStop(0, 'rgba(40,90,255,0)')
      g.addColorStop(1, 'rgba(60,120,255,0.55)')
      c.fillStyle = g
      c.fillRect(0, y - 60, 512, 60)
      c.fillStyle = '#9fb8ff'
      c.fillRect(0, y, 512, 4)
      for (let x = 10; x < 500; x += 22) {
        const n = Math.abs(Math.sin(x * 3.1 + y) * 999) % 1
        c.fillStyle = ['#c9822b', '#3d6b2f', '#e8e2d0', '#6b1f2a', '#d8b65a'][Math.floor(n * 5)]
        const h = 30 + n * 18
        c.fillRect(x, y - h, 12, h)
        c.fillRect(x + 4, y - h - 10, 4, 10)
      }
    }
  })

/** Pink neon over the stage. */
const neonTex = () =>
  canvasTexture(512, 128, (c) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, 512, 128)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `italic 800 70px Georgia, serif`
    c.shadowColor = PINK
    c.shadowBlur = 24
    c.fillStyle = '#ffd1e6'
    c.fillText('Kamasutra', 256, 66)
  })

/** Blacked-out windows on the front wall. */
const windowTex = () =>
  canvasTexture(
    256,
    256,
    (c) => {
      c.fillStyle = '#2a0f22'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = '#07070a'
      c.fillRect(24, 40, 208, 150)
      c.fillStyle = '#120610'
      c.fillRect(0, 236, 256, 20)
    },
    true,
  )

/** A hanging label (like the station signs): the sign's text. */
const labelTex = (t: string) =>
  canvasTexture(384, 144, (c) => {
    c.fillStyle = 'rgba(10,6,12,0.92)'
    c.fillRect(0, 0, 384, 144)
    c.strokeStyle = PINK
    c.lineWidth = 6
    c.strokeRect(4, 4, 376, 136)
    c.fillStyle = '#ffe3f0'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 52px ${GOTHIC}`
    c.fillText(t, 192, 74, 350)
  })

/** An annular wedge of a round couch (`r0` to `r1`), `h` tall, leaving
 *  out `gap` radians round `open` (0 = +b). In the a-b plane, from y = 0. */
function couchGeometry(r0: number, r1: number, h: number, open: number, gap: number) {
  const t0 = open + gap / 2
  const t1 = open + Math.PI * 2 - gap / 2
  const s = new THREE.Shape()
  const pt = (r: number, t: number): [number, number] => [r * Math.sin(t), -r * Math.cos(t)]
  const N = 28
  s.moveTo(...pt(r1, t0))
  for (let i = 1; i <= N; i++) s.lineTo(...pt(r1, t0 + ((t1 - t0) * i) / N))
  for (let i = N; i >= 0; i--) s.lineTo(...pt(r0, t0 + ((t1 - t0) * i) / N))
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 4 })
  g.rotateX(-Math.PI / 2)
  return g
}

function Booth({ a, b, open, leather, table, glow }: { a: number; b: number; open: number; leather: THREE.Material; table: THREE.Material; glow: THREE.Material }) {
  const seat = useMemo(() => couchGeometry(0.55, 1.0, 0.42, open, 1.9), [open])
  const back = useMemo(() => couchGeometry(0.9, 1.05, 0.95, open, 1.9), [open])
  useEffect(() => () => (seat.dispose(), back.dispose()), [seat, back])
  return (
    <group position={[a, 0, b]}>
      <mesh geometry={seat} material={leather} />
      <mesh geometry={back} material={leather} />
      <mesh position={[0, 0.5, 0]} material={table}>
        <cylinderGeometry args={[0.38, 0.38, 0.04, 28]} />
      </mesh>
      <mesh position={[0, 0.25, 0]} material={table}>
        <cylinderGeometry args={[0.06, 0.14, 0.5, 12]} />
      </mesh>
      {/* A candle glass and two drinks. */}
      <mesh position={[0, 0.56, 0]} material={glow}>
        <cylinderGeometry args={[0.035, 0.035, 0.07, 10]} />
      </mesh>
      {[0.18, -0.16].map((x) => (
        <mesh key={x} position={[x, 0.57, 0.12]}>
          <cylinderGeometry args={[0.03, 0.03, 0.1, 10]} />
          <meshLambertMaterial color="#c9822b" transparent opacity={0.8} />
        </mesh>
      ))}
    </group>
  )
}

/** A wall from (a0, b0) to (a1, b1), `h` tall. */
function Wall({ a0, b0, a1, b1, h = WALL_H, mat, thick = 0.12 }: { a0: number; b0: number; a1: number; b1: number; h?: number; mat: THREE.Material; thick?: number }) {
  const len = Math.hypot(a1 - a0, b1 - b0)
  if (len < 0.02) return null
  return (
    <mesh position={[(a0 + a1) / 2, h / 2, (b0 + b1) / 2]} rotation-y={-Math.atan2(b1 - b0, a1 - a0)} material={mat}>
      <boxGeometry args={[len + thick, h, thick]} />
    </mesh>
  )
}

/** The shaft's front at one floor: wall either side of the opening, the
 *  landing doors (open when the car is here), and the floor number. */
function Landing({ plan, level, doors, mat, steel }: { plan: KamasutraPlan; level: number; doors: React.RefObject<(THREE.Mesh | null)[]>; mat: THREE.Material; steel: THREE.Material }) {
  const { shaft, car } = plan
  const b = shaft.b0
  return (
    <>
      <Wall a0={shaft.a0} b0={b} a1={car.a0} b1={b} mat={mat} />
      <Wall a0={car.a1} b0={b} a1={shaft.a1} b1={b} mat={mat} />
      <mesh position={[(car.a0 + car.a1) / 2, (WALL_H + 2.1) / 2, b]} material={mat}>
        <boxGeometry args={[car.a1 - car.a0, WALL_H - 2.1, 0.12]} />
      </mesh>
      {[0, 1].map((i) => (
        <mesh key={i} ref={(m) => void (doors.current[level * 2 + i] = m)} position={[0, 1.05, b - 0.08]} material={steel}>
          <boxGeometry args={[(car.a1 - car.a0) / 2, 2.1, 0.04]} />
        </mesh>
      ))}
      {/* Call button. */}
      <mesh position={[car.a1 + 0.12 * Math.sign(car.a1 || 1), 1.1, b - 0.07]}>
        <boxGeometry args={[0.08, 0.14, 0.02]} />
        <meshBasicMaterial color="#ffb347" />
      </mesh>
    </>
  )
}

export function KamasutraRoom({ it, now, focus }: { it: Interior; now: Date; focus: React.RefObject<Focus> }) {
  const plan = useMemo(() => kamasutraPlan(it.place), [it.place])
  const top = CLUB_LEVEL * FLOOR_H
  const open = clubTime(now) !== 'closed'
  const show = clubTime(now) === 'open'
  const mats = useMemo(() => {
    const floor = floorTex()
    floor.repeat.set(4, 4)
    const wall = wallTex()
    wall.repeat.set(4, 1)
    const win = windowTex()
    win.repeat.set(4, 1)
    const sign = (s: PlanSign) => new THREE.MeshBasicMaterial({ map: labelTex(KAMASUTRA.signs[s.key].t), transparent: true, side: THREE.DoubleSide })
    return {
      floor: new THREE.MeshStandardMaterial({ map: floor, roughness: 0.25, metalness: 0.1 }),
      hallFloor: new THREE.MeshLambertMaterial({ color: '#6b6560' }),
      hallWall: new THREE.MeshLambertMaterial({ color: '#d8d2c8' }),
      wall: new THREE.MeshLambertMaterial({ map: wall }),
      front: new THREE.MeshLambertMaterial({ map: win }),
      leather: new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.35, metalness: 0.05 }),
      table: new THREE.MeshStandardMaterial({ color: '#0a0a0a', roughness: 0.1, metalness: 0.4 }),
      stage: new THREE.MeshStandardMaterial({ color: '#111014', roughness: 0.15, metalness: 0.3 }),
      chrome: new THREE.MeshStandardMaterial({ color: '#e8e8f0', roughness: 0.08, metalness: 1 }),
      steel: new THREE.MeshStandardMaterial({ color: '#a7abb2', roughness: 0.35, metalness: 0.8 }),
      mirror: new THREE.MeshStandardMaterial({ color: '#cfd6de', roughness: 0.05, metalness: 1 }),
      neonRing: new THREE.MeshBasicMaterial({ color: PINK, toneMapped: false }),
      blue: new THREE.MeshBasicMaterial({ color: '#4d7cff', toneMapped: false }),
      glow: new THREE.MeshBasicMaterial({ color: '#ffcf7a', toneMapped: false }),
      velvet: new THREE.MeshLambertMaterial({ color: '#6d0f2b', side: THREE.DoubleSide }),
      white: new THREE.MeshLambertMaterial({ color: '#f2f2f2' }),
      gold: new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.3, metalness: 0.9 }),
      ceiling: new THREE.MeshLambertMaterial({ color: '#0b0709', side: THREE.BackSide }),
      tenants: new THREE.MeshBasicMaterial({ map: tenantsTex() }),
      system: new THREE.MeshBasicMaterial({ map: systemTex() }),
      backBar: new THREE.MeshBasicMaterial({ map: backBarTex(), toneMapped: false }),
      neon: new THREE.MeshBasicMaterial({ map: neonTex(), transparent: true, blending: THREE.AdditiveBlending, toneMapped: false }),
      mailbox: new THREE.MeshStandardMaterial({ color: '#9ea3a8', roughness: 0.5, metalness: 0.6 }),
      signs: plan.signs.map(sign),
    }
  }, [plan])
  useEffect(
    () => () => {
      for (const m of Object.values(mats))
        for (const x of Array.isArray(m) ? m : [m]) {
          const mm = x as THREE.MeshBasicMaterial
          mm.map?.dispose()
          mm.dispose()
        }
    },
    [mats],
  )
  const { room, hall, car, shaft, stage, counter, host, vips, side } = plan
  const D = CLUB_D
  const A = (x: number) => side * x
  const doors = useRef<(THREE.Mesh | null)[]>([])
  const carRef = useRef<THREE.Group>(null)
  const floors = useRef<(THREE.Group | null)[]>([])
  const dancer = useRef<THREE.Group>(null)
  const ball = useRef<THREE.Mesh>(null)
  const spot = useRef<THREE.SpotLight>(null)
  const pole = useRef<THREE.Mesh>(null)
  const aim = useMemo(() => new THREE.Vector3(), [])
  const dancerLook = useMemo(() => ({ ...randomLook(() => 0.37), longHair: true, height: 1.07 }), [])
  useFrame(({ clock }) => {
    const v = liftView.kamasutra
    const carZ = (v?.z ?? it.z) - it.z
    if (carRef.current) carRef.current.position.y = carZ
    // Landing doors: open on the floor the car is at.
    const half = (car.a1 - car.a0) / 2
    for (let level = 0; level < 2; level++) {
      const y = level ? top : 0
      const o = v && Math.abs(carZ - y) < 0.05 ? v.open : 0
      for (let i = 0; i < 2; i++) {
        const d = doors.current[level * 2 + i]
        if (!d) continue
        const s = i ? 1 : -1
        d.position.x = (car.a0 + car.a1) / 2 + s * (half / 2 + o * half * 0.95)
      }
    }
    // Only the floor you're on (or riding to) shows.
    const rel = (focus.current.z ?? it.z) - it.z
    if (floors.current[0]) floors.current[0].visible = rel < 2.5
    if (floors.current[1]) floors.current[1].visible = rel > top - 3.5
    const t = clock.elapsedTime
    if (dancer.current) {
      const a = t * 0.6
      dancer.current.position.set(stage.a + Math.sin(a) * 0.42, stage.h, stage.b + Math.cos(a) * 0.42)
      dancer.current.rotation.y = a + Math.PI / 2 + Math.sin(t * 1.7) * 0.4
      dancer.current.rotation.z = Math.sin(t * 1.3) * 0.12
    }
    if (ball.current) ball.current.rotation.y = t * 0.5
    if (spot.current && pole.current) {
      spot.current.intensity = 22 + Math.sin(t * 2.2) * 6
      pole.current.getWorldPosition(aim)
      spot.current.target.position.set(aim.x, aim.y - 1.2, aim.z)
      spot.current.target.updateMatrixWorld()
    }
  })
  const sa = (shaft.a0 + shaft.a1) / 2
  const vipSofa = plan.boxes.filter((b) => b.kind === 'vipSofa')
  return (
    <group>
      {/* Street level: the hall off the street. */}
      <group ref={(g) => void (floors.current[0] = g)}>
        <mesh rotation-x={-Math.PI / 2} position={[(hall.a0 + hall.a1) / 2, 0.01, hall.b1 / 2]} material={mats.hallFloor}>
          <planeGeometry args={[hall.a1 - hall.a0, hall.b1]} />
        </mesh>
        <Wall a0={hall.a0} b0={0} a1={hall.a0} b1={shaft.b0} mat={mats.hallWall} />
        <Wall a0={hall.a1} b0={0} a1={hall.a1} b1={shaft.b0} mat={mats.hallWall} />
        <Landing plan={plan} level={0} doors={doors} mat={mats.hallWall} steel={mats.steel} />
        <Wall a0={shaft.a0} b0={shaft.b0} a1={shaft.a0} b1={shaft.b1} mat={mats.hallWall} />
        <Wall a0={shaft.a1} b0={shaft.b0} a1={shaft.a1} b1={shaft.b1} mat={mats.hallWall} />
        <Wall a0={shaft.a0} b0={shaft.b1} a1={shaft.a1} b1={shaft.b1} mat={mats.hallWall} />
        {/* The directory on one wall, the mailboxes on the other. */}
        <mesh position={[hall.a0 + 0.07, 1.45, 1.6]} rotation-y={Math.PI / 2} material={mats.tenants}>
          <planeGeometry args={[0.5, 0.75]} />
        </mesh>
        <mesh position={[hall.a1 - 0.12, 1.2, 1.4]} material={mats.mailbox}>
          <boxGeometry args={[0.12, 0.6, 0.9]} />
        </mesh>
        <mesh rotation-x={Math.PI / 2} position={[(hall.a0 + hall.a1) / 2, WALL_H, hall.b1 / 2]} material={mats.ceiling}>
          <planeGeometry args={[hall.a1 - hall.a0, hall.b1]} />
        </mesh>
        <pointLight position={[0, 2.3, 1.6]} intensity={2.5} distance={5} decay={1.2} color="#fff1d6" />
      </group>

      {/* The car: rides between the floors. */}
      <group ref={carRef}>
        <mesh rotation-x={-Math.PI / 2} position={[sa, 0.015, (car.b0 + car.b1) / 2]}>
          <planeGeometry args={[car.a1 - car.a0, car.b1 - car.b0]} />
          <meshLambertMaterial color="#5a4a3a" />
        </mesh>
        <mesh position={[sa, 1.2, car.b1 - 0.02]} rotation-y={Math.PI} material={mats.mirror}>
          <planeGeometry args={[car.a1 - car.a0, 2.0]} />
        </mesh>
        <mesh position={[sa, 0.9, car.b1 - 0.06]} material={mats.steel}>
          <boxGeometry args={[car.a1 - car.a0 - 0.1, 0.04, 0.04]} />
        </mesh>
        {/* The buttons, 1 to 5. */}
        <mesh position={[car.a1 - 0.04, 1.15, car.b0 + 0.3]} rotation-y={-Math.PI / 2}>
          <planeGeometry args={[0.16, 0.4]} />
          <meshBasicMaterial color="#20252b" />
        </mesh>
        <mesh position={[car.a1 - 0.045, 1.2, car.b0 + 0.3]} rotation-y={-Math.PI / 2}>
          <circleGeometry args={[0.025, 12]} />
          <meshBasicMaterial color="#ffb347" toneMapped={false} />
        </mesh>
      </group>

      {/* 4F: the club. */}
      <group position-y={top} ref={(g) => void (floors.current[1] = g)}>
        <mesh rotation-x={-Math.PI / 2} position={[(room.a0 + room.a1) / 2, 0.01, D / 2]} material={mats.floor} receiveShadow>
          <planeGeometry args={[room.a1 - room.a0, D]} />
        </mesh>
        <Wall a0={room.a0} b0={0} a1={room.a1} b1={0} mat={mats.front} />
        <Wall a0={room.a0} b0={D} a1={room.a1} b1={D} mat={mats.wall} />
        <Wall a0={room.a0} b0={0} a1={room.a0} b1={D} mat={mats.wall} />
        <Wall a0={room.a1} b0={0} a1={room.a1} b1={D} mat={mats.wall} />
        <Landing plan={plan} level={1} doors={doors} mat={mats.wall} steel={mats.gold} />
        <Wall a0={shaft.a0} b0={shaft.b0} a1={shaft.a0} b1={shaft.b1} mat={mats.wall} />
        <Wall a0={shaft.a1} b0={shaft.b0} a1={shaft.a1} b1={shaft.b1} mat={mats.wall} />
        <Wall a0={shaft.a0} b0={shaft.b1} a1={shaft.a1} b1={shaft.b1} mat={mats.wall} />
        {plan.walls.map((w, i) => (
          <mesh key={i} position={[w.a, WALL_H / 2, w.b]} material={mats.wall}>
            <boxGeometry args={[w.ha * 2 + 0.06, WALL_H, w.hb * 2 + 0.06]} />
          </mesh>
        ))}

        {/* The stage, its ring of pink light, the pole, and the mirror ball. */}
        <mesh position={[stage.a, stage.h / 2, stage.b]} material={mats.stage}>
          <cylinderGeometry args={[stage.r, stage.r, stage.h, 40]} />
        </mesh>
        <mesh position={[stage.a, stage.h - 0.04, stage.b]} rotation-x={Math.PI / 2} material={mats.neonRing}>
          <torusGeometry args={[stage.r - 0.03, 0.025, 8, 48]} />
        </mesh>
        <mesh ref={pole} position={[stage.a, (stage.h + WALL_H) / 2, stage.b]} material={mats.chrome}>
          <cylinderGeometry args={[0.025, 0.025, WALL_H - stage.h, 12]} />
        </mesh>
        <mesh ref={ball} position={[stage.a + A(1.6), WALL_H - 0.3, stage.b - 1.4]} material={mats.mirror}>
          <icosahedronGeometry args={[0.16, 1]} />
        </mesh>
        <mesh position={[stage.a, 2.05, D - 0.07]} rotation-y={Math.PI} material={mats.neon}>
          <planeGeometry args={[2.4, 0.6]} />
        </mesh>
        <spotLight ref={spot} position={[stage.a, WALL_H + 0.8, stage.b - 0.6]} angle={0.55} penumbra={0.6} intensity={24} distance={8} decay={1.2} color="#ff4fa3" />
        {show && (
          <group ref={dancer}>
            <Person look={dancerLook} position={[0, 0, 0]} face={0} female dress={{ outfit: 'skirt', top: '#e8e8f0', bottom: '#0a0a0a', body: 'tall-elegant', height: 'tall', hair: 'long', hairColor: '#b0124f' }} />
          </group>
        )}

        {/* The booths. */}
        {plan.booths.map((bt, i) => (
          <Booth key={i} a={bt.a} b={bt.b} open={bt.open} leather={mats.leather} table={mats.table} glow={mats.glow} />
        ))}

        {/* The bar: black counter with a blue strip, stools, the lit back bar. */}
        <mesh position={[counter.a, counter.h / 2, counter.b]} material={mats.table}>
          <boxGeometry args={[counter.ha * 2, counter.h, counter.hb * 2]} />
        </mesh>
        <mesh position={[counter.a, 0.12, counter.b - counter.hb - 0.005]} material={mats.blue}>
          <boxGeometry args={[counter.ha * 2, 0.03, 0.01]} />
        </mesh>
        {[-0.8, 0, 0.8].map((x) => (
          <group key={x} position={[counter.a + x, 0, counter.b - 0.7]}>
            <mesh position={[0, 0.72, 0]} material={mats.leather}>
              <cylinderGeometry args={[0.19, 0.19, 0.08, 16]} />
            </mesh>
            <mesh position={[0, 0.36, 0]} material={mats.chrome}>
              <cylinderGeometry args={[0.03, 0.18, 0.7, 12]} />
            </mesh>
          </group>
        ))}
        <mesh position={[counter.a, 1.45, D - 0.08]} rotation-y={Math.PI} material={mats.backBar}>
          <planeGeometry args={[counter.ha * 2, 1.1]} />
        </mesh>

        {/* The register by the elevator, and the price board. */}
        <mesh position={[host.a, host.h / 2, host.b]} material={mats.table}>
          <boxGeometry args={[host.ha * 2, host.h, host.hb * 2]} />
        </mesh>
        <mesh position={[host.a, host.h + 0.01, host.b]} material={mats.gold}>
          <boxGeometry args={[host.ha * 2 + 0.04, 0.02, host.hb * 2 + 0.04]} />
        </mesh>
        <mesh position={[A(1.0), 1.5, 0.08]} material={mats.system}>
          <planeGeometry args={[0.6, 0.9]} />
        </mesh>

        {/* The private rooms: a couch and a table each, velvet curtains
            half drawn across the doors. */}
        {vips.map((v, i) => {
          const s = vipSofa[i]
          return (
            <group key={i}>
              {s && (
                <>
                  <mesh position={[s.a, 0.22, s.b]} material={mats.leather}>
                    <boxGeometry args={[s.ha * 2, 0.44, s.hb * 2]} />
                  </mesh>
                  <mesh position={[s.a, 0.6, s.b + s.hb - 0.08]} material={mats.leather}>
                    <boxGeometry args={[s.ha * 2, 0.8, 0.16]} />
                  </mesh>
                  <mesh position={[s.a, 0.45, s.b - 0.75]} material={mats.table}>
                    <boxGeometry args={[0.9, 0.04, 0.45]} />
                  </mesh>
                </>
              )}
              <mesh position={[v.door[0] + 0.15, 1.2, v.b0 - 0.02]} material={mats.velvet}>
                <planeGeometry args={[0.32, 2.4]} />
              </mesh>
              <mesh position={[v.door[1] - 0.12, 1.2, v.b0 - 0.02]} material={mats.velvet}>
                <planeGeometry args={[0.26, 2.4]} />
              </mesh>
            </group>
          )
        })}

        {/* The restroom: a toilet, a little sink and its mirror. */}
        {plan.boxes
          .filter((b) => b.kind === 'toilet' || b.kind === 'sink')
          .map((b, i) => (
            <mesh key={i} position={[b.a, b.h / 2, b.b]} material={mats.white}>
              <boxGeometry args={[b.ha * 2, b.h, b.hb * 2]} />
            </mesh>
          ))}
        <mesh position={[A(0.45), 1.45, D - 0.07]} rotation-y={Math.PI} material={mats.mirror}>
          <planeGeometry args={[0.45, 0.6]} />
        </mesh>

        {/* The hanging labels. */}
        {plan.signs.map((s, i) =>
          s.level === CLUB_LEVEL ? (
            <mesh key={i} position={[s.a, WALL_H + 0.15, s.b]} rotation={[1.05, Math.PI, 0]} material={mats.signs[i]}>
              <planeGeometry args={[1.2, 0.45]} />
            </mesh>
          ) : null,
        )}

        {/* The lights: low and colored, bright only on the stage and the
            back bar. Dimmer when the club is shut. */}
        <ambientLight intensity={open ? 0.16 : 0.08} color="#b98ab0" />
        <pointLight position={[counter.a, 2.2, D - 1]} intensity={open ? 4 : 1} distance={6} decay={1.2} color="#4d7cff" />
        <pointLight position={[A(4.5), 2.3, 1.4]} intensity={open ? 3.5 : 1} distance={7} decay={1.2} color="#c23cff" />
        <pointLight position={[A(1.0), 2.3, 1.6]} intensity={open ? 2.5 : 1} distance={5} decay={1.2} color="#ffb070" />
      </group>
    </group>
  )
}
