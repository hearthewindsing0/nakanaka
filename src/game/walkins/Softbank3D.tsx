// SoftBank Roppongi, outside and in. Outside: a white fascia with the
// silver double bar and SoftBank in black, a glass front with campaign
// posters, lit bright all evening. Inside: white and pale grey, silver
// trim, Pepper by the door, the reception and number machine, demo
// phones on white tables, a wall of accessories, waiting chairs and the
// numbered counters across the back (see softbank.ts).
import { useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { SOFTBANK, SOFTBANK_H, softbankFront, softbankPlan } from './softbank'
import type { Front } from './kit'
import { Blk, Board, Floor, GOTHIC, Plaques, RoomWalls, noise, paint, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

const SILVER = '#a9b1b9'
const INK = '#1d1f22'
const YELLOW = '#ffd200'

/** The mark: two parallel silver bars, then SoftBank. */
function logo(c: CanvasRenderingContext2D, x: number, y: number, s: number, dark = false) {
  c.save()
  c.translate(x, y)
  c.fillStyle = SILVER
  c.fillRect(-s * 1.7, -s * 0.32, s * 0.9, s * 0.16)
  c.fillRect(-s * 1.7, s * 0.06, s * 0.9, s * 0.16)
  c.fillStyle = dark ? '#ffffff' : INK
  c.font = `700 ${s * 0.62}px "Helvetica Neue", Arial, sans-serif`
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.fillText('SoftBank', -s * 0.62, 0)
  c.restore()
}

function fasciaTex(w: number) {
  const PX = 64
  return paint(Math.max(128, Math.round(w * PX)), 64, (c, cw) => {
    c.fillStyle = '#ffffff'
    c.fillRect(0, 0, cw, 64)
    c.fillStyle = SILVER
    c.fillRect(0, 58, cw, 6)
    for (let x = cw / 2 - Math.floor(cw / (7 * PX)) * 3.5 * PX; x < cw; x += 7 * PX) logo(c, x, 30, 54)
  })
}

/** The window: posters and the bright white shop behind. */
function windowTex(w: number) {
  const PX = 48
  return paint(Math.max(128, Math.round(w * PX)), 120, (c, cw, ch) => {
    c.fillStyle = '#eef1f4'
    c.fillRect(0, 0, cw, ch)
    // Inside: tables, a counter, people-shaped blurs.
    c.fillStyle = '#d5dae0'
    c.fillRect(0, 76, cw, 6)
    for (let x = 20; x < cw; x += 90) {
      const n = noise(x)
      c.fillStyle = `hsl(${Math.round(n * 360)},20%,${40 + n * 20}%)`
      c.fillRect(x + n * 30, 40, 10, 40)
      c.beginPath()
      c.arc(x + n * 30 + 5, 34, 6, 0, Math.PI * 2)
      c.fill()
    }
    c.fillStyle = '#cfd5db'
    for (let x = 0; x < cw; x += 2 * PX) c.fillRect(x, 0, 3, ch)
    // Campaign posters.
    const posters: [string, string, string][] = [
      ['プリペイド', '¥500', YELLOW],
      ['SIMだけでもOK', 'パスポートでOK', '#ffffff'],
      ['新規・機種変更', 'おトク', YELLOW],
    ]
    posters.forEach(([t, s, bg], i) => {
      const x = cw * (0.12 + i * 0.3)
      if (x + 64 > cw) return
      c.fillStyle = bg
      c.fillRect(x, 10, 64, 52)
      c.strokeStyle = INK
      c.lineWidth = 2
      c.strokeRect(x, 10, 64, 52)
      c.fillStyle = INK
      c.font = `800 10px ${GOTHIC}`
      c.textAlign = 'center'
      c.fillText(t, x + 32, 28, 60)
      c.font = `900 15px ${GOTHIC}`
      c.fillText(s, x + 32, 50, 60)
    })
  })
}

function drawFront(f: Front, k: FrontKit) {
  const { door, wall } = f
  const len = Math.hypot(door.ux, door.uy) || 1
  const ux = door.ux / len
  const uy = door.uy / len
  const along = (x: number, y: number) => (x - door.x) * ux + (y - door.y) * uy
  const ends = [along(...wall.l), along(...wall.r)].sort((p, q) => p - q)
  const room = door.room ?? { a0: -5, a1: 5 }
  const a0 = Math.max(ends[0], room.a0 - 0.2)
  const a1 = Math.min(ends[1], room.a1 + 0.2)
  const W = a1 - a0
  const fa = k.bin.add(fasciaTex(W))
  const fm = k.bin.add(new THREE.MeshLambertMaterial({ map: fa, emissive: '#ffffff', emissiveMap: fa, emissiveIntensity: 0 }))
  k.glow.push(fm)
  k.put(new THREE.BoxGeometry(W, 0.8, 0.12), k.bin.add(new THREE.MeshLambertMaterial({ color: '#ffffff' })), (a0 + a1) / 2, -0.1, 3.05)
  k.put(new THREE.PlaneGeometry(W, 0.8), fm, (a0 + a1) / 2, -0.17, 3.05, Math.PI)
  const wt = k.bin.add(windowTex(W))
  const wm = k.see(k.bin.add(new THREE.MeshLambertMaterial({ map: wt, emissive: '#ffffff', emissiveMap: wt, emissiveIntensity: 0 })))
  k.glow.push(wm)
  k.put(new THREE.PlaneGeometry(W, 2.55), wm, (a0 + a1) / 2, -0.07, 1.3, Math.PI)
  // The glass door with the logo at eye level.
  const dt = k.bin.add(
    paint(128, 192, (c) => {
      c.fillStyle = '#d6e3e8'
      c.fillRect(0, 0, 128, 192)
      c.fillStyle = '#9aa2a6'
      c.fillRect(0, 0, 128, 8)
      c.fillRect(62, 0, 4, 192)
      logo(c, 70, 96, 22)
      c.fillStyle = '#333'
      c.font = `700 11px ${GOTHIC}`
      c.textAlign = 'left'
      c.fillText('10:00-20:00', 8, 150)
    }),
  )
  k.put(new THREE.PlaneGeometry(1.8, 2.3), k.bin.add(new THREE.MeshLambertMaterial({ map: dt })), 0, -0.12, 1.15, Math.PI)
  // The yellow A-board by the door: today's campaign.
  const at = k.bin.add(
    paint(128, 192, (c) => {
      c.fillStyle = YELLOW
      c.fillRect(0, 0, 128, 192)
      c.fillStyle = INK
      c.textAlign = 'center'
      c.font = `900 22px ${GOTHIC}`
      c.fillText('キャンペーン', 64, 40, 120)
      c.font = `800 18px ${GOTHIC}`
      c.fillText('プリペイド携帯', 64, 82, 120)
      c.font = `900 40px ${GOTHIC}`
      c.fillText('¥500', 64, 132, 120)
      c.font = `700 13px ${GOTHIC}`
      c.fillText('SIMのみ ¥300', 64, 168, 120)
    }),
  )
  k.put(new THREE.PlaneGeometry(0.55, 0.85), k.bin.add(new THREE.MeshLambertMaterial({ map: at })), 1.6, -0.6, 0.45, Math.PI - 0.2)
}

export function SoftbankFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, softbankFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

/** Pepper: white, a big head with dark eyes, a tablet on the chest, a
 *  flared base instead of legs. */
function Pepper({ a, b, mats }: { a: number; b: number; mats: Record<string, THREE.Material> }) {
  return (
    // Faces the door (-b).
    <group position={[a, 0, b]} rotation-y={Math.PI}>
      <mesh position={[0, 0.3, 0]} material={mats.white} castShadow>
        <cylinderGeometry args={[0.12, 0.26, 0.6, 18]} />
      </mesh>
      <mesh position={[0, 0.78, 0]} material={mats.white} castShadow>
        <cylinderGeometry args={[0.17, 0.13, 0.4, 18]} />
      </mesh>
      <mesh position={[0, 0.8, 0.17]} rotation-x={-0.12} material={mats.screen}>
        <planeGeometry args={[0.2, 0.14]} />
      </mesh>
      <mesh position={[0, 1.12, 0]} material={mats.white} castShadow>
        <sphereGeometry args={[0.14, 20, 16]} />
      </mesh>
      {[-1, 1].map((d) => (
        <group key={d}>
          <mesh position={[d * 0.05, 1.14, 0.125]} material={mats.eye}>
            <sphereGeometry args={[0.028, 12, 10]} />
          </mesh>
          {/* Arms, slightly out, hands open. */}
          <mesh position={[d * 0.22, 0.78, 0.04]} rotation-z={d * 0.25} material={mats.white} castShadow>
            <capsuleGeometry args={[0.045, 0.3, 4, 8]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Demo phones lying on a table, each on its little stand. */
function PhonesOn({ a, b, ha, hb, h, mats }: { a: number; b: number; ha: number; hb: number; h: number; mats: Record<string, THREE.Material> }) {
  const list = useMemo(() => {
    const out: [number, number, number][] = []
    for (let i = -1; i <= 1; i += 2) for (let j = 0; j < 3; j++) out.push([a + i * ha * 0.5, b - hb + 0.3 + j * ((hb * 2 - 0.6) / 2), j])
    return out
  }, [a, b, ha, hb])
  return (
    <group>
      {list.map(([pa, pb, j], i) => (
        <group key={i} position={[pa, h + 0.03, pb]} rotation-x={-Math.PI / 2 + 0.35}>
          <mesh material={j === 1 ? mats.gold : j === 2 ? mats.dark : mats.silver}>
            <boxGeometry args={[0.075, 0.15, 0.01]} />
          </mesh>
          <mesh position={[0, 0, 0.006]} material={mats.screen}>
            <planeGeometry args={[0.066, 0.13]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Wall of accessories: rows of hanging packs. */
function packsTex() {
  return paint(
    256,
    256,
    (c) => {
      c.fillStyle = '#f2f3f5'
      c.fillRect(0, 0, 256, 256)
      for (let row = 0; row < 5; row++) {
        const y = 10 + row * 50
        c.fillStyle = '#c9ced4'
        c.fillRect(0, y, 256, 3)
        for (let x = 6; x < 250; x += 22) {
          const n = noise(row * 17 + x)
          c.fillStyle = `hsl(${Math.round(n * 360)},${30 + n * 50}%,${50 + n * 25}%)`
          c.fillRect(x, y + 6, 16, 34)
          c.fillStyle = 'rgba(255,255,255,.7)'
          c.fillRect(x + 3, y + 10, 10, 18)
        }
      }
    },
    true,
  )
}

/** The "now calling" screen: ticket numbers to counters. */
function callTex() {
  return paint(512, 192, (c) => {
    c.fillStyle = '#121519'
    c.fillRect(0, 0, 512, 192)
    c.fillStyle = YELLOW
    c.font = `800 26px ${GOTHIC}`
    c.textAlign = 'left'
    c.fillText('呼び出し番号  NOW CALLING', 18, 36)
    const rows = [
      ['12番', '→ 3番カウンター'],
      ['11番', '→ 1番カウンター'],
      ['10番', '→ 2番カウンター'],
    ]
    rows.forEach(([n, to], i) => {
      c.fillStyle = i === 0 ? '#ffffff' : '#9aa3ad'
      c.font = `900 ${i === 0 ? 44 : 30}px ${GOTHIC}`
      c.fillText(n, 24, 88 + i * 40)
      c.font = `700 ${i === 0 ? 30 : 24}px ${GOTHIC}`
      c.fillText(to, 150, 88 + i * 40)
    })
  })
}

function numberTex(n: number) {
  return paint(128, 96, (c) => {
    c.fillStyle = '#ffffff'
    c.fillRect(0, 0, 128, 96)
    c.fillStyle = INK
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `900 56px ${GOTHIC}`
    c.fillText(String(n), 64, 44)
    c.font = `700 14px ${GOTHIC}`
    c.fillText('カウンター', 64, 82)
  })
}

export function SoftbankRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => softbankPlan(it.place), [it.place])
  const { room, counters, counterB } = plan
  const D = room.b1
  const W = room.a1 - room.a0
  const mid = (room.a0 + room.a1) / 2
  const tex = useTextures(
    () => ({
      floor: paint(
        128,
        128,
        (c) => {
          c.fillStyle = '#ececea'
          c.fillRect(0, 0, 128, 128)
          c.fillStyle = '#dcdcd8'
          c.fillRect(0, 0, 128, 1)
          c.fillRect(0, 0, 1, 128)
        },
        true,
      ),
      packs: packsTex(),
      call: callTex(),
      back: fasciaTex(W),
      nums: counters.map((_, k) => numberTex(counters.length - k)),
    }),
    [W, counters.length],
  )
  const mats = useMats(
    () => ({
      white: new THREE.MeshLambertMaterial({ color: '#fafafa' }),
      grey: new THREE.MeshLambertMaterial({ color: '#d7dade' }),
      silver: new THREE.MeshLambertMaterial({ color: SILVER }),
      gold: new THREE.MeshLambertMaterial({ color: '#d9c3a0' }),
      dark: new THREE.MeshLambertMaterial({ color: '#2a2d31' }),
      seat: new THREE.MeshLambertMaterial({ color: '#4e5660' }),
      glass: new THREE.MeshLambertMaterial({ color: '#dfe9ee', transparent: true, opacity: 0.5 }),
      screen: new THREE.MeshBasicMaterial({ color: '#7fc3ff', toneMapped: false }),
      eye: new THREE.MeshBasicMaterial({ color: '#2b2f38' }),
      lamp: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
      yellow: new THREE.MeshLambertMaterial({ color: YELLOW }),
      packs: new THREE.MeshLambertMaterial({ map: tex.packs }),
    }),
    [tex],
  )
  return (
    <group>
      <Floor r={room} tex={tex.floor} per={0.6} />
      <RoomWalls r={room} h={SOFTBANK_H} door={plan.door} front="glass" color="#f6f7f8" />
      {plan.boxes.map((s, i) => {
        const y = s.y ?? 0
        const f = s.face ?? 1
        switch (s.kind) {
          case 'pepper':
            return <Pepper key={i} a={s.a} b={s.b} mats={mats} />
          case 'reception':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.white} />
                <Blk a={s.a} b={s.b - s.hb - 0.005} ha={s.ha} hb={0.005} h={0.08} y={y + 0.75} mat={mats.silver} cast={false} />
                {/* The tablet she checks you in on. */}
                <mesh position={[s.a, y + s.h + 0.05, s.b]} rotation-x={-1.1} material={mats.screen}>
                  <planeGeometry args={[0.26, 0.18]} />
                </mesh>
              </group>
            )
          case 'ticket':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.silver} />
                <mesh position={[s.a, y + 1.1, s.b - s.hb - 0.01]} rotation-y={Math.PI} material={mats.screen}>
                  <planeGeometry args={[0.3, 0.22]} />
                </mesh>
                <Blk a={s.a} b={s.b - s.hb - 0.02} ha={0.08} hb={0.02} h={0.03} y={y + 0.86} mat={mats.white} cast={false} />
              </group>
            )
          case 'counter':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.white} />
                <Blk a={s.a} b={s.b} ha={s.ha + 0.03} hb={s.hb + 0.05} h={0.04} y={y + s.h} mat={mats.grey} cast={false} />
                <Blk a={s.a} b={s.b + f * (s.hb + 0.005)} ha={s.ha} hb={0.005} h={0.06} y={y + 0.5} mat={mats.silver} cast={false} />
                {counters.map((a, k) => (
                  <group key={k}>
                    {/* Clerk's monitor and the customer's little screen. */}
                    <Blk a={a + 0.35} b={s.b + 0.15} ha={0.22} hb={0.03} h={0.3} y={y + s.h + 0.12} mat={mats.dark} />
                    <mesh position={[a - 0.25, y + s.h + 0.06, s.b - 0.12]} rotation-x={-1.2} material={mats.screen}>
                      <planeGeometry args={[0.2, 0.14]} />
                    </mesh>
                    <Board tex={tex.nums[k]} a={a} b={s.b + s.hb + 0.6} y={SOFTBANK_H - 0.55} w={0.5} h={0.38} face={1} />
                  </group>
                ))}
              </group>
            )
          case 'divider':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.glass} cast={false} />
          case 'stool':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={0.04} hb={0.04} h={s.h - 0.06} y={y} mat={mats.silver} />
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.07} y={y + s.h - 0.07} mat={mats.seat} />
              </group>
            )
          case 'backwall':
            return (
              <group key={i}>
                {/* The logo band and the calling screen over the counters. */}
                <Board tex={tex.back} a={s.a} b={s.b - s.hb - 0.01} y={SOFTBANK_H - 0.3} w={s.ha * 2} h={0.4} face={1} glow={0.4} />
                <Board tex={tex.call} a={mid + plan.side * Math.min(2.2, W / 2 - 1)} b={s.b - s.hb - 0.02} y={1.75} w={1.25} h={0.47} face={1} glow={0.9} />
              </group>
            )
          case 'chairs':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={0.04} h={0.06} y={0.06} mat={mats.silver} cast={false} />
                {Array.from({ length: Math.max(2, Math.round((s.ha * 2) / 0.55)) }, (_, k) => {
                  const n = Math.max(2, Math.round((s.ha * 2) / 0.55))
                  const a = s.a - s.ha + 0.275 + k * ((s.ha * 2 - 0.55) / (n - 1))
                  return (
                    <group key={k}>
                      <Blk a={a} b={s.b} ha={0.24} hb={0.24} h={0.06} y={0.4} mat={mats.seat} />
                      <Blk a={a} b={s.b - f * 0.22} ha={0.24} hb={0.03} h={0.4} y={0.44} mat={mats.seat} />
                    </group>
                  )
                })}
              </group>
            )
          case 'table':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.white} />
                <Blk a={s.a} b={s.b} ha={s.ha + 0.02} hb={s.hb + 0.02} h={0.03} y={y + s.h} mat={mats.grey} cast={false} />
                <PhonesOn a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mats={mats} />
              </group>
            )
          case 'accessories':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.white} />
                <mesh position={[s.a + f * (s.ha + 0.01), y + 1.15, s.b]} rotation-y={(f * Math.PI) / 2} material={mats.packs}>
                  <planeGeometry args={[s.hb * 2 - 0.1, 1.7]} />
                </mesh>
              </group>
            )
          default:
            return null
        }
      })}
      {/* A yellow floor sign by the door: take a number. */}
      <Blk a={plan.reception.a - plan.side * 0.4} b={0.9} ha={0.22} hb={0.03} h={0.7} mat={mats.yellow} />
      {/* Ceiling: square white panels. */}
      {Array.from({ length: Math.max(2, Math.floor(D / 2.4)) }, (_, i) =>
        Array.from({ length: Math.max(2, Math.floor(W / 2.6)) }, (_, j) => (
          <mesh key={`${i}:${j}`} position={[room.a0 + (j + 0.5) * (W / Math.max(2, Math.floor(W / 2.6))), SOFTBANK_H - 0.02, 1.3 + i * 2.4]} rotation-x={Math.PI / 2} material={mats.lamp}>
            <planeGeometry args={[0.6, 0.6]} />
          </mesh>
        )),
      )}
      <Plaques plan={plan} data={SOFTBANK.signs} h={SOFTBANK_H - 0.45} colors={['#ffffff', INK, SILVER]} />
      <pointLight position={[mid, SOFTBANK_H - 0.2, D * 0.3]} intensity={8} distance={14} decay={1.2} color="#ffffff" />
      <pointLight position={[mid, SOFTBANK_H - 0.2, counterB - 1]} intensity={8} distance={14} decay={1.2} color="#f7fbff" />
      <ambientLight intensity={0.6} />
    </group>
  )
}
