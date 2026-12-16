// The Ritz-Carlton, Tokyo, outside and in (see ritz.ts). Outside, at the
// foot of Midtown Tower on the garden side: a glass canopy over the motor
// court, the name in gold on dark stone, glass doors and two clipped
// trees in planters. Inside: the entrance hall with its flowers and the
// express elevator, and up on the 45th floor the lounge and bar, with the
// city all round, below and out to the horizon (Skyline).
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { liftView } from '../elevator'
import { platformView } from '../input'
import { RITZ, HALL_H, LOUNGE_H, SKY, pianoOn, pillars, ritzFront, ritzPlan, ritzTime } from './ritz'
import type { Front } from './kit'
import { Blk, Floor, Plaques, Wall, noise, paint, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

const SERIF = '"Didot", "Bodoni 72", "Times New Roman", "Hiragino Mincho ProN", serif'
const GOLD = '#c9a45c'
const WOOD = '#c98a45'
const PLUM = '#6b3448'
const CREAM = '#ece2cf'
/** The lounge's real height (two floors), seen from eye level. */
const TALL = 7.2

/** The name plate: gold capitals on dark stone, a little crown over them. */
function nameTex() {
  return paint(1024, 256, (c) => {
    c.fillStyle = '#26221e'
    c.fillRect(0, 0, 1024, 256)
    c.fillStyle = GOLD
    // A simple crown: a band and five points with balls.
    const cx = 512
    c.fillRect(cx - 34, 70, 68, 10)
    for (let i = 0; i < 5; i++) {
      const x = cx - 30 + i * 15
      c.beginPath()
      c.moveTo(x - 6, 70)
      c.lineTo(x, 40 + (i === 2 ? -6 : Math.abs(i - 2) * 3))
      c.lineTo(x + 6, 70)
      c.fill()
      c.beginPath()
      c.arc(x, 36 + (i === 2 ? -6 : Math.abs(i - 2) * 3), 4, 0, Math.PI * 2)
      c.fill()
    }
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `400 74px ${SERIF}`
    c.fillText('THE RITZ-CARLTON', cx, 140)
    c.font = `400 34px ${SERIF}`
    c.fillText('T O K Y O', cx, 206)
  })
}

function drawFront(_f: Front, k: FrontKit) {
  const glowMat = (t: THREE.Texture) => {
    const m = k.bin.add(new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0 }))
    k.glow.push(m)
    return m
  }
  const stone = k.bin.add(new THREE.MeshLambertMaterial({ color: '#3a3430' }))
  const pale = k.bin.add(new THREE.MeshLambertMaterial({ color: '#d9d2c4' }))
  const glass = k.bin.add(new THREE.MeshLambertMaterial({ color: '#9fb8c0', transparent: true, opacity: 0.45 }))
  const warm = k.bin.add(new THREE.MeshLambertMaterial({ color: '#ffe2a8', emissive: '#ffcf7a', emissiveIntensity: 0.6 }))
  k.glow.push(warm)
  const leaf = k.bin.add(new THREE.MeshLambertMaterial({ color: '#3f6b3a' }))
  // The stone portal round the doors and the name over them.
  k.put(new THREE.BoxGeometry(6.4, 4.2, 0.3), stone, 0, -0.16, 2.1)
  k.put(new THREE.PlaneGeometry(4.2, 1.05), glowMat(k.bin.add(nameTex())), 0, -0.33, 3.45, Math.PI)
  // Glass doors with warm light behind.
  k.put(new THREE.PlaneGeometry(2.6, 2.5), warm, 0, -0.32, 1.25, Math.PI)
  k.put(new THREE.PlaneGeometry(2.7, 2.6), glass, 0, -0.36, 1.3, Math.PI)
  for (const a of [-0.65, 0, 0.65]) k.put(new THREE.BoxGeometry(0.05, 2.6, 0.05), stone, a, -0.37, 1.3)
  // The canopy out over the drive: a thin glass roof on two posts.
  k.put(new THREE.BoxGeometry(7.5, 0.12, 5.2), glass, 0, -2.7, 4.0)
  k.put(new THREE.BoxGeometry(7.7, 0.22, 0.2), pale, 0, -5.3, 3.95)
  for (const a of [-3.4, 3.4]) k.put(new THREE.CylinderGeometry(0.11, 0.11, 4.0, 10), pale, a, -5.1, 2.0)
  // Two clipped trees in square stone planters, either side.
  for (const a of [-2.6, 2.6]) {
    k.put(new THREE.BoxGeometry(0.9, 0.7, 0.9), pale, a, -0.9, 0.35)
    k.put(new THREE.SphereGeometry(0.62, 12, 10), leaf, a, -0.9, 1.35)
    k.put(new THREE.SphereGeometry(0.4, 12, 10), leaf, a, -0.9, 2.05)
  }
}

export function RitzFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const g = useFront(map, tiles, focus, night, ritzFront, drawFront)
  return g ? <primitive object={g} /> : null
}

// ---- Textures for the rooms -------------------------------------------

/** The lounge carpet: soft grey with big burgundy and cream swirls. */
function carpetTex() {
  return paint(
    512,
    512,
    (c) => {
      c.fillStyle = '#8f8b8f'
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 4000; i++) {
        c.fillStyle = `rgba(${noise(i) > 0.5 ? 255 : 60},${noise(i) > 0.5 ? 255 : 60},${noise(i) > 0.5 ? 255 : 70},0.05)`
        c.fillRect(noise(i * 3) * 512, noise(i * 7) * 512, 2, 2)
      }
      const swirl = (x: number, y: number, r: number, color: string, w: number) => {
        c.strokeStyle = color
        c.lineWidth = w
        c.beginPath()
        for (let t = 0; t < Math.PI * 3.2; t += 0.08) {
          const rr = r * (1 - t / (Math.PI * 3.6))
          const px = x + Math.cos(t) * rr
          const py = y + Math.sin(t) * rr
          if (t === 0) c.moveTo(px, py)
          else c.lineTo(px, py)
        }
        c.stroke()
      }
      for (const [x, y, r, col] of [
        [120, 140, 70, '#7a1f34'],
        [380, 330, 80, '#7a1f34'],
        [360, 90, 50, '#efe9e0'],
        [140, 400, 56, '#efe9e0'],
        [250, 250, 30, '#7a1f34'],
      ] as const) {
        swirl(x, y, r, col, 9)
        swirl(x, y, r * 0.72, col, 5)
      }
    },
    true,
  )
}

/** Cream marble with grey veins. */
function marbleTex() {
  return paint(
    256,
    256,
    (c) => {
      c.fillStyle = '#e9e3d8'
      c.fillRect(0, 0, 256, 256)
      c.strokeStyle = 'rgba(120,110,100,0.35)'
      for (let i = 0; i < 9; i++) {
        c.lineWidth = 1 + noise(i) * 2
        c.beginPath()
        let x = noise(i * 5) * 256
        let y = 0
        c.moveTo(x, y)
        while (y < 256) {
          y += 12
          x += (noise(i * 13 + y) - 0.5) * 22
          c.lineTo(x, y)
        }
        c.stroke()
      }
      c.fillStyle = 'rgba(80,70,60,0.25)'
      c.fillRect(0, 0, 256, 2)
      c.fillRect(0, 0, 2, 256)
    },
    true,
  )
}

/** Honey-colored wood panels, the grain running up. */
function woodTex() {
  return paint(
    256,
    256,
    (c) => {
      c.fillStyle = WOOD
      c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 60; i++) {
        c.fillStyle = `rgba(${noise(i) > 0.5 ? 255 : 120},${noise(i) > 0.5 ? 200 : 70},${noise(i) > 0.5 ? 120 : 20},0.10)`
        c.fillRect(noise(i * 3) * 256, 0, 1 + noise(i * 9) * 4, 256)
      }
      c.fillStyle = 'rgba(60,30,10,0.45)'
      c.fillRect(0, 126, 256, 3)
      c.fillRect(126, 0, 3, 256)
    },
    true,
  )
}

/** Midtown Tower's face: pale vertical louvers over glass, floor lines. */
function louverTex(night: boolean) {
  return paint(
    256,
    256,
    (c) => {
      c.fillStyle = night ? '#1d2430' : '#a9b7c0'
      c.fillRect(0, 0, 256, 256)
      if (night)
        for (let y = 0; y < 256; y += 16)
          for (let x = 0; x < 256; x += 8) if (noise(x * 31 + y) > 0.55) {
            c.fillStyle = noise(x + y * 7) > 0.8 ? '#ffe7b0' : '#c9a66a'
            c.fillRect(x, y + 3, 7, 10)
          }
      c.fillStyle = night ? 'rgba(220,220,210,0.25)' : '#e7e7e0'
      for (let x = 0; x < 256; x += 8) c.fillRect(x, 0, 3, 256)
      c.fillStyle = night ? 'rgba(40,40,40,0.8)' : '#8b979e'
      for (let y = 0; y < 256; y += 16) c.fillRect(0, y, 256, 2)
    },
    true,
  )
}

/** A far-off office block's face: light by day, lit windows at night. */
function blockTex(night: boolean, seed: number) {
  return paint(
    128,
    256,
    (c) => {
      c.fillStyle = night ? '#141824' : '#b9bcc0'
      c.fillRect(0, 0, 128, 256)
      for (let y = 4; y < 256; y += 10)
        for (let x = 3; x < 128; x += 9) {
          const k = noise(seed * 977 + x * 13 + y * 7)
          if (night) {
            if (k < 0.45) continue
            c.fillStyle = k > 0.92 ? '#e8f2ff' : k > 0.7 ? '#ffd98c' : '#a8875a'
          } else c.fillStyle = k > 0.6 ? '#7d8a96' : '#94a0aa'
          c.fillRect(x, y, 6, 6)
        }
    },
    true,
  )
}

// ---- The city round the 45th floor -------------------------------------

/** Map points (scripts/geo.mjs latLonToFrame on the Roppongi frame) of
 *  what you see from up here. */
const SIGHTS = {
  tokyoTower: [1847, 2003] as [number, number],
  skytree: [9829, 122] as [number, number],
  shinjuku: [-578, -3428] as [number, number],
  fuji: [-94146, -16674] as [number, number],
  shiodome: [3314, 2113] as [number, number],
  toranomon: [2646, 1430] as [number, number],
  palace: [3922, -188] as [number, number],
  bay: [4200, 4600] as [number, number],
}

const FAR = 1850

function seeded(seed: number) {
  let s = seed >>> 0 || 1
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
}

/** Tokyo Tower by day: international orange and white bands, a lattice
 *  that thins as it climbs (333 m, life size at scale 1). */
function DayTower({ mats }: { mats: { orange: THREE.Material; white: THREE.Material } }) {
  const bands: [number, number, number, number, boolean][] = [
    [0, 60, 44, 26, true],
    [60, 100, 26, 19, false],
    [100, 145, 19, 15, true],
    [145, 158, 19, 19, false],
    [158, 200, 14, 10, true],
    [200, 248, 10, 6, false],
    [248, 256, 7.5, 7.5, false],
    [256, 300, 4.5, 2.2, true],
    [300, 333, 1.6, 0.5, false],
  ]
  return (
    <group>
      {bands.map(([y0, y1, r0, r1, o], i) => (
        <mesh key={i} position={[0, (y0 + y1) / 2, 0]} rotation-y={Math.PI / 4} material={o ? mats.orange : mats.white}>
          <cylinderGeometry args={[r1, r0, y1 - y0, 4, 1, false]} />
        </mesh>
      ))}
    </group>
  )
}

function DaySkytree({ mat }: { mat: THREE.Material }) {
  return (
    <group>
      <mesh position={[0, 175, 0]} material={mat}>
        <cylinderGeometry args={[13, 34, 350, 9]} />
      </mesh>
      <mesh position={[0, 352, 0]} material={mat}>
        <cylinderGeometry args={[21, 18, 14, 18]} />
      </mesh>
      <mesh position={[0, 400, 0]} material={mat}>
        <cylinderGeometry args={[9, 12, 90, 9]} />
      </mesh>
      <mesh position={[0, 545, 0]} material={mat}>
        <cylinderGeometry args={[1.2, 6, 180, 6]} />
      </mesh>
    </group>
  )
}

/** Everything past the map's loaded streets: rings of office blocks out to
 *  the horizon, the tall clusters where they really are, Tokyo Tower and
 *  the Skytree, Mount Fuji on clear days, a strip of the bay. Built in the
 *  door's frame; `ground` is street level there (map z). */
function Skyline({ it, night }: { it: Interior; night: boolean }) {
  const p = it.place
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  // Map point → local (a, b) from the door.
  const local = (x: number, y: number): [number, number] => {
    const dx = x - p.x
    const dy = y - p.y
    return [dx * ux + dy * uy, -dx * uy + dy * ux]
  }
  /** Toward a map point, at distance r (and the real distance). */
  const toward = (pt: [number, number], r?: number) => {
    const [a, b] = local(...pt)
    const d = Math.hypot(a, b)
    const k = r ? r / d : 1
    return { a: a * k, b: b * k, d, scale: r ? r / d : 1 }
  }
  const base = 0.5 - p.z
  const tex = useTextures(() => ({ day: [0, 1, 2].map((s) => blockTex(false, s)), night: [0, 1, 2].map((s) => blockTex(true, s)) }), [])
  const mats = useMats(
    () => ({
      b0: new THREE.MeshLambertMaterial({ map: tex.day[0], emissive: '#ffffff', emissiveMap: tex.night[0], emissiveIntensity: 0, fog: true }),
      b1: new THREE.MeshLambertMaterial({ map: tex.day[1], emissive: '#ffffff', emissiveMap: tex.night[1], emissiveIntensity: 0, fog: true }),
      b2: new THREE.MeshLambertMaterial({ map: tex.day[2], emissive: '#ffffff', emissiveMap: tex.night[2], emissiveIntensity: 0, fog: true }),
      ground: new THREE.MeshLambertMaterial({ color: '#8d8f86' }),
      bay: new THREE.MeshLambertMaterial({ color: '#6f8fa6' }),
      orange: new THREE.MeshLambertMaterial({ color: '#e8542a', fog: false }),
      white: new THREE.MeshLambertMaterial({ color: '#f1efe8', fog: false }),
      skytree: new THREE.MeshLambertMaterial({ color: '#dfe6ec' }),
      fuji: new THREE.MeshBasicMaterial({ color: '#8d9db4', fog: false, transparent: true, opacity: 0.75 }),
      snow: new THREE.MeshBasicMaterial({ color: '#f4f7fb', fog: false, transparent: true, opacity: 0.85 }),
      // At night the far city is a carpet of lights.
      lights: new THREE.PointsMaterial({ size: 3, color: '#ffd28a', sizeAttenuation: true, fog: false, transparent: true, opacity: 0.9 }),
    }),
    [tex],
  )
  useEffect(() => {
    ;[mats.b0, mats.b1, mats.b2].forEach((m, i) => {
      m.map = night ? tex.night[i] : tex.day[i]
      m.emissiveIntensity = night ? 0.9 : 0
      m.needsUpdate = true
    })
  }, [mats, tex, night])
  const blocks = useMemo(() => {
    const rnd = seeded(45)
    const out: { a: number; b: number; w: number; d: number; h: number; m: number }[] = []
    // Taller near the real clusters (Shiodome, Toranomon, Shinjuku).
    const clusters = [SIGHTS.shiodome, SIGHTS.toranomon, SIGHTS.shinjuku, SIGHTS.palace].map((s) => {
      const [a, b] = local(...s)
      return Math.atan2(b, a)
    })
    for (let i = 0; i < 1400; i++) {
      const r = 470 + Math.sqrt(rnd()) * (FAR - 520)
      const th = rnd() * Math.PI * 2
      const a = Math.cos(th) * r
      const b = Math.sin(th) * r
      const near = Math.min(...clusters.map((c) => Math.abs(Math.atan2(Math.sin(th - c), Math.cos(th - c)))))
      const tall = near < 0.12 ? 2.6 : 1
      const h = (14 + rnd() ** 2 * 60) * tall * (0.6 + (r / FAR) * 0.7)
      out.push({ a, b, w: 14 + rnd() * 30, d: 14 + rnd() * 30, h, m: i % 3 })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.x, p.y, p.ux, p.uy])
  const meshes = useMemo(() => {
    const geo = new THREE.BoxGeometry(1, 1, 1)
    geo.translate(0, 0.5, 0)
    return [0, 1, 2].map((m) => {
      const list = blocks.filter((b) => b.m === m)
      const mesh = new THREE.InstancedMesh(geo, undefined as unknown as THREE.Material, list.length)
      const o = new THREE.Object3D()
      list.forEach((b, i) => {
        o.position.set(b.a, base, b.b)
        o.rotation.set(0, noise(i + m * 1000) * 0.3, 0)
        o.scale.set(b.w, b.h, b.d)
        o.updateMatrix()
        mesh.setMatrixAt(i, o.matrix)
      })
      mesh.frustumCulled = false
      return mesh
    })
  }, [blocks, base])
  const dots = useMemo(() => {
    const rnd = seeded(7)
    const pos = new Float32Array(9000 * 3)
    for (let i = 0; i < 9000; i++) {
      const r = 480 + Math.sqrt(rnd()) * (FAR - 480)
      const th = rnd() * Math.PI * 2
      pos.set([Math.cos(th) * r, base + 2 + rnd() * 6, Math.sin(th) * r], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [base])
  const tower = toward(SIGHTS.tokyoTower)
  const sky = toward(SIGHTS.skytree, FAR - 40)
  const fuji = toward(SIGHTS.fuji, FAR - 20)
  const bay = toward(SIGHTS.bay, FAR - 260)
  const bayYaw = Math.atan2(bay.a, bay.b)
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, base - 0.4, 0]} material={mats.ground}>
        <circleGeometry args={[FAR + 60, 48]} />
      </mesh>
      {/* A strip of Tokyo Bay out past Shiodome. */}
      <mesh rotation-x={-Math.PI / 2} rotation-z={bayYaw} position={[bay.a, base - 0.3, bay.b]} material={mats.bay}>
        <planeGeometry args={[1400, 420]} />
      </mesh>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} material={[mats.b0, mats.b1, mats.b2][i]} />
      ))}
      {night && <points geometry={dots} material={mats.lights} />}
      {/* Tokyo Tower, really this far and this tall. */}
      <group position={[tower.a, base, tower.b]}>{night ? <TowerAtNight /> : <DayTower mats={mats} />}</group>
      <group position={[sky.a, base, sky.b]} scale={sky.scale * 1.6}>
        <DaySkytree mat={night ? mats.white : mats.skytree} />
      </group>
      {/* Mount Fuji: a pale cone with a snowcap, only in daylight. */}
      {!night && (
        <group position={[fuji.a, base, fuji.b]}>
          <mesh position={[0, 60, 0]} material={mats.fuji}>
            <cylinderGeometry args={[18, 330, 120, 24, 1, true]} />
          </mesh>
          <mesh position={[0, 108, 0]} material={mats.snow}>
            <cylinderGeometry args={[18, 70, 26, 24, 1, true]} />
          </mesh>
        </group>
      )}
    </group>
  )
}

/** Tokyo Tower's Landmark Light: the orange glow at night. */
function TowerAtNight() {
  const m = useMats(
    () => ({
      orange: new THREE.MeshBasicMaterial({ color: '#ff7a2a', fog: false }),
      white: new THREE.MeshBasicMaterial({ color: '#fff1cf', fog: false }),
    }),
    [],
  )
  return <DayTower mats={m} />
}

// ---- The rooms ---------------------------------------------------------

/** A glass lantern hanging over a table, like an upturned gumdrop. */
function lanternGeo() {
  const pts = [
    [0, 0],
    [0.18, 0.03],
    [0.3, 0.16],
    [0.32, 0.4],
    [0.26, 0.62],
    [0.12, 0.72],
    [0.02, 0.74],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  return new THREE.LatheGeometry(pts, 16)
}

export function RitzRoom({ it, focus, night = false, now }: { it: Interior; focus?: React.RefObject<Focus>; night?: boolean; now?: Date }) {
  const plan = useMemo(() => ritzPlan(it.place), [it.place])
  const { hall, sky, core, car, bar, piano } = plan
  const tex = useTextures(
    () => ({
      carpet: carpetTex(),
      marble: marbleTex(),
      wood: woodTex(),
      louverDay: louverTex(false),
      louverNight: louverTex(true),
    }),
    [],
  )
  const mats = useMats(
    () => ({
      wood: new THREE.MeshLambertMaterial({ map: tex.wood }),
      darkWood: new THREE.MeshLambertMaterial({ color: '#4a2c1c' }),
      marble: new THREE.MeshLambertMaterial({ map: tex.marble }),
      black: new THREE.MeshLambertMaterial({ color: '#141416' }),
      gloss: new THREE.MeshPhongMaterial({ color: '#0c0c0e', shininess: 90, specular: '#666666' }),
      cream: new THREE.MeshLambertMaterial({ color: CREAM }),
      plum: new THREE.MeshLambertMaterial({ color: PLUM }),
      taupe: new THREE.MeshLambertMaterial({ color: '#b8a58c' }),
      tableTop: new THREE.MeshLambertMaterial({ color: '#c98a45' }),
      drape: new THREE.MeshLambertMaterial({ color: '#5d5566' }),
      sculpt: new THREE.MeshLambertMaterial({ color: '#f1ede4' }),
      lantern: new THREE.MeshLambertMaterial({ color: '#f6f2ea', emissive: '#ffe3b0', emissiveIntensity: 0.25, transparent: true, opacity: 0.6, side: THREE.DoubleSide }),
      bottles: new THREE.MeshLambertMaterial({ color: '#b88a4a', emissive: '#ffb04a', emissiveIntensity: 0.5 }),
      steel: new THREE.MeshLambertMaterial({ color: '#b9b4a8' }),
      slab: new THREE.MeshLambertMaterial({ color: '#56585c' }),
      louver: new THREE.MeshLambertMaterial({ map: tex.louverDay }),
      leaf: new THREE.MeshLambertMaterial({ color: '#4c7a3e' }),
      bloom: new THREE.MeshLambertMaterial({ color: '#e7a9b6' }),
      bloom2: new THREE.MeshLambertMaterial({ color: '#f4ecd6' }),
      branch: new THREE.MeshLambertMaterial({ color: '#5a3a24' }),
      tea: new THREE.MeshLambertMaterial({ color: '#f7f3ea' }),
      glass: new THREE.MeshBasicMaterial({ color: '#cfe0e8', transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }),
      ceiling: new THREE.MeshLambertMaterial({ color: '#efe6d6', side: THREE.DoubleSide }),
      cove: new THREE.MeshBasicMaterial({ color: '#ffd79a', side: THREE.DoubleSide }),
    }),
    [tex],
  )
  useEffect(() => {
    const m = mats.louver as THREE.MeshLambertMaterial
    m.map = night ? tex.louverNight : tex.louverDay
    m.emissive.set(night ? '#ffffff' : '#000000')
    m.emissiveMap = night ? tex.louverNight : null
    m.emissiveIntensity = night ? 0.5 : 0
    m.needsUpdate = true
  }, [mats, tex, night])
  const lantern = useMemo(() => lanternGeo(), [])
  const ground = useRef<THREE.Group>(null)
  const up = useRef<THREE.Group>(null)
  const carRef = useRef<THREE.Group>(null)
  const doors = useRef<(THREE.Mesh | null)[]>([])
  const tall = useRef<THREE.Group>(null)
  const plaques = useRef<THREE.Group>(null)
  const when = ritzTime(now ?? new Date())
  useFrame(() => {
    const v = liftView.ritz
    const carY = (v?.z ?? it.z) - it.z
    if (carRef.current) carRef.current.position.y = carY
    const half = (car.a1 - car.a0) / 2
    for (let level = 0; level < 2; level++) {
      const y = level ? SKY : 0
      const o = v && Math.abs(carY - y) < 0.05 ? v.open : 0
      for (let i = 0; i < 2; i++) {
        const d = doors.current[level * 2 + i]
        if (!d) continue
        const s = i ? 1 : -1
        d.position.x = (car.a0 + car.a1) / 2 + s * (half / 2 + o * half * 0.95)
      }
    }
    const rel = (focus?.current?.z ?? it.z) - it.z
    if (ground.current) ground.current.visible = rel < 4
    if (up.current) up.current.visible = rel > SKY - 4
    // From eye level by the glass the room is its real height: the
    // windows and pillars go on up to a coffered ceiling. From above, it's
    // cut away.
    if (tall.current) tall.current.visible = platformView.amount > 0.35 && rel > SKY - 4
    if (plaques.current) plaques.current.visible = platformView.amount < 0.35
  })
  const W = sky.a1 - sky.a0
  const D = sky.b1 - sky.b0
  const mid = { a: (sky.a0 + sky.a1) / 2, b: (sky.b0 + sky.b1) / 2 }
  const Y = SKY
  const frontRect = { a0: sky.a0, a1: sky.a1, b0: sky.b0, b1: core.b0 }
  // Bays of glass between the pillars, with drapes tied back.
  const pil = useMemo(() => pillars(sky), [sky])
  return (
    <group>
      {/* ---- Ground floor: the entrance hall. ---- */}
      <group ref={ground}>
        <Floor r={hall} tex={tex.marble} per={1.6} />
        <Wall a0={hall.a0} b0={0} a1={hall.a0} b1={hall.b1} h={HALL_H} tex={tex.wood} per={2.4} />
        <Wall a0={hall.a1} b0={0} a1={hall.a1} b1={hall.b1} h={HALL_H} tex={tex.wood} per={2.4} />
        <Wall a0={hall.a0} b0={hall.b1} a1={hall.a1} b1={hall.b1} h={HALL_H} tex={tex.wood} per={2.4} />
        <Wall a0={hall.a0} b0={0} a1={-1.1} b1={0} h={HALL_H} glass />
        <Wall a0={1.1} b0={0} a1={hall.a1} b1={0} h={HALL_H} glass />
        {/* The elevator bank's face. */}
        <Blk a={(core.a0 + car.a0) / 2} b={car.b0 - 0.15} ha={(car.a0 - core.a0) / 2} hb={0.12} h={HALL_H} mat={mats.marble} />
        <Blk a={(core.a1 + car.a1) / 2} b={car.b0 - 0.15} ha={(core.a1 - car.a1) / 2} hb={0.12} h={HALL_H} mat={mats.marble} />
        {[-2.2, 2.2].map((a) => (
          <Blk key={a} a={a} b={car.b0 - 0.29} ha={0.55} hb={0.02} h={2.3} mat={mats.steel} cast={false} />
        ))}
        {plan.boxes
          .filter((s) => !s.y)
          .map((s, i) => {
            switch (s.kind) {
              case 'flowers':
                return <Flowers key={i} a={s.a} b={s.b} y={0} mats={mats} big />
              case 'belldesk':
                return (
                  <group key={i}>
                    <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={mats.darkWood} />
                    <Blk a={s.a} b={s.b} ha={s.ha + 0.04} hb={s.hb + 0.04} h={0.04} y={s.h} mat={mats.marble} />
                  </group>
                )
              case 'sofa':
                return <Sofa key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} face={s.face ?? 1} mats={mats} />
              case 'hallTable':
                return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={mats.darkWood} />
              default:
                return null
            }
          })}
        <pointLight position={[0, HALL_H - 0.3, 4]} intensity={6} distance={12} decay={1.2} color="#ffe6bf" />
        <pointLight position={[0, HALL_H - 0.3, 10]} intensity={4} distance={10} decay={1.2} color="#ffe6bf" />
        <Plaques plan={{ ...plan, signs: plan.signs.filter((s) => !s.y) }} data={RITZ.signs} h={HALL_H - 0.6} colors={['#26221e', '#f3ead8', GOLD]} />
      </group>

      {/* ---- The car: rides between the floors. ---- */}
      <group ref={carRef}>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, (car.b0 + car.b1) / 2]} material={mats.darkWood}>
          <planeGeometry args={[car.a1 - car.a0, car.b1 - car.b0]} />
        </mesh>
        <Wall a0={car.a0} b0={car.b0} a1={car.a0} b1={car.b1} h={2.6} color="#7a5a3a" t={0.06} />
        <Wall a0={car.a1} b0={car.b0} a1={car.a1} b1={car.b1} h={2.6} color="#7a5a3a" t={0.06} />
        <Wall a0={car.a0} b0={car.b1} a1={car.a1} b1={car.b1} h={2.6} color="#a5865e" t={0.06} />
      </group>
      {/* The landing doors, on both floors. */}
      {[0, Y].map((y, level) =>
        [0, 1].map((i) => (
          <mesh key={`${level}${i}`} ref={(m) => void (doors.current[level * 2 + i] = m)} position={[0, y + 1.15, car.b0 - 0.05]} material={mats.steel}>
            <boxGeometry args={[(car.a1 - car.a0) / 2, 2.3, 0.04]} />
          </mesh>
        )),
      )}

      {/* ---- The 45th floor. ---- */}
      <group ref={up}>
        {/* The tower under the floor, down to the drawn tower's top, and
            the slab. */}
        <mesh position={[mid.a, Y / 2 + 6, mid.b]} material={mats.louver}>
          <boxGeometry args={[W + 1.2, Y - 12.2, D + 1.2]} />
        </mesh>
        <Blk a={mid.a} b={mid.b} ha={W / 2 + 0.6} hb={D / 2 + 0.6} h={0.6} y={Y - 0.6} mat={mats.slab} cast={false} />
        {/* Carpet, and marble in front of the elevators and in the bar. */}
        <Floor r={frontRect} y={Y} tex={tex.carpet} per={6} />
        <Floor r={{ a0: sky.a0, a1: core.a0, b0: core.b0, b1: core.b1 }} y={Y} tex={tex.carpet} per={6} />
        <Floor r={{ a0: sky.a0, a1: sky.a1, b0: core.b1, b1: sky.b1 }} y={Y} tex={tex.carpet} per={6} />
        <Floor r={{ a0: core.a1, a1: sky.a1, b0: core.b0, b1: core.b1 }} y={Y} tex={tex.marble} per={1.6} />
        <Floor r={{ a0: -2.6, a1: 2.6, b0: 5.4, b1: core.b0 }} y={Y + 0.005} tex={tex.marble} per={1.6} />
        {/* The core, wood all round, the elevator doors in its face. */}
        <Blk a={0} b={(car.b1 + core.b1) / 2} ha={(core.a1 - core.a0) / 2} hb={(core.b1 - car.b1) / 2} h={LOUNGE_H} y={Y} mat={mats.wood} />
        <Blk a={(core.a0 + car.a0) / 2} b={(core.b0 + car.b1) / 2} ha={(car.a0 - core.a0) / 2} hb={(car.b1 - core.b0) / 2} h={LOUNGE_H} y={Y} mat={mats.wood} />
        <Blk a={(core.a1 + car.a1) / 2} b={(core.b0 + car.b1) / 2} ha={(core.a1 - car.a1) / 2} hb={(car.b1 - core.b0) / 2} h={LOUNGE_H} y={Y} mat={mats.wood} />
        {[-2.2, 2.2].map((a) => (
          <Blk key={a} a={a} b={core.b0 - 0.02} ha={0.55} hb={0.02} h={2.3} y={Y} mat={mats.steel} cast={false} />
        ))}
        {/* The glass all round, the pillars and the drapes. */}
        <Glass sky={sky} y={Y} h={LOUNGE_H} mat={mats.glass} frame={mats.darkWood} />
        {pil.map((q, i) => {
          const alongA = q.ha > q.hb
          return (
            <group key={i}>
              <Blk a={q.a} b={q.b} ha={q.ha} hb={q.hb} h={LOUNGE_H} y={Y} mat={mats.wood} />
              {/* Drapes either side, gathered against the pillar. */}
              {[-1, 1].map((s) => (
                <Blk key={s} a={alongA ? q.a + s * (q.ha + 0.16) : q.a + (q.a < 0 ? 0.12 : -0.12)} b={alongA ? q.b + (q.b < 10 ? 0.12 : -0.12) : q.b + s * (q.hb + 0.16)} ha={alongA ? 0.12 : 0.07} hb={alongA ? 0.07 : 0.12} h={LOUNGE_H - 0.1} y={Y} mat={mats.drape} />
              ))}
            </group>
          )
        })}
        <group ref={tall}>
          <Glass sky={sky} y={Y + LOUNGE_H} h={TALL - LOUNGE_H} mat={mats.glass} frame={mats.darkWood} />
          {pil.map((q, i) => (
            <Blk key={i} a={q.a} b={q.b} ha={q.ha} hb={q.hb} h={TALL - LOUNGE_H} y={Y + LOUNGE_H} mat={mats.wood} cast={false} />
          ))}
          {/* Glass lanterns hanging high over the tables. */}
          {plan.groups.map((g) => (
            <group key={g.key} position={[g.a, Y + 4.4, g.b]}>
              <mesh position={[0, 0.9, 0]} material={mats.steel}>
                <cylinderGeometry args={[0.008, 0.008, 1.8, 4]} />
              </mesh>
              <mesh geometry={lantern} material={mats.lantern} rotation-x={Math.PI} scale={0.9} />
            </group>
          ))}
          {/* The ceiling: a cream coffer with a warm cove round it. */}
          <mesh rotation-x={Math.PI / 2} position={[mid.a, Y + TALL, mid.b]} material={mats.ceiling}>
            <planeGeometry args={[W, D]} />
          </mesh>
          <mesh rotation-x={Math.PI / 2} position={[mid.a, Y + TALL - 0.45, mid.b]} material={mats.cove}>
            <ringGeometry args={[Math.min(W, D) * 0.28, Math.min(W, D) * 0.31, 4, 1, Math.PI / 4]} />
          </mesh>
          <Blk a={0} b={(core.b0 + core.b1) / 2} ha={(core.a1 - core.a0) / 2} hb={(core.b1 - core.b0) / 2} h={TALL - LOUNGE_H} y={Y + LOUNGE_H} mat={mats.wood} cast={false} />
        </group>
        {/* A low band of wood along the top of the glass, like the
            ceiling's edge. */}
        {[sky.b0, sky.b1].map((b) => (
          <Blk key={b} a={mid.a} b={b + (b === sky.b0 ? 0.12 : -0.12)} ha={W / 2} hb={0.1} h={0.25} y={Y + LOUNGE_H - 0.25} mat={mats.wood} cast={false} />
        ))}
        {/* Furniture. */}
        {plan.boxes
          .filter((s) => s.y)
          .map((s, i) => {
            const y = s.y ?? 0
            switch (s.kind) {
              case 'flowers':
                return <Flowers key={i} a={s.a} b={s.b} y={y} mats={mats} big />
              case 'reception':
                return (
                  <group key={i}>
                    <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.darkWood} />
                    <Blk a={s.a} b={s.b} ha={s.ha + 0.05} hb={s.hb + 0.05} h={0.05} y={y + s.h} mat={mats.marble} />
                  </group>
                )
              case 'backbar':
                return (
                  <group key={i}>
                    <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.95} y={y} mat={mats.darkWood} />
                    {/* Lit shelves of bottles. */}
                    {[1.25, 1.75, 2.2].map((h) => (
                      <Blk key={h} a={s.a + 0.08} b={s.b} ha={s.ha - 0.1} hb={s.hb - 0.2} h={0.3} y={y + h - 0.15} mat={mats.bottles} cast={false} />
                    ))}
                    <Blk a={s.a - 0.12} b={s.b} ha={0.08} hb={s.hb} h={s.h} y={y} mat={mats.marble} />
                  </group>
                )
              case 'counter':
              case 'barend':
                return (
                  <group key={i}>
                    <Blk a={s.a} b={s.b} ha={s.ha - 0.04} hb={s.hb - 0.04} h={s.h - 0.06} y={y} mat={mats.darkWood} />
                    <Blk a={s.a} b={s.b} ha={s.ha + 0.06} hb={s.hb + (s.kind === 'counter' ? 0.06 : 0.02)} h={0.06} y={y + s.h - 0.06} mat={mats.marble} />
                  </group>
                )
              case 'stool':
                return (
                  <group key={i}>
                    <mesh position={[s.a, y + 0.38, s.b]} material={mats.steel}>
                      <cylinderGeometry args={[0.03, 0.12, 0.76, 8]} />
                    </mesh>
                    <mesh position={[s.a, y + 0.78, s.b]} material={mats.plum}>
                      <cylinderGeometry args={[0.2, 0.2, 0.08, 14]} />
                    </mesh>
                  </group>
                )
              case 'table':
              case 'teatable':
                return (
                  <group key={i}>
                    <mesh position={[s.a, y + s.h / 2, s.b]} material={mats.black}>
                      <cylinderGeometry args={[0.06, 0.18, s.h, 10]} />
                    </mesh>
                    <mesh position={[s.a, y + s.h, s.b]} material={mats.tableTop}>
                      <cylinderGeometry args={[s.ha, s.ha, 0.04, 22]} />
                    </mesh>
                    {s.kind === 'teatable' && <TeaStand a={s.a} b={s.b} y={y + s.h} mats={mats} />}
                  </group>
                )
              case 'armchair':
                return <Armchair key={i} a={s.a} b={s.b} y={y} yaw={s.face ?? 0} mat={(s.v ?? 0) === 1 ? mats.plum : (s.v ?? 0) === 2 ? mats.taupe : mats.cream} />
              case 'piano':
                return (
                  <group key={i} position={[s.a, y, s.b]}>
                    {/* A grand: the curved case on three legs, the lid up. */}
                    <mesh position={[0, 0.78, -0.1]} scale={[0.75, 1, 1]} material={mats.gloss}>
                      <cylinderGeometry args={[0.95, 0.95, 0.3, 24]} />
                    </mesh>
                    <Blk a={0} b={0.75} ha={0.75} hb={0.25} h={0.3} y={0.63} mat={mats.gloss} />
                    <Blk a={0} b={0.98} ha={0.7} hb={0.08} h={0.04} y={0.74} mat={mats.cream} cast={false} />
                    <mesh position={[0.15, 1.35, -0.15]} rotation={[0.85, 0, 0.05]} material={mats.gloss}>
                      <boxGeometry args={[1.2, 0.03, 1.6]} />
                    </mesh>
                    {[[-0.55, 0.8], [0.55, 0.8], [0, -0.9]].map(([a, b], k) => (
                      <Blk key={k} a={a} b={b} ha={0.05} hb={0.05} h={0.63} mat={mats.gloss} />
                    ))}
                  </group>
                )
              case 'pianostool':
                return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.gloss} />
              case 'sculpture':
                return (
                  <mesh key={i} position={[s.a, y + s.h / 2, s.b]} rotation={[0, s.v ? 0.6 : 0, s.v ? -0.06 : 0.05]} scale={[1, 1, 0.45]} material={mats.sculpt}>
                    <capsuleGeometry args={[s.ha * 0.8, s.h - s.ha * 1.6, 6, 14]} />
                  </mesh>
                )
              default:
                return null
            }
          })}
        {/* The plaques face the camera above; hidden from eye level. */}
        <group ref={plaques}>
          <Plaques plan={{ ...plan, signs: plan.signs.filter((s) => s.y) }} data={RITZ.signs} h={2.6} colors={['#26221e', '#f3ead8', GOLD]} />
        </group>
        {/* Warm light from the coves and lanterns; brighter at night. */}
        {[
          [-9, 5],
          [6, 5],
          [-9, 19],
          [9, 16],
        ].map(([a, b], i) => (
          <pointLight key={i} position={[a, Y + 2.8, b]} intensity={night ? 6 : 2} distance={16} decay={1.1} color="#ffd9a0" />
        ))}
        {pianoOn(when) && <pointLight position={[piano.a, Y + 2.6, piano.b]} intensity={night ? 6 : 2} distance={6} decay={1.2} color="#fff0d0" />}
        <pointLight position={[bar.a - 1, Y + 3.2, (bar.b0 + bar.b1) / 2]} intensity={night ? 3 : 1} distance={9} decay={1.2} color="#ffbf70" />
        <ambientLight intensity={night ? 0.18 : 0.15} color="#ffe9cc" />
        <Skyline it={it} night={night} />
      </group>
    </group>
  )
}

/** The lounge's windows: four sheets of nearly clear glass with a thin
 *  frame at the top and bottom. */
function Glass({ sky, y, h, mat, frame }: { sky: { a0: number; a1: number; b0: number; b1: number }; y: number; h: number; mat: THREE.Material; frame: THREE.Material }) {
  const sides: [number, number, number, number][] = [
    [sky.a0, sky.b0, sky.a1, sky.b0],
    [sky.a0, sky.b1, sky.a1, sky.b1],
    [sky.a0, sky.b0, sky.a0, sky.b1],
    [sky.a1, sky.b0, sky.a1, sky.b1],
  ]
  return (
    <group>
      {sides.map(([a0, b0, a1, b1], i) => {
        const len = Math.hypot(a1 - a0, b1 - b0)
        const rot = -Math.atan2(b1 - b0, a1 - a0)
        return (
          <group key={i} position={[(a0 + a1) / 2, y, (b0 + b1) / 2]} rotation-y={rot}>
            <mesh position={[0, h / 2, 0]} material={mat} renderOrder={2}>
              <planeGeometry args={[len, h]} />
            </mesh>
            <mesh position={[0, 0.06, 0]} material={frame}>
              <boxGeometry args={[len, 0.12, 0.08]} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

type Mats = Record<string, THREE.Material>

/** A deep, soft armchair: seat, back and rolled arms, facing `yaw` (from +b). */
function Armchair({ a, b, y, yaw, mat }: { a: number; b: number; y: number; yaw: number; mat: THREE.Material }) {
  return (
    <group position={[a, y, b]} rotation-y={yaw}>
      <mesh position={[0, 0.22, 0]} material={mat} castShadow>
        <boxGeometry args={[0.7, 0.44, 0.66]} />
      </mesh>
      <mesh position={[0, 0.6, -0.28]} material={mat} castShadow>
        <boxGeometry args={[0.7, 0.62, 0.16]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.3, 0.5, 0]} material={mat} castShadow>
          <boxGeometry args={[0.12, 0.18, 0.64]} />
        </mesh>
      ))}
    </group>
  )
}

function Sofa({ a, b, ha, hb, face, mats }: { a: number; b: number; ha: number; hb: number; face: number; mats: Mats }) {
  return (
    <group>
      <Blk a={a} b={b} ha={ha} hb={hb} h={0.42} mat={mats.cream} />
      <Blk a={a - face * (ha - 0.08)} b={b} ha={0.08} hb={hb} h={0.8} mat={mats.cream} />
      {[-1, 1].map((s) => (
        <Blk key={s} a={a} b={b + s * (hb - 0.06)} ha={ha} hb={0.06} h={0.6} mat={mats.cream} />
      ))}
    </group>
  )
}

/** The season's big arrangement on a dark round table. */
function Flowers({ a, b, y, mats, big }: { a: number; b: number; y: number; mats: Mats; big?: boolean }) {
  const k = big ? 1 : 0.6
  const sprigs = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const t = (i / 22) * Math.PI * 2
        const r = 0.15 + noise(i) * 0.45
        return { x: Math.cos(t) * r, z: Math.sin(t) * r, y: 1.2 + noise(i * 3) * 0.9, s: 0.12 + noise(i * 7) * 0.12, c: i % 3 }
      }),
    [],
  )
  return (
    <group position={[a, y, b]} scale={k}>
      <mesh position={[0, 0.4, 0]} material={mats.darkWood}>
        <cylinderGeometry args={[0.85, 0.85, 0.8, 24]} />
      </mesh>
      <mesh position={[0, 0.95, 0]} material={mats.black}>
        <cylinderGeometry args={[0.22, 0.16, 0.32, 14]} />
      </mesh>
      {sprigs.map((s, i) => (
        <group key={i}>
          <mesh position={[s.x / 2, (1.05 + s.y) / 2, s.z / 2]} rotation={[s.z, 0, -s.x]} material={mats.branch}>
            <cylinderGeometry args={[0.012, 0.016, s.y - 1.05, 4]} />
          </mesh>
          <mesh position={[s.x, s.y, s.z]} material={s.c === 0 ? mats.bloom : s.c === 1 ? mats.bloom2 : mats.leaf}>
            <sphereGeometry args={[s.s, 8, 6]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Afternoon tea: a three-tier stand and two cups. */
function TeaStand({ a, b, y, mats }: { a: number; b: number; y: number; mats: Mats }) {
  return (
    <group position={[a, y, b]}>
      <mesh position={[0, 0.2, 0]} material={mats.steel}>
        <cylinderGeometry args={[0.01, 0.01, 0.4, 6]} />
      </mesh>
      {[0.06, 0.2, 0.34].map((h, i) => (
        <mesh key={h} position={[0, h, 0]} material={mats.tea}>
          <cylinderGeometry args={[0.13 - i * 0.025, 0.13 - i * 0.025, 0.015, 16]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.28, 0.04, 0.1]} material={mats.tea}>
          <cylinderGeometry args={[0.04, 0.03, 0.06, 10]} />
        </mesh>
      ))}
    </group>
  )
}

