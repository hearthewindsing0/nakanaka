// Good Honest Grub, outside and in. Outside: the beige tiled house front,
// white French doors, a little wooden deck with bistro tables and red
// chairs, pots of plants and the hand-painted chalkboard sign. Inside:
// red walls and a striped wall, the green bay window full of plants, the
// black leather booths, red bentwood chairs, chalkboard specials (see
// grub.ts).
import { useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { GRUB, GRUB_H, grubFront, grubPlan } from './grub'
import type { Front } from './kit'
import { Blk, Floor, GOTHIC, Plaques, Wall, noise, paint, planks, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

const RED = '#a3262a'
const GREEN = '#2f6b3a'

/** Beige tiles, the house's front. */
function tilesTex() {
  return paint(
    128,
    128,
    (c) => {
      c.fillStyle = '#b9a88c'
      c.fillRect(0, 0, 128, 128)
      for (let y = 0; y < 128; y += 16)
        for (let x = 0; x < 128; x += 32) {
          const n = noise(x * 3 + y)
          c.fillStyle = `rgb(${210 + n * 25},${196 + n * 22},${168 + n * 20})`
          c.fillRect(x + ((y / 16) % 2) * 16 + 1, y + 1, 30, 14)
        }
    },
    true,
  )
}

/** The hand-painted sign: a chalkboard in a frame of rainbow fish. */
function boardTex() {
  return paint(256, 384, (c) => {
    const cols = ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#457b9d', '#9b5de5']
    c.fillStyle = '#e9c46a'
    c.fillRect(0, 0, 256, 384)
    for (let i = 0; i < 26; i++) {
      c.fillStyle = cols[i % cols.length]
      const t = (i / 26) * Math.PI * 2
      const x = 128 + Math.cos(t) * 112
      const y = 192 + Math.sin(t) * 172
      c.beginPath()
      c.ellipse(x, y, 20, 11, t, 0, Math.PI * 2)
      c.fill()
    }
    c.fillStyle = '#1f2a24'
    c.fillRect(34, 50, 188, 284)
    c.fillStyle = '#f3efe4'
    c.textAlign = 'center'
    c.font = `700 26px ${GOTHIC}`
    c.fillText('Good Honest', 128, 92)
    c.fillText('Grub', 128, 124)
    c.font = `500 18px ${GOTHIC}`
    const lines = ['BRUNCH', 'eggs benny', 'lumber jack', 'carrot cake', 'ランチ 11:30〜', 'ブランチ 土日祝']
    lines.forEach((l, i) => c.fillText(l, 128, 168 + i * 28))
  })
}

/** The round logo over the door. */
function logoTex() {
  return paint(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256)
    c.fillStyle = '#f6efe0'
    c.beginPath()
    c.arc(128, 128, 120, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = RED
    c.lineWidth = 10
    c.stroke()
    c.fillStyle = RED
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 44px Georgia, serif`
    c.fillText('Good', 128, 84)
    c.fillText('Honest', 128, 130)
    c.fillText('Grub', 128, 176)
  })
}

function drawFront(f: Front, k: FrontKit) {
  const { wall, door } = f
  const len = Math.hypot(door.ux, door.uy) || 1
  const along = (x: number, y: number) => ((x - door.x) * door.ux + (y - door.y) * door.uy) / len
  const ends = [along(...wall.l), along(...wall.r)].sort((p, q) => p - q)
  const W = Math.min(ends[1] - ends[0], 10)
  const mid = (ends[0] + ends[1]) / 2
  const tile = k.bin.add(tilesTex())
  tile.repeat.set(W / 2, 3.2 / 2)
  k.put(new THREE.PlaneGeometry(W, 3.2), k.bin.add(k.see(new THREE.MeshLambertMaterial({ map: tile }))), mid, -0.06, 1.6, Math.PI)
  // White French doors, glass panes lit warm at night.
  const white = k.bin.add(new THREE.MeshLambertMaterial({ color: '#f4f2ec' }))
  const pane = k.bin.add(new THREE.MeshLambertMaterial({ color: '#c9d6d2', emissive: '#ffc983', emissiveIntensity: 0 }))
  k.glow.push(pane)
  k.put(new THREE.PlaneGeometry(1.5, 2.2), pane, 0, -0.09, 1.1, Math.PI)
  for (const a of [-0.78, 0, 0.78]) k.put(new THREE.BoxGeometry(0.08, 2.3, 0.08), white, a, -0.1, 1.15)
  k.put(new THREE.BoxGeometry(1.64, 0.1, 0.08), white, 0, -0.1, 2.3)
  // Green-framed windows either side.
  const green = k.bin.add(new THREE.MeshLambertMaterial({ color: GREEN }))
  for (const s of [-1, 1]) {
    const a = s * Math.min(2.4, W / 2 - 0.9)
    k.put(new THREE.PlaneGeometry(1.4, 1.2), pane, a, -0.09, 1.6, Math.PI)
    k.put(new THREE.BoxGeometry(1.5, 0.08, 0.1), green, a, -0.11, 2.22)
    k.put(new THREE.BoxGeometry(1.5, 0.08, 0.1), green, a, -0.11, 0.98)
  }
  // The round logo over the doors.
  const lt = k.bin.add(logoTex())
  const lm = k.bin.add(new THREE.MeshLambertMaterial({ map: lt, transparent: true, emissive: '#ffffff', emissiveMap: lt, emissiveIntensity: 0 }))
  k.glow.push(lm)
  k.put(new THREE.PlaneGeometry(0.8, 0.8), lm, 0, -0.1, 2.85, Math.PI)
  // The deck: boards, two bistro tables with red chairs.
  const deckT = k.bin.add(paint(128, 128, (c) => planks(c, 128, 128, [150, 108, 70], 8), true))
  deckT.repeat.set(2, 1)
  const deck = k.bin.add(new THREE.MeshLambertMaterial({ map: deckT }))
  k.put(new THREE.BoxGeometry(Math.min(W, 6), 0.18, 1.2), deck, 0, -0.6, 0.09)
  const black = k.bin.add(new THREE.MeshLambertMaterial({ color: '#232323' }))
  const red = k.bin.add(new THREE.MeshLambertMaterial({ color: RED }))
  for (const a of [-1.8, 1.8]) {
    k.put(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 16), black, a, -0.62, 0.92)
    k.put(new THREE.CylinderGeometry(0.03, 0.03, 0.74, 6), black, a, -0.62, 0.55)
    for (const d of [-0.5, 0.5]) {
      k.put(new THREE.BoxGeometry(0.38, 0.05, 0.38), red, a + d, -0.62, 0.62)
      k.put(new THREE.BoxGeometry(0.38, 0.4, 0.04), red, a + d * 1.4, -0.62, 0.82, Math.PI / 2)
    }
  }
  // Pots of plants along the deck's edge.
  const leaf = k.bin.add(new THREE.MeshLambertMaterial({ color: '#4f8a3c' }))
  const pot = k.bin.add(new THREE.MeshLambertMaterial({ color: '#b5653a' }))
  for (let i = 0; i < 6; i++) {
    const a = -2.7 + i * 1.08
    if (Math.abs(a) < 0.9) continue
    k.put(new THREE.CylinderGeometry(0.2, 0.15, 0.35, 10), pot, a, -1.08, 0.35)
    k.put(new THREE.SphereGeometry(0.32 + noise(i) * 0.15, 10, 8), leaf, a, -1.08, 0.8)
  }
  // The chalkboard sign by the steps.
  const bt = k.bin.add(boardTex())
  k.put(new THREE.PlaneGeometry(0.7, 1.05), k.bin.add(new THREE.MeshLambertMaterial({ map: bt })), 1.0, -2.5, 0.6, Math.PI - 0.25)
}

export function GrubFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, grubFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

/** Red and white stripes. */
function stripesTex() {
  return paint(
    128,
    128,
    (c) => {
      for (let x = 0; x < 128; x += 16) {
        c.fillStyle = (x / 16) % 2 ? '#f3eee6' : RED
        c.fillRect(x, 0, 16, 128)
      }
    },
    true,
  )
}

/** Chalkboard of the day's specials. */
function specialsTex() {
  return paint(256, 320, (c) => {
    c.fillStyle = '#5a3a22'
    c.fillRect(0, 0, 256, 320)
    c.fillStyle = '#1f2622'
    c.fillRect(10, 10, 236, 300)
    c.fillStyle = '#f3efe4'
    c.textAlign = 'left'
    c.font = `700 22px ${GOTHIC}`
    c.fillText("Today's Specials", 22, 44)
    c.font = `500 17px ${GOTHIC}`
    const items = GRUB.menu.slice(0, 7)
    items.forEach(([ja, , yen], i) => {
      c.fillText(String(ja), 22, 84 + i * 32)
      c.fillText(`¥${yen}`, 190, 84 + i * 32)
    })
  })
}

export function GrubRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => grubPlan(it.place), [it.place])
  const { room, side } = plan
  const D = room.b1
  const wallS = side > 0 ? room.a1 : room.a0
  const wallO = side > 0 ? room.a0 : room.a1
  const tex = useTextures(
    () => ({
      floor: paint(128, 128, (c) => planks(c, 128, 128, [72, 48, 34], 6), true),
      stripes: stripesTex(),
      specials: specialsTex(),
    }),
    [],
  )
  const mats = useMats(
    () => ({
      wood: new THREE.MeshLambertMaterial({ color: '#8a5a36' }),
      dark: new THREE.MeshLambertMaterial({ color: '#4a2f1f' }),
      leather: new THREE.MeshLambertMaterial({ color: '#1c1c1e' }),
      red: new THREE.MeshLambertMaterial({ color: '#b3242b' }),
      green: new THREE.MeshLambertMaterial({ color: GREEN }),
      cream: new THREE.MeshLambertMaterial({ color: '#ece2c9' }),
      steel: new THREE.MeshLambertMaterial({ color: '#b9bcc0' }),
      leaf: new THREE.MeshLambertMaterial({ color: '#4f8a3c' }),
      pot: new THREE.MeshLambertMaterial({ color: '#b5653a' }),
      crate: new THREE.MeshLambertMaterial({ color: '#c49a6c' }),
      veg: new THREE.MeshLambertMaterial({ color: '#e07a1f' }),
      veg2: new THREE.MeshLambertMaterial({ color: '#5aa23a' }),
      plate: new THREE.MeshLambertMaterial({ color: '#f7f5ef' }),
      yolk: new THREE.MeshLambertMaterial({ color: '#f2c14e' }),
      specials: new THREE.MeshLambertMaterial({ map: tex.specials }),
      lamp: new THREE.MeshBasicMaterial({ color: '#ffe2b0', toneMapped: false }),
      sky: new THREE.MeshBasicMaterial({ color: '#dfeee8' }),
    }),
    [tex],
  )
  return (
    <group>
      <Floor r={room} tex={tex.floor} per={1.6} />
      {/* Red walls; the long wall over the booths in stripes; cream
          wainscot under the red. */}
      <Wall a0={room.a0} b0={0} a1={plan.door.a0} b1={0} h={GRUB_H} color={RED} />
      <Wall a0={plan.door.a1} b0={0} a1={room.a1} b1={0} h={GRUB_H} color={RED} />
      <Wall a0={wallS} b0={0} a1={wallS} b1={D} h={GRUB_H} color={RED} />
      <Wall a0={wallO} b0={0} a1={wallO} b1={D} h={GRUB_H} tex={tex.stripes} per={1.4} />
      <Wall a0={room.a0} b0={D} a1={room.a1} b1={D} h={0.85} color="#ece2c9" />
      {/* The bay window: sky behind green mullions. */}
      <mesh position={[(room.a0 + room.a1) / 2, 1.75, D + 0.05]} rotation-y={Math.PI} material={mats.sky}>
        <planeGeometry args={[room.a1 - room.a0, 1.8]} />
      </mesh>
      {Array.from({ length: Math.floor((room.a1 - room.a0) / 0.9) + 1 }, (_, k) => (
        <Blk key={k} a={room.a0 + k * 0.9} b={D} ha={0.04} hb={0.06} h={1.8} y={0.85} mat={mats.green} cast={false} />
      ))}
      <Blk a={(room.a0 + room.a1) / 2} b={D} ha={(room.a1 - room.a0) / 2} hb={0.07} h={0.08} y={2.62} mat={mats.green} cast={false} />
      {plan.boxes.map((s, i) => {
        const y = s.y ?? 0
        switch (s.kind) {
          case 'register':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.dark} />
                <Blk a={s.a} b={s.b - 0.2} ha={0.18} hb={0.15} h={0.22} y={y + s.h} mat={mats.steel} cast={false} />
              </group>
            )
          case 'crate':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.crate} />
                {[-0.15, 0, 0.15].map((d) => (
                  <mesh key={d} position={[s.a + d, y + s.h + 0.05, s.b + d * 0.4]} material={(s.v ?? 0) % 2 ? mats.veg2 : mats.veg}>
                    <sphereGeometry args={[0.07, 8, 6]} />
                  </mesh>
                ))}
              </group>
            )
          case 'kitchen':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.steel} />
                <Blk a={s.a} b={s.b - s.hb} ha={s.ha} hb={0.06} h={1.3} y={y + s.h} mat={mats.dark} />
              </group>
            )
          case 'coffee':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.wood} />
                {[-0.3, 0, 0.3].map((d) => (
                  <mesh key={d} position={[s.a, y + s.h + 0.2, s.b + d]} material={mats.steel}>
                    <cylinderGeometry args={[0.08, 0.09, 0.38, 10]} />
                  </mesh>
                ))}
                <mesh position={[s.a + side * 0.19, 1.75, s.b - 1.0]} rotation-y={side > 0 ? -Math.PI / 2 : Math.PI / 2} material={mats.specials}>
                  <planeGeometry args={[0.8, 1.0]} />
                </mesh>
              </group>
            )
          case 'booth':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.45} y={y} mat={mats.leather} />
                <Blk a={s.a} b={s.b + (s.face ?? 1) * -0.2} ha={s.ha} hb={0.06} h={s.h} y={y} mat={mats.leather} />
              </group>
            )
          case 'table':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.05} y={y + s.h - 0.05} mat={mats.wood} />
                <Blk a={s.a} b={s.b} ha={0.04} hb={0.04} h={s.h - 0.05} y={y} mat={mats.dark} cast={false} />
                <mesh position={[s.a, y + s.h + 0.02, s.b]} material={mats.plate}>
                  <cylinderGeometry args={[0.12, 0.12, 0.02, 14]} />
                </mesh>
                <mesh position={[s.a + 0.03, y + s.h + 0.04, s.b]} material={mats.yolk}>
                  <sphereGeometry args={[0.045, 8, 6]} />
                </mesh>
              </group>
            )
          case 'chair':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.06} y={y + s.h - 0.06} mat={mats.red} />
                <Blk a={s.a} b={s.b} ha={0.03} hb={0.03} h={s.h - 0.06} y={y} mat={mats.dark} cast={false} />
                {s.side ? (
                  <Blk a={s.a + (s.a > 0 ? 0.18 : -0.18)} b={s.b} ha={0.03} hb={s.hb} h={0.4} y={y + s.h} mat={mats.dark} cast={false} />
                ) : (
                  <Blk a={s.a} b={s.b - (s.face ?? 1) * 0.18} ha={s.ha} hb={0.03} h={0.4} y={y + s.h} mat={mats.dark} cast={false} />
                )}
              </group>
            )
          case 'bay':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.cream} />
                {Array.from({ length: Math.max(2, Math.floor(s.ha * 2.2)) }, (_, k) => {
                  const a = s.a - s.ha + 0.3 + k * 0.45
                  const big = noise(k + 3) > 0.5
                  return (
                    <group key={k}>
                      <mesh position={[a, y + s.h + 0.12, s.b]} material={mats.pot}>
                        <cylinderGeometry args={[0.12, 0.09, 0.24, 10]} />
                      </mesh>
                      <mesh position={[a, y + s.h + (big ? 0.55 : 0.4), s.b]} material={mats.leaf}>
                        <sphereGeometry args={[big ? 0.32 : 0.2, 10, 8]} />
                      </mesh>
                    </group>
                  )
                })}
              </group>
            )
          default:
            return null
        }
      })}
      {/* Pendant lamps. */}
      {[0.3, 0.6, 0.85].map((t) => (
        <mesh key={t} position={[0, GRUB_H - 0.35, D * t]} material={mats.lamp}>
          <sphereGeometry args={[0.13, 10, 8]} />
        </mesh>
      ))}
      <Plaques plan={plan} data={GRUB.signs} h={GRUB_H - 0.5} colors={['#2b1b14', '#fff4e4', '#f2c14e']} />
      <pointLight position={[0, 2.4, D * 0.35]} intensity={5} distance={12} decay={1.3} color="#ffd9a8" />
      <pointLight position={[0, 2.4, D * 0.8]} intensity={4} distance={10} decay={1.3} color="#fff1dc" />
      <ambientLight intensity={0.42} />
    </group>
  )
}
