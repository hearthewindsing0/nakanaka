// Ichiran Roppongi, outside and in. Outside: the black and red sign over
// the stair door with the red 一蘭 mark and a tall lightbox sign down the
// building. Inside, up the stairs: the ticket machine, the seat board, and
// the booths in dark wood facing bamboo blinds (see ichiran.ts).
import { useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { ICHIRAN, ROOM_H, UP, ichiranFront, ichiranPlan } from './ichiran'
import type { Front } from './kit'
import { Blk, Floor, GOTHIC, MINCHO, Plaques, Wall, noise, paint, planks, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

const RED = '#c8161d'
const INK = '#141416'

/** The 一蘭 mark: red circle-ish badge with the name. */
function badge(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.fillStyle = RED
  c.beginPath()
  c.arc(x, y, s, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#fff'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `900 ${s * 0.95}px ${MINCHO}`
  c.fillText('一蘭', x, y + s * 0.04)
}

function fasciaTex() {
  return paint(1024, 192, (c) => {
    c.fillStyle = INK
    c.fillRect(0, 0, 1024, 192)
    badge(c, 110, 96, 74)
    c.fillStyle = '#f5efe2'
    c.textAlign = 'left'
    c.textBaseline = 'middle'
    c.font = `900 70px ${MINCHO}`
    c.fillText('天然とんこつラーメン', 210, 78)
    c.font = `700 30px ${GOTHIC}`
    c.fillStyle = '#e8b04a'
    c.fillText('2F  24時間営業  ICHIRAN', 214, 150)
  })
}

function towerTex() {
  return paint(128, 512, (c) => {
    c.fillStyle = INK
    c.fillRect(0, 0, 128, 512)
    badge(c, 64, 70, 52)
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.font = `900 56px ${MINCHO}`
    ;[...'とんこつ'].forEach((ch, i) => c.fillText(ch, 64, 170 + i * 66))
    c.fillStyle = RED
    c.fillRect(10, 450, 108, 50)
    c.fillStyle = '#fff'
    c.font = `800 34px ${GOTHIC}`
    c.fillText('2F', 64, 478)
  })
}

function drawFront(_f: Front, k: FrontKit) {
  const glowMat = (t: THREE.Texture) => {
    const m = k.bin.add(new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0 }))
    k.glow.push(m)
    return m
  }
  const fascia = glowMat(k.bin.add(fasciaTex()))
  k.put(new THREE.PlaneGeometry(3.2, 0.6), fascia, 0, -0.08, 2.75, Math.PI)
  // A dark stair door, red short noren.
  const dark = k.bin.add(new THREE.MeshBasicMaterial({ color: '#1a1012' }))
  k.put(new THREE.PlaneGeometry(1.1, 2.2), dark, 0, -0.06, 1.1, Math.PI)
  const noren = k.bin.add(
    paint(256, 128, (c) => {
      c.fillStyle = RED
      c.fillRect(0, 0, 256, 128)
      c.fillStyle = '#000'
      c.fillRect(126, 0, 4, 128)
      c.fillStyle = '#fff'
      c.font = `900 70px ${MINCHO}`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText('一', 64, 64)
      c.fillText('蘭', 192, 64)
    }),
  )
  k.put(new THREE.PlaneGeometry(1.1, 0.55), k.bin.add(new THREE.MeshLambertMaterial({ map: noren, side: THREE.DoubleSide })), 0, -0.12, 1.95, Math.PI)
  // The tall lightbox sign sticking out from the building.
  const tower = glowMat(k.bin.add(towerTex()))
  for (const s of [-1, 1]) k.put(new THREE.PlaneGeometry(0.7, 2.8), tower, 1.2, -0.55, 4.9, (s * Math.PI) / 2).position.x += 0
  k.put(new THREE.BoxGeometry(0.06, 2.8, 0.7), k.bin.add(new THREE.MeshLambertMaterial({ color: INK })), 1.2, -0.55, 4.9)
}

export function IchiranFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, ichiranFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

/** Bamboo blind. */
function sudareTex() {
  return paint(
    128,
    128,
    (c) => {
      for (let y = 0; y < 128; y += 4) {
        const n = noise(y)
        c.fillStyle = `rgb(${170 + n * 30},${140 + n * 24},${80 + n * 20})`
        c.fillRect(0, y, 128, 3)
      }
      c.fillStyle = 'rgba(60,40,20,0.7)'
      c.fillRect(30, 0, 2, 128)
      c.fillRect(96, 0, 2, 128)
    },
    true,
  )
}

/** The ticket machine's face: rows of buttons with prices. */
function machineTex() {
  const t = ICHIRAN.tickets
  return paint(256, 448, (c) => {
    c.fillStyle = '#d9dcdf'
    c.fillRect(0, 0, 256, 448)
    c.fillStyle = INK
    c.fillRect(0, 0, 256, 40)
    c.fillStyle = '#fff'
    c.font = `800 22px ${GOTHIC}`
    c.textAlign = 'center'
    c.fillText('食券 券売機', 128, 27)
    t.forEach(([ja, , yen], i) => {
      const y = 54 + i * 38
      c.fillStyle = i === 0 ? RED : '#f7f7f4'
      c.fillRect(16, y, 224, 32)
      c.fillStyle = i === 0 ? '#fff' : INK
      c.font = `700 ${String(ja).length > 6 ? 15 : 18}px ${GOTHIC}`
      c.textAlign = 'left'
      c.fillText(String(ja), 24, y + 22)
      c.textAlign = 'right'
      c.fillText(`${yen}円`, 232, y + 22)
    })
    c.fillStyle = '#26292c'
    c.fillRect(60, 370, 136, 18)
    c.fillRect(60, 400, 136, 30)
  })
}

/** The seat board: a plan of the booths, lit green where free. */
function boardTex(n: number) {
  return paint(256, 512, (c) => {
    c.fillStyle = INK
    c.fillRect(0, 0, 256, 512)
    c.fillStyle = '#fff'
    c.font = `800 30px ${GOTHIC}`
    c.textAlign = 'center'
    c.fillText('空席案内', 128, 40)
    const rows = Math.ceil(n / 2)
    for (let i = 0; i < n; i++) {
      const col = i < rows ? 0 : 1
      const row = i % rows
      const free = noise(i * 3) > 0.6
      c.fillStyle = free ? '#3ee07a' : '#3a3d40'
      c.fillRect(60 + col * 100, 64 + row * (430 / rows), 36, 430 / rows - 6)
    }
  })
}

/** Order sheet stuck to the booth wall. */
function sheetTex() {
  return paint(256, 256, (c) => {
    c.fillStyle = '#fffaf0'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = RED
    c.font = `800 22px ${GOTHIC}`
    c.textAlign = 'left'
    c.fillText('オーダー用紙', 12, 28)
    c.fillStyle = INK
    c.font = `600 14px ${GOTHIC}`
    ICHIRAN.order.forEach(([ja, , opts], i) => {
      const y = 54 + i * 28
      c.fillText(String(ja), 12, y)
      ;(opts as string[]).slice(0, 4).forEach((_o, j) => {
        c.strokeStyle = j === 1 ? RED : '#999'
        c.beginPath()
        c.arc(116 + j * 36, y - 5, 9, 0, Math.PI * 2)
        c.stroke()
      })
    })
  })
}

export function IchiranRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => ichiranPlan(it.place), [it.place])
  const { room, lane, well, side } = plan
  const D = room.b1
  const tex = useTextures(
    () => ({
      floor: paint(128, 128, (c) => planks(c, 128, 128, [58, 40, 28], 6), true),
      wall: paint(128, 128, (c) => planks(c, 128, 128, [96, 64, 40], 6, true), true),
      sudare: sudareTex(),
      machine: machineTex(),
      board: boardTex(plan.booths.length),
      sheet: sheetTex(),
    }),
    [plan],
  )
  const mats = useMats(
    () => ({
      wood: new THREE.MeshLambertMaterial({ color: '#4a3020' }),
      light: new THREE.MeshLambertMaterial({ color: '#c9a77a' }),
      ink: new THREE.MeshLambertMaterial({ color: INK }),
      red: new THREE.MeshLambertMaterial({ color: RED }),
      steel: new THREE.MeshLambertMaterial({ color: '#b8bcc0' }),
      sudare: new THREE.MeshLambertMaterial({ map: tex.sudare, side: THREE.DoubleSide }),
      machine: new THREE.MeshLambertMaterial({ map: tex.machine, emissive: '#ffffff', emissiveMap: tex.machine, emissiveIntensity: 0.35 }),
      board: new THREE.MeshBasicMaterial({ map: tex.board, toneMapped: false }),
      sheet: new THREE.MeshLambertMaterial({ map: tex.sheet }),
      bowl: new THREE.MeshLambertMaterial({ color: '#1b1b1d' }),
      soup: new THREE.MeshLambertMaterial({ color: '#e8d4ac' }),
      lamp: new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }),
    }),
    [tex],
  )
  const up = UP
  const mid = (lane.a0 + lane.a1) / 2
  return (
    <group>
      {/* Ground floor hall and the stairs. */}
      <Floor r={plan.floors[0]} color="#3a3633" />
      {plan.stairs.map((st, i) =>
        Array.from({ length: 16 }, (_, k) => {
          const t = (k + 0.5) / 16
          return <Blk key={`${i}-${k}`} a={st.a} b={st.b0 + (st.b1 - st.b0) * t} ha={st.w / 2} hb={(st.b1 - st.b0) / 32 + 0.01} h={0.08} y={st.y0 + (st.y1 - st.y0) * t - 0.08} mat={mats.wood} />
        }),
      )}
      {/* Stairwell walls. */}
      <Wall a0={well.a0} b0={0} a1={well.a0} b1={well.b1} h={UP + 1.0} color="#efe9dc" t={0.1} />
      <Wall a0={well.a1} b0={0} a1={well.a1} b1={well.b1} h={UP + 1.0} color="#efe9dc" t={0.1} />
      {/* Upstairs: floor and walls. */}
      {plan.floors.slice(1).map((f, i) => (
        <Floor key={i} r={f} y={up} tex={tex.floor} per={1.6} />
      ))}
      <Wall a0={room.a0} b0={0} a1={room.a1} b1={0} h={ROOM_H} y={up} tex={tex.wall} />
      <Wall a0={room.a0} b0={D} a1={room.a1} b1={D} h={ROOM_H} y={up} tex={tex.wall} />
      <Wall a0={room.a0} b0={0} a1={room.a0} b1={D} h={ROOM_H} y={up} color="#efe9dc" />
      <Wall a0={room.a1} b0={0} a1={room.a1} b1={D} h={ROOM_H} y={up} color="#efe9dc" />
      {plan.boxes.map((s, i) => {
        const y = s.y ?? 0
        switch (s.kind) {
          case 'lane':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.steel} />
                {/* Blinds on both sides of the lane, down to a hand's width
                    over the counter. */}
                {[-1, 1].map((f) => (
                  <mesh key={f} position={[s.a + f * (s.ha + 0.02), y + 1.65, s.b]} rotation-y={Math.PI / 2} material={mats.sudare}>
                    <planeGeometry args={[s.hb * 2, 1.15]} />
                  </mesh>
                ))}
              </group>
            )
          case 'counter':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.wood} />
                <Blk a={s.a} b={s.b} ha={s.ha + 0.04} hb={s.hb} h={0.04} y={y + s.h} mat={mats.light} />
              </group>
            )
          case 'divider':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.light} cast={false} />
          case 'stool':
            return (
              <group key={i}>
                <mesh position={[s.a, y + s.h, s.b]} material={mats.red}>
                  <cylinderGeometry args={[s.ha, s.ha, 0.07, 12]} />
                </mesh>
                <mesh position={[s.a, y + s.h / 2, s.b]} material={mats.steel}>
                  <cylinderGeometry args={[0.03, 0.12, s.h, 6]} />
                </mesh>
              </group>
            )
          case 'machine':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.ink} />
                <mesh position={[s.a + (s.face ?? 1) * (s.ha + 0.01), y + 1.1, s.b]} rotation-y={((s.face ?? 1) * Math.PI) / 2} material={mats.machine}>
                  <planeGeometry args={[s.hb * 2 - 0.08, 1.2]} />
                </mesh>
              </group>
            )
          case 'board':
            return (
              <mesh key={i} position={[s.a + (s.face ?? 1) * 0.02, y + 1.5, s.b]} rotation-y={((s.face ?? 1) * Math.PI) / 2} material={mats.board}>
                <planeGeometry args={[s.hb * 2, 1.6]} />
              </mesh>
            )
          case 'bench':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.wood} />
          case 'rail':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.ink} />
          case 'wc':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} color="#e7e1d6" />
          default:
            return null
        }
      })}
      {/* In each booth: a bowl (on some), the order sheet, a tap and a lamp. */}
      {plan.booths.map((bt, i) => {
        const ca = bt.face > 0 ? lane.a0 - 0.28 : lane.a1 + 0.28
        return (
          <group key={i}>
            {noise(i * 5) > 0.4 && (
              <group position={[ca, up + 0.92, bt.b]}>
                <mesh material={mats.bowl}>
                  <cylinderGeometry args={[0.13, 0.07, 0.09, 14]} />
                </mesh>
                <mesh position={[0, 0.046, 0]} rotation-x={-Math.PI / 2} material={mats.soup}>
                  <circleGeometry args={[0.12, 14]} />
                </mesh>
              </group>
            )}
            <mesh position={[ca - bt.face * 0.25, up + 1.25, bt.b]} rotation-y={(bt.face * Math.PI) / 2} material={mats.sheet}>
              <planeGeometry args={[0.22, 0.22]} />
            </mesh>
            <mesh position={[ca - bt.face * 0.22, up + 2.2, bt.b]} material={mats.lamp}>
              <sphereGeometry args={[0.05, 8, 6]} />
            </mesh>
          </group>
        )
      })}
      <Plaques plan={plan} data={ICHIRAN.signs} h={2.0} colors={[INK, '#ffffff', '#ff6b6b']} />
      <pointLight position={[mid, up + 2.3, D * 0.35]} intensity={6} distance={14} decay={1.3} color="#ffd8a8" />
      <pointLight position={[mid, up + 2.3, D * 0.75]} intensity={6} distance={14} decay={1.3} color="#ffd8a8" />
      <pointLight position={[(well.a0 + well.a1) / 2 - side * 2, up + 2.2, 1.5]} intensity={4} distance={8} decay={1.3} color="#fff0d8" />
      <pointLight position={[(well.a0 + well.a1) / 2, 2.4, 1.2]} intensity={2.5} distance={6} decay={1.3} color="#fff0d8" />
      <ambientLight intensity={0.25} />
    </group>
  )
}
