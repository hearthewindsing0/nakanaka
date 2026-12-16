// The 7-Eleven by Roppongi Crossing, outside and in. Outside: the white
// fascia with the orange, green and red stripes and the 7-ELEVEn logo,
// a glass front lit white all night. Inside: bright white light, pale
// floor tiles, shelves full of colored packets (see konbini.ts).
import { useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { KONBINI, KONBINI_H, konbiniFront, konbiniPlan } from './konbini'
import type { Front } from './kit'
import { Blk, Floor, GOTHIC, Plaques, RoomWalls, noise, paint, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

const ORANGE = '#f58220'
const GREEN = '#008061'
const RED7 = '#ee2526'

/** The logo: a green 7 with ELEVEn across it in red, n lower case. */
function logo(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.save()
  c.translate(x, y)
  c.fillStyle = GREEN
  c.font = `900 ${s}px "Arial Black", Impact, sans-serif`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('7', 0, 0)
  c.fillStyle = '#fff'
  c.fillRect(-s * 0.75, -s * 0.12, s * 1.5, s * 0.24)
  c.fillStyle = RED7
  c.font = `900 ${s * 0.22}px "Arial Black", Impact, sans-serif`
  c.fillText('ELEVEn', 0, 1)
  c.restore()
}

function fasciaTex(w: number) {
  const PX = 64
  return paint(Math.max(128, Math.round(w * PX)), 64, (c, cw) => {
    c.fillStyle = '#ffffff'
    c.fillRect(0, 0, cw, 64)
    const bands = [ORANGE, GREEN, RED7]
    bands.forEach((col, i) => {
      c.fillStyle = col
      c.fillRect(0, 20 + i * 10, cw, 8)
    })
    for (let x = 60; x < cw; x += 6 * PX) {
      c.fillStyle = '#ffffff'
      c.fillRect(x - 54, 2, 108, 60)
      logo(c, x, 32, 58)
    }
  })
}

/** The window: shelves seen through glass, a couple of posters. */
function windowTex(w: number) {
  const PX = 48
  return paint(Math.max(128, Math.round(w * PX)), 120, (c, cw, ch) => {
    c.fillStyle = '#f4f6f2'
    c.fillRect(0, 0, cw, ch)
    for (let x = 0; x < cw; x += 7) {
      const n = noise(x)
      c.fillStyle = `hsl(${Math.round(n * 360)},55%,${55 + n * 15}%)`
      c.fillRect(x, 50 + (n > 0.5 ? 0 : 4), 5, 24)
      c.fillRect(x, 82, 5, 22)
    }
    c.fillStyle = '#d9dcd8'
    for (let x = 0; x < cw; x += 2 * PX) c.fillRect(x, 0, 3, ch)
    c.fillStyle = ORANGE
    c.fillRect(cw * 0.18, 8, 60, 34)
    c.fillStyle = '#fff'
    c.font = `800 14px ${GOTHIC}`
    c.fillText('セブンカフェ', cw * 0.18 + 4, 30)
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
  k.put(new THREE.BoxGeometry(W, 0.75, 0.1), k.bin.add(new THREE.MeshLambertMaterial({ color: '#ffffff' })), (a0 + a1) / 2, -0.1, 2.95)
  k.put(new THREE.PlaneGeometry(W, 0.75), fm, (a0 + a1) / 2, -0.16, 2.95, Math.PI)
  const wt = k.bin.add(windowTex(W))
  const wm = k.see(k.bin.add(new THREE.MeshLambertMaterial({ map: wt, emissive: '#ffffff', emissiveMap: wt, emissiveIntensity: 0 })))
  k.glow.push(wm)
  k.put(new THREE.PlaneGeometry(W, 2.5), wm, (a0 + a1) / 2, -0.07, 1.27, Math.PI)
  // The automatic door, glass with a green-orange stripe at eye level.
  const dt = k.bin.add(
    paint(128, 192, (c) => {
      c.fillStyle = '#cfe0e4'
      c.fillRect(0, 0, 128, 192)
      c.fillStyle = '#9aa2a6'
      c.fillRect(0, 0, 128, 8)
      c.fillRect(62, 0, 4, 192)
      c.fillStyle = ORANGE
      c.fillRect(0, 96, 128, 6)
      c.fillStyle = GREEN
      c.fillRect(0, 104, 128, 6)
      c.fillStyle = '#333'
      c.font = `700 12px ${GOTHIC}`
      c.fillText('自動ドア', 10, 130)
    }),
  )
  k.put(new THREE.PlaneGeometry(1.8, 2.3), k.bin.add(new THREE.MeshLambertMaterial({ map: dt })), 0, -0.12, 1.15, Math.PI)
}

export function KonbiniFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, konbiniFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

/** Shelf faces: rows of colored packets. */
function packetsTex(seed: number, hues: [number, number]) {
  return paint(
    256,
    256,
    (c) => {
      c.fillStyle = '#eef0ee'
      c.fillRect(0, 0, 256, 256)
      for (let row = 0; row < 5; row++) {
        const y = 10 + row * 50
        c.fillStyle = '#c8ccc9'
        c.fillRect(0, y + 40, 256, 6)
        for (let x = 2; x < 256; ) {
          const n = noise(seed * 31 + row * 17 + x)
          const w = 14 + n * 18
          c.fillStyle = `hsl(${Math.round(hues[0] + n * (hues[1] - hues[0]))},${50 + n * 40}%,${45 + noise(x + row) * 25}%)`
          c.fillRect(x, y + 4 + n * 8, w - 2, 36 - n * 8)
          const top = y + 4 + n * 8
          c.fillStyle = 'rgba(45,22,36,.22)'
          c.fillRect(x, y + 36, w - 2, 4)
          c.fillStyle = 'rgba(255,255,245,.88)'
          c.fillRect(x + 1, top + 2, w - 4, 2)
          c.fillRect(x + 2, top + 8, w - 6, 9)
          c.fillStyle = '#343241'
          c.font = `bold 7px ${GOTHIC}`
          const labels = [['塩', 'のり', '豆'], ['そば', 'うどん', '麺'], ['洗剤', '泡', '水'], ['S', 'M', 'K']]
          c.fillText(labels[seed - 1][Math.floor(n * 3)], x + 3, top + 15, w - 8)
          c.fillStyle = n > 0.75 ? '#ffce35' : '#fff8dc'
          c.fillRect(x + 1, y + 41, w - 4, 5)
          c.fillStyle = '#694951'
          c.fillRect(x + 2, y + 43, w * 0.4, 1.5)
          x += w
        }
      }
    },
    true,
  )
}

/** The chilled case: onigiri triangles, bento boxes, sandwiches. */
function chilledTex() {
  return paint(
    256,
    256,
    (c) => {
      c.fillStyle = '#e6ecef'
      c.fillRect(0, 0, 256, 256)
      for (let row = 0; row < 5; row++) {
        const y = 12 + row * 48
        c.fillStyle = '#b5bcc0'
        c.fillRect(0, y + 38, 256, 5)
        for (let x = 4; x < 256; x += 26) {
          const n = noise(row * 11 + x)
          if (row < 2) {
            c.fillStyle = '#f7f4ec'
            c.beginPath()
            c.moveTo(x, y + 36)
            c.lineTo(x + 11, y + 10)
            c.lineTo(x + 22, y + 36)
            c.fill()
            c.fillStyle = '#16221a'
            c.fillRect(x + 5, y + 24, 12, 12)
            c.fillStyle = n > 0.5 ? RED7 : ORANGE
            c.fillRect(x + 8, y + 16, 6, 4)
          } else {
            c.fillStyle = row === 2 ? '#2b2b2b' : '#f2efe8'
            c.fillRect(x, y + 14, 22, 22)
            c.fillStyle = `hsl(${Math.round(n * 60)},70%,55%)`
            c.fillRect(x + 3, y + 18, 16, 12)
          }
        }
      }
    },
    true,
  )
}

/** Drink fridges: glass doors on rows of bottles and cans. */
function fridgeTex() {
  return paint(
    256,
    256,
    (c) => {
      c.fillStyle = '#1d2226'
      c.fillRect(0, 0, 256, 256)
      for (let row = 0; row < 6; row++)
        for (let x = 6; x < 250; x += 12) {
          const n = noise(row * 13 + x * 3)
          c.fillStyle = `hsl(${Math.round(n * 360)},${40 + n * 50}%,${45 + n * 20}%)`
          c.fillRect(x, 12 + row * 40, 9, 30)
        }
      c.fillStyle = 'rgba(220,240,255,0.18)'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = '#9ba3a8'
      c.fillRect(0, 0, 4, 256)
      c.fillRect(126, 0, 4, 256)
    },
    true,
  )
}

export function KonbiniRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => konbiniPlan(it.place), [it.place])
  const { room } = plan
  const D = room.b1
  const W = room.a1 - room.a0
  const tex = useTextures(
    () => ({
      floor: paint(
        128,
        128,
        (c) => {
          c.fillStyle = '#e8e6df'
          c.fillRect(0, 0, 128, 128)
          c.fillStyle = '#cfccc4'
          c.fillRect(0, 0, 128, 2)
          c.fillRect(0, 0, 2, 128)
        },
        true,
      ),
      snacks: packetsTex(1, [0, 60]),
      noodles: packetsTex(2, [0, 40]),
      daily: packetsTex(3, [160, 260]),
      chilled: chilledTex(),
      fridge: fridgeTex(),
      cigs: packetsTex(4, [200, 360]),
    }),
    [],
  )
  const mats = useMats(
    () => ({
      white: new THREE.MeshLambertMaterial({ color: '#f5f5f2' }),
      grey: new THREE.MeshLambertMaterial({ color: '#c6cacb' }),
      wood: new THREE.MeshLambertMaterial({ color: '#b78c5a' }),
      orange: new THREE.MeshLambertMaterial({ color: ORANGE }),
      green: new THREE.MeshLambertMaterial({ color: GREEN }),
      dark: new THREE.MeshLambertMaterial({ color: '#2a2e31' }),
      glass: new THREE.MeshLambertMaterial({ color: '#cde3ea', transparent: true, opacity: 0.35 }),
      lamp: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
      warm: new THREE.MeshBasicMaterial({ color: '#ffcf7a', toneMapped: false }),
      atm: new THREE.MeshLambertMaterial({ color: '#2d5ea8' }),
    }),
    [],
  )
  const faceMats = useMats(
    () => ({
      snacks: new THREE.MeshLambertMaterial({ map: tex.snacks }),
      noodles: new THREE.MeshLambertMaterial({ map: tex.noodles }),
      daily: new THREE.MeshLambertMaterial({ map: tex.daily }),
      chilled: new THREE.MeshLambertMaterial({ map: tex.chilled, emissive: '#ffffff', emissiveMap: tex.chilled, emissiveIntensity: 0.25 }),
      fridge: new THREE.MeshLambertMaterial({ map: tex.fridge, emissive: '#ffffff', emissiveMap: tex.fridge, emissiveIntensity: 0.3 }),
      cigs: new THREE.MeshLambertMaterial({ map: tex.cigs }),
    }),
    [tex],
  )
  const gondolaFaces = [faceMats.snacks, faceMats.noodles, faceMats.daily]
  return (
    <group>
      <Floor r={room} tex={tex.floor} per={0.6} />
      <RoomWalls r={room} h={KONBINI_H} door={plan.door} front="glass" color="#f4f4f0" />
      {plan.boxes.map((s, i) => {
        const y = s.y ?? 0
        const f = s.face ?? 1
        switch (s.kind) {
          case 'register':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.wood} />
                <Blk a={s.a} b={s.b} ha={s.ha + 0.05} hb={s.hb + 0.03} h={0.04} y={y + s.h} mat={mats.white} />
                {/* Two tills. */}
                {[-0.6, 0.9].map((d) => (
                  <Blk key={d} a={s.a} b={s.b + d} ha={0.16} hb={0.18} h={0.28} y={y + s.h + 0.04} mat={mats.dark} />
                ))}
              </group>
            )
          case 'backshelf':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.white} />
                <mesh position={[s.a - Math.sign(s.a) * (s.ha + 0.01), y + 1.45, s.b]} rotation-y={(-Math.sign(s.a) * Math.PI) / 2} material={faceMats.cigs}>
                  <planeGeometry args={[s.hb * 2, 0.9]} />
                </mesh>
              </group>
            )
          case 'hotcase':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.glass} cast={false} />
                <Blk a={s.a} b={s.b} ha={s.ha - 0.05} hb={s.hb - 0.05} h={0.1} y={y + 0.05} mat={mats.warm} cast={false} />
              </group>
            )
          case 'coffee':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.9} y={y} mat={mats.wood} />
                <Blk a={s.a} b={s.b} ha={0.2} hb={0.22} h={0.55} y={y + 0.9} mat={mats.dark} />
              </group>
            )
          case 'magazine':
          case 'gondola':
          case 'chilled':
          case 'fridge': {
            const face = s.kind === 'chilled' ? faceMats.chilled : s.kind === 'fridge' ? faceMats.fridge : s.kind === 'magazine' ? faceMats.daily : gondolaFaces[(s.v ?? 0) % 3]
            const along = s.kind === 'gondola' || s.kind === 'chilled'
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.white} />
                {s.kind === 'gondola' ? (
                  [-1, 1].map((d) => (
                    <mesh key={d} position={[s.a + d * (s.ha + 0.01), y + s.h / 2, s.b]} rotation-y={(d * Math.PI) / 2} material={face}>
                      <planeGeometry args={[s.hb * 2, s.h - 0.1]} />
                    </mesh>
                  ))
                ) : along ? (
                  <mesh position={[s.a + f * (s.ha + 0.01), y + s.h / 2, s.b]} rotation-y={(f * Math.PI) / 2} material={face}>
                    <planeGeometry args={[s.hb * 2, s.h - 0.1]} />
                  </mesh>
                ) : (
                  <mesh position={[s.a, y + s.h / 2, s.b + f * (s.hb + 0.01)]} rotation-y={f > 0 ? 0 : Math.PI} material={face}>
                    <planeGeometry args={[s.ha * 2, s.h - 0.1]} />
                  </mesh>
                )}
                {s.kind === 'gondola' && (
                  <>
                    <Blk a={s.a} b={s.b - s.hb - 0.15} ha={s.ha} hb={0.15} h={1.2} y={y} mat={mats.orange} />
                    <mesh position={[s.a, y + 0.61, s.b - s.hb - 0.305]} rotation-y={Math.PI} material={face}>
                      <planeGeometry args={[s.ha * 1.8, 1.08]} />
                    </mesh>
                    <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} y={y + s.h} h={0.035} mat={mats.green} cast={false} />
                    <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} y={y + s.h + 0.035} h={0.055} mat={mats.orange} cast={false} />
                  </>
                )}
              </group>
            )
          }
          case 'freezer':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.white} />
                <Blk a={s.a} b={s.b} ha={s.ha - 0.05} hb={s.hb - 0.05} h={0.02} y={y + s.h} mat={mats.glass} cast={false} />
              </group>
            )
          case 'atm':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.atm} />
                <Blk a={s.a + f * (s.ha + 0.01)} b={s.b} ha={0.01} hb={0.2} h={0.25} y={y + 1.0} mat={mats.lamp} cast={false} />
              </group>
            )
          case 'copier':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.grey} />
          case 'trash':
            return (
              <group key={i}>
                {[-0.3, 0, 0.3].map((d, k) => (
                  <Blk key={d} a={s.a + d} b={s.b} ha={0.14} hb={s.hb} h={s.h} y={y} mat={k === 1 ? mats.green : mats.grey} />
                ))}
              </group>
            )
          default:
            return null
        }
      })}
      {/* Rows of white ceiling lights. */}
      {Array.from({ length: Math.max(2, Math.floor(D / 2.2)) }, (_, i) => (
        <mesh key={i} position={[(room.a0 + room.a1) / 2, KONBINI_H - 0.02, 1.2 + i * 2.2]} rotation-x={Math.PI / 2} material={mats.lamp}>
          <planeGeometry args={[W - 1.2, 0.18]} />
        </mesh>
      ))}
      <Plaques plan={plan} data={KONBINI.signs} h={KONBINI_H - 0.4} colors={['#ffffff', '#1e1e1e', ORANGE]} />
      <pointLight position={[(room.a0 + room.a1) / 2, KONBINI_H - 0.2, D * 0.3]} intensity={8} distance={14} decay={1.2} color="#ffffff" />
      <pointLight position={[(room.a0 + room.a1) / 2, KONBINI_H - 0.2, D * 0.75]} intensity={8} distance={14} decay={1.2} color="#f6fbff" />
      <ambientLight intensity={0.55} />
    </group>
  )
}
