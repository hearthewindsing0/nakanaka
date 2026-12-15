// El Café Latino, outside and in. Outside: red script neon over the door,
// planters along the front, the evening's lesson on a stand board. At
// street level, the bar under a band of Aztec pattern, blue-lit fridges, a
// multicolored neon sign on bare brick. Down the stairs: the dance floor
// under strings of party lights and a turning disco ball, the DJ at the
// back, a bench along the wall, the second bar (see latino.ts). Only the
// floor you're on is drawn, so the camera sees into it; the band plays
// while it's open (salsaBeat.ts).
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { CLUB_H, DEPTH, LATINO, ROOM_H, latinoFront, latinoOpen, latinoPlan } from './latino'
import type { Front } from './kit'
import { Blk, Floor, GOTHIC, Plaques, Wall, noise, paint, planks, useFront, useMats, useTextures, type FrontKit } from './Kit3D'
import { useSalsaBeat } from './salsaBeat'

const SCRIPT = '"Brush Script MT", "Segoe Script", "Lucida Handwriting", cursive'
const NEON = ['#ff2e63', '#ffd23f', '#3ef0ff', '#7dff6a', '#ff7a1a', '#c86bff']

/** Script neon: glowing letters on black (black so only the tube glows). */
function neonTex(text: string, sub: string, colors: string[]) {
  return paint(1024, 320, (c) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, 1024, 320)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `700 150px ${SCRIPT}`
    const chars = [...text]
    const widths = chars.map((ch) => c.measureText(ch).width)
    let x = 512 - widths.reduce((a, b) => a + b, 0) / 2
    chars.forEach((ch, i) => {
      const col = colors[i % colors.length]
      c.shadowColor = col
      c.shadowBlur = 28
      c.fillStyle = col
      c.fillText(ch, x + widths[i] / 2, 140)
      c.shadowBlur = 0
      c.fillStyle = '#ffffff'
      c.globalAlpha = 0.5
      c.font = `700 150px ${SCRIPT}`
      c.fillText(ch, x + widths[i] / 2, 140)
      c.globalAlpha = 1
      x += widths[i]
    })
    if (sub) {
      c.font = `800 54px ${GOTHIC}`
      c.shadowColor = '#3ef0ff'
      c.shadowBlur = 20
      c.fillStyle = '#3ef0ff'
      c.fillText(sub, 512, 262)
    }
  })
}

/** The lesson board by the door. */
function boardTex() {
  return paint(256, 384, (c) => {
    c.fillStyle = '#111'
    c.fillRect(0, 0, 256, 384)
    c.fillStyle = '#ffd23f'
    c.textAlign = 'center'
    c.font = `700 40px ${SCRIPT}`
    c.fillText('Salsa', 128, 56)
    c.fillStyle = '#fff'
    c.font = `800 22px ${GOTHIC}`
    c.fillText('SALSA & BACHATA', 128, 98)
    c.fillText('LESSON 19:30〜', 128, 136)
    c.fillStyle = '#ff2e63'
    c.fillText('PARTY 21:00〜', 128, 174)
    c.fillStyle = '#fff'
    c.font = `700 20px ${GOTHIC}`
    c.fillText('初心者歓迎！', 128, 222)
    c.fillText('¥1,500 (1 drink)', 128, 262)
    c.fillStyle = '#3ef0ff'
    c.fillText('FRI・SAT 〜5:00', 128, 310)
    c.fillStyle = '#7dff6a'
    c.fillText('B1 DANCE FLOOR ↓', 128, 352)
  })
}

function drawFront(_f: Front, k: FrontKit) {
  const glowMat = (t: THREE.Texture, extra: THREE.MeshLambertMaterialParameters = {}) => {
    const m = k.bin.add(new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0, ...extra }))
    k.glow.push(m)
    return m
  }
  // White tiled front round the door, the glass door with the bar's light
  // through it.
  const white = k.see(k.bin.add(new THREE.MeshLambertMaterial({ color: '#e9e6df' })))
  k.put(new THREE.PlaneGeometry(4.4, 1.0), white, 0, -0.03, 2.85, Math.PI)
  const inside = glowMat(
    k.bin.add(
      paint(128, 256, (c) => {
        const g = c.createLinearGradient(0, 0, 0, 256)
        g.addColorStop(0, '#2a1650')
        g.addColorStop(1, '#0d3550')
        c.fillStyle = g
        c.fillRect(0, 0, 128, 256)
        for (let i = 0; i < 18; i++) {
          c.fillStyle = NEON[i % NEON.length]
          c.beginPath()
          c.arc(8 + ((i * 37) % 112), 14 + ((i * 11) % 20), 3, 0, Math.PI * 2)
          c.fill()
        }
      }),
    ),
  )
  k.put(new THREE.PlaneGeometry(1.3, 2.3), inside, 0, -0.04, 1.15, Math.PI)
  k.put(new THREE.BoxGeometry(1.42, 0.08, 0.1), k.bin.add(new THREE.MeshLambertMaterial({ color: '#2b2b2b' })), 0, -0.06, 2.32)
  // The red script neon over the door.
  const neon = glowMat(k.bin.add(neonTex('El Café Latino', '', ['#ff2448'])), { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  k.put(new THREE.PlaneGeometry(3.6, 1.12), neon, 0, -0.12, 2.9, Math.PI)
  // Planters along the front with leafy plants.
  const box = k.bin.add(new THREE.MeshLambertMaterial({ color: '#6b4a30' }))
  const leaf = k.bin.add(new THREE.MeshLambertMaterial({ color: '#3f7a3a' }))
  for (const s of [-1, 1]) {
    k.put(new THREE.BoxGeometry(1.2, 0.5, 0.45), box, s * 1.6, -0.35, 0.25)
    for (let i = 0; i < 3; i++) k.put(new THREE.SphereGeometry(0.28, 8, 6), leaf, s * (1.2 + i * 0.4), -0.35, 0.65 + (i % 2) * 0.12)
  }
  // The stand board.
  const board = glowMat(k.bin.add(boardTex()))
  k.put(new THREE.PlaneGeometry(0.5, 0.75), board, -1.0, -0.85, 0.7, Math.PI)
  k.put(new THREE.BoxGeometry(0.54, 0.8, 0.04), k.bin.add(new THREE.MeshLambertMaterial({ color: '#111' })), -1.0, -0.82, 0.67)
}

export function LatinoFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, latinoFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

/** A band of Aztec steps and zigzags in brown, tan and terracotta. */
function aztecTex() {
  return paint(
    256,
    64,
    (c) => {
      c.fillStyle = '#5a3a24'
      c.fillRect(0, 0, 256, 64)
      c.fillStyle = '#d9b07a'
      c.fillRect(0, 4, 256, 4)
      c.fillRect(0, 56, 256, 4)
      for (let x = 0; x < 256; x += 32) {
        c.fillStyle = '#c4622d'
        c.beginPath()
        c.moveTo(x, 50)
        c.lineTo(x + 8, 42)
        c.lineTo(x + 8, 34)
        c.lineTo(x + 16, 26)
        c.lineTo(x + 16, 18)
        c.lineTo(x + 24, 26)
        c.lineTo(x + 24, 34)
        c.lineTo(x + 32, 42)
        c.lineTo(x + 32, 50)
        c.fill()
        c.fillStyle = '#e8d4a8'
        c.fillRect(x + 14, 30, 4, 12)
      }
    },
    true,
  )
}

function brickTex() {
  return paint(
    128,
    128,
    (c) => {
      c.fillStyle = '#5b2e22'
      c.fillRect(0, 0, 128, 128)
      for (let row = 0; row < 8; row++)
        for (let col = 0; col < 4; col++) {
          const n = noise(row * 5 + col)
          c.fillStyle = `rgb(${150 + n * 40},${70 + n * 20},${50 + n * 14})`
          c.fillRect(col * 32 + (row % 2) * 16 - 16 + 1, row * 16 + 1, 30, 14)
        }
    },
    true,
  )
}

/** Back bar: bottles over glass-fronted fridges lit blue. */
function barBackTex(w: number) {
  const PX = 80
  return paint(Math.max(256, Math.round(w * PX)), 256, (c, cw) => {
    c.fillStyle = '#16121a'
    c.fillRect(0, 0, cw, 256)
    const cols = ['#f3d08a', '#7ec8e3', '#e05a47', '#fff2c8', '#9be07a', '#d9a066']
    for (let shelf = 0; shelf < 2; shelf++) {
      const y = 20 + shelf * 54
      c.fillStyle = 'rgba(255,200,120,0.25)'
      c.fillRect(0, y, cw, 46)
      for (let x = 4; x < cw - 10; x += 12) {
        const n = noise(x + shelf * 31)
        c.fillStyle = cols[Math.floor(n * 97) % cols.length]
        c.fillRect(x, y + 46 - 30 - n * 10, 8, 30 + n * 10)
      }
      c.fillStyle = '#3a2a1c'
      c.fillRect(0, y + 46, cw, 4)
    }
    for (let x = 0; x < cw; x += 96) {
      c.fillStyle = '#1f6fd6'
      c.fillRect(x + 4, 140, 88, 112)
      c.fillStyle = 'rgba(255,255,255,0.25)'
      for (let r = 0; r < 4; r++) c.fillRect(x + 8, 150 + r * 26, 80, 3)
      c.fillStyle = '#e8eef5'
      for (let k = 0; k < 6; k++) c.fillRect(x + 10 + k * 13, 156 + (k % 2) * 26, 8, 18)
    }
  })
}

function parquetTex() {
  return paint(
    128,
    128,
    (c) => {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const n = noise(i * 4 + j)
          c.fillStyle = `rgb(${120 + n * 30},${80 + n * 20},${48 + n * 12})`
          c.fillRect(i * 32, j * 32, 32, 32)
          c.strokeStyle = 'rgba(30,15,5,0.5)'
          for (let k = 0; k < 4; k++) {
            c.beginPath()
            if ((i + j) % 2) {
              c.moveTo(i * 32 + k * 8, j * 32)
              c.lineTo(i * 32 + k * 8, j * 32 + 32)
            } else {
              c.moveTo(i * 32, j * 32 + k * 8)
              c.lineTo(i * 32 + 32, j * 32 + k * 8)
            }
            c.stroke()
          }
        }
    },
    true,
  )
}

/** Party lights: a string of colored bulbs from (a0, b0) to (a1, b1). */
function Bulbs({ a0, b0, a1, b1, y, mats }: { a0: number; b0: number; a1: number; b1: number; y: number; mats: THREE.Material[] }) {
  const n = Math.max(2, Math.round(Math.hypot(a1 - a0, b1 - b0) / 0.7))
  return (
    <group>
      {Array.from({ length: n }, (_, i) => {
        const t = i / (n - 1)
        const sag = Math.sin(t * Math.PI) * 0.12
        return (
          <mesh key={i} position={[a0 + (a1 - a0) * t, y - sag, b0 + (b1 - b0) * t]} material={mats[i % mats.length]}>
            <sphereGeometry args={[0.045, 6, 5]} />
          </mesh>
        )
      })}
    </group>
  )
}

export function LatinoRoom({ it, focus, now }: { it: Interior; focus?: React.RefObject<Focus>; now?: Date }) {
  const plan = useMemo(() => latinoPlan(it.place), [it.place])
  const { room, club, stair, dance, dj, bar1, bar2 } = plan
  const D = room.b1
  const CD = club.b1
  const y = -DEPTH
  const wellA = room.a0 + 1.35
  const tex = useTextures(
    () => ({
      tile: paint(64, 64, (c) => {
        c.fillStyle = '#2a2226'
        c.fillRect(0, 0, 64, 64)
        c.fillStyle = '#3a3034'
        c.fillRect(2, 2, 28, 28)
        c.fillRect(34, 34, 28, 28)
      }, true),
      aztec: aztecTex(),
      brick: brickTex(),
      back1: barBackTex(bar1.a1 - bar1.a0),
      back2: barBackTex(bar2.b1 - bar2.b0 + 0.6),
      sign: neonTex('el Café Latino', 'TOKYO', NEON),
      parquet: parquetTex(),
      club: paint(128, 128, (c) => planks(c, 128, 128, [34, 26, 30], 4, true), true),
    }),
    [plan],
  )
  const mats = useMats(
    () => ({
      wood: new THREE.MeshLambertMaterial({ color: '#3a241a' }),
      top: new THREE.MeshLambertMaterial({ color: '#6b4428' }),
      aztec: new THREE.MeshLambertMaterial({ map: tex.aztec }),
      steel: new THREE.MeshLambertMaterial({ color: '#9aa0a6' }),
      black: new THREE.MeshLambertMaterial({ color: '#141216' }),
      seat: new THREE.MeshLambertMaterial({ color: '#a3242c' }),
      back1: new THREE.MeshLambertMaterial({ map: tex.back1, emissive: '#ffffff', emissiveMap: tex.back1, emissiveIntensity: 0.6 }),
      back2: new THREE.MeshLambertMaterial({ map: tex.back2, emissive: '#ffffff', emissiveMap: tex.back2, emissiveIntensity: 0.6 }),
      sign: new THREE.MeshBasicMaterial({ map: tex.sign, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
      ball: new THREE.MeshStandardMaterial({ color: '#d8dde4', metalness: 0.9, roughness: 0.25, flatShading: true }),
      djNeon: new THREE.MeshBasicMaterial({ color: '#ff2e63', toneMapped: false }),
      step: new THREE.MeshLambertMaterial({ color: '#2e2a2c' }),
    }),
    [tex],
  )
  const bulbs = useMemo(() => NEON.map((c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false })), [])
  useEffect(() => () => bulbs.forEach((m) => m.dispose()), [bulbs])
  // Only the floor you're on.
  const upper = useRef<THREE.Group>(null)
  const lower = useRef<THREE.Group>(null)
  const ball = useRef<THREE.Mesh>(null)
  const colorA = useRef<THREE.PointLight>(null)
  const colorB = useRef<THREE.PointLight>(null)
  const [near, setNear] = useState(false)
  const open = now ? latinoOpen(now) : false
  useFrame(({ clock }) => {
    const f = focus?.current
    const z = f ? (f.z ?? it.z) - it.z : 0
    const down = z < -DEPTH / 2
    if (upper.current) upper.current.visible = !down
    if (lower.current) lower.current.visible = down
    const t = clock.elapsedTime
    if (ball.current) ball.current.rotation.y = t * 0.6
    if (colorA.current) colorA.current.color.setHSL((t * 0.07) % 1, 0.9, 0.55)
    if (colorB.current) colorB.current.color.setHSL((t * 0.07 + 0.5) % 1, 0.9, 0.55)
    const close = f ? Math.hypot(f.x - it.place.x, f.y - it.place.y) < 40 : false
    if (close !== near) setNear(close)
  })
  useSalsaBeat(open && near, it.place, focus)
  const ballGeo = useMemo(() => new THREE.IcosahedronGeometry(0.32, 2), [])
  useEffect(() => () => ballGeo.dispose(), [ballGeo])
  const mid1 = (wellA + room.a1) / 2
  return (
    <group>
      {/* The stairs down, seen from both floors. */}
      {Array.from({ length: 20 }, (_, k) => {
        const t = (k + 0.5) / 20
        return <Blk key={k} a={stair.a} b={stair.b0 + (stair.b1 - stair.b0) * t} ha={stair.w / 2} hb={(stair.b1 - stair.b0) / 40 + 0.01} h={0.08} y={y * t - 0.08} mat={mats.step} />
      })}
      <group ref={upper}>
        {plan.floors.slice(0, 3).map((f, i) => (
          <Floor key={i} r={f} tex={tex.tile} per={1.2} />
        ))}
        <Wall a0={room.a0} b0={0} a1={-0.65} b1={0} h={ROOM_H} glass />
        <Wall a0={0.65} b0={0} a1={room.a1} b1={0} h={ROOM_H} glass />
        <Wall a0={room.a0} b0={D} a1={room.a1} b1={D} h={ROOM_H} color="#2a2024" />
        <Wall a0={room.a0} b0={0} a1={room.a0} b1={D} h={ROOM_H} color="#2a2024" />
        <Wall a0={room.a1} b0={0} a1={room.a1} b1={D} h={ROOM_H} tex={tex.brick} per={1.4} />
        {/* The Aztec band along the walls. */}
        <mesh position={[room.a0 + 0.11, ROOM_H - 0.35, D / 2]} rotation-y={Math.PI / 2} material={mats.aztec}>
          <planeGeometry args={[D, 0.4]} />
        </mesh>
        <mesh position={[(room.a0 + room.a1) / 2, ROOM_H - 0.35, D - 0.11]} rotation-y={Math.PI} material={mats.aztec}>
          <planeGeometry args={[room.a1 - room.a0, 0.4]} />
        </mesh>
        {/* The neon sign on the brick. */}
        <mesh position={[room.a1 - 0.12, 1.75, Math.min(D - 2.6, 4.2)]} rotation-y={-Math.PI / 2} material={mats.sign}>
          <planeGeometry args={[2.6, 0.82]} />
        </mesh>
        <Bulbs a0={wellA} b0={0.3} a1={room.a1 - 0.2} b1={D - 0.3} y={ROOM_H - 0.1} mats={bulbs} />
        <pointLight position={[mid1, ROOM_H - 0.3, D * 0.4]} intensity={4} distance={10} decay={1.4} color="#ffcf9a" />
        <pointLight position={[(bar1.a0 + bar1.a1) / 2, ROOM_H - 0.3, D - 1.2]} intensity={4} distance={6} decay={1.4} color="#8fc8ff" />
      </group>
      <group ref={lower} visible={false}>
        <Floor r={plan.floors[3]} y={y} tex={tex.club} per={1.6} />
        <Floor r={plan.floors[4]} y={y} tex={tex.club} per={1.6} />
        <Floor r={dance} y={y + 0.01} tex={tex.parquet} per={1.4} />
        <Wall a0={club.a0} b0={club.b0} a1={club.a1} b1={club.b0} h={CLUB_H} y={y} color="#1c1820" />
        <Wall a0={club.a0} b0={CD} a1={club.a1} b1={CD} h={CLUB_H} y={y} color="#1c1820" />
        <Wall a0={club.a0} b0={club.b0} a1={club.a0} b1={CD} h={CLUB_H} y={y} color="#1c1820" />
        <Wall a0={club.a1} b0={club.b0} a1={club.a1} b1={CD} h={CLUB_H} y={y} color="#1c1820" />
        <Wall a0={wellA} b0={club.b0} a1={wellA} b1={stair.b1 - 1.6} h={1.6} y={y} color="#1c1820" />
        <mesh position={[(club.a0 + club.a1) / 2, y + CLUB_H - 0.4, CD - 0.11]} rotation-y={Math.PI} material={mats.aztec}>
          <planeGeometry args={[club.a1 - club.a0, 0.4]} />
        </mesh>
        <mesh position={[club.a0 + 0.11, y + CLUB_H - 0.4, (stair.b1 + CD) / 2]} rotation-y={Math.PI / 2} material={mats.aztec}>
          <planeGeometry args={[CD - stair.b1, 0.4]} />
        </mesh>
        {/* Strings of lights criss-crossing over the floor. */}
        {[0, 1, 2, 3].map((k) => (
          <Bulbs key={k} a0={club.a0 + 0.3} b0={club.b0 + 1 + k * ((CD - club.b0 - 2) / 3)} a1={club.a1 - 0.3} b1={club.b0 + 1 + (3 - k) * ((CD - club.b0 - 2) / 3)} y={y + CLUB_H - 0.15} mats={bulbs} />
        ))}
        {/* The disco ball. */}
        <mesh ref={ball} geometry={ballGeo} position={[(dance.a0 + dance.a1) / 2, y + CLUB_H - 0.7, (dance.b0 + dance.b1) / 2]} material={mats.ball} />
        <mesh position={[(dance.a0 + dance.a1) / 2, y + CLUB_H - 0.2, (dance.b0 + dance.b1) / 2]} material={mats.black}>
          <cylinderGeometry args={[0.01, 0.01, 0.4, 4]} />
        </mesh>
        <pointLight ref={colorA} position={[dance.a0 + 1, y + CLUB_H - 0.5, dance.b0 + 1]} intensity={6} distance={9} decay={1.3} />
        <pointLight ref={colorB} position={[dance.a1 - 1, y + CLUB_H - 0.5, dance.b1 - 1]} intensity={6} distance={9} decay={1.3} />
        <pointLight position={[bar2.a, y + CLUB_H - 0.4, (bar2.b0 + bar2.b1) / 2]} intensity={4} distance={6} decay={1.4} color="#8fc8ff" />
        <pointLight position={[dj.a, y + 2.2, dj.b]} intensity={3} distance={5} decay={1.4} color="#ff7ab0" />
      </group>
      {plan.boxes.map((s, i) => {
        const by = s.y ?? 0
        const node = (() => {
          switch (s.kind) {
            case 'rail':
              return <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={by} mat={mats.steel} cast={false} />
            case 'desk':
            case 'hightable':
              return (
                <group>
                  <Blk a={s.a} b={s.b} ha={s.kind === 'desk' ? s.ha : 0.05} hb={s.kind === 'desk' ? s.hb : 0.05} h={s.h - 0.04} y={by} mat={mats.wood} />
                  <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.04} y={by + s.h - 0.04} mat={mats.top} />
                </group>
              )
            case 'backbar':
              return (
                <group>
                  <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={by} mat={mats.black} />
                  {by === 0 ? (
                    <mesh position={[s.a, by + 1.25, s.b - s.hb - 0.01]} rotation-y={Math.PI} material={mats.back1}>
                      <planeGeometry args={[s.ha * 2, 2.1]} />
                    </mesh>
                  ) : (
                    <mesh position={[s.a - s.ha - 0.01, by + 1.15, s.b]} rotation-y={-Math.PI / 2} material={mats.back2}>
                      <planeGeometry args={[s.hb * 2, 2.0]} />
                    </mesh>
                  )}
                </group>
              )
            case 'counter':
            case 'counter2':
            case 'cabinet':
              return (
                <group>
                  <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={by} mat={mats.wood} />
                  <Blk a={s.a} b={s.b} ha={s.ha + 0.05} hb={s.hb + 0.05} h={0.05} y={by + s.h} mat={mats.top} />
                  {s.kind === 'counter' && (
                    <mesh position={[s.a, by + 0.55, s.b - s.hb - 0.01]} rotation-y={Math.PI} material={mats.aztec}>
                      <planeGeometry args={[s.ha * 2, 0.35]} />
                    </mesh>
                  )}
                  {s.kind === 'counter2' && (
                    <mesh position={[s.a - s.ha - 0.01, by + 0.55, s.b]} rotation-y={-Math.PI / 2} material={mats.aztec}>
                      <planeGeometry args={[s.hb * 2, 0.35]} />
                    </mesh>
                  )}
                </group>
              )
            case 'stool':
              return (
                <group>
                  <mesh position={[s.a, by + s.h, s.b]} material={mats.seat}>
                    <cylinderGeometry args={[0.18, 0.18, 0.07, 12]} />
                  </mesh>
                  <mesh position={[s.a, by + s.h / 2, s.b]} material={mats.steel}>
                    <cylinderGeometry args={[0.03, 0.14, s.h, 6]} />
                  </mesh>
                </group>
              )
            case 'under':
              return <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={by} mat={mats.black} />
            case 'dj':
              return (
                <group>
                  <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={by} mat={mats.black} />
                  <mesh position={[s.a, by + 0.6, s.b - s.hb - 0.01]} rotation-y={Math.PI} material={mats.djNeon}>
                    <planeGeometry args={[s.ha * 2 - 0.1, 0.06]} />
                  </mesh>
                  <Blk a={s.a - 0.35} b={s.b} ha={0.2} hb={0.2} h={0.05} y={by + s.h} mat={mats.steel} cast={false} />
                  <Blk a={s.a + 0.35} b={s.b} ha={0.2} hb={0.2} h={0.05} y={by + s.h} mat={mats.steel} cast={false} />
                  {[-1, 1].map((k) => (
                    <Blk key={k} a={s.a + k * (s.ha + 0.45)} b={s.b + 0.1} ha={0.3} hb={0.3} h={1.5} y={by} mat={mats.black} />
                  ))}
                </group>
              )
            case 'bench':
              return (
                <group>
                  <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={by} mat={mats.seat} />
                </group>
              )
            case 'wc':
              return <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={by} color="#2c2630" />
            default:
              return null
          }
        })()
        if (!node) return null
        // Things downstairs go with the lower floor's visibility.
        return by < -1 ? <LowerOnly key={i} lower={lower}>{node}</LowerOnly> : <UpperOnly key={i} upper={upper}>{node}</UpperOnly>
      })}
      <UpperOnly upper={upper}>
        <Plaques plan={{ ...plan, signs: plan.signs.filter((s) => (s.y ?? 0) === 0) }} data={LATINO.signs} h={1.9} colors={['#1b1420', '#ffffff', '#ff5c8a']} />
      </UpperOnly>
      <LowerOnly lower={lower}>
        <Plaques plan={{ ...plan, signs: plan.signs.filter((s) => (s.y ?? 0) < 0) }} data={LATINO.signs} h={2.0} colors={['#1b1420', '#ffffff', '#3ef0ff']} />
      </LowerOnly>
      <ambientLight intensity={0.2} />
    </group>
  )
}

/** Shown only while its floor is (the group's visibility follows). */
function LowerOnly({ lower, children }: { lower: React.RefObject<THREE.Group | null>; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    if (g.current && lower.current) g.current.visible = lower.current.visible
  })
  return <group ref={g}>{children}</group>
}

function UpperOnly({ upper, children }: { upper: React.RefObject<THREE.Group | null>; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    if (g.current && upper.current) g.current.visible = upper.current.visible
  })
  return <group ref={g}>{children}</group>
}
