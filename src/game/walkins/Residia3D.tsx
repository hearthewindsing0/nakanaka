// Residia Roppongi Hinokichokoen, outside and in (see residia.ts).
// Outside, as in the listing photos: beige tile with brown bands at each
// floor, white balcony panels, the garage door, and the way in between
// granite pillars under wall lamps, with the RESIDIA plate. Inside: the
// granite colonnade on terracotta tiles, the glass door, the windbreak
// with the autolock panel and the mailboxes, the dark wood doors, the
// lobby; upstairs the corridor and unit 212, bare and freshly cleaned
// until it's yours, then with your boxes and a few first things in it.
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { liftView } from '../elevator'
import { useHome } from '../../state/home'
import { sceneOf, useScene } from '../scenes/director'
import { loadAvatar } from '../avatar'
import { FLOOR_H, RESIDIA, RESIDIA_H, residiaFront, residiaPlan, type ResidiaPlan } from './residia'
import type { Front } from './kit'
import { Blk, Floor, GOTHIC, Plaques, noise, paint, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

const BEIGE = '#d9c49a'
const BROWN = '#8a5a3c'

/** Beige 45 mm tiles, a brown band every floor. */
function tileTex(floors: number) {
  return paint(
    256,
    256 * floors,
    (c, w, h) => {
      c.fillStyle = BEIGE
      c.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 8)
        for (let x = 0; x < w; x += 16) {
          const n = noise(x * 7 + y * 13)
          c.fillStyle = `rgba(${150 + n * 40},${120 + n * 30},${80 + n * 20},0.18)`
          c.fillRect(x + ((y / 8) % 2) * 8, y, 15, 7)
        }
      c.fillStyle = 'rgba(120,100,70,0.35)'
      for (let y = 0; y < h; y += 8) c.fillRect(0, y, w, 1)
      for (let f = 0; f < floors; f++) {
        c.fillStyle = BROWN
        c.fillRect(0, h - (f + 1) * 256 + 4, w, 18)
      }
    },
    true,
  )
}

/** The entrance seen from the street: the pillars going back, the lamps,
 *  the lit glass door at the end. */
function corridorTex() {
  return paint(256, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#3a2a20')
    g.addColorStop(1, '#1d1612')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 4; i++) {
      const k = 1 - i * 0.22
      const w = 230 * k
      const x = 128 - w / 2
      c.fillStyle = `rgb(${70 - i * 10},${62 - i * 10},${66 - i * 10})`
      c.fillRect(x, 256 - 236 * k, 18 * k, 236 * k)
      c.fillRect(x + w - 18 * k, 256 - 236 * k, 18 * k, 236 * k)
      c.fillStyle = '#ffd89a'
      c.fillRect(x + 20 * k, 256 - 170 * k, 6 * k, 12 * k)
      c.fillRect(x + w - 26 * k, 256 - 170 * k, 6 * k, 12 * k)
    }
    c.fillStyle = '#b96f4a'
    c.beginPath()
    c.moveTo(0, 256)
    c.lineTo(256, 256)
    c.lineTo(160, 190)
    c.lineTo(96, 190)
    c.fill()
    c.fillStyle = '#f2e6c8'
    c.fillRect(104, 120, 48, 70)
    c.fillStyle = '#c9b48a'
    c.fillRect(127, 120, 2, 70)
  })
}

function nameTex() {
  return paint(512, 200, (c) => {
    c.fillStyle = '#4b4448'
    c.fillRect(0, 0, 512, 200)
    c.fillStyle = '#e9e2d4'
    c.textAlign = 'center'
    c.font = `500 64px "Times New Roman", Georgia, serif`
    c.fillText('R E S I D I A', 256, 86)
    c.font = `700 40px ${GOTHIC}`
    c.fillText('レジディア六本木檜町公園', 256, 160)
  })
}

/** The blue address plate Minato City puts on corners. */
function addressTex() {
  return paint(256, 96, (c) => {
    c.fillStyle = '#1d4f9a'
    c.fillRect(0, 0, 256, 96)
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.font = `700 34px ${GOTHIC}`
    c.fillText('赤坂六丁目19', 128, 46)
    c.font = `600 18px ${GOTHIC}`
    c.fillText('AKASAKA 6-19', 128, 80)
  })
}

function drawFront(f: Front, k: FrontKit) {
  const { door, wall, host } = f
  const len = Math.hypot(door.ux, door.uy) || 1
  const ux = door.ux / len
  const uy = door.uy / len
  const along = (x: number, y: number) => (x - door.x) * ux + (y - door.y) * uy
  const [e0, e1] = [along(...wall.l), along(...wall.r)].sort((p, q) => p - q)
  const H = Math.max(6, host.b.h)
  const floors = Math.max(2, Math.round(H / 3))
  const W = e1 - e0
  const tile = k.bin.add(tileTex(floors))
  tile.repeat.set(W / 3, 1)
  const tm = k.see(k.bin.add(new THREE.MeshLambertMaterial({ map: tile })))
  k.put(new THREE.PlaneGeometry(W, H), tm, (e0 + e1) / 2, -0.04, H / 2, Math.PI)
  // White balcony panels on every floor above the first, along the street
  // side away from the door.
  const white = k.see(k.bin.add(new THREE.MeshLambertMaterial({ color: '#eef0ee' })))
  const slab = k.see(k.bin.add(new THREE.MeshLambertMaterial({ color: '#c9c2b4' })))
  const runs: [number, number][] = [
    [Math.max(e0 + 0.6, 2.2), e1 - 0.6],
    [e0 + 0.6, Math.min(e1 - 0.6, -2.2)],
  ].filter(([p, q]) => q - p > 2.5) as [number, number][]
  for (let fl = 1; fl < floors; fl++) {
    const y = fl * 3.0
    if (y + 1.1 > H) break
    for (const [p, q] of runs) {
      k.put(new THREE.BoxGeometry(q - p, 0.12, 1.0), slab, (p + q) / 2, -0.5, y)
      k.put(new THREE.BoxGeometry(q - p, 1.0, 0.06), white, (p + q) / 2, -1.0, y + 0.6)
      for (let x = p + 0.25; x < q; x += 0.25) k.put(new THREE.BoxGeometry(0.02, 0.98, 0.04), slab, x, -1.02, y + 0.6)
    }
  }
  // The garage door near the far end of the front.
  const far = Math.abs(e1) > Math.abs(e0) ? 1 : -1
  const gA = far > 0 ? Math.min(e1 - 3.2, 9) : Math.max(e0 + 3.2, -9)
  if (Math.abs(gA) > 5) {
    const shutter = k.bin.add(
      paint(
        128,
        128,
        (c) => {
          c.fillStyle = '#7d7a72'
          c.fillRect(0, 0, 128, 128)
          for (let y = 0; y < 128; y += 6) {
            c.fillStyle = '#6a675f'
            c.fillRect(0, y, 128, 2)
          }
        },
        true,
      ),
    )
    shutter.repeat.set(2, 2)
    k.put(new THREE.PlaneGeometry(4.6, 2.5), k.bin.add(new THREE.MeshLambertMaterial({ map: shutter })), gA, -0.07, 1.25, Math.PI)
    k.put(new THREE.BoxGeometry(5.0, 0.3, 0.2), k.bin.add(new THREE.MeshLambertMaterial({ color: '#5c4636' })), gA, -0.12, 2.65)
  }
  // The way in: the dark corridor between granite pillars, a lintel, the
  // lamps, the name plate, the address plate.
  const granite = k.bin.add(new THREE.MeshLambertMaterial({ color: '#5e575c' }))
  const ct = k.bin.add(corridorTex())
  const cm = k.bin.add(new THREE.MeshLambertMaterial({ map: ct, emissive: '#ffffff', emissiveMap: ct, emissiveIntensity: 0 }))
  k.glow.push(cm)
  k.put(new THREE.PlaneGeometry(2.6, 2.9), cm, 0, -0.06, 1.45, Math.PI)
  for (const s of [-1, 1]) {
    k.put(new THREE.BoxGeometry(0.55, 3.2, 0.6), granite, s * 1.6, -0.3, 1.6)
    const lamp = k.bin.add(new THREE.MeshLambertMaterial({ color: '#fff1cf', emissive: '#ffd58a', emissiveIntensity: 0 }))
    k.glow.push(lamp)
    k.put(new THREE.BoxGeometry(0.16, 0.26, 0.1), lamp, s * 1.6, -0.63, 2.1)
  }
  k.put(new THREE.BoxGeometry(3.8, 0.45, 0.7), granite, 0, -0.32, 3.4)
  const nt = k.bin.add(nameTex())
  k.put(new THREE.PlaneGeometry(1.5, 0.59), k.bin.add(new THREE.MeshLambertMaterial({ map: nt })), -2.7, -0.07, 1.7, Math.PI)
  const at = k.bin.add(addressTex())
  k.put(new THREE.PlaneGeometry(0.45, 0.17), k.bin.add(new THREE.MeshLambertMaterial({ map: at })), 2.6, -0.07, 2.4, Math.PI)
  // Terracotta tiles out to the pavement, and a planter.
  k.put(new THREE.BoxGeometry(2.8, 0.04, 1.0), k.bin.add(new THREE.MeshLambertMaterial({ color: '#b5704c' })), 0, -0.5, 0.02)
  k.put(new THREE.BoxGeometry(1.0, 0.45, 0.5), granite, -2.6, -0.35, 0.22)
  k.put(new THREE.SphereGeometry(0.42, 10, 8), k.bin.add(new THREE.MeshLambertMaterial({ color: '#4f7a3e' })), -2.6, -0.35, 0.75)
}

export function ResidiaFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, residiaFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

/** The elevator front on one floor: wall either side, steel doors. */
function Landing({ plan, y, doors, idx, wall, steel }: { plan: ResidiaPlan; y: number; doors: React.RefObject<(THREE.Mesh | null)[]>; idx: number; wall: THREE.Material; steel: THREE.Material }) {
  const { shaft, car } = plan
  const b = shaft.b0
  return (
    <group position-y={y}>
      <Blk a={(shaft.a0 + car.a0) / 2} b={b} ha={(car.a0 - shaft.a0) / 2 + 0.05} hb={0.06} h={RESIDIA_H} mat={wall} />
      <Blk a={(car.a1 + shaft.a1) / 2} b={b} ha={(shaft.a1 - car.a1) / 2 + 0.05} hb={0.06} h={RESIDIA_H} mat={wall} />
      <Blk a={0} b={b} ha={(car.a1 - car.a0) / 2} hb={0.06} h={RESIDIA_H - 2.1} y={2.1} mat={wall} />
      {[0, 1].map((i) => (
        <mesh key={i} ref={(m) => void (doors.current[idx * 2 + i] = m)} position={[0, 1.05, b - 0.08]} material={steel}>
          <boxGeometry args={[(car.a1 - car.a0) / 2, 2.1, 0.04]} />
        </mesh>
      ))}
      <mesh position={[car.a1 + 0.16, 1.1, b - 0.08]}>
        <boxGeometry args={[0.08, 0.16, 0.02]} />
        <meshBasicMaterial color="#9fdcff" />
      </mesh>
    </group>
  )
}

export function ResidiaRoom({ it, focus }: { it: Interior; focus?: React.RefObject<Focus> }) {
  const plan = useMemo(() => residiaPlan(it.place), [it.place])
  // In the story 212 is Sean's place (scenes/CrashSet.tsx), lit by lamps.
  const story = useScene((s) => sceneOf(s.id)?.place === 'residia')
  const mine = useHome((s) => !!s.rented)
  const rented = mine && !story
  const viewing = useHome((s) => s.viewing)
  const open = mine || viewing
  const Y = FLOOR_H
  const S = plan.side
  const tex = useTextures(
    () => ({
      terracotta: paint(
        64,
        64,
        (c) => {
          c.fillStyle = '#b06a48'
          c.fillRect(0, 0, 64, 64)
          c.fillStyle = '#8f5236'
          c.fillRect(0, 0, 64, 2)
          c.fillRect(0, 0, 2, 64)
        },
        true,
      ),
      marble: paint(
        128,
        128,
        (c) => {
          c.fillStyle = '#e3d6bf'
          c.fillRect(0, 0, 128, 128)
          for (let i = 0; i < 40; i++) {
            c.strokeStyle = `rgba(160,140,110,${0.1 + noise(i) * 0.15})`
            c.beginPath()
            c.moveTo(noise(i * 3) * 128, 0)
            c.lineTo(noise(i * 5) * 128, 128)
            c.stroke()
          }
          c.fillStyle = '#c9b99c'
          c.fillRect(0, 0, 128, 2)
          c.fillRect(0, 0, 2, 128)
        },
        true,
      ),
      carpet: paint(
        64,
        64,
        (c) => {
          c.fillStyle = '#7b7f86'
          c.fillRect(0, 0, 64, 64)
          for (let i = 0; i < 300; i++) {
            c.fillStyle = noise(i) > 0.5 ? '#868a91' : '#6f737a'
            c.fillRect(noise(i * 7) * 64, noise(i * 11) * 64, 1, 1)
          }
        },
        true,
      ),
      oak: paint(
        256,
        256,
        (c) => {
          for (let i = 0; i < 16; i++) {
            const n = noise(i + 3)
            c.fillStyle = `rgb(${196 + n * 18},${190 + n * 16},${180 + n * 14})`
            c.fillRect(0, i * 16, 256, 16)
            c.fillStyle = 'rgba(120,110,100,0.35)'
            c.fillRect(0, i * 16, 256, 1)
            c.fillRect(((i * 97) % 256) | 0, i * 16, 1, 16)
          }
        },
        true,
      ),
      mail: paint(256, 256, (c) => {
        c.fillStyle = '#b8b4aa'
        c.fillRect(0, 0, 256, 256)
        for (let r = 0; r < 6; r++)
          for (let q = 0; q < 5; q++) {
            c.fillStyle = '#d8d4cb'
            c.fillRect(6 + q * 50, 6 + r * 42, 44, 36)
            c.fillStyle = '#3c3a36'
            c.fillRect(12 + q * 50, 12 + r * 42, 18, 4)
            c.beginPath()
            c.arc(38 + q * 50, 28 + r * 42, 5, 0, Math.PI * 2)
            c.fill()
          }
      }),
      lockers: paint(256, 256, (c) => {
        c.fillStyle = '#9aa0a6'
        c.fillRect(0, 0, 256, 256)
        for (let r = 0; r < 5; r++)
          for (let q = 0; q < 4; q++) {
            c.fillStyle = '#c4c9ce'
            c.fillRect(4 + q * 63, 4 + r * 50, 59, 46)
            c.fillStyle = noise(r * 4 + q) > 0.6 ? '#d04a3a' : '#3fae5a'
            c.fillRect(50 + q * 63, 10 + r * 50, 6, 6)
          }
        c.fillStyle = '#2a2f35'
        c.fillRect(70, 110, 50, 34)
        c.fillStyle = '#7fd1ff'
        c.fillRect(74, 114, 42, 14)
      }),
      board: paint(256, 320, (c) => {
        c.fillStyle = '#5a4030'
        c.fillRect(0, 0, 256, 320)
        c.fillStyle = '#efe9da'
        c.fillRect(10, 10, 236, 300)
        c.fillStyle = '#1f1f1f'
        c.font = `800 22px ${GOTHIC}`
        c.fillText('ゴミの出し方', 20, 42)
        c.font = `600 15px ${GOTHIC}`
        const lines = ['燃えるゴミ　月・木', '資源ゴミ　水', '不燃ゴミ　第2・4金', '※24時間ゴミ出し可', '', 'お知らせ', '・夜10時以降はお静かに', '・バルコニーでの喫煙禁止', '・駐輪場シール未貼付の', '　自転車は撤去します', '', '管理人　平日 9:00〜17:00', '　　　　土曜 9:00〜12:00']
        lines.forEach((t, i) => c.fillText(t, 20, 72 + i * 18))
        c.fillStyle = '#d04a3a'
        c.fillRect(160, 20, 70, 26)
      }),
      panel: paint(128, 192, (c) => {
        c.fillStyle = '#e8e2d2'
        c.fillRect(0, 0, 128, 192)
        c.fillStyle = '#20272e'
        c.fillRect(20, 16, 88, 52)
        c.fillStyle = '#6fc2ff'
        c.font = `700 14px ${GOTHIC}`
        c.fillText('部屋番号', 34, 38)
        c.fillText('呼出', 46, 58)
        c.fillStyle = '#9a958a'
        for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) c.fillRect(24 + q * 30, 80 + r * 22, 22, 16)
        c.fillStyle = '#3c3a36'
        c.fillRect(44, 172, 40, 12)
      }),
    }),
    [],
  )
  const mats = useMats(
    () => ({
      granite: new THREE.MeshLambertMaterial({ color: '#5e575c' }),
      stone: new THREE.MeshLambertMaterial({ color: '#d8ccb4' }),
      white: new THREE.MeshLambertMaterial({ color: '#f3f2ee' }),
      grey: new THREE.MeshLambertMaterial({ color: '#b7b4ad' }),
      woodDark: new THREE.MeshLambertMaterial({ color: '#4a3326' }),
      wood: new THREE.MeshLambertMaterial({ color: '#c9a77d' }),
      steel: new THREE.MeshLambertMaterial({ color: '#a9adb1' }),
      glass: new THREE.MeshLambertMaterial({ color: '#cfe3ea', transparent: true, opacity: 0.3, side: THREE.DoubleSide }),
      sofa: new THREE.MeshLambertMaterial({ color: '#6b5b4f' }),
      green: new THREE.MeshLambertMaterial({ color: '#4f7a3e' }),
      lamp: new THREE.MeshBasicMaterial({ color: '#ffe2a8', toneMapped: false }),
      cool: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
      tub: new THREE.MeshLambertMaterial({ color: '#f7f8f8' }),
      dark: new THREE.MeshLambertMaterial({ color: '#2a2d31' }),
      cardboard: new THREE.MeshLambertMaterial({ color: '#c49a63' }),
      futon: new THREE.MeshLambertMaterial({ color: '#e9eef5' }),
      cover: new THREE.MeshLambertMaterial({ color: '#7d9cc4' }),
      water: new THREE.MeshLambertMaterial({ color: '#9fd3e6' }),
      mail: new THREE.MeshLambertMaterial({ map: tex.mail }),
      lockers: new THREE.MeshLambertMaterial({ map: tex.lockers }),
      board: new THREE.MeshLambertMaterial({ map: tex.board }),
      panel: new THREE.MeshLambertMaterial({ map: tex.panel }),
    }),
    [tex],
  )
  const floors = useRef<(THREE.Group | null)[]>([])
  const doors = useRef<(THREE.Mesh | null)[]>([])
  const carRef = useRef<THREE.Group>(null)
  const lockDoors = useRef<(THREE.Group | null)[]>([])
  const unitDoor = useRef<THREE.Group>(null)
  const toLocal = useMemo(() => {
    const len = Math.hypot(it.place.ux, it.place.uy) || 1
    const ux = it.place.ux / len
    const uy = it.place.uy / len
    return (x: number, y: number) => {
      const dx = x - it.place.x
      const dy = y - it.place.y
      return [dx * ux + dy * uy, -dx * uy + dy * ux]
    }
  }, [it.place])
  useFrame((_, dt) => {
    const f = focus?.current
    const rel = (f?.z ?? it.z) - it.z
    if (floors.current[0]) floors.current[0].visible = rel < 2.4
    if (floors.current[1]) floors.current[1].visible = rel > 0.6
    const v = liftView.residia
    const carZ = (v?.z ?? it.z) - it.z
    if (carRef.current) carRef.current.position.y = carZ
    const half = (plan.car.a1 - plan.car.a0) / 2
    for (let level = 0; level < 2; level++) {
      const y = level ? Y : 0
      const o = v && Math.abs(carZ - y) < 0.05 ? v.open : 0
      for (let i = 0; i < 2; i++) {
        const d = doors.current[level * 2 + i]
        if (d) d.position.x = (i ? 1 : -1) * (half / 2 + o * half * 0.95)
      }
    }
    // The autolock doors and the flat's door swing open as you come up to
    // them, if they'll let you in (out is always open).
    const [a, b] = f ? toLocal(f.x, f.y) : [99, 99]
    const nearLock = rel < 1 && Math.abs(a) < 2 && Math.abs(b - plan.lockB) < 1.6 && (open || b > plan.lockB)
    const nearUnit = rel > 2 && Math.abs(a - plan.unitDoor.a) < 1.4 && Math.abs(b - plan.unit.b1) < 1.4 && (open || b < plan.unit.b1)
    const k = 1 - Math.exp(-8 * dt)
    for (let i = 0; i < 2; i++) {
      const g = lockDoors.current[i]
      if (g) g.rotation.y += ((nearLock ? (i ? -1.4 : 1.4) : 0) - g.rotation.y) * k
    }
    if (unitDoor.current) unitDoor.current.rotation.y += ((nearUnit ? -S * 1.5 : 0) - unitDoor.current.rotation.y) * k
  })
  const { colonnade, windbreak, lobby, office, car, hall, corridor, unit, balcony, rooms } = plan
  const name = useMemo(() => loadAvatar()?.kana ?? '', [])
  const wallsAt = (y: number) => plan.walls.filter((w) => (w.y ?? 0) === y)
  const wallMat = (w: { a: number; b: number }, y: number) => {
    if (y) {
      const inUnit = w.a >= unit.a0 - 0.1 && w.a <= unit.a1 + 0.1 && w.b < unit.b1 - 0.05
      return inUnit ? mats.white : mats.stone
    }
    return w.b <= plan.glassB + 0.01 ? mats.granite : mats.stone
  }
  return (
    <group>
      {/* Ground floor. */}
      <group ref={(g) => void (floors.current[0] = g)}>
        <Floor r={colonnade} tex={tex.terracotta} per={0.6} />
        <Floor r={windbreak} tex={tex.terracotta} per={0.6} />
        <Floor r={lobby} tex={tex.marble} per={1.2} />
        {wallsAt(0).map((w, i) => (
          <Blk key={i} a={w.a} b={w.b} ha={w.ha} hb={w.hb} h={w.h} mat={wallMat(w, 0)} />
        ))}
        {/* Granite pillars down the colonnade, lamps on them. */}
        {[1.0, 2.6, 4.2].flatMap((b) =>
          [-1, 1].map((s) => (
            <group key={`${b}${s}`}>
              <Blk a={s * 1.22} b={b} ha={0.2} hb={0.3} h={RESIDIA_H} mat={mats.granite} />
              <Blk a={s * 1.0} b={b} ha={0.03} hb={0.08} h={0.22} y={1.9} mat={mats.lamp} cast={false} />
            </group>
          )),
        )}
        <pointLight position={[0, 2.3, 2.8]} intensity={4} distance={7} decay={1.3} color="#ffd9a0" />
        {/* The glass automatic door, open. */}
        <Blk a={-1.15} b={plan.glassB} ha={0.25} hb={0.03} h={2.3} mat={mats.glass} cast={false} />
        <Blk a={1.15} b={plan.glassB} ha={0.25} hb={0.03} h={2.3} mat={mats.glass} cast={false} />
        <Blk a={0} b={plan.glassB} ha={1.4} hb={0.08} h={0.2} y={2.3} mat={mats.steel} />
        {/* The autolock panel, the mailboxes. */}
        <Blk a={-1.45} b={6.6} ha={0.12} hb={0.3} h={1.35} mat={mats.stone} />
        <mesh position={[-1.32, 1.05, 6.6]} rotation-y={Math.PI / 2} material={mats.panel}>
          <planeGeometry args={[0.36, 0.54]} />
        </mesh>
        <Blk a={1.42} b={7.2} ha={0.16} hb={0.75} h={1.75} mat={mats.grey} />
        <mesh position={[1.25, 0.95, 7.2]} rotation-y={-Math.PI / 2} material={mats.mail}>
          <planeGeometry args={[1.5, 1.5]} />
        </mesh>
        {/* The dark wood double doors (the autolock). */}
        {[-1, 1].map((s, i) => (
          <group key={s} ref={(g) => void (lockDoors.current[i] = g)} position={[s * 0.85, 0, plan.lockB]}>
            <Blk a={-s * 0.42} b={0} ha={0.42} hb={0.04} h={2.3} mat={mats.woodDark} />
            <Blk a={-s * 0.12} b={-0.06} ha={0.015} hb={0.02} h={0.5} y={0.9} mat={mats.steel} />
          </group>
        ))}
        <Blk a={0} b={plan.lockB} ha={0.9} hb={0.08} h={RESIDIA_H - 2.3} y={2.3} mat={mats.woodDark} />
        {/* The lobby: the manager's window, the lockers, the sofa, the board, a plant. */}
        <Floor r={office} color="#9b8f7d" y={0.005} />
        <Blk a={S > 0 ? office.a1 : office.a0} b={9.6} ha={0.25} hb={0.9} h={1.05} mat={mats.wood} />
        <Blk a={S > 0 ? office.a1 : office.a0} b={9.6} ha={0.04} hb={0.9} h={0.9} y={1.2} mat={mats.glass} cast={false} />
        <Blk a={S > 0 ? office.a0 + 0.45 : office.a1 - 0.45} b={9.2} ha={0.35} hb={0.8} h={0.75} mat={mats.wood} />
        <Blk a={S * 4.35} b={10.2} ha={0.22} hb={1.2} h={1.9} mat={mats.grey} />
        <mesh position={[S * (4.35 - 0.23), 0.95, 10.2]} rotation-y={-S * Math.PI / 2} material={mats.lockers}>
          <planeGeometry args={[2.4, 1.85]} />
        </mesh>
        <Blk a={S * 2.9} b={12.8} ha={0.9} hb={0.38} h={0.42} mat={mats.sofa} />
        <Blk a={S * 2.9} b={13.12} ha={0.9} hb={0.08} h={0.78} mat={mats.sofa} />
        <Blk a={S * 2.9} b={12.0} ha={0.55} hb={0.3} h={0.4} mat={mats.woodDark} />
        <Blk a={S > 0 ? lobby.a0 + 0.45 : lobby.a1 - 0.45} b={14.5} ha={0.22} hb={0.22} h={0.5} mat={mats.dark} />
        <mesh position={[S > 0 ? lobby.a0 + 0.45 : lobby.a1 - 0.45, 1.05, 14.5]} material={mats.green}>
          <sphereGeometry args={[0.45, 10, 8]} />
        </mesh>
        <mesh position={[S > 0 ? lobby.a0 + 0.08 : lobby.a1 - 0.08, 1.35, 12.6]} rotation-y={S > 0 ? Math.PI / 2 : -Math.PI / 2} material={mats.board}>
          <planeGeometry args={[1.3, 1.6]} />
        </mesh>
        <Landing plan={plan} y={0} doors={doors} idx={0} wall={mats.stone} steel={mats.steel} />
        <pointLight position={[(lobby.a0 + lobby.a1) / 2, 2.4, 11.5]} intensity={7} distance={11} decay={1.2} color="#ffe6bd" />
      </group>

      {/* The car: rides between the floors. */}
      <group ref={carRef}>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, (car.b0 + car.b1) / 2]}>
          <planeGeometry args={[car.a1 - car.a0, car.b1 - car.b0]} />
          <meshLambertMaterial color="#6b6258" />
        </mesh>
        <Blk a={0} b={car.b1 - 0.03} ha={(car.a1 - car.a0) / 2} hb={0.02} h={2.2} mat={mats.steel} />
        <Blk a={car.a1 - 0.04} b={car.b0 + 0.35} ha={0.02} hb={0.08} h={0.35} y={0.95} mat={mats.dark} />
      </group>

      {/* 2F. */}
      <group position-y={Y} ref={(g) => void (floors.current[1] = g)}>
        <Floor r={hall} tex={tex.carpet} per={0.8} />
        <Floor r={corridor} tex={tex.carpet} per={0.8} />
        <Floor r={unit} tex={tex.oak} per={2.0} />
        <Floor r={rooms.genkan} color="#9a948a" y={0.004} />
        <Floor r={rooms.bath} color="#e7ebee" y={0.004} />
        <Floor r={rooms.wash} color="#dcdfe1" y={0.004} />
        <Floor r={balcony} color="#a8a6a0" />
        {wallsAt(Y).map((w, i) => (
          <Blk key={i} a={w.a} b={w.b} ha={w.ha} hb={w.hb} h={w.h} mat={wallMat(w, Y)} />
        ))}
        <Landing plan={plan} y={0} doors={doors} idx={1} wall={mats.stone} steel={mats.steel} />
        {/* The other flats' doors along the corridor, with their numbers. */}
        {[
          { x: -1.0, no: '211', wall: 15.0 },
          { x: 6.9, no: '213', wall: 13.0 },
          { x: 3.4, no: '210', wall: 14.6 },
        ].map((d) => (
          <group key={d.no}>
            <Blk a={S * d.x} b={d.wall + (d.wall === 13.0 ? 0.08 : -0.08)} ha={0.45} hb={0.03} h={2.05} mat={mats.woodDark} />
          </group>
        ))}
        {/* Unit 212's front door: swings in. */}
        <group ref={unitDoor} position={[plan.unitDoor.a - S * plan.unitDoor.half, 0, unit.b1]}>
          <Blk a={S * plan.unitDoor.half} b={0} ha={plan.unitDoor.half} hb={0.04} h={2.05} mat={mats.woodDark} />
        </group>
        {/* Inside 212: the shoe cupboard, the closet, the bedroom counter,
            the bath, the washroom, the kitchen, the air conditioner. */}
        <Blk a={S * 5.85} b={12.4} ha={0.15} hb={0.55} h={1.0} mat={mats.wood} />
        <Blk a={S * 2.5} b={11.6} ha={0.3} hb={1.2} h={2.3} mat={mats.white} />
        <Blk a={S * 3.3} b={12.75} ha={0.9} hb={0.2} h={0.75} mat={mats.wood} />
        <Blk a={S * 3.05} b={9.4} ha={0.8} hb={0.45} h={0.55} mat={mats.tub} />
        <Blk a={S * 3.05} b={9.4} ha={0.68} hb={0.33} h={0.02} y={0.5} mat={mats.water} />
        <Blk a={S * 2.5} b={7.75} ha={0.27} hb={0.35} h={0.85} mat={mats.white} />
        <Blk a={S * 3.45} b={7.75} ha={0.2} hb={0.28} h={0.42} mat={mats.tub} />
        <Blk a={S * 5.7} b={8.5} ha={0.3} hb={1.25} h={0.88} mat={mats.dark} />
        <Blk a={S * 5.7} b={8.5} ha={0.32} hb={1.27} h={0.03} y={0.88} mat={mats.steel} />
        {[8.0, 8.4].map((b) => (
          <mesh key={b} position={[S * 5.7, 0.92, b]} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[0.06, 0.1, 16]} />
            <meshBasicMaterial color="#222" />
          </mesh>
        ))}
        <Blk a={S * 5.75} b={8.2} ha={0.25} hb={0.4} h={0.35} y={1.85} mat={mats.dark} />
        <Blk a={S * 4.1} b={3.55} ha={0.42} hb={0.12} h={0.28} y={2.15} mat={mats.white} />
        {/* The balcony rail. */}
        <Blk a={(balcony.a0 + balcony.a1) / 2} b={balcony.b0 + 0.04} ha={(balcony.a1 - balcony.a0) / 2} hb={0.03} h={1.1} mat={mats.steel} />
        {!story && <Blk a={(balcony.a0 + balcony.a1) / 2} b={3.4} ha={0.4} hb={0.02} h={2.0} y={0} mat={mats.glass} cast={false} />}
        {/* Moved in: boxes, a futon, a low table, a fridge and a washer, a nameplate. */}
        {rented && (
          <group>
            <Blk a={S * 2.7} b={4.2} ha={0.3} hb={0.25} h={0.45} mat={mats.cardboard} />
            <Blk a={S * 2.7} b={4.2} ha={0.28} hb={0.23} h={0.4} y={0.45} mat={mats.cardboard} />
            <Blk a={S * 3.3} b={4.0} ha={0.25} hb={0.2} h={0.38} mat={mats.cardboard} />
            <Blk a={S * 4.4} b={5.4} ha={0.5} hb={0.35} h={0.34} mat={mats.wood} />
            <Blk a={S * 3.3} b={11.4} ha={0.5} hb={1.0} h={0.12} mat={mats.futon} />
            <Blk a={S * 3.3} b={11.2} ha={0.48} hb={0.75} h={0.04} y={0.12} mat={mats.cover} />
            <Blk a={S * 5.7} b={7.45} ha={0.28} hb={0.28} h={1.55} mat={mats.white} />
            <Blk a={S * 2.5} b={7.2} ha={0.26} hb={0.22} h={0.85} mat={mats.white} />
          </group>
        )}
        {rented && name && <Nameplate a={plan.unitDoor.a + S * 0.75} b={unit.b1 + 0.08} text={name} />}
        {!story && <Plaques plan={{ ...plan, signs: plan.signs.filter((s) => s.y) }} data={RESIDIA.signs} h={RESIDIA_H - 0.5} skip={NO_HANG} colors={['#ffffff', '#2a2420', BROWN]} />}
        <pointLight position={[(unit.a0 + unit.a1) / 2, 2.3, 6]} intensity={story ? 0 : 5} distance={9} decay={1.2} color="#ffffff" />
        <pointLight position={[(unit.a0 + unit.a1) / 2, 2.3, 11]} intensity={story ? 1.2 : 3} distance={6} decay={1.2} color="#fff4e0" />
        <pointLight position={[0, 2.3, 14]} intensity={3} distance={8} decay={1.2} color="#ffe6bd" />
      </group>
      <group ref={(g) => void (floors.current[2] = g)}>
        <Plaques plan={{ ...plan, signs: plan.signs.filter((s) => !s.y) }} data={RESIDIA.signs} h={RESIDIA_H - 0.5} skip={NO_HANG} colors={['#ffffff', '#2a2420', BROWN]} />
      </group>
      <ambientLight intensity={story ? 0.16 : 0.45} />
      <ShowFloor0 floors={floors} focus={focus} z={it.z} />
    </group>
  )
}

/** Hides the ground floor's plaques when you're upstairs. */
function ShowFloor0({ floors, focus, z }: { floors: React.RefObject<(THREE.Group | null)[]>; focus?: React.RefObject<Focus>; z: number }) {
  useFrame(() => {
    const g = floors.current[2]
    if (g) g.visible = (focus?.current.z ?? z) - z < 2.4
  })
  return null
}

function Nameplate({ a, b, text }: { a: number; b: number; text: string }) {
  const tex = useTextures(
    () => ({
      t: paint(256, 96, (c) => {
        c.fillStyle = '#f2efe6'
        c.fillRect(0, 0, 256, 96)
        c.strokeStyle = '#8a7a66'
        c.lineWidth = 4
        c.strokeRect(4, 4, 248, 88)
        c.fillStyle = '#222'
        c.textAlign = 'center'
        c.font = `700 ${text.length > 6 ? 30 : 42}px ${GOTHIC}`
        c.fillText(text, 128, 62)
      }),
    }),
    [text],
  )
  return (
    <mesh position={[a, 1.5, b]}>
      <planeGeometry args={[0.32, 0.12]} />
      <meshLambertMaterial map={tex.t} />
    </mesh>
  )
}

// Nobody hangs a sign over the toilet door in their own flat.
const NO_HANG = ['toilet']
