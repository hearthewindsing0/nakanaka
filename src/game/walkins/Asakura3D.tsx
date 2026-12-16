// The Kyu Asakura House, outside and in. Outside: the gabled entrance
// porch under dark tiles, dark timber and white plaster, lattice doors, a
// stone lantern and a pine. Inside: the stone genkan and its step, shoe
// shelves, polished wood corridors, tatami rooms behind shoji and fusuma,
// the tokonoma with a scroll, the glass-doored engawa and the garden
// beyond with moss, stone lanterns and maples (see asakura.ts).
import { useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { ASAKURA, ASA_H, RAISE, asakuraFront, asakuraPlan } from './asakura'
import type { Front } from './kit'
import { Blk, Floor, MINCHO, Plaques, Wall, noise, paint, planks, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

const TIMBER = '#3b2a1e'
const PLASTER = '#ece4d2'

/** Grey roof tiles in rows. */
function roofTex() {
  return paint(
    64,
    64,
    (c) => {
      c.fillStyle = '#4a4e52'
      c.fillRect(0, 0, 64, 64)
      for (let x = 0; x < 64; x += 8) {
        c.fillStyle = '#5c6166'
        c.fillRect(x, 0, 5, 64)
      }
    },
    true,
  )
}

/** A lattice of thin wooden bars (doors, shoji frames). */
function latticeTex(paper: boolean) {
  return paint(
    128,
    128,
    (c) => {
      c.fillStyle = paper ? '#f6f1e3' : '#2e2118'
      c.fillRect(0, 0, 128, 128)
      c.fillStyle = paper ? '#8a6a4a' : '#6b4e36'
      for (let x = 0; x < 128; x += paper ? 32 : 12) c.fillRect(x, 0, 3, 128)
      for (let y = 0; y < 128; y += paper ? 24 : 128) c.fillRect(0, y, 128, 3)
    },
    true,
  )
}

function drawFront(f: Front, k: FrontKit) {
  const { door, wall } = f
  const len = Math.hypot(door.ux, door.uy) || 1
  const along = (x: number, y: number) => ((x - door.x) * door.ux + (y - door.y) * door.uy) / len
  const ends = [along(...wall.l), along(...wall.r)].sort((p, q) => p - q)
  const W = Math.min(16, ends[1] - ends[0])
  const mid = (ends[0] + ends[1]) / 2
  const timber = k.bin.add(new THREE.MeshLambertMaterial({ color: TIMBER }))
  const plaster = k.bin.add(k.see(new THREE.MeshLambertMaterial({ color: PLASTER })))
  // The wall: plaster between dark posts, a dark base.
  k.put(new THREE.PlaneGeometry(W, 3.2), plaster, mid, -0.05, 1.6, Math.PI)
  for (let a = mid - W / 2; a <= mid + W / 2 + 0.01; a += 1.8) k.put(new THREE.BoxGeometry(0.16, 3.2, 0.1), timber, a, -0.08, 1.6)
  k.put(new THREE.BoxGeometry(W, 0.5, 0.12), timber, mid, -0.08, 0.25)
  k.put(new THREE.BoxGeometry(W, 0.14, 0.12), timber, mid, -0.08, 2.9)
  // The entrance porch: posts, a gabled tiled roof, lattice doors.
  const roofT = k.bin.add(roofTex())
  roofT.repeat.set(3, 1)
  const roof = k.bin.add(new THREE.MeshLambertMaterial({ map: roofT }))
  for (const s of [-1, 1]) k.put(new THREE.BoxGeometry(0.2, 2.9, 0.2), timber, s * 1.7, -2.2, 1.45)
  for (const s of [-1, 1]) {
    const slope = k.put(new THREE.BoxGeometry(2.4, 0.14, 3.0), roof, s * 1.0, -1.3, 3.25)
    slope.rotation.z = s * 0.5
  }
  // The gable's curved board (karahafu-like), white-edged.
  const gable = k.bin.add(
    paint(256, 96, (c) => {
      c.clearRect(0, 0, 256, 96)
      c.fillStyle = TIMBER
      c.beginPath()
      c.moveTo(0, 96)
      c.quadraticCurveTo(70, 70, 128, 10)
      c.quadraticCurveTo(186, 70, 256, 96)
      c.closePath()
      c.fill()
      c.strokeStyle = '#d9d2c2'
      c.lineWidth = 6
      c.stroke()
    }),
  )
  k.put(new THREE.PlaneGeometry(4.2, 1.2), k.bin.add(new THREE.MeshLambertMaterial({ map: gable, transparent: true, side: THREE.DoubleSide })), 0, -2.8, 3.2, Math.PI)
  const lat = k.bin.add(latticeTex(false))
  const lm = k.bin.add(new THREE.MeshLambertMaterial({ map: lat, emissive: '#ffcf8a', emissiveIntensity: 0 }))
  k.glow.push(lm)
  k.put(new THREE.PlaneGeometry(2.2, 2.3), lm, 0, -0.1, 1.15, Math.PI)
  // The stone step, gravel, a stone lantern and a pine.
  const stone = k.bin.add(new THREE.MeshLambertMaterial({ color: '#9a978f' }))
  k.put(new THREE.BoxGeometry(2.6, 0.2, 1.8), stone, 0, -1.3, 0.1)
  const gravel = k.bin.add(new THREE.MeshLambertMaterial({ color: '#c9c3b5' }))
  k.put(new THREE.BoxGeometry(Math.min(W, 12), 0.04, 4), gravel, 0, -3.6, 0.02)
  const lx = -3.6
  k.put(new THREE.CylinderGeometry(0.18, 0.25, 0.9, 6), stone, lx, -3.2, 0.45)
  k.put(new THREE.BoxGeometry(0.6, 0.45, 0.6), stone, lx, -3.2, 1.12)
  k.put(new THREE.ConeGeometry(0.55, 0.4, 6), stone, lx, -3.2, 1.55)
  const pine = k.bin.add(new THREE.MeshLambertMaterial({ color: '#2f5a33' }))
  const trunk = k.bin.add(new THREE.MeshLambertMaterial({ color: '#5a4030' }))
  k.put(new THREE.CylinderGeometry(0.12, 0.18, 2.6, 8), trunk, 4.0, -3.4, 1.3)
  for (const [dx, dy, r] of [[0, 2.7, 0.9], [0.6, 2.2, 0.7], [-0.5, 2.0, 0.6]] as const) k.put(new THREE.SphereGeometry(r, 10, 6), pine, 4.0 + dx, -3.4, dy)
}

export function AsakuraFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, asakuraFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

/** Tatami: green-gold rush with dark cloth edges. */
function tatamiTex() {
  return paint(
    128,
    256,
    (c) => {
      c.fillStyle = '#c9c08a'
      c.fillRect(0, 0, 128, 256)
      for (let y = 0; y < 256; y += 3) {
        c.fillStyle = `rgba(110,100,50,${0.08 + noise(y) * 0.1})`
        c.fillRect(0, y, 128, 1)
      }
      c.fillStyle = '#2b2a24'
      c.fillRect(0, 0, 6, 256)
      c.fillRect(122, 0, 6, 256)
    },
    true,
  )
}

function scrollTex() {
  return paint(96, 320, (c) => {
    c.fillStyle = '#5a4a3a'
    c.fillRect(0, 0, 96, 320)
    c.fillStyle = '#efe6cf'
    c.fillRect(10, 20, 76, 280)
    c.fillStyle = '#1a1410'
    c.textAlign = 'center'
    c.font = `900 50px ${MINCHO}`
    ;['和', '敬', '清', '寂'].forEach((ch, i) => c.fillText(ch, 48, 80 + i * 62))
  })
}

export function AsakuraRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => asakuraPlan(it.place), [it.place])
  const { room, genkan, rooms, hall, engawa, side } = plan
  const D = room.b1
  const tex = useTextures(
    () => ({
      wood: paint(128, 128, (c) => planks(c, 128, 128, [92, 62, 40], 8), true),
      tatami: tatamiTex(),
      stone: paint(
        128,
        128,
        (c) => {
          c.fillStyle = '#8f8c86'
          c.fillRect(0, 0, 128, 128)
          for (let i = 0; i < 40; i++) {
            c.fillStyle = `rgba(60,60,58,${0.2 + noise(i) * 0.3})`
            c.fillRect(noise(i * 3) * 128, noise(i * 5) * 128, 10, 2)
          }
        },
        true,
      ),
      shoji: latticeTex(true),
      scroll: scrollTex(),
    }),
    [],
  )
  const mats = useMats(
    () => ({
      timber: new THREE.MeshLambertMaterial({ color: TIMBER }),
      plaster: new THREE.MeshLambertMaterial({ color: PLASTER }),
      shoji: new THREE.MeshLambertMaterial({ map: tex.shoji, emissive: '#fff4dc', emissiveMap: tex.shoji, emissiveIntensity: 0.25 }),
      fusuma: new THREE.MeshLambertMaterial({ color: '#e3d6b8' }),
      wood: new THREE.MeshLambertMaterial({ color: '#5c3e28' }),
      lacquer: new THREE.MeshLambertMaterial({ color: '#2a1a12' }),
      zabuton: new THREE.MeshLambertMaterial({ color: '#7a2a2a' }),
      scroll: new THREE.MeshLambertMaterial({ map: tex.scroll }),
      glass: new THREE.MeshLambertMaterial({ color: '#d8e6e8', transparent: true, opacity: 0.2 }),
      moss: new THREE.MeshLambertMaterial({ color: '#5d7d3a' }),
      stone: new THREE.MeshLambertMaterial({ color: '#9a978f' }),
      maple: new THREE.MeshLambertMaterial({ color: '#c0392b' }),
      maple2: new THREE.MeshLambertMaterial({ color: '#e07b2f' }),
      green: new THREE.MeshLambertMaterial({ color: '#3f6b35' }),
      trunk: new THREE.MeshLambertMaterial({ color: '#4a3526' }),
      shoes: new THREE.MeshLambertMaterial({ color: '#2b2b2b' }),
    }),
    [tex],
  )
  const top = RAISE + ASA_H
  return (
    <group>
      {/* Stone genkan, raised wood everywhere else, tatami in the rooms. */}
      <Floor r={{ a0: genkan.a0, a1: genkan.a1, b0: 0, b1: genkan.b1 }} tex={tex.stone} per={1.2} />
      <Blk a={(room.a0 + room.a1) / 2} b={(genkan.b1 + D) / 2} ha={(room.a1 - room.a0) / 2} hb={(D - genkan.b1) / 2} h={RAISE} mat={mats.wood} cast={false} />
      <Blk a={0} b={genkan.b1 - 0.1} ha={genkan.a1} hb={0.1} h={RAISE} mat={mats.lacquer} cast={false} />
      <Floor r={{ a0: room.a0, a1: room.a1, b0: genkan.b1, b1: D }} y={RAISE} tex={tex.wood} per={1.6} />
      {rooms.map((rm, i) => (
        <Floor key={i} r={rm} y={RAISE + 0.02} tex={tex.tatami} per={1.8} />
      ))}
      {/* Outer walls: plaster with timber posts; the garden side is glass. */}
      <Wall a0={room.a0} b0={0} a1={genkan.a0} b1={0} h={top} color={PLASTER} />
      <Wall a0={genkan.a1} b0={0} a1={room.a1} b1={0} h={top} color={PLASTER} />
      <Wall a0={room.a0} b0={0} a1={room.a0} b1={D} h={top} color={PLASTER} />
      <Wall a0={room.a1} b0={0} a1={room.a1} b1={D} h={top} color={PLASTER} />
      <Wall a0={room.a0} b0={D} a1={room.a1} b1={D} h={top - 0.4} y={0.4} glass />
      {Array.from({ length: Math.floor((room.a1 - room.a0) / 1.8) + 1 }, (_, k) => (
        <Blk key={k} a={room.a0 + k * 1.8} b={D} ha={0.06} hb={0.06} h={top} mat={mats.timber} cast={false} />
      ))}
      {/* The beam over the engawa, the hall's edge beam. */}
      <Blk a={(room.a0 + room.a1) / 2} b={engawa.b0} ha={(room.a1 - room.a0) / 2} hb={0.06} h={0.18} y={RAISE + 2.0} mat={mats.timber} cast={false} />
      <Blk a={(room.a0 + room.a1) / 2} b={hall.b1} ha={(room.a1 - room.a0) / 2} hb={0.06} h={0.18} y={RAISE + 2.0} mat={mats.timber} cast={false} />
      {plan.boxes.map((s, i) => {
        const y = s.y ?? 0
        switch (s.kind) {
          case 'getabako':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.wood} />
                {[-0.5, -0.15, 0.2, 0.55].map((d) => (
                  <Blk key={d} a={s.a + (s.a > 0 ? -0.05 : 0.05)} b={s.b + d} ha={0.12} hb={0.09} h={0.08} y={y + 0.45 + (d > 0 ? 0.3 : 0)} mat={mats.shoes} cast={false} />
                ))}
              </group>
            )
          case 'reception':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.wood} />
          case 'plaster':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.plaster} />
          case 'fusuma':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.fusuma} />
                <Blk a={s.a} b={s.b} ha={s.ha + 0.02} hb={s.hb} h={0.06} y={y + s.h} mat={mats.timber} cast={false} />
              </group>
            )
          case 'shoji':
            return (
              <group key={i}>
                <mesh position={[s.a, y + s.h / 2, s.b]} material={mats.shoji}>
                  <boxGeometry args={[s.ha * 2, s.h, 0.04]} />
                </mesh>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={0.05} h={0.06} y={y + s.h} mat={mats.timber} cast={false} />
              </group>
            )
          case 'tokonoma':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.lacquer} />
                <mesh position={[s.a - (s.a > 0 ? 0.4 : -0.4), y + 1.35, s.b]} rotation-y={s.a > 0 ? -Math.PI / 2 : Math.PI / 2} material={mats.scroll}>
                  <planeGeometry args={[0.5, 1.65]} />
                </mesh>
                <mesh position={[s.a, y + s.h + 0.15, s.b + s.hb * 0.6]} material={mats.green}>
                  <sphereGeometry args={[0.15, 8, 6]} />
                </mesh>
                <Blk a={s.a + (s.a > 0 ? -s.ha : s.ha)} b={s.b - s.hb} ha={0.06} hb={0.06} h={2.0} y={y} mat={mats.trunk} />
              </group>
            )
          case 'lowtable':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.05} y={y + s.h - 0.05} mat={mats.lacquer} />
                <Blk a={s.a} b={s.b} ha={s.ha - 0.08} hb={s.hb - 0.08} h={s.h - 0.05} y={y} mat={mats.lacquer} cast={false} />
                {[-1, 1].flatMap((sd) =>
                  [-0.4, 0.4].map((d) => <Blk key={`${sd}${d}`} a={s.a + sd * 0.85} b={s.b + d} ha={0.25} hb={0.25} h={0.08} y={y} mat={mats.zabuton} cast={false} />),
                )}
              </group>
            )
          case 'stairs':
            return (
              <group key={i}>
                {Array.from({ length: 7 }, (_, k) => (
                  <Blk key={k} a={s.a} b={s.b - s.hb + (k + 0.5) * ((s.hb * 2) / 7)} ha={s.ha} hb={s.hb / 7} h={0.3 * (k + 1)} y={y} mat={mats.wood} />
                ))}
              </group>
            )
          default:
            return null
        }
      })}
      {/* The garden past the glass: moss, stepping stones, a lantern,
          maples and a pine down the slope. */}
      <group position={[0, -0.3, 0]}>
        <Blk a={(room.a0 + room.a1) / 2} b={D + 5} ha={(room.a1 - room.a0) / 2 + 3} hb={5} h={0.3} mat={mats.moss} cast={false} />
        {Array.from({ length: 6 }, (_, k) => (
          <mesh key={k} position={[room.a0 + 1 + k * ((room.a1 - room.a0 - 2) / 5), 0.33, D + 2.2 + (k % 2) * 0.8]} material={mats.stone}>
            <cylinderGeometry args={[0.3, 0.32, 0.06, 8]} />
          </mesh>
        ))}
        <group position={[side * 2.5, 0.3, D + 3.6]}>
          <Blk a={0} b={0} ha={0.15} hb={0.15} h={0.8} mat={mats.stone} />
          <Blk a={0} b={0} ha={0.32} hb={0.32} h={0.35} y={0.8} mat={mats.stone} />
          <mesh position={[0, 1.35, 0]} material={mats.stone}>
            <coneGeometry args={[0.5, 0.35, 6]} />
          </mesh>
        </group>
        {Array.from({ length: 5 }, (_, k) => {
          const a = room.a0 + 1.5 + k * ((room.a1 - room.a0 - 3) / 4)
          const b = D + 4.5 + noise(k) * 3
          const m = k % 3 === 1 ? mats.green : k % 2 ? mats.maple2 : mats.maple
          return (
            <group key={k}>
              <mesh position={[a, 1.2, b]} material={mats.trunk}>
                <cylinderGeometry args={[0.08, 0.12, 2.4, 6]} />
              </mesh>
              <mesh position={[a, 2.6, b]} material={m} castShadow>
                <sphereGeometry args={[1.1 + noise(k + 2) * 0.4, 10, 8]} />
              </mesh>
            </group>
          )
        })}
      </group>
      <Plaques plan={plan} data={ASAKURA.signs} h={ASA_H - 0.3} colors={['#2a1d14', '#f6efe0', '#c9a24a']} />
      <directionalLight position={[0, 8, D + 10]} intensity={0.6} color="#fff6e6" />
      <pointLight position={[0, 2.6, D * 0.5]} intensity={4} distance={14} decay={1.3} color="#fff0d6" />
      <ambientLight intensity={0.5} />
    </group>
  )
}
