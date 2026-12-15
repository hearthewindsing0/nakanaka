// YEBISU BREWERY TOKYO, outside and in. Outside: the entrance at Garden
// Place with the gold YEBISU BREWERY TOKYO sign and the tiled Ebisu with
// his sea bream. Inside: warm wood, white walls with grids of glowing
// glass blocks, the copper kettle on its lit plinth, the brewery behind
// glass, the gold-lit taproom bar, the museum wall of old signboards and
// labels, brick-clad columns (see yebisu.ts).
import { useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { YEBISU, YEB_H, yebisuFront, yebisuPlan } from './yebisu'
import type { Front } from './kit'
import { Blk, Floor, MINCHO, Plaques, RoomWalls, noise, paint, planks, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

const GOLD = '#c9a24a'
const COPPER = '#b8693a'

function nameTex() {
  return paint(1024, 160, (c) => {
    c.fillStyle = '#1b130d'
    c.fillRect(0, 0, 1024, 160)
    c.fillStyle = GOLD
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `600 76px Georgia, "Times New Roman", serif`
    c.fillText('YEBISU BREWERY TOKYO', 512, 70)
    c.font = `600 26px ${MINCHO}`
    c.fillText('ヱビス ブルワリー トウキョウ', 512, 132)
  })
}

/** Ebisu with his fishing rod and sea bream, as a tile picture. */
function ebisuTex() {
  return paint(256, 256, (c) => {
    c.fillStyle = '#e9dcc0'
    c.fillRect(0, 0, 256, 256)
    for (let y = 0; y < 256; y += 16)
      for (let x = 0; x < 256; x += 16) {
        c.fillStyle = `rgba(120,90,50,${0.05 + noise(x + y * 7) * 0.08})`
        c.fillRect(x, y, 15, 15)
      }
    // Robe, face, hat.
    c.fillStyle = '#c0392b'
    c.beginPath()
    c.ellipse(128, 170, 60, 70, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#f3d2a2'
    c.beginPath()
    c.arc(128, 92, 34, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#1d3557'
    c.fillRect(100, 50, 56, 18)
    // The sea bream.
    c.fillStyle = '#e76f51'
    c.beginPath()
    c.ellipse(180, 190, 38, 20, -0.4, 0, Math.PI * 2)
    c.fill()
    // The rod.
    c.strokeStyle = '#6b4a2b'
    c.lineWidth = 5
    c.beginPath()
    c.moveTo(70, 220)
    c.lineTo(30, 30)
    c.stroke()
    c.strokeStyle = GOLD
    c.lineWidth = 8
    c.strokeRect(4, 4, 248, 248)
  })
}

function drawFront(f: Front, k: FrontKit) {
  const { door, wall } = f
  const len = Math.hypot(door.ux, door.uy) || 1
  const along = (x: number, y: number) => ((x - door.x) * door.ux + (y - door.y) * door.uy) / len
  const ends = [along(...wall.l), along(...wall.r)].sort((p, q) => p - q)
  const W = Math.min(14, ends[1] - ends[0])
  const brickT = k.bin.add(
    paint(
      128,
      64,
      (c) => {
        c.fillStyle = '#4a2e22'
        c.fillRect(0, 0, 128, 64)
        for (let y = 0; y < 64; y += 8)
          for (let x = 0; x < 128; x += 24) {
            const n = noise(x + y * 5)
            c.fillStyle = `rgb(${120 + n * 40},${62 + n * 20},${44 + n * 14})`
            c.fillRect(x + ((y / 8) % 2) * 12 + 1, y + 1, 22, 6)
          }
      },
      true,
    ),
  )
  brickT.repeat.set(W / 2, 2)
  k.put(new THREE.PlaneGeometry(W, 4.2), k.bin.add(k.see(new THREE.MeshLambertMaterial({ map: brickT }))), 0, -0.06, 2.1, Math.PI)
  // Glass doors, warm inside.
  const glass = k.bin.add(new THREE.MeshLambertMaterial({ color: '#3a2a1c', emissive: '#ffb963', emissiveIntensity: 0 }))
  k.glow.push(glass)
  k.put(new THREE.PlaneGeometry(2.6, 2.5), glass, 0, -0.09, 1.25, Math.PI)
  const nt = k.bin.add(nameTex())
  const nm = k.bin.add(new THREE.MeshLambertMaterial({ map: nt, emissive: '#ffffff', emissiveMap: nt, emissiveIntensity: 0 }))
  k.glow.push(nm)
  k.put(new THREE.PlaneGeometry(5.2, 0.81), nm, 0, -0.12, 3.2, Math.PI)
  const et = k.bin.add(ebisuTex())
  k.put(new THREE.PlaneGeometry(1.6, 1.6), k.bin.add(new THREE.MeshLambertMaterial({ map: et })), -2.6, -0.12, 1.5, Math.PI)
  // A canopy over the door.
  k.put(new THREE.BoxGeometry(3.6, 0.12, 1.4), k.bin.add(new THREE.MeshLambertMaterial({ color: '#2a1d14' })), 0, -0.7, 2.75)
}

export function YebisuFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, yebisuFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

/** White wall with a grid of glowing glass blocks. */
function blocksTex() {
  return paint(
    128,
    128,
    (c) => {
      c.fillStyle = '#efe9dd'
      c.fillRect(0, 0, 128, 128)
      for (let y = 8; y < 120; y += 22)
        for (let x = 8; x < 120; x += 22) {
          c.fillStyle = '#fff3d6'
          c.fillRect(x, y, 18, 18)
          c.strokeStyle = '#d8c7a4'
          c.strokeRect(x, y, 18, 18)
        }
    },
    true,
  )
}

/** The museum wall: old signboards, posters and labels. */
function historyTex() {
  return paint(
    512,
    256,
    (c) => {
      c.fillStyle = '#3a2618'
      c.fillRect(0, 0, 512, 256)
      const words = ['恵比壽麦酒', 'YEBISU', '1890', 'ヱビス', '麦酒', 'BEER', '恵比寿駅', 'サッポロ']
      for (let i = 0; i < 12; i++) {
        const x = 10 + (i % 6) * 84
        const y = 14 + Math.floor(i / 6) * 120
        const n = noise(i + 9)
        c.fillStyle = ['#e9d8a6', '#94251f', '#1d3557', '#c9a24a'][i % 4]
        c.fillRect(x, y, 74, 104)
        c.fillStyle = i % 4 === 0 || i % 4 === 3 ? '#2a1a10' : '#f3e9d2'
        c.font = `800 ${16 + n * 6}px ${MINCHO}`
        c.fillText(words[i % words.length], x + 6, y + 54)
      }
    },
    true,
  )
}

export function YebisuRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => yebisuPlan(it.place), [it.place])
  const { room, kettle, brew, side } = plan
  const D = room.b1
  const mid = (room.a0 + room.a1) / 2
  const tex = useTextures(
    () => ({
      floor: paint(128, 128, (c) => planks(c, 128, 128, [150, 104, 64], 6), true),
      blocks: blocksTex(),
      history: historyTex(),
      ebisu: ebisuTex(),
    }),
    [],
  )
  const mats = useMats(
    () => ({
      copper: new THREE.MeshLambertMaterial({ color: COPPER, emissive: '#5a2a10', emissiveIntensity: 0.25 }),
      plinth: new THREE.MeshLambertMaterial({ color: '#7a5434', emissive: '#ffb060', emissiveIntensity: 0.15 }),
      steel: new THREE.MeshLambertMaterial({ color: '#c9ced3' }),
      glass: new THREE.MeshLambertMaterial({ color: '#cfe0e6', transparent: true, opacity: 0.25 }),
      bar: new THREE.MeshLambertMaterial({ color: '#4a3322' }),
      brass: new THREE.MeshLambertMaterial({ color: GOLD, emissive: '#6a4a10', emissiveIntensity: 0.3 }),
      backbar: new THREE.MeshLambertMaterial({ color: '#d9a74e', emissive: '#ffb347', emissiveIntensity: 0.55 }),
      wood: new THREE.MeshLambertMaterial({ color: '#a7774a' }),
      dark: new THREE.MeshLambertMaterial({ color: '#3a281b' }),
      brick: new THREE.MeshLambertMaterial({ color: '#7b4330' }),
      history: new THREE.MeshLambertMaterial({ map: tex.history }),
      ebisu: new THREE.MeshLambertMaterial({ map: tex.ebisu }),
      case: new THREE.MeshLambertMaterial({ color: '#e8f0f2', transparent: true, opacity: 0.35 }),
      bottle: new THREE.MeshLambertMaterial({ color: '#7a4b12' }),
      beer: new THREE.MeshLambertMaterial({ color: '#e7b03c', emissive: '#7a4a0c', emissiveIntensity: 0.3 }),
      can: new THREE.MeshLambertMaterial({ color: '#c9a24a' }),
      lamp: new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }),
    }),
    [tex],
  )
  const wallS = side > 0 ? room.a1 : room.a0
  return (
    <group>
      <Floor r={room} tex={tex.floor} per={2.2} />
      <RoomWalls r={room} h={YEB_H} door={plan.door} tex={tex.blocks} per={2.2} />
      {/* The tiled Ebisu by the door, inside. */}
      <mesh position={[-side * 2.4, 1.6, 0.12]} material={mats.ebisu}>
        <planeGeometry args={[1.4, 1.4]} />
      </mesh>
      {plan.boxes.map((s, i) => {
        const y = s.y ?? 0
        switch (s.kind) {
          case 'glass':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.glass} cast={false} />
          case 'tank':
            return (
              <group key={i}>
                <mesh position={[s.a, y + 0.3 + (s.h - 0.8) / 2, s.b]} material={mats.steel} castShadow>
                  <cylinderGeometry args={[s.ha * 0.8, s.ha * 0.8, s.h - 0.8, 20]} />
                </mesh>
                <mesh position={[s.a, y + s.h - 0.5, s.b]} material={mats.steel}>
                  <sphereGeometry args={[s.ha * 0.8, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
                </mesh>
                <mesh position={[s.a, y + 0.22, s.b]} rotation-x={Math.PI} material={mats.steel}>
                  <coneGeometry args={[s.ha * 0.8, 0.45, 20]} />
                </mesh>
              </group>
            )
          case 'kettle':
            return (
              <group key={i}>
                <mesh position={[s.a, y + 0.35, s.b]} material={mats.plinth}>
                  <cylinderGeometry args={[s.ha, s.ha + 0.1, 0.7, 28]} />
                </mesh>
                <mesh position={[s.a, y + 1.25, s.b]} material={mats.copper} castShadow>
                  <cylinderGeometry args={[kettle.r, kettle.r, 1.1, 28]} />
                </mesh>
                <mesh position={[s.a, y + 1.8, s.b]} material={mats.copper}>
                  <sphereGeometry args={[kettle.r, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
                </mesh>
                <mesh position={[s.a, y + 1.8 + kettle.r + 0.35, s.b]} material={mats.copper}>
                  <cylinderGeometry args={[0.16, 0.3, 0.9, 14]} />
                </mesh>
                <mesh position={[s.a, y + 1.8, s.b]} material={mats.brass}>
                  <torusGeometry args={[kettle.r + 0.02, 0.05, 6, 40]} />
                </mesh>
              </group>
            )
          case 'bar':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h - 0.05} y={y} mat={mats.bar} />
                <Blk a={s.a} b={s.b} ha={s.ha + 0.05} hb={s.hb + 0.05} h={0.05} y={y + s.h - 0.05} mat={mats.brass} />
                {Array.from({ length: Math.floor(s.hb / 0.6) }, (_, k) => (
                  <group key={k} position={[s.a + side * 0.15, y + s.h, s.b - s.hb + 0.6 + k * 1.2]}>
                    <Blk a={0} b={0} ha={0.04} hb={0.25} h={0.45} mat={mats.brass} cast={false} />
                    <mesh position={[-side * 0.35, 0.09, 0.3]} material={mats.beer}>
                      <cylinderGeometry args={[0.045, 0.04, 0.18, 8]} />
                    </mesh>
                  </group>
                ))}
              </group>
            )
          case 'backbar':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.backbar} />
          case 'stool':
            return (
              <group key={i}>
                <mesh position={[s.a, y + s.h, s.b]} material={mats.wood}>
                  <cylinderGeometry args={[s.ha, s.ha, 0.05, 12]} />
                </mesh>
                <Blk a={s.a} b={s.b} ha={0.03} hb={0.03} h={s.h} y={y} mat={mats.dark} cast={false} />
              </group>
            )
          case 'table':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.05} y={y + s.h - 0.05} mat={mats.wood} />
                <Blk a={s.a} b={s.b} ha={0.05} hb={0.05} h={s.h - 0.05} y={y} mat={mats.dark} cast={false} />
                {[-0.15, 0.15].map((d) => (
                  <mesh key={d} position={[s.a + d, y + s.h + 0.1, s.b - d]} material={mats.beer}>
                    <cylinderGeometry args={[0.045, 0.04, 0.18, 8]} />
                  </mesh>
                ))}
              </group>
            )
          case 'chair':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.dark} />
          case 'history':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.dark} />
                <mesh position={[s.a + side * (s.ha + 0.01), y + 1.4, s.b]} rotation-y={side > 0 ? Math.PI / 2 : -Math.PI / 2} material={mats.history}>
                  <planeGeometry args={[s.hb * 2, 2.2]} />
                </mesh>
              </group>
            )
          case 'case':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.8} y={y} mat={mats.dark} />
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.3} y={y + 0.8} mat={mats.case} cast={false} />
                {[-0.4, 0, 0.4].map((d) => (
                  <mesh key={d} position={[s.a, y + 0.93, s.b + d]} material={mats.bottle}>
                    <cylinderGeometry args={[0.05, 0.05, 0.24, 8]} />
                  </mesh>
                ))}
              </group>
            )
          case 'shelf':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.wood} />
                {Array.from({ length: 8 }, (_, k) => (
                  <mesh key={k} position={[s.a - s.ha + 0.15 + (k % 4) * 0.5, y + s.h + 0.08, s.b - 0.2 + Math.floor(k / 4) * 0.4]} material={k % 2 ? mats.can : mats.beer}>
                    <cylinderGeometry args={[0.04, 0.04, 0.15, 8]} />
                  </mesh>
                ))}
              </group>
            )
          case 'till':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.bar} />
          case 'column':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.brick} />
          default:
            return null
        }
      })}
      {/* Pendant lamps over the taproom tables. */}
      {Array.from({ length: 4 }, (_, k) => (
        <mesh key={k} position={[(mid + wallS) / 2, YEB_H - 0.5, 5 + k * ((brew.b0 - 6) / 3)]} material={mats.lamp}>
          <sphereGeometry args={[0.14, 10, 8]} />
        </mesh>
      ))}
      <Plaques plan={plan} data={YEBISU.signs} h={YEB_H - 0.6} colors={['#1b130d', '#f3e9d2', GOLD]} />
      <pointLight position={[kettle.a, 3.0, kettle.b - 1]} intensity={8} distance={14} decay={1.3} color="#ffc078" />
      <pointLight position={[(mid + wallS) / 2, 3.0, D * 0.45]} intensity={7} distance={16} decay={1.2} color="#ffd39a" />
      <pointLight position={[(brew.a0 + brew.a1) / 2, 3.0, (brew.b0 + brew.b1) / 2]} intensity={5} distance={10} decay={1.3} color="#e8f2ff" />
      <ambientLight intensity={0.38} />
    </group>
  )
}
