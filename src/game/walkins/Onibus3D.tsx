// ONIBUS COFFEE Nakameguro, outside and in. Outside: the white plaster
// upper wall with the small sign, the timber frame round the ordering
// window, the terrazzo base, the long low bench under a pergola with
// vines, a yellow stool. Inside: the espresso bar and the roaster behind
// a red brick wall, the steep stairs, and upstairs the white room with
// dark-framed windows, the window bar and small wooden tables (see
// onibus.ts).
import { useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { ONIBUS, ONI_H, UP, onibusFront, onibusPlan } from './onibus'
import type { Front } from './kit'
import { Blk, Floor, Plaques, Wall, noise, paint, planks, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

const OAK = '#a87b4f'

function terrazzoTex() {
  return paint(
    128,
    128,
    (c) => {
      c.fillStyle = '#e4ddd0'
      c.fillRect(0, 0, 128, 128)
      for (let i = 0; i < 260; i++) {
        const n = noise(i * 1.7)
        c.fillStyle = ['#9c8f7d', '#5f5a52', '#c7b9a2', '#3d3a35'][i % 4]
        c.fillRect(noise(i * 3.1) * 128, noise(i * 5.3) * 128, 2 + n * 3, 2 + n * 2)
      }
    },
    true,
  )
}

function signTex() {
  return paint(512, 64, (c) => {
    c.clearRect(0, 0, 512, 64)
    c.fillStyle = '#2b2b2b'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `700 30px "Courier New", monospace`
    c.fillText('O N I B U S   C O F F E E', 256, 34)
  })
}

/** Through the window: the bar, the machine, bags of coffee. */
function hatchTex(lit: boolean) {
  return paint(256, 128, (c) => {
    c.fillStyle = lit ? '#d9a066' : '#6e5a48'
    c.fillRect(0, 0, 256, 128)
    c.fillStyle = '#8b3a2a'
    c.fillRect(0, 0, 256, 60)
    c.fillStyle = '#c0c4c8'
    c.fillRect(30, 62, 70, 36)
    for (let x = 150; x < 240; x += 16) {
      c.fillStyle = noise(x) > 0.5 ? '#f2efe8' : '#3b3b3b'
      c.fillRect(x, 70, 12, 26)
    }
  })
}

function drawFront(f: Front, k: FrontKit) {
  const r = f.door.room ?? { a0: -2, a1: 2, depth: 6 }
  const a0 = Math.min(r.a0, -1.9)
  const a1 = Math.max(r.a1, 1.9)
  const side = a1 > -a0 ? 1 : -1
  const wallS = side > 0 ? a1 : a0
  const wallO = side > 0 ? a0 : a1
  const W = a1 - a0
  const mid = (a0 + a1) / 2
  const white = k.bin.add(k.see(new THREE.MeshLambertMaterial({ color: '#f1eee8' })))
  k.put(new THREE.PlaneGeometry(W, 2.6), white, mid, -0.06, UP + 1.3, Math.PI)
  const tz = k.bin.add(terrazzoTex())
  tz.repeat.set(W, 1)
  k.put(new THREE.PlaneGeometry(W, 1.0), k.bin.add(new THREE.MeshLambertMaterial({ map: tz })), mid, -0.07, 0.5, Math.PI)
  const oak = k.bin.add(new THREE.MeshLambertMaterial({ color: OAK }))
  // The ordering window over the bar, framed in timber, with its ledge.
  const hm = (wallO + (wallS - side * 1.25)) / 2
  const hw = Math.abs(wallS - side * 1.25 - wallO) - 0.2
  const day = k.bin.add(hatchTex(false))
  const lit = k.bin.add(hatchTex(true))
  const hmat = k.bin.add(new THREE.MeshLambertMaterial({ map: day, emissive: '#ffffff', emissiveMap: lit, emissiveIntensity: 0 }))
  k.glow.push(hmat)
  k.put(new THREE.PlaneGeometry(hw, 1.5), hmat, hm, -0.08, 1.75, Math.PI)
  k.put(new THREE.BoxGeometry(hw + 0.3, 0.06, 0.35), oak, hm, -0.2, 1.0)
  for (const s of [-1, 1]) k.put(new THREE.BoxGeometry(0.14, UP, 0.14), oak, hm + (s * (hw + 0.2)) / 2, -0.12, UP / 2)
  k.put(new THREE.BoxGeometry(W, 0.16, 0.16), oak, mid, -0.12, UP - 0.1)
  // The side door to the stairs.
  const da = wallS - side * 0.55
  k.put(new THREE.PlaneGeometry(0.8, 2.1), oak, da, -0.08, 1.05, Math.PI)
  // The sign, small, high on the white wall.
  const st = k.bin.add(signTex())
  k.put(new THREE.PlaneGeometry(2.4, 0.3), k.bin.add(new THREE.MeshLambertMaterial({ map: st, transparent: true })), mid, -0.1, UP + 1.9, Math.PI)
  // A pergola off the bar end with vines, the long low bench under it.
  const pa = wallO - side * 1.6
  const leaf = k.bin.add(new THREE.MeshLambertMaterial({ color: '#5b8a3c' }))
  for (const da2 of [-1.3, 1.3]) for (const db of [-0.4, -2.4]) k.put(new THREE.BoxGeometry(0.1, 2.5, 0.1), oak, pa + da2, db, 1.25)
  for (const db of [-0.4, -1.4, -2.4]) k.put(new THREE.BoxGeometry(2.8, 0.08, 0.08), oak, pa, db, 2.5)
  for (let i = 0; i < 7; i++) k.put(new THREE.SphereGeometry(0.35 + noise(i) * 0.2, 8, 6), leaf, pa - 1.2 + i * 0.4, -0.5 - noise(i + 4) * 1.8, 2.6)
  k.put(new THREE.BoxGeometry(2.4, 0.08, 0.4), oak, pa, -2.2, 0.42)
  for (const d of [-1, 1]) k.put(new THREE.BoxGeometry(0.08, 0.42, 0.35), oak, pa + d, -2.2, 0.21)
  // The yellow stool at the window.
  const yellow = k.bin.add(new THREE.MeshLambertMaterial({ color: '#e9b824' }))
  k.put(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12), yellow, hm - side * 0.4, -0.6, 0.72)
  k.put(new THREE.CylinderGeometry(0.03, 0.12, 0.7, 6), yellow, hm - side * 0.4, -0.6, 0.35)
}

export function OnibusFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, onibusFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

function brickTex() {
  return paint(
    128,
    64,
    (c) => {
      c.fillStyle = '#e2d8c8'
      c.fillRect(0, 0, 128, 64)
      for (let y = 0; y < 64; y += 8)
        for (let x = 0; x < 128; x += 24) {
          const n = noise(x + y * 3)
          c.fillStyle = `rgb(${150 + n * 40},${70 + n * 20},${48 + n * 16})`
          c.fillRect(x + ((y / 8) % 2) * 12 + 1, y + 1, 22, 6)
        }
    },
    true,
  )
}

export function OnibusRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => onibusPlan(it.place), [it.place])
  const { room, side, strip, stairs1 } = plan
  const D = room.b1
  const wallS = side > 0 ? room.a1 : room.a0
  const wallO = side > 0 ? room.a0 : room.a1
  const tex = useTextures(
    () => ({
      concrete: paint(
        64,
        64,
        (c) => {
          c.fillStyle = '#a9a49c'
          c.fillRect(0, 0, 64, 64)
          for (let i = 0; i < 40; i++) {
            c.fillStyle = `rgba(80,76,70,${noise(i) * 0.3})`
            c.fillRect(noise(i * 2) * 64, noise(i * 7) * 64, 3, 3)
          }
        },
        true,
      ),
      boards: paint(128, 128, (c) => planks(c, 128, 128, [118, 86, 58], 7), true),
      brick: brickTex(),
    }),
    [],
  )
  const mats = useMats(
    () => ({
      oak: new THREE.MeshLambertMaterial({ color: OAK }),
      dark: new THREE.MeshLambertMaterial({ color: '#3a2a1e' }),
      steel: new THREE.MeshLambertMaterial({ color: '#c3c7cb' }),
      black: new THREE.MeshLambertMaterial({ color: '#1f1f22' }),
      roaster: new THREE.MeshLambertMaterial({ color: '#2d2d31' }),
      brass: new THREE.MeshLambertMaterial({ color: '#b08d3c' }),
      sack: new THREE.MeshLambertMaterial({ color: '#b59a6e' }),
      white: new THREE.MeshLambertMaterial({ color: '#f2efe8' }),
      bag: new THREE.MeshLambertMaterial({ color: '#efe9de' }),
      cup: new THREE.MeshLambertMaterial({ color: '#ffffff' }),
      leaf: new THREE.MeshLambertMaterial({ color: '#5b8a3c' }),
      lamp: new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }),
      sky: new THREE.MeshBasicMaterial({ color: '#cfe0e3' }),
      trainBody: new THREE.MeshLambertMaterial({ color: '#d7dbe0' }),
    }),
    [tex],
  )
  const W = room.a1 - room.a0
  const mid = (room.a0 + room.a1) / 2
  // Upstairs floor beside the stairwell.
  const up = plan.floors[2]
  return (
    <group>
      {/* Ground: concrete; brick on the bar side wall. */}
      <Floor r={room} tex={tex.concrete} per={1.2} />
      <Wall a0={room.a0} b0={0} a1={plan.door.a0} b1={0} h={UP} color="#efe9de" />
      <Wall a0={plan.door.a1} b0={0} a1={room.a1} b1={0} h={UP} color="#efe9de" />
      <Wall a0={wallO} b0={0} a1={wallO} b1={D} h={UP} tex={tex.brick} per={1.2} />
      <Wall a0={wallS} b0={0} a1={wallS} b1={D} h={UP} color="#efe9de" />
      <Wall a0={room.a0} b0={D} a1={room.a1} b1={D} h={UP} color="#efe9de" />
      {/* Upstairs: the floor (open over the stairs), low white walls,
          windows above with dark frames, the beams. */}
      <Floor r={up} y={UP} tex={tex.boards} per={1.4} />
      <Floor r={{ ...strip, b0: stairs1, b1: D }} y={UP} tex={tex.boards} per={1.4} />
      <Blk a={(up.a0 + up.a1) / 2} b={D / 2} ha={(up.a1 - up.a0) / 2} hb={D / 2} h={0.12} y={UP - 0.12} mat={mats.dark} cast={false} />
      {[0, D].map((b) => (
        <group key={b}>
          <Wall a0={room.a0} b0={b} a1={room.a1} b1={b} h={0.9} y={UP} color="#f4f1ea" />
          <mesh position={[mid, UP + 1.6, b + (b ? 0.12 : -0.12)]} rotation-y={b ? Math.PI : 0} material={mats.sky}>
            <planeGeometry args={[W - 0.2, 1.3]} />
          </mesh>
          {Array.from({ length: Math.floor(W / 0.6) + 1 }, (_, k) => (
            <Blk key={k} a={room.a0 + 0.1 + k * 0.6} b={b} ha={0.03} hb={0.05} h={1.4} y={UP + 0.9} mat={mats.dark} cast={false} />
          ))}
          <Blk a={mid} b={b} ha={W / 2} hb={0.05} h={0.06} y={UP + 1.6} mat={mats.dark} cast={false} />
        </group>
      ))}
      <Wall a0={wallO} b0={0} a1={wallO} b1={D} h={1.6} y={UP} color="#f4f1ea" />
      <Wall a0={wallS} b0={0} a1={wallS} b1={D} h={1.6} y={UP} color="#f4f1ea" />
      {/* A Toyoko Line train passing on the viaduct behind. */}
      <Blk a={mid} b={D + 2.8} ha={W / 2 + 6} hb={1.4} h={2.4} y={UP + 0.4} mat={mats.trainBody} cast={false} />
      {/* The stairs: steep wooden steps along the strip. */}
      {Array.from({ length: 12 }, (_, k) => {
        const run = stairs1 - 1.2
        return <Blk key={k} a={(strip.a0 + strip.a1) / 2} b={1.2 + (k + 0.5) * (run / 12)} ha={(strip.a1 - strip.a0) / 2 - 0.05} hb={run / 24} h={(UP * (k + 1)) / 12} mat={mats.oak} cast={false} />
      })}
      {plan.boxes.map((s, i) => {
        const y = s.y ?? 0
        switch (s.kind) {
          case 'counter':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h - 0.04} y={y} mat={mats.oak} />
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb + 0.03} h={0.04} y={y + s.h - 0.04} mat={mats.steel} />
                {/* The espresso machine and the grinders. */}
                <Blk a={s.a - 0.4} b={s.b + 0.05} ha={0.35} hb={0.25} h={0.42} y={y + s.h} mat={mats.steel} />
                <Blk a={s.a + 0.35} b={s.b + 0.1} ha={0.1} hb={0.1} h={0.45} y={y + s.h} mat={mats.black} />
                {[0, 1, 2].map((k) => (
                  <mesh key={k} position={[s.a + 0.7 + k * 0.12, y + s.h + 0.05, s.b]} material={mats.cup}>
                    <cylinderGeometry args={[0.04, 0.035, 0.08, 8]} />
                  </mesh>
                ))}
              </group>
            )
          case 'backcounter':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.oak} />
                {Array.from({ length: 6 }, (_, k) => (
                  <Blk key={k} a={s.a} b={s.b - s.hb + 0.15 + k * 0.3} ha={0.07} hb={0.1} h={0.22} y={y + s.h + 0.7} mat={mats.bag} cast={false} />
                ))}
                <Blk a={s.a} b={s.b} ha={0.12} hb={s.hb} h={0.03} y={y + s.h + 0.68} mat={mats.oak} cast={false} />
              </group>
            )
          case 'roaster':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha * 0.8} hb={s.hb * 0.8} h={0.7} y={y} mat={mats.roaster} />
                <mesh position={[s.a, y + 1.0, s.b]} rotation-z={Math.PI / 2} material={mats.roaster}>
                  <cylinderGeometry args={[0.35, 0.35, 0.8, 18]} />
                </mesh>
                <mesh position={[s.a, y + 1.5, s.b + 0.2]} material={mats.brass}>
                  <coneGeometry args={[0.22, 0.4, 14]} />
                </mesh>
                <mesh position={[s.a, y + 0.75, s.b - s.hb]} rotation-x={Math.PI / 2} material={mats.steel}>
                  <cylinderGeometry args={[0.4, 0.4, 0.08, 20]} />
                </mesh>
                <mesh position={[s.a, y + 1.6 + (UP - 1.6) / 2, s.b + 0.3]} material={mats.steel}>
                  <cylinderGeometry args={[0.08, 0.08, UP - 1.6, 8]} />
                </mesh>
              </group>
            )
          case 'sacks':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.sack} />
          case 'halfwall':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.oak} />
          case 'rail':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.dark} cast={false} />
          case 'windowbar':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.05} y={y + s.h - 0.05} mat={mats.oak} />
          case 'stool':
            return (
              <group key={i}>
                <mesh position={[s.a, y + s.h, s.b]} material={mats.oak}>
                  <cylinderGeometry args={[s.ha, s.ha, 0.04, 10]} />
                </mesh>
                <Blk a={s.a} b={s.b} ha={0.025} hb={0.025} h={s.h} y={y} mat={mats.black} cast={false} />
              </group>
            )
          case 'table':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.04} y={y + s.h - 0.04} mat={mats.oak} />
                <Blk a={s.a} b={s.b} ha={0.04} hb={0.04} h={s.h - 0.04} y={y} mat={mats.dark} cast={false} />
                <mesh position={[s.a + 0.1, y + s.h + 0.04, s.b]} material={mats.cup}>
                  <cylinderGeometry args={[0.04, 0.035, 0.08, 8]} />
                </mesh>
              </group>
            )
          case 'chair':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.04} y={y + s.h - 0.04} mat={mats.oak} />
                <Blk a={s.a} b={s.b - (s.face ?? 1) * 0.16} ha={s.ha} hb={0.02} h={0.38} y={y + s.h} mat={mats.oak} cast={false} />
                <Blk a={s.a} b={s.b} ha={0.02} hb={0.02} h={s.h - 0.04} y={y} mat={mats.dark} cast={false} />
              </group>
            )
          default:
            return null
        }
      })}
      {/* Plants hanging in coffee bags from the beams, pendant bulbs. */}
      {[0.3, 0.7].map((t) => (
        <group key={t}>
          <mesh position={[mid, UP + 2.0, D * t]} material={mats.lamp}>
            <sphereGeometry args={[0.08, 8, 6]} />
          </mesh>
          <mesh position={[wallO + side * 0.5, UP + 1.9, D * t + 0.6]} material={mats.leaf}>
            <sphereGeometry args={[0.25, 8, 6]} />
          </mesh>
        </group>
      ))}
      <Plaques plan={plan} data={ONIBUS.signs} h={ONI_H - 0.4} colors={['#2b2b2b', '#f2efe8', '#e9b824']} />
      <pointLight position={[mid, 2.2, D * 0.4]} intensity={3} distance={8} decay={1.3} color="#ffe2b8" />
      <pointLight position={[mid, UP + 2.0, D * 0.5]} intensity={4} distance={9} decay={1.3} color="#fff1dc" />
      <ambientLight intensity={0.45} />
    </group>
  )
}
