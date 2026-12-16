import { Instance, Instances, RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Blocks, seeded, type Block } from './city'
import { GlowPoints, beacons, type LightPoint } from './lights'

// The Shuto Expressway at night for prologue D: an elevated road with
// worn asphalt and lane markings, concrete barriers with amber reflectors,
// curved lamp posts throwing pools of sodium light, green direction signs
// on gantries, piers down to the streets. Around it: office towers and
// apartment blocks with lit windows, neon signs down their fronts,
// billboards and water tanks on the roofs, red beacons blinking, and
// across the bay the reflections of it all on the water.
//
// Road space: along -z at y = 0, median at x = 0, we drive on the left.

export const ROAD_HALF = 8.2
export const LANES = [-2.4, -6.1]

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Asphalt: dark grey grain, tyre-polished lanes, patched seams, and the
 *  lane markings painted on (white dashes, solid edge lines). One texture
 *  spans the carriageway's width and repeats every 20 m. */
function asphalt() {
  const W = 512
  const H = 640 // 20 m
  const ppm = W / (ROAD_HALF * 2)
  const X = (x: number) => (x + ROAD_HALF) * ppm
  const t = canvas(W, H, (g) => {
    g.fillStyle = '#2a2a2f'
    g.fillRect(0, 0, W, H)
    const r = seeded(12)
    for (let i = 0; i < 26000; i++) {
      const v = r()
      g.fillStyle = v < 0.5 ? `rgba(255,255,255,${0.02 + r() * 0.05})` : `rgba(0,0,0,${0.05 + r() * 0.1})`
      g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2)
    }
    // Tyre tracks: darker, smoother bands in each lane.
    for (const lane of [...LANES, ...LANES.map((x) => -x)])
      for (const k of [-0.8, 0.8]) {
        g.fillStyle = 'rgba(0,0,0,0.12)'
        g.fillRect(X(lane + k) - 14, 0, 28, H)
      }
    // Patches and cracks.
    for (let i = 0; i < 6; i++) {
      g.fillStyle = 'rgba(15,15,18,0.5)'
      g.fillRect(r() * W, r() * H, 30 + r() * 80, 20 + r() * 60)
    }
    g.strokeStyle = 'rgba(10,10,12,0.6)'
    g.lineWidth = 1.2
    for (let i = 0; i < 14; i++) {
      g.beginPath()
      let x = r() * W
      let y = r() * H
      g.moveTo(x, y)
      for (let k = 0; k < 6; k++) g.lineTo((x += (r() - 0.5) * 30), (y += r() * 20))
      g.stroke()
    }
    // Markings: edge lines, lane dashes (6 m of paint, 14 m gap), the median.
    g.fillStyle = '#e9e6dc'
    for (const x of [-7.7, 7.7, -0.75, 0.75]) g.fillRect(X(x) - 3, 0, 6, H)
    for (const x of [-4.25, 4.25]) g.fillRect(X(x) - 3, 0, 6, 6 * 32)
    // A little wear on the paint.
    g.fillStyle = 'rgba(42,42,47,0.5)'
    for (let i = 0; i < 400; i++) g.fillRect(r() * W, r() * H, 2, 2)
  })
  t.wrapS = THREE.ClampToEdgeWrapping
  t.wrapT = THREE.RepeatWrapping
  return t
}

/** Bare concrete, stained and streaked. */
function concrete(tint = '#8c8a86') {
  const t = canvas(256, 128, (g) => {
    g.fillStyle = tint
    g.fillRect(0, 0, 256, 128)
    const r = seeded(4)
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)'
      g.fillRect(r() * 256, r() * 128, 1 + r() * 2, 1 + r() * 2)
    }
    // Rain streaks down from the top.
    for (let i = 0; i < 40; i++) {
      const x = r() * 256
      const grd = g.createLinearGradient(0, 0, 0, 128)
      grd.addColorStop(0, 'rgba(30,28,26,0.35)')
      grd.addColorStop(1, 'rgba(30,28,26,0)')
      g.fillStyle = grd
      g.fillRect(x, 0, 2 + r() * 5, 40 + r() * 88)
    }
    // Form-work seams every few metres.
    g.fillStyle = 'rgba(0,0,0,0.25)'
    for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 2, 128)
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** The soft pool of light a street lamp throws on the road. */
function poolTexture() {
  return canvas(
    128,
    128,
    (g) => {
      const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
      grd.addColorStop(0, 'rgba(255,255,255,0.9)')
      grd.addColorStop(0.4, 'rgba(255,255,255,0.35)')
      grd.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = grd
      g.fillRect(0, 0, 128, 128)
    },
    false,
  )
}

/** A green expressway sign: lines of Japanese over English, an arrow. */
function signTexture(lines: { ja: string; en: string; arrow?: string; route?: string }[], w = 512, h = 192) {
  return canvas(w, h, (g) => {
    g.fillStyle = '#106b3a'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#f2f2ea'
    g.lineWidth = 5
    g.strokeRect(6, 6, w - 12, h - 12)
    const rowH = (h - 20) / lines.length
    lines.forEach((l, i) => {
      const y = 10 + i * rowH
      let x = 22
      if (l.route) {
        // Route number in a hexagon-ish badge.
        g.fillStyle = '#f2f2ea'
        g.beginPath()
        g.roundRect(x, y + rowH * 0.18, rowH * 0.64, rowH * 0.64, 8)
        g.fill()
        g.fillStyle = '#106b3a'
        g.font = `bold ${Math.round(rowH * 0.36)}px sans-serif`
        g.textAlign = 'center'
        g.fillText(l.route, x + rowH * 0.32, y + rowH * 0.62)
        g.textAlign = 'left'
        x += rowH * 0.8
      }
      g.fillStyle = '#f7f7f0'
      g.font = `bold ${Math.round(rowH * 0.44)}px "M PLUS 1", sans-serif`
      g.fillText(l.ja, x, y + rowH * 0.55)
      g.font = `${Math.round(rowH * 0.24)}px sans-serif`
      g.fillText(l.en, x + 2, y + rowH * 0.86)
      if (l.arrow) {
        g.font = `bold ${Math.round(rowH * 0.6)}px sans-serif`
        g.textAlign = 'right'
        g.fillText(l.arrow, w - 26, y + rowH * 0.72)
        g.textAlign = 'left'
      }
    })
  })
}

/** Speed limit: a red ring, 60, on white. */
function speedSign() {
  return canvas(128, 128, (g) => {
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.arc(64, 64, 60, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#d0202a'
    g.lineWidth = 14
    g.beginPath()
    g.arc(64, 64, 52, 0, Math.PI * 2)
    g.stroke()
    g.fillStyle = '#1f3a8a'
    g.font = 'bold 56px sans-serif'
    g.textAlign = 'center'
    g.fillText('60', 64, 84)
  })
}

/** Vertical neon signs down a building front. */
const NEON = [
  { text: 'カラオケ', bg: '#1a0830', fg: '#ff4fd8' },
  { text: '居酒屋', bg: '#300808', fg: '#ffcf5a' },
  { text: 'ホテル', bg: '#08202e', fg: '#5ae6ff' },
  { text: '焼肉', bg: '#2e1408', fg: '#ff7a3a' },
  { text: 'ラーメン', bg: '#2a2408', fg: '#fff27a' },
  { text: '歯科', bg: '#0a2a14', fg: '#7affb0' },
  { text: 'BAR', bg: '#120a28', fg: '#b07aff' },
  { text: '不動産', bg: '#0c1830', fg: '#ffffff' },
]
function neonTexture(n: (typeof NEON)[number]) {
  const chars = [...n.text]
  return canvas(64, 64 * chars.length + 16, (g) => {
    g.fillStyle = n.bg
    g.fillRect(0, 0, 64, 64 * chars.length + 16)
    g.strokeStyle = n.fg
    g.lineWidth = 3
    g.strokeRect(4, 4, 56, 64 * chars.length + 8)
    g.fillStyle = n.fg
    g.shadowColor = n.fg
    g.shadowBlur = 10
    g.font = `bold ${chars.length > 3 ? 44 : 48}px "M PLUS 1", sans-serif`
    g.textAlign = 'center'
    chars.forEach((ch, i) => g.fillText(ch, 32, 56 + i * 64))
  })
}

/** Rooftop billboards: bright, simple, no brands. */
const BOARDS = [
  { a: '新発売', b: 'NEW', c1: '#ff3a5a', c2: '#ffffff' },
  { a: 'TOKYO', b: '東京', c1: '#1a5aff', c2: '#ffe74a' },
  { a: 'ビール', b: 'BEER', c1: '#ffb01a', c2: '#2a1408' },
  { a: '24h', b: '営業中', c1: '#14b46a', c2: '#ffffff' },
]
function boardTexture(b: (typeof BOARDS)[number]) {
  return canvas(256, 96, (g) => {
    g.fillStyle = b.c1
    g.fillRect(0, 0, 256, 96)
    g.fillStyle = b.c2
    g.font = 'bold 52px "M PLUS 1", sans-serif'
    g.fillText(b.a, 16, 62)
    g.font = 'bold 22px sans-serif'
    g.fillText(b.b, 180, 84)
  })
}

// ---------------------------------------------------------------------------

/** The road deck, barriers, reflectors, lamps and their pools of light,
 *  piers below, gantries with signs. Covers z from z0 down to z1. */
export function Expressway({ z0, z1, bridge }: { z0: number; z1: number; bridge: { z: number; half: number } }) {
  const len = z0 - z1
  const tex = useMemo(() => {
    const road = asphalt()
    road.repeat.set(1, len / 20)
    const wall = concrete()
    wall.repeat.set(len / 8, 1)
    const pier = concrete('#77746f')
    pier.repeat.set(1, 2)
    return { road, wall, pier, pool: poolTexture(), speed: speedSign() }
  }, [len])
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex])
  const signs = useMemo(
    () => [
      { z: -260, tex: signTexture([{ route: '11', ja: '台場線', en: 'Daiba Route' }, { ja: 'レインボーブリッジ', en: 'Rainbow Bridge', arrow: '↑' }]) },
      { z: -1560, tex: signTexture([{ route: 'C1', ja: '都心環状線', en: 'Inner Circular Route', arrow: '↑' }, { ja: '芝浦  汐留', en: 'Shibaura  Shiodome', arrow: '↖' }]) },
      { z: -2320, tex: signTexture([{ ja: '飯倉  六本木', en: 'Iikura  Roppongi', arrow: '↗' }, { ja: '出口 1km', en: 'EXIT 1 km' }]) },
      { z: -2980, tex: signTexture([{ route: '3', ja: '渋谷線', en: 'Shibuya Route', arrow: '↑' }, { ja: '飯倉 出口', en: 'Iikura EXIT', arrow: '↗' }]) },
    ],
    [],
  )
  useEffect(() => () => signs.forEach((s) => s.tex.dispose()), [signs])
  const onBridge = (z: number) => Math.abs(z - bridge.z) < bridge.half * 1.25
  const lamps = useMemo(() => {
    const out: { x: number; z: number; s: number }[] = []
    for (let z = z0 - 10; z > z1; z -= 40) for (const s of [-1, 1]) out.push({ x: s * (ROAD_HALF + 0.1), z: z + (s > 0 ? 20 : 0), s })
    return out
  }, [z0, z1])
  const reflectors = useMemo(() => {
    const out: LightPoint[] = []
    for (let z = z0; z > z1; z -= 12) {
      out.push({ p: [-ROAD_HALF + 0.25, 0.7, z], color: '#ffb02a' })
      out.push({ p: [-0.3, 0.7, z + 6], color: '#ffffff' })
      out.push({ p: [ROAD_HALF - 0.25, 0.7, z], color: '#ffb02a' })
      out.push({ p: [0.3, 0.7, z + 6], color: '#ffffff' })
    }
    return out
  }, [z0, z1])
  const heads = useMemo<LightPoint[]>(() => lamps.map((l) => ({ p: [l.x - l.s * 2.6, 9.1, l.z], color: '#ffb35c' })), [lamps])
  const piers = useMemo(() => {
    const out: number[] = []
    for (let z = z0; z > z1; z -= 36) if (!onBridge(z)) out.push(z)
    return out
  }, [z0, z1])
  return (
    <group>
      {/* Deck and its fascia. */}
      <mesh position={[0, 0, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[ROAD_HALF * 2, len]} />
        <meshStandardMaterial map={tex.road} roughness={0.85} metalness={0.05} />
      </mesh>
      <mesh position={[0, -0.8, (z0 + z1) / 2]}>
        <boxGeometry args={[ROAD_HALF * 2 + 1.2, 1.6, len]} />
        <meshStandardMaterial color="#5c5a56" roughness={0.95} />
      </mesh>
      {/* Concrete barriers: the two outer walls and the median. */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (ROAD_HALF + 0.2), 0.45, (z0 + z1) / 2]}>
            <boxGeometry args={[0.45, 0.9, len]} />
            <meshStandardMaterial map={tex.wall} roughness={0.95} />
          </mesh>
          <mesh position={[s * (ROAD_HALF - 0.05), 0.12, (z0 + z1) / 2]}>
            <boxGeometry args={[0.2, 0.24, len]} />
            <meshStandardMaterial color="#77756f" roughness={0.95} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.42, (z0 + z1) / 2]}>
        <boxGeometry args={[0.55, 0.84, len]} />
        <meshStandardMaterial map={tex.wall} roughness={0.95} />
      </mesh>
      {/* Anti-glare fins on the median. */}
      <Instances limit={Math.ceil(len / 2)}>
        <boxGeometry args={[0.04, 0.5, 0.25]} />
        <meshStandardMaterial color="#2f6a4a" roughness={0.6} />
        {Array.from({ length: Math.floor(len / 2) }, (_, i) => (
          <Instance key={i} position={[0, 1.1, z0 - i * 2]} rotation={[0, 0.5, 0]} />
        ))}
      </Instances>
      <GlowPoints points={reflectors} size={0.35} intensity={1.6} />
      {/* Lamp posts: pole on the barrier, an arm curving out over the road. */}
      <Instances limit={lamps.length}>
        <cylinderGeometry args={[0.09, 0.13, 9, 8]} />
        <meshStandardMaterial color="#6d7076" roughness={0.5} metalness={0.6} />
        {lamps.map((l, i) => (
          <Instance key={i} position={[l.x, 5.4, l.z]} />
        ))}
      </Instances>
      <Instances limit={lamps.length}>
        <boxGeometry args={[2.8, 0.1, 0.1]} />
        <meshStandardMaterial color="#6d7076" roughness={0.5} metalness={0.6} />
        {lamps.map((l, i) => (
          <Instance key={i} position={[l.x - l.s * 1.35, 9.6, l.z]} rotation={[0, 0, l.s * 0.12]} />
        ))}
      </Instances>
      <Instances limit={lamps.length}>
        <boxGeometry args={[0.7, 0.16, 0.32]} />
        <meshStandardMaterial color="#3a3c40" roughness={0.5} />
        {lamps.map((l, i) => (
          <Instance key={i} position={[l.x - l.s * 2.6, 9.3, l.z]} />
        ))}
      </Instances>
      <Instances limit={lamps.length}>
        <planeGeometry args={[0.6, 0.24]} />
        <meshBasicMaterial color={new THREE.Color('#ffc070').multiplyScalar(4)} toneMapped={false} side={THREE.DoubleSide} />
        {lamps.map((l, i) => (
          <Instance key={i} position={[l.x - l.s * 2.6, 9.2, l.z]} rotation={[Math.PI / 2, 0, 0]} />
        ))}
      </Instances>
      <GlowPoints points={heads} size={1.4} intensity={2.2} />
      {/* The pools of light on the road. */}
      <Instances limit={lamps.length}>
        <planeGeometry args={[14, 18]} />
        <meshBasicMaterial map={tex.pool} color={new THREE.Color('#ff9c45').multiplyScalar(0.28)} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        {lamps.map((l, i) => (
          <Instance key={i} position={[l.x - l.s * 4.5, 0.02, l.z]} rotation={[-Math.PI / 2, 0, 0]} />
        ))}
      </Instances>
      {/* Piers down to the street (not over the water). */}
      <Instances limit={piers.length}>
        <boxGeometry args={[2.4, 12, 2.4]} />
        <meshStandardMaterial map={tex.pier} roughness={0.95} />
        {piers.map((z, i) => (
          <Instance key={i} position={[0, -7.6, z]} />
        ))}
      </Instances>
      {/* Gantries with the green signs, lit from below, and speed limits. */}
      {signs.map((s) => (
        <group key={s.z} position={[0, 0, s.z]}>
          {[-ROAD_HALF - 0.4, 0.2].map((x) => (
            <mesh key={x} position={[x, 3.4, 0]}>
              <boxGeometry args={[0.3, 6.8, 0.3]} />
              <meshStandardMaterial color="#7a7e86" metalness={0.6} roughness={0.45} />
            </mesh>
          ))}
          {[6.4, 7.2].map((y) => (
            <mesh key={y} position={[-ROAD_HALF / 2 - 0.1, y, 0]}>
              <boxGeometry args={[ROAD_HALF + 1, 0.16, 0.16]} />
              <meshStandardMaterial color="#7a7e86" metalness={0.6} roughness={0.45} />
            </mesh>
          ))}
          <mesh position={[-ROAD_HALF / 2 - 0.1, 6.0, 0.12]}>
            <planeGeometry args={[6.6, 2.5]} />
            <meshStandardMaterial map={s.tex} roughness={0.5} emissive="#ffffff" emissiveMap={s.tex} emissiveIntensity={0.35} />
          </mesh>
          {[-2.8, -1.2, 0.4, 2].map((dx) => (
            <mesh key={dx} position={[-ROAD_HALF / 2 - 0.1 + dx, 4.65, 0.4]}>
              <boxGeometry args={[0.3, 0.06, 0.2]} />
              <meshBasicMaterial color={new THREE.Color('#fff2d8').multiplyScalar(3)} toneMapped={false} />
            </mesh>
          ))}
          <mesh position={[-ROAD_HALF - 0.2, 2.6, 0.2]}>
            <circleGeometry args={[0.45, 24]} />
            <meshStandardMaterial map={tex.speed} emissive="#ffffff" emissiveMap={tex.speed} emissiveIntensity={0.2} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------

/** Buildings around the road: three window styles, neon signs facing the
 *  road, billboards, water tanks and condenser units on the roofs, red
 *  beacons on the tall ones. `base` is the street level. */
export function CityBlocks({ blocks, base, seed = 1 }: { blocks: Block[]; base: number; seed?: number }) {
  const groups = useMemo(() => {
    const parts: Block[][] = [[], [], []]
    blocks.forEach((b, i) => parts[i % 3].push(b))
    return parts
  }, [blocks])
  const extras = useMemo(() => {
    const r = seeded(seed * 7 + 1)
    const neon: { b: Block; k: number; y: number; dz: number }[] = []
    const boards: { b: Block; k: number }[] = []
    const tanks: [number, number, number][] = []
    const units: [number, number, number][] = []
    for (const b of blocks) {
      const near = Math.abs(b.x) < 70
      if (near && b.h < 60 && r() < 0.55) neon.push({ b, k: Math.floor(r() * NEON.length), y: base + 4 + r() * Math.max(2, b.h - 18), dz: (r() - 0.5) * b.d * 0.6 })
      if (near && b.h > 18 && b.h < 70 && r() < 0.16) boards.push({ b, k: Math.floor(r() * BOARDS.length) })
      if (r() < 0.6) tanks.push([b.x + (r() - 0.5) * b.w * 0.5, base + b.h, b.z + (r() - 0.5) * b.d * 0.5])
      for (let i = 0; i < 3; i++) if (r() < 0.5) units.push([b.x + (r() - 0.5) * b.w * 0.7, base + b.h, b.z + (r() - 0.5) * b.d * 0.7])
    }
    const blink = beacons(blocks.filter((b) => b.h > 55).map((b) => ({ x: b.x, z: b.z, h: base + b.h })), seed)
    return { neon, boards, tanks, units, blink }
  }, [blocks, base, seed])
  const tex = useMemo(() => ({ neon: NEON.map(neonTexture), boards: BOARDS.map(boardTexture) }), [])
  useEffect(() => () => [...tex.neon, ...tex.boards].forEach((t) => t.dispose()), [tex])
  return (
    <group>
      {groups.map((g, i) => (
        <Blocks key={i} blocks={g} seed={seed * 3 + i} base={base} />
      ))}
      {tex.neon.map((t, k) => {
        const mine = extras.neon.filter((n) => n.k === k)
        if (!mine.length) return null
        const chars = [...NEON[k].text].length
        return (
          <Instances key={k} limit={mine.length}>
            <planeGeometry args={[1.6, 1.6 * chars + 0.4]} />
            <meshBasicMaterial map={t} toneMapped={false} color={new THREE.Color(2.2, 2.2, 2.2)} side={THREE.DoubleSide} />
            {mine.map((n, i) => (
              <Instance key={i} position={[n.b.x - Math.sign(n.b.x) * (n.b.w / 2 + 0.6), n.y, n.b.z + n.dz]} rotation={[0, Math.PI / 2, 0]} />
            ))}
          </Instances>
        )
      })}
      {tex.boards.map((t, k) => {
        const mine = extras.boards.filter((n) => n.k === k)
        if (!mine.length) return null
        return (
          <Instances key={k} limit={mine.length}>
            <planeGeometry args={[12, 4.5]} />
            <meshBasicMaterial map={t} toneMapped={false} color={new THREE.Color(1.6, 1.6, 1.6)} side={THREE.DoubleSide} />
            {mine.map((n, i) => (
              <Instance key={i} position={[n.b.x, base + n.b.h + 4, n.b.z + n.b.d / 2]} rotation={[0, Math.sign(n.b.x) * 0.5, 0]} />
            ))}
          </Instances>
        )
      })}
      <Instances limit={Math.max(1, extras.tanks.length)}>
        <cylinderGeometry args={[1.4, 1.4, 2.6, 10]} />
        <meshStandardMaterial color="#5a5e66" roughness={0.7} />
        {extras.tanks.map((p, i) => (
          <Instance key={i} position={[p[0], p[1] + 1.3 + 2, p[2]]} />
        ))}
      </Instances>
      <Instances limit={Math.max(1, extras.tanks.length * 4)}>
        <boxGeometry args={[0.15, 2, 0.15]} />
        <meshStandardMaterial color="#3a3e46" />
        {extras.tanks.flatMap((p, i) => [0, 1, 2, 3].map((k) => <Instance key={i * 4 + k} position={[p[0] + (k % 2 ? 1 : -1), p[1] + 1, p[2] + (k > 1 ? 1 : -1)]} />))}
      </Instances>
      <Instances limit={Math.max(1, extras.units.length)}>
        <boxGeometry args={[1.6, 1.2, 1.0]} />
        <meshStandardMaterial color="#8a8e96" roughness={0.6} />
        {extras.units.map((p, i) => (
          <Instance key={i} position={[p[0], p[1] + 0.6, p[2]]} />
        ))}
      </Instances>
      <GlowPoints points={extras.blink} size={3} intensity={1.8} />
    </group>
  )
}

/** Reflections of the far shore's lights on the bay: long wavering
 *  streaks lying on the water, pointing at the viewer. */
export function BayReflections({ z, half, y, seed = 5 }: { z: number; half: number; y: number; seed?: number }) {
  const tex = useMemo(
    () =>
      canvas(
        32,
        256,
        (g) => {
          const r = seeded(seed)
          for (let i = 0; i < 60; i++) {
            const yy = r() * 256
            const w = 4 + r() * 18
            g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.5 * (1 - yy / 256)})`
            g.fillRect(16 - w / 2, yy, w, 2 + r() * 4)
          }
        },
        false,
      ),
    [seed],
  )
  useEffect(() => () => tex.dispose(), [tex])
  const streaks = useMemo(() => {
    const r = seeded(seed + 3)
    const cols = ['#ffb35c', '#ffd88a', '#ffffff', '#9fd0ff', '#ff6a3a']
    return Array.from({ length: 70 }, () => ({ x: (r() - 0.5) * 1800, z: z - half * 1.4 - r() * 120, len: 120 + r() * 260, c: cols[Math.floor(r() * cols.length)] }))
  }, [z, half, seed])
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    // The water moves: streaks shimmer.
    if (ref.current) ref.current.children.forEach((m, i) => (m.scale.x = 1 + Math.sin(clock.elapsedTime * 2 + i) * 0.25))
  })
  return (
    <group ref={ref}>
      {streaks.map((s, i) => (
        <mesh key={i} position={[s.x, y + 0.2, s.z + s.len / 2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[6, s.len]} />
          <meshBasicMaterial map={tex} color={new THREE.Color(s.c).multiplyScalar(0.9)} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
        </mesh>
      ))}
    </group>
  )
}

/** The Fuji TV building in Odaiba: a lattice block with its silver sphere. */
export function FujiTvLike({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 28, 60, 0]}>
          <boxGeometry args={[22, 120, 30]} />
          <meshStandardMaterial color="#9aa0aa" roughness={0.6} emissive="#3a4a6a" emissiveIntensity={0.4} />
        </mesh>
      ))}
      {[30, 60, 90, 116].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <boxGeometry args={[78, 3, 30]} />
          <meshStandardMaterial color="#b8bec8" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 100, 0]}>
        <sphereGeometry args={[16, 24, 18]} />
        <meshStandardMaterial color="#d8dde6" roughness={0.15} metalness={0.9} emissive="#7a8aff" emissiveIntensity={0.35} />
      </mesh>
    </group>
  )
}

// ---------------------------------------------------------------------------

type CarKind = 'sedan' | 'van' | 'truck' | 'taxi'
const CAR_COLORS = ['#e8e8ea', '#22242a', '#9aa0aa', '#3a3f6a', '#7a1a22', '#f2f0e8']

/** One car, modeled enough to read at night: body, glasshouse, wheels,
 *  head and tail lights that bloom, a roof lamp on taxis. */
export function Car({ kind, color }: { kind: CarKind; color: string }) {
  const L = kind === 'truck' ? 7.5 : kind === 'van' ? 4.7 : 4.6
  const H = kind === 'truck' ? 3.1 : kind === 'van' ? 1.8 : 1.4
  const tail = useMemo(() => new THREE.Color('#ff2a1a').multiplyScalar(3.2), [])
  const head = useMemo(() => new THREE.Color('#fff4dc').multiplyScalar(4), [])
  return (
    <group>
      {kind === 'truck' ? (
        <>
          <mesh position={[0, 1.9, 0.9]}>
            <boxGeometry args={[2.3, 2.8, 5.6]} />
            <meshStandardMaterial color="#d8dadf" roughness={0.6} />
          </mesh>
          <RoundedBox args={[2.2, 2.3, 1.9]} radius={0.15} position={[0, 1.6, -2.7]}>
            <meshStandardMaterial color={color} roughness={0.4} metalness={0.3} />
          </RoundedBox>
        </>
      ) : (
        <>
          <RoundedBox args={[1.75, 0.75, L]} radius={0.2} smoothness={3} position={[0, 0.65, 0]}>
            <meshStandardMaterial color={kind === 'taxi' ? '#ffcf3a' : color} roughness={0.25} metalness={0.5} />
          </RoundedBox>
          <RoundedBox args={[1.55, H - 0.8, kind === 'van' ? L * 0.8 : L * 0.5]} radius={0.15} smoothness={3} position={[0, 0.7 + (H - 0.8) / 2 + 0.2, kind === 'van' ? 0.2 : 0.2]}>
            <meshStandardMaterial color="#0c0e14" roughness={0.1} metalness={0.8} />
          </RoundedBox>
        </>
      )}
      {[-0.8, 0.8].flatMap((x) =>
        [-L * 0.32, L * 0.32].map((z) => (
          <mesh key={x + ':' + z} position={[x, 0.33, z]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.33, 0.33, 0.22, 12]} />
            <meshStandardMaterial color="#111" roughness={0.9} />
          </mesh>
        )),
      )}
      {[-0.62, 0.62].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.75, L / 2 + 0.01]}>
            <planeGeometry args={[0.34, 0.14]} />
            <meshBasicMaterial color={tail} toneMapped={false} />
          </mesh>
          <mesh position={[x, 0.7, -L / 2 - 0.01]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.34, 0.13]} />
            <meshBasicMaterial color={head} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {kind === 'taxi' && (
        <mesh position={[0, H + 0.38, 0.2]}>
          <boxGeometry args={[0.5, 0.18, 0.18]} />
          <meshBasicMaterial color={new THREE.Color('#ffe7a0').multiplyScalar(2)} toneMapped={false} />
        </mesh>
      )}
    </group>
  )
}

/** Other traffic: cars ahead in our lanes, oncoming across the median.
 *  Positions relative to our cab, which `cab` reports. */
export function Traffic({ cab }: { cab: React.RefObject<{ z: number; v: number }> }) {
  const cars = useMemo(() => {
    const r = seeded(27)
    const kinds: CarKind[] = ['sedan', 'sedan', 'van', 'taxi', 'truck', 'sedan', 'taxi']
    return [
      ...[45, 110, 170, 240, 320, 410, 520].map((d, i) => ({ x: LANES[i % 2], d, v: 0, same: true, kind: kinds[i % kinds.length], color: CAR_COLORS[Math.floor(r() * CAR_COLORS.length)] })),
      ...[70, 180, 300, 420, 560, 690, 820, 950].map((d, i) => ({ x: -LANES[i % 2], d, v: i % 2 ? -26 : -29, same: false, kind: kinds[(i + 3) % kinds.length], color: CAR_COLORS[Math.floor(r() * CAR_COLORS.length)] })),
    ]
  }, [])
  const refs = useRef<(THREE.Group | null)[]>([])
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const me = cab.current
    cars.forEach((c, i) => {
      // Traffic ahead keeps pace, varying its gap without ever
      // teleporting out of the windscreen. Oncoming lanes recycle behind us.
      if (!c.same) {
        c.d += (c.v - me.v) * dt
        if (c.d < -40) c.d += 1000
      }
      const gap = c.same ? c.d + 13 * Math.sin(me.z * 0.009 + i) : c.d
      const g = refs.current[i]
      if (g) g.position.set(c.x, 0, me.z - gap)
    })
  })
  return (
    <>
      {cars.map((c, i) => (
        <group key={i} ref={(g) => void (refs.current[i] = g)} rotation={[0, c.same ? 0 : Math.PI, 0]}>
          <Car kind={c.kind} color={c.color} />
        </group>
      ))}
    </>
  )
}
