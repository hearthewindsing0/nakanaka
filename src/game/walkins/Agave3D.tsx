// Agave, outside and in. Outside, on Roppongi-dori: a cream plaster panel
// with the agave drawn in fine lines over AGAVE in serif capitals, a
// red-lit stairwell going down behind carved wooden doors, a menu board
// on the pavement. Below: orange stone walls, the long wooden bar with
// hundreds of bottles glowing on the shelves behind, the agave plant on
// the counter, equipal chairs round tiled tables, a carved settee, a Frida
// portrait and the red neon ring (see agave.ts).
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { AGAVE, DEPTH, agaveCounter, agaveFront, agavePlan, agaveTime } from './agave'
import { makeHeld } from '../people3d/hold'
import { PERSON_SCALE } from '../people3d/Person3D'
import type { Front } from './kit'
import { Blk, Floor, GOTHIC, Plaques, Wall, noise, paint, planks, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

const CREAM = '#ead9b0'
const WOOD = '#3a2416'
const SERIF = '"Trajan Pro", "Cinzel", "Times New Roman", Georgia, serif'

/** The agave drawn in fine lines: long pointed leaves fanning up. */
function agaveLines(c: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  c.strokeStyle = color
  c.lineWidth = Math.max(2, s * 0.025)
  for (let i = -6; i <= 6; i++) {
    const ang = (i / 6) * 1.15
    const len = s * (1 - Math.abs(i) * 0.06)
    const tx = x + Math.sin(ang) * len
    const ty = y - Math.cos(ang) * len
    const w = s * 0.09
    c.beginPath()
    c.moveTo(x - w * Math.cos(ang), y)
    c.quadraticCurveTo(x + Math.sin(ang) * len * 0.5 - w * 0.6 * Math.cos(ang), y - Math.cos(ang) * len * 0.5, tx, ty)
    c.quadraticCurveTo(x + Math.sin(ang) * len * 0.5 + w * 0.6 * Math.cos(ang), y - Math.cos(ang) * len * 0.5, x + w * Math.cos(ang), y)
    c.stroke()
  }
}

function signTex() {
  return paint(768, 384, (c) => {
    c.fillStyle = CREAM
    c.fillRect(0, 0, 768, 384)
    c.fillStyle = 'rgba(120,90,50,0.12)'
    for (let i = 0; i < 400; i++) c.fillRect(noise(i) * 768, noise(i + 999) * 384, 3, 3)
    agaveLines(c, 384, 250, 190, '#3d3026')
    c.fillStyle = '#2d241c'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `600 96px ${SERIF}`
    c.fillText('AGAVE', 384, 318)
  })
}

/** A heavy door carved with a sunburst and squares. */
function carvedTex() {
  return paint(256, 512, (c) => {
    c.fillStyle = '#4a2f1b'
    c.fillRect(0, 0, 256, 512)
    c.strokeStyle = '#26170c'
    c.lineWidth = 6
    c.strokeRect(12, 12, 232, 488)
    for (let y = 40; y < 480; y += 110) {
      c.strokeRect(36, y, 184, 90)
      c.beginPath()
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        c.moveTo(128, y + 45)
        c.lineTo(128 + Math.cos(a) * 38, y + 45 + Math.sin(a) * 38)
      }
      c.stroke()
    }
    c.fillStyle = '#b8892f'
    c.beginPath()
    c.arc(220, 260, 9, 0, Math.PI * 2)
    c.fill()
  })
}

function menuTex() {
  return paint(256, 384, (c) => {
    c.fillStyle = '#1c1612'
    c.fillRect(0, 0, 256, 384)
    c.fillStyle = '#f0e3c0'
    c.textAlign = 'center'
    c.font = `600 40px ${SERIF}`
    c.fillText('AGAVE', 128, 56)
    c.font = `700 22px ${GOTHIC}`
    c.fillText('TEQUILA & MEZCAL', 128, 96)
    c.fillText('テキーラ 500種以上', 128, 134)
    c.font = `600 20px ${GOTHIC}`
    c.fillStyle = '#e8a24a'
    c.fillText('CIGARS 葉巻', 128, 176)
    c.fillStyle = '#f0e3c0'
    c.fillText('B1F ↓', 128, 220)
    c.font = `500 18px ${GOTHIC}`
    c.fillText('18:30 – 2:00', 128, 300)
    c.fillText('Fri・Sat – 4:00', 128, 326)
    c.fillText('日祝休 Closed Sun', 128, 352)
  })
}

function drawFront(_f: Front, k: FrontKit) {
  const glowMat = (t: THREE.Texture) => {
    const m = k.bin.add(new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0 }))
    k.glow.push(m)
    return m
  }
  // The cream plaster front round the door, the sign along its top.
  const plaster = k.see(k.bin.add(new THREE.MeshLambertMaterial({ color: CREAM })))
  for (const s of [-1, 1]) k.put(new THREE.PlaneGeometry(1.0, 2.4), plaster, s * 1.15, -0.04, 1.2, Math.PI)
  k.put(new THREE.PlaneGeometry(3.4, 1.6), glowMat(k.bin.add(signTex())), 0, -0.05, 3.2, Math.PI)
  // The stairwell going down: red light on red walls.
  const red = k.bin.add(new THREE.MeshBasicMaterial({ color: '#7a1712' }))
  k.put(new THREE.PlaneGeometry(1.3, 2.4), red, 0, -0.02, 1.2, Math.PI)
  const lamp = k.bin.add(new THREE.MeshBasicMaterial({ color: '#ff3a1c' }))
  k.put(new THREE.SphereGeometry(0.06, 8, 6), lamp, 0, 0.3, 2.25)
  // The carved doors stand open against the jambs.
  const carved = k.bin.add(new THREE.MeshLambertMaterial({ map: k.bin.add(carvedTex()), side: THREE.DoubleSide }))
  for (const s of [-1, 1]) k.put(new THREE.PlaneGeometry(0.62, 2.3), carved, s * 0.66, -0.36, 1.15, Math.PI / 2)
  // Wall lights each side, warm red.
  for (const s of [-1, 1]) k.put(new THREE.BoxGeometry(0.14, 0.22, 0.1), lamp, s * 1.3, -0.1, 2.2)
  // The menu board on the pavement.
  const board = glowMat(k.bin.add(menuTex()))
  k.put(new THREE.PlaneGeometry(0.5, 0.75), board, 1.25, -0.75, 0.65, Math.PI)
  k.put(new THREE.BoxGeometry(0.54, 0.8, 0.04), k.bin.add(new THREE.MeshLambertMaterial({ color: WOOD })), 1.25, -0.72, 0.62)
}

export function AgaveFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, agaveFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

/** Rough orange stone blocks. */
function stoneTex() {
  return paint(
    256,
    256,
    (c) => {
      c.fillStyle = '#a65a2a'
      c.fillRect(0, 0, 256, 256)
      for (let row = 0; row < 8; row++)
        for (let col = 0; col < 5; col++) {
          const n = noise(row * 7 + col)
          const x = col * 52 + (row % 2) * 26 - 26
          c.fillStyle = `rgb(${190 + n * 40},${104 + n * 34},${52 + n * 20})`
          c.fillRect(x + 2, row * 32 + 2, 48, 28)
        }
      c.fillStyle = 'rgba(60,25,8,0.18)'
      for (let i = 0; i < 300; i++) c.fillRect(noise(i + 5) * 256, noise(i + 77) * 256, 2, 2)
    },
    true,
  )
}

/** Shelves of bottles, lit from below, as seen from the room. */
function bottlesTex(w: number) {
  const PX = 90
  return paint(Math.max(256, Math.round(w * PX)), 256, (c, cw) => {
    c.fillStyle = '#21130a'
    c.fillRect(0, 0, cw, 256)
    const colors = ['#f3d08a', '#e9b55a', '#c98a3a', '#f6ecd0', '#a8c9a0', '#d9a066', '#fff2c8', '#8e5a2a']
    for (let shelf = 0; shelf < 5; shelf++) {
      const y = 8 + shelf * 50
      // The lit shelf.
      const g = c.createLinearGradient(0, y + 44, 0, y)
      g.addColorStop(0, 'rgba(255,190,110,0.55)')
      g.addColorStop(1, 'rgba(255,190,110,0)')
      c.fillStyle = g
      c.fillRect(0, y, cw, 46)
      c.fillStyle = '#5a3a20'
      c.fillRect(0, y + 44, cw, 5)
      for (let x = 3; x < cw - 8; ) {
        const n = noise(x * 0.37 + shelf * 13)
        const bw = 7 + n * 6
        const bh = 26 + n * 14
        c.fillStyle = colors[Math.floor(n * 997) % colors.length]
        c.fillRect(x, y + 44 - bh, bw, bh)
        c.fillRect(x + bw * 0.3, y + 44 - bh - 8, bw * 0.4, 8)
        c.fillStyle = 'rgba(255,255,255,0.35)'
        c.fillRect(x + 1, y + 44 - bh + 3, 2, bh - 6)
        x += bw + 2
      }
    }
  })
}

/** Talavera tiles: blue and yellow on white. */
function tileTex() {
  return paint(128, 128, (c) => {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * 32
        const y = j * 32
        c.fillStyle = '#f2ead6'
        c.fillRect(x, y, 32, 32)
        c.fillStyle = (i + j) % 2 ? '#1f4e8c' : '#d9a21b'
        c.beginPath()
        c.moveTo(x + 16, y + 3)
        c.lineTo(x + 29, y + 16)
        c.lineTo(x + 16, y + 29)
        c.lineTo(x + 3, y + 16)
        c.fill()
        c.fillStyle = '#f2ead6'
        c.beginPath()
        c.arc(x + 16, y + 16, 5, 0, Math.PI * 2)
        c.fill()
      }
  })
}

/** A portrait in the manner of Frida Kahlo's self-portraits (a woman with
 *  dark hair, flowers in it, a green background), not a copy of one. */
function portraitTex() {
  return paint(256, 320, (c) => {
    c.fillStyle = '#b8892f'
    c.fillRect(0, 0, 256, 320)
    c.fillStyle = '#41552c'
    c.fillRect(18, 18, 220, 284)
    c.fillStyle = '#7a2a1c'
    c.beginPath()
    c.ellipse(128, 300, 80, 70, 0, Math.PI, 0)
    c.fill()
    c.fillStyle = '#c98e64'
    c.fillRect(112, 190, 32, 40)
    c.beginPath()
    c.ellipse(128, 150, 46, 58, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#1a1412'
    c.beginPath()
    c.ellipse(128, 100, 54, 26, 0, Math.PI, 0)
    c.fill()
    c.fillRect(104, 134, 48, 5)
    c.fillRect(108, 142, 10, 5)
    c.fillRect(138, 142, 10, 5)
    c.fillStyle = '#8c2a22'
    c.fillRect(118, 178, 20, 5)
    for (const [x, col] of [[84, '#d8342c'], [112, '#f0c23a'], [144, '#d8342c'], [172, '#e86aa0']] as const) {
      c.fillStyle = col
      c.beginPath()
      c.arc(x, 82, 13, 0, Math.PI * 2)
      c.fill()
    }
  })
}

export function AgaveRoom({ it, now }: { it: Interior; now?: Date }) {
  const plan = useMemo(() => agavePlan(it.place), [it.place])
  const when = now ? agaveTime(now) : 'evening'
  const glasses = useMemo(() => {
    const top = -DEPTH + 1.05 + 0.06
    return agaveCounter(plan, when).flatMap((c) => {
      if (!c.glass) return []
      const held = makeHeld(c.glass)
      // Same size as in a hand (Person3D's prop scale), base on the bar top.
      const k = 1.7 * PERSON_SCALE
      held.group.scale.setScalar(k)
      const base = c.glass === 'beer' ? 0.065 : c.glass === 'rocks' ? 0.041 : 0.032
      held.group.position.set(plan.bar.front + 0.2, top + base * k, c.seat.at[1] + (c.i % 2 ? 0.12 : -0.1))
      return [held]
    })
  }, [plan, when])
  // Free the GPU copies on the way out, but leave the groups where React
  // put them (Held.dispose would unhook them, and dev mode runs this
  // cleanup once straight after mounting).
  useEffect(
    () => () =>
      glasses.forEach((g) =>
        g.group.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.geometry.dispose()
            ;(o.material as THREE.Material).dispose()
          }
        }),
      ),
    [glasses],
  )
  const { room, stair, bar } = plan
  const D = room.b1
  const y = -DEPTH
  const WALL_H = 2.8
  const tex = useTextures(
    () => ({
      floor: paint(128, 128, (c) => planks(c, 128, 128, [70, 44, 26], 8), true),
      stone: stoneTex(),
      bottles: bottlesTex(D - room.b0),
      wall: bottlesTex(room.a1 - bar.front + 0.6),
      tile: tileTex(),
      portrait: portraitTex(),
      carved: carvedTex(),
    }),
    [plan],
  )
  const mats = useMats(
    () => ({
      wood: new THREE.MeshLambertMaterial({ color: WOOD }),
      top: new THREE.MeshLambertMaterial({ color: '#5c3a22' }),
      leather: new THREE.MeshLambertMaterial({ color: '#b07a45' }),
      cedar: new THREE.MeshLambertMaterial({ color: '#8a5a32' }),
      tile: new THREE.MeshLambertMaterial({ map: tex.tile }),
      bottles: new THREE.MeshLambertMaterial({ map: tex.bottles, emissive: '#ffffff', emissiveMap: tex.bottles, emissiveIntensity: 0.55 }),
      wallBottles: new THREE.MeshLambertMaterial({ map: tex.wall, emissive: '#ffffff', emissiveMap: tex.wall, emissiveIntensity: 0.55 }),
      portrait: new THREE.MeshLambertMaterial({ map: tex.portrait }),
      carved: new THREE.MeshLambertMaterial({ map: tex.carved, side: THREE.DoubleSide }),
      leaf: new THREE.MeshLambertMaterial({ color: '#6f9a7a' }),
      pot: new THREE.MeshLambertMaterial({ color: '#9a4a2a' }),
      glass: new THREE.MeshLambertMaterial({ color: '#cfe3e0', transparent: true, opacity: 0.25 }),
      box: new THREE.MeshLambertMaterial({ color: '#7a4a24' }),
      neon: new THREE.MeshBasicMaterial({ color: '#ff2d2d', toneMapped: false }),
      bulb: new THREE.MeshBasicMaterial({ color: '#ffd29a', toneMapped: false }),
      red: new THREE.MeshLambertMaterial({ color: '#8c2018', emissive: '#5a0c06' }),
      step: new THREE.MeshLambertMaterial({ color: '#3c2a20' }),
    }),
    [tex],
  )
  const seatsByTable = plan.seats.filter((s) => s.where === 'lounge')
  return (
    <group>
      {/* Drinks standing on the bar in front of the counter guests. */}
      {glasses.map((g, i) => (
        <primitive key={i} object={g.group} />
      ))}
      {/* The landing and the red stairs down. */}
      <Floor r={plan.floors[0]} color="#3a2420" />
      {Array.from({ length: 18 }, (_, k) => {
        const t = (k + 0.5) / 18
        return <Blk key={k} a={stair.a} b={stair.b0 + (stair.b1 - stair.b0) * t} ha={stair.w / 2} hb={(stair.b1 - stair.b0) / 36 + 0.01} h={0.08} y={y * t - 0.08} mat={mats.step} />
      })}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (stair.w / 2 + 0.06), y / 2 + 0.3, stair.b1 / 2]} material={mats.red}>
            <boxGeometry args={[0.1, -y + 0.6, stair.b1]} />
          </mesh>
          {[0.35, 0.7].map((t) => (
            <mesh key={t} position={[s * (stair.w / 2 - 0.02), y * t + 2.0, stair.b0 + (stair.b1 - stair.b0) * t]} material={mats.neon}>
              <sphereGeometry args={[0.05, 8, 6]} />
            </mesh>
          ))}
        </group>
      ))}
      <pointLight position={[0, y / 2 + 1.6, (stair.b0 + stair.b1) / 2]} intensity={5} distance={6} decay={1.4} color="#ff3020" />
      {/* The heavy carved doors, open at the foot of the stairs. */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (stair.w / 2 + 0.33), y + 1.15, room.b0 + 0.08]} material={mats.carved}>
          <planeGeometry args={[0.62, 2.3]} />
        </mesh>
      ))}
      {/* The room: wood floor, orange stone walls. */}
      <Floor r={plan.floors[1]} y={y} tex={tex.floor} per={1.8} />
      <Wall a0={room.a0} b0={room.b0} a1={-stair.w / 2 - 0.1} b1={room.b0} h={WALL_H} y={y} tex={tex.stone} per={2.4} />
      <Wall a0={stair.w / 2 + 0.1} b0={room.b0} a1={room.a1} b1={room.b0} h={WALL_H} y={y} tex={tex.stone} per={2.4} />
      <Wall a0={room.a0} b0={D} a1={room.a1} b1={D} h={WALL_H} y={y} tex={tex.stone} per={2.4} />
      <Wall a0={room.a0} b0={room.b0} a1={room.a0} b1={D} h={WALL_H} y={y} tex={tex.stone} per={2.4} />
      <Wall a0={room.a1} b0={room.b0} a1={room.a1} b1={D} h={WALL_H} y={y} tex={tex.stone} per={2.4} />
      {plan.boxes.map((s, i) => {
        const by = s.y ?? 0
        switch (s.kind) {
          case 'backbar':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={by} mat={mats.wood} />
                <mesh position={[s.a - s.ha - 0.01, by + 1.55, s.b]} rotation-y={-Math.PI / 2} material={mats.bottles}>
                  <planeGeometry args={[s.hb * 2, 2.2]} />
                </mesh>
              </group>
            )
          case 'bottlewall':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={by} mat={mats.wood} />
                <mesh position={[s.a, by + 1.55, s.b - s.hb - 0.01]} rotation-y={Math.PI} material={mats.wallBottles}>
                  <planeGeometry args={[s.ha * 2, 2.2]} />
                </mesh>
              </group>
            )
          case 'counter':
          case 'cabinet':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={by} mat={mats.wood} />
                <Blk a={s.a - 0.04} b={s.b} ha={s.ha + 0.08} hb={s.hb + 0.04} h={0.06} y={by + s.h} mat={mats.top} />
              </group>
            )
          case 'agave':
            return (
              <group key={i} position={[s.a, by, s.b]}>
                <mesh position={[0, 0.12, 0]} material={mats.pot}>
                  <cylinderGeometry args={[0.2, 0.15, 0.24, 12]} />
                </mesh>
                {Array.from({ length: 11 }, (_, k) => {
                  const ang = (k / 11) * Math.PI * 2
                  const tilt = 0.35 + (k % 3) * 0.18
                  return (
                    <mesh key={k} position={[Math.cos(ang) * 0.1, 0.55, Math.sin(ang) * 0.1]} rotation={[Math.sin(ang) * tilt, 0, -Math.cos(ang) * tilt]} material={mats.leaf}>
                      <coneGeometry args={[0.05, 0.75, 4]} />
                    </mesh>
                  )
                })}
              </group>
            )
          case 'stool':
            return (
              <group key={i}>
                <mesh position={[s.a, by + s.h, s.b]} material={mats.leather}>
                  <cylinderGeometry args={[0.19, 0.19, 0.08, 12]} />
                </mesh>
                <Blk a={s.a} b={s.b} ha={0.12} hb={0.12} h={s.h - 0.04} y={by} mat={mats.wood} cast={false} />
              </group>
            )
          case 'humidor':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.3} y={by} mat={mats.wood} />
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.06} y={by + s.h - 0.06} mat={mats.wood} />
                {[0.7, 1.05, 1.4].map((h) => (
                  <group key={h}>
                    <Blk a={s.a} b={s.b} ha={s.ha - 0.04} hb={s.hb - 0.04} h={0.02} y={by + h - 0.02} mat={mats.wood} cast={false} />
                    {[-0.3, -0.1, 0.1, 0.3].map((db) => (
                      <Blk key={db} a={s.a - 0.1} b={s.b + db} ha={0.12} hb={0.08} h={0.07} y={by + h} mat={mats.box} cast={false} />
                    ))}
                  </group>
                ))}
                <mesh position={[s.a, by + s.h / 2 + 0.12, s.b]} material={mats.glass}>
                  <boxGeometry args={[s.ha * 2, s.h - 0.42, s.hb * 2]} />
                </mesh>
              </group>
            )
          case 'settee':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={by} mat={mats.wood} />
          case 'settee-back':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={by} mat={mats.wood} />
                <mesh position={[s.a + s.ha + 0.01, by + 0.75, s.b]} rotation-y={Math.PI / 2} material={mats.carved}>
                  <planeGeometry args={[s.hb * 2, 0.55]} />
                </mesh>
              </group>
            )
          case 'table':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={0.06} hb={0.06} h={s.h - 0.05} y={by} mat={mats.wood} cast={false} />
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.05} y={by + s.h - 0.05} mat={mats.tile} />
                {noise((s.v ?? 0) * 3) > 0.4 && (
                  <mesh position={[s.a + 0.1, by + s.h + 0.05, s.b]} material={mats.bulb}>
                    <cylinderGeometry args={[0.03, 0.03, 0.08, 8]} />
                  </mesh>
                )}
              </group>
            )
          case 'wc':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={by} color="#5b3320" />
                <mesh position={[s.a, by + 1.05, s.b - s.hb - 0.01]} rotation-y={Math.PI} material={mats.carved}>
                  <planeGeometry args={[0.8, 2.1]} />
                </mesh>
              </group>
            )
          default:
            return null
        }
      })}
      {/* Equipal chairs: a barrel of woven cedar under a pigskin seat, the
          back curving round the far side from the table. */}
      {[...seatsByTable, ...plan.seats.filter((s) => s.where === 'settee')].map((s, i) => {
        if (s.where === 'settee') return null
        const ry = Math.atan2(s.to[0] - s.at[0], s.to[1] - s.at[1])
        return (
          <group key={i} position={[s.at[0], y, s.at[1]]} rotation-y={ry}>
            <mesh position={[0, 0.2, 0]} material={mats.cedar}>
              <cylinderGeometry args={[0.27, 0.2, 0.4, 14]} />
            </mesh>
            <mesh position={[0, 0.42, 0]} material={mats.leather}>
              <cylinderGeometry args={[0.28, 0.28, 0.05, 14]} />
            </mesh>
            <mesh position={[0, 0.65, 0]} material={mats.leather}>
              <cylinderGeometry args={[0.3, 0.3, 0.42, 14, 1, true, Math.PI / 2 + 0.6, Math.PI - 1.2]} />
            </mesh>
          </group>
        )
      })}
      {/* The portrait on the lounge wall; the red neon ring at the back. */}
      <mesh position={[room.a0 + 0.13, y + 1.75, (room.b0 + D) / 2]} rotation-y={Math.PI / 2} material={mats.portrait}>
        <planeGeometry args={[0.9, 1.12]} />
      </mesh>
      <mesh position={[room.a0 + 2.2, y + 2.1, D - 0.16]} material={mats.neon}>
        <torusGeometry args={[0.32, 0.03, 8, 40]} />
      </mesh>
      {/* Little lamps over the bar. */}
      {Array.from({ length: 5 }, (_, k) => (
        <mesh key={k} position={[bar.front + 0.3, y + 2.55, bar.b0 + ((k + 0.5) / 5) * (bar.b1 - bar.b0)]} material={mats.bulb}>
          <sphereGeometry args={[0.07, 10, 8]} />
        </mesh>
      ))}
      <Plaques plan={plan} data={AGAVE.signs} h={2.0} colors={['#2a1810', '#f6e6c4', '#ffb35c']} />
      <pointLight position={[bar.front, y + 2.5, bar.b0 + 2]} intensity={6} distance={10} decay={1.3} color="#ffb070" />
      <pointLight position={[bar.front, y + 2.5, bar.b1 - 1.5]} intensity={6} distance={10} decay={1.3} color="#ffb070" />
      <pointLight position={[room.a0 + 1.8, y + 2.4, (room.b0 + D) / 2]} intensity={5} distance={10} decay={1.3} color="#ff9a5a" />
      <pointLight position={[room.a0 + 2.2, y + 2.0, D - 0.8]} intensity={2} distance={4} decay={1.5} color="#ff3a2a" />
      <ambientLight intensity={0.22} />
    </group>
  )
}
