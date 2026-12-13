import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { COLOR, colorMode, colorPlan, type Box } from './color'

// Inside ColoR. TOKYO NIGHT CAFE: a cutaway of the ground floor with low
// walls so the camera can see in. From the venue photos: the café's
// zebra-print ceiling and antler chandeliers over white leather sofas and
// pale striped plank floor; the club's ceiling a sheet of glowing LED dots
// (it runs through the colors at night), the long bar's glowing white
// counter against backlit bottles, CDJs in a black booth before an LED
// wall, platforms either side, red VIP booths, high tables with pink
// stools. At night lasers sweep the floor. The ceilings face down only,
// so they hide nothing when the camera looks in from above.

const WALL_H = 2.8
const CEIL = 3.3
const GOTHIC = '"Hiragino Kaku Gothic ProN", "Noto Sans JP", "M PLUS 1 Variable", "Yu Gothic", sans-serif'

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat = false) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d')!)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** The café floor: long planks in pale and dark grey, like zebrawood. */
const plankTex = () =>
  canvasTexture(
    256,
    256,
    (c) => {
      for (let i = 0; i < 16; i++) {
        const n = Math.abs(Math.sin(i * 57.3) * 9631.7) % 1
        const v = n < 0.5 ? 200 + n * 60 : 90 + n * 40
        c.fillStyle = `rgb(${v},${v - 4},${v - 10})`
        c.fillRect(0, i * 16, 256, 16)
        c.fillStyle = 'rgba(0,0,0,0.3)'
        c.fillRect(0, i * 16, 256, 1)
        c.fillRect(((i * 113) % 220) + 10, i * 16, 1, 16)
      }
    },
    true,
  )

/** The club floor: black, with a soft sheen. */
const blackTex = () =>
  canvasTexture(
    128,
    128,
    (c) => {
      c.fillStyle = '#26262f'
      c.fillRect(0, 0, 128, 128)
      c.fillStyle = 'rgba(255,255,255,0.07)'
      for (let i = 0; i < 128; i += 32) {
        c.fillRect(0, i, 128, 1)
        c.fillRect(i, 0, 1, 128)
      }
    },
    true,
  )

/** Zebra stripes for the café ceiling and the walls by the bar. */
const zebraTex = () =>
  canvasTexture(
    512,
    512,
    (c) => {
      c.fillStyle = '#f2f0ec'
      c.fillRect(0, 0, 512, 512)
      c.fillStyle = '#151515'
      for (let x = -40; x < 552; x += 46) {
        c.beginPath()
        c.moveTo(x, 0)
        for (let y = 0; y <= 512; y += 32) c.lineTo(x + Math.sin(y / 60 + x) * 18, y)
        for (let y = 512; y >= 0; y -= 32) c.lineTo(x + 16 + Math.sin(y / 50 + x * 1.3) * 14, y)
        c.fill()
      }
    },
    true,
  )

/** The LED ceiling and wall: rows of glowing dots on black. */
const dotsTex = () =>
  canvasTexture(
    128,
    128,
    (c) => {
      c.fillStyle = '#060608'
      c.fillRect(0, 0, 128, 128)
      for (let y = 8; y < 128; y += 16)
        for (let x = 8; x < 128; x += 16) {
          const g = c.createRadialGradient(x, y, 0, x, y, 7)
          g.addColorStop(0, '#ffffff')
          g.addColorStop(0.5, 'rgba(255,255,255,0.8)')
          g.addColorStop(1, 'rgba(255,255,255,0)')
          c.fillStyle = g
          c.fillRect(x - 8, y - 8, 16, 16)
        }
    },
    true,
  )

/** Bottles on backlit glass shelves. */
const bottlesTex = () =>
  canvasTexture(
    512,
    256,
    (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256)
      g.addColorStop(0, '#d8ecff')
      g.addColorStop(1, '#8fb6e8')
      c.fillStyle = g
      c.fillRect(0, 0, 512, 256)
      const cols = ['#3b6e2e', '#8a5a1f', '#d9d2c0', '#1e3f6e', '#6b1d1d', '#e0b04a', '#2a2a2a']
      for (let row = 0; row < 3; row++) {
        c.fillStyle = 'rgba(255,255,255,0.8)'
        c.fillRect(0, 80 + row * 80, 512, 4)
        for (let k = 0; k < 22; k++) {
          const x = 6 + k * 23
          const h = 40 + ((k * 37 + row * 11) % 22)
          c.fillStyle = cols[(k + row * 2) % cols.length]
          c.fillRect(x, 80 + row * 80 - h, 12, h)
          c.fillRect(x + 4, 80 + row * 80 - h - 12, 4, 12)
        }
      }
    },
    true,
  )

/** Coin lockers: grey doors with numbers and keys. */
const lockerTex = () =>
  canvasTexture(256, 192, (c) => {
    c.fillStyle = '#9aa0a8'
    c.fillRect(0, 0, 256, 192)
    c.strokeStyle = '#5d636b'
    c.lineWidth = 2
    c.fillStyle = '#2a2d31'
    c.font = `700 12px ${GOTHIC}`
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 6; k++) {
        c.strokeRect(k * 42 + 2, r * 47 + 2, 40, 44)
        c.fillText(String(r * 6 + k + 1), k * 42 + 6, r * 47 + 16)
        c.fillRect(k * 42 + 30, r * 47 + 20, 5, 8)
      }
  })

/** The cover-charge board over reception, and other hanging signs. */
const signTex = (t: string, en: string) =>
  canvasTexture(512, 192, (c) => {
    c.fillStyle = '#101014'
    c.fillRect(0, 0, 512, 192)
    c.strokeStyle = '#f2c230'
    c.lineWidth = 6
    c.strokeRect(10, 10, 492, 172)
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 ${t.length > 7 ? 46 : 66}px ${GOTHIC}`
    c.fillText(t, 256, 80)
    c.font = `600 30px ${GOTHIC}`
    c.fillStyle = '#f2c230'
    c.fillText(en.toUpperCase(), 256, 150)
  })

const coverTex = () =>
  canvasTexture(512, 384, (c) => {
    c.fillStyle = '#0e0e12'
    c.fillRect(0, 0, 512, 384)
    c.fillStyle = '#f2c230'
    c.textAlign = 'center'
    c.font = `800 40px ${GOTHIC}`
    c.fillText('ENTRANCE 料金', 256, 52)
    c.textAlign = 'left'
    c.fillStyle = '#fff'
    c.font = `700 28px ${GOTHIC}`
    const rows: [string, string][] = [
      ['男性 日〜木', '¥2,500 (1D)'],
      ['男性 金・土', '¥4,000 (2D)'],
      ['女性', '¥1,000 (1D)'],
      ['ロッカー', '¥300'],
    ]
    rows.forEach(([k, v], i) => {
      c.fillText(k, 36, 116 + i * 58)
      c.textAlign = 'right'
      c.fillText(v, 476, 116 + i * 58)
      c.textAlign = 'left'
    })
    c.fillStyle = '#bbb'
    c.font = `600 20px ${GOTHIC}`
    c.fillText('20歳未満入場不可・写真付き身分証必須', 36, 356)
  })

const toiletTex = () =>
  canvasTexture(128, 256, (c) => {
    c.fillStyle = '#1c1c22'
    c.fillRect(0, 0, 128, 256)
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.font = `700 26px ${GOTHIC}`
    c.fillText('TOILET', 64, 60)
    c.font = `700 22px ${GOTHIC}`
    c.fillText('トイレ', 64, 96)
  })

/** One box in the room, local a/b, standing on the floor (or at y0). */
function Bx({ a, b, ha, hb, h, y0 = 0, mat }: { a: number; b: number; ha: number; hb: number; h: number; y0?: number; mat: THREE.Material | THREE.Material[] }) {
  return (
    <mesh position={[a, y0 + h / 2, b]} material={mat} castShadow>
      <boxGeometry args={[ha * 2, h, hb * 2]} />
    </mesh>
  )
}

export function ColorRoom({ it, now }: { it: Interior; now: Date }) {
  const plan = useMemo(() => colorPlan(it.place), [it.place])
  const { room, split, lobby, window: win, door, arch } = plan
  const mode = colorMode(now)
  const tex = useMemo(
    () => ({
      plank: plankTex(),
      black: blackTex(),
      zebra: zebraTex(),
      dots: dotsTex(),
      wallDots: dotsTex(),
      floorDots: dotsTex(),
      bottles: bottlesTex(),
      lockers: lockerTex(),
      cover: coverTex(),
      toilet: toiletTex(),
      signs: plan.signs.map(([k]) => signTex(COLOR.signs[k].t, COLOR.signs[k].en)),
    }),
    [plan],
  )
  useEffect(() => () => [tex.plank, tex.black, tex.zebra, tex.dots, tex.wallDots, tex.floorDots, tex.bottles, tex.lockers, tex.cover, tex.toilet, ...tex.signs].forEach((t) => t.dispose()), [tex])
  const W = room.a1 - room.a0
  const D = room.b1
  const mats = useMemo(() => {
    const cafeW = room.a1 - lobby.a1
    tex.plank.repeat.set(cafeW / 3, split / 3)
    tex.black.repeat.set(W / 2, D / 2)
    tex.zebra.repeat.set(cafeW / 6, split / 6)
    tex.dots.repeat.set(W / 1.2, D / 1.2)
    tex.wallDots.repeat.set(10 / 1.0, 2.6 / 1.0)
    tex.floorDots.repeat.set((plan.dance.a1 - plan.dance.a0) / 1.0, (plan.dance.b1 - plan.dance.b0) / 1.0)
    return {
      plank: new THREE.MeshLambertMaterial({ map: tex.plank }),
      black: new THREE.MeshLambertMaterial({ map: tex.black }),
      zebra: new THREE.MeshLambertMaterial({ map: tex.zebra, side: THREE.BackSide }),
      zebraWall: new THREE.MeshLambertMaterial({ map: tex.zebra }),
      dots: new THREE.MeshBasicMaterial({ map: tex.dots, side: THREE.BackSide, toneMapped: false }),
      wallDots: new THREE.MeshBasicMaterial({ map: tex.wallDots, toneMapped: false }),
      wall: new THREE.MeshLambertMaterial({ color: '#2a2830' }),
      floorGlow: new THREE.MeshBasicMaterial({ map: tex.floorDots, transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false }),
      glass: new THREE.MeshLambertMaterial({ color: '#a8b8c8', transparent: true, opacity: 0.3, side: THREE.DoubleSide }),
      white: new THREE.MeshLambertMaterial({ color: '#f4f2ee' }),
      glowWhite: new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#f0f4ff', emissiveIntensity: 0.9 }),
      leather: new THREE.MeshLambertMaterial({ color: '#ece8e0' }),
      red: new THREE.MeshLambertMaterial({ color: '#a8121e' }),
      pink: new THREE.MeshLambertMaterial({ color: '#ff8fb8' }),
      top: new THREE.MeshLambertMaterial({ color: '#1b1b20' }),
      steel: new THREE.MeshLambertMaterial({ color: '#b9bcbf' }),
      gold: new THREE.MeshLambertMaterial({ color: '#c99a45', emissive: '#7a5520', emissiveIntensity: 0.5 }),
      bulb: new THREE.MeshBasicMaterial({ color: '#ffe0a8' }),
      bottles: new THREE.MeshBasicMaterial({ map: tex.bottles }),
      lockers: new THREE.MeshLambertMaterial({ map: tex.lockers }),
      cover: new THREE.MeshBasicMaterial({ map: tex.cover, side: THREE.DoubleSide }),
      toilet: new THREE.MeshLambertMaterial({ map: tex.toilet }),
      strip: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
      disc: new THREE.MeshLambertMaterial({ color: '#d8d8dc' }),
      laser: new THREE.MeshBasicMaterial({ color: '#33ff88', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
      laser2: new THREE.MeshBasicMaterial({ color: '#ff2a8a', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
      signs: tex.signs.map((map) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })),
    }
  }, [tex, room, lobby, split, W, D, plan])
  useEffect(
    () => () => {
      for (const m of Object.values(mats)) for (const x of Array.isArray(m) ? m : [m]) x.dispose()
    },
    [mats],
  )
  // The outer walls: black; the café window is glass, with the door gap.
  const walls = useMemo(() => {
    const runs: [number, number, number, number, boolean][] = [
      [room.a0, 0, door.a0, 0, false],
      [door.a1, 0, win.a0, 0, false],
      [win.a0, 0, win.a1 + 0.3, 0, true],
      [room.a0, D, room.a1, D, false],
      [room.a0, 0, room.a0, D, false],
      [room.a1, 0, room.a1, D, false],
    ]
    return runs
      .filter(([a0, b0, a1, b1]) => Math.hypot(a1 - a0, b1 - b0) > 0.05)
      .map(([a0, b0, a1, b1, glass]) => ({ a: (a0 + a1) / 2, b: (b0 + b1) / 2, len: Math.hypot(a1 - a0, b1 - b0) + 0.2, ry: -Math.atan2(b1 - b0, a1 - a0), glass }))
  }, [room, door, win, D])
  const djA = (room.a0 + room.a1) / 2 - 2
  // The lights: the LED ceiling runs through the colors at night; lasers
  // sweep from the booth; two colored spots wander the floor.
  const lasers = useRef<THREE.Group>(null)
  const spotA = useRef<THREE.PointLight>(null)
  const spotB = useRef<THREE.PointLight>(null)
  const hue = useMemo(() => new THREE.Color(), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (mode === 'club') {
      hue.setHSL((t * 0.05) % 1, 0.85, 0.6)
      mats.dots.color.copy(hue)
      hue.setHSL((t * 0.05 + 0.5) % 1, 0.9, 0.6)
      mats.wallDots.color.copy(hue)
      // The LED wall's dots scroll like a visual.
      tex.wallDots.offset.set(t * 0.35, Math.sin(t * 0.7) * 0.3)
      const pulse = 0.75 + 0.25 * Math.abs(Math.sin(t * Math.PI * 2.13))
      mats.dots.color.multiplyScalar(pulse)
      // The floor catches the ceiling's color, on the beat.
      mats.floorGlow.color.copy(mats.dots.color)
      mats.floorGlow.opacity = 0.35 + 0.3 * Math.abs(Math.sin(t * Math.PI * 2.13))
    } else {
      mats.dots.color.set(mode === 'cafe' ? '#c8c8c8' : '#303030')
      mats.wallDots.color.set(mode === 'cafe' ? '#606060' : '#202020')
      mats.floorGlow.color.set('#000000')
      mats.floorGlow.opacity = 0
    }
    if (lasers.current) {
      lasers.current.visible = mode === 'club'
      lasers.current.children.forEach((l, i) => {
        l.rotation.y = Math.sin(t * (0.6 + i * 0.17) + i) * 0.9
        l.rotation.x = -1.2 + Math.sin(t * (0.9 + i * 0.11) + i * 2) * 0.25
      })
    }
    if (spotA.current) spotA.current.position.set((plan.dance.a0 + plan.dance.a1) / 2 + Math.sin(t * 0.8) * 6, 2.6, (plan.dance.b0 + plan.dance.b1) / 2 + Math.cos(t * 0.6) * 2.5)
    if (spotB.current) spotB.current.position.set((plan.dance.a0 + plan.dance.a1) / 2 + Math.cos(t * 0.7) * 6, 2.6, (plan.dance.b0 + plan.dance.b1) / 2 + Math.sin(t * 0.9) * 2.5)
  })
  const box = (s: Box, i: number) => {
    switch (s.kind) {
      case 'wall': {
        // The café / club wall wears the zebra print on the club side.
        const long = s.ha > s.hb
        return <Bx key={i} {...s} h={WALL_H} mat={long ? [mats.wall, mats.wall, mats.wall, mats.wall, mats.zebraWall, mats.wall] : mats.wall} />
      }
      case 'lockers':
        return <Bx key={i} {...s} mat={[mats.steel, mats.lockers, mats.steel, mats.steel, mats.steel, mats.steel]} />
      case 'reception':
        return <Bx key={i} {...s} mat={[mats.glowWhite, mats.glowWhite, mats.top, mats.glowWhite, mats.glowWhite, mats.glowWhite]} />
      case 'cafebar':
        return <Bx key={i} {...s} mat={[mats.white, mats.zebraWall, mats.top, mats.white, mats.white, mats.white]} />
      case 'shelves':
        return <Bx key={i} {...s} mat={[mats.wall, mats.bottles, mats.wall, mats.wall, mats.wall, mats.wall]} />
      case 'bar':
        return (
          <group key={i}>
            <Bx {...s} h={s.h - 0.06} mat={mats.glowWhite} />
            <Bx {...s} y0={s.h - 0.06} h={0.06} ha={s.ha + 0.08} mat={mats.top} />
          </group>
        )
      case 'backbar':
        return (
          <group key={i}>
            <Bx {...s} h={0.9} mat={mats.top} />
            <mesh position={[s.a + s.ha + 0.01, 1.7, s.b]} rotation-y={Math.PI / 2} material={mats.bottles}>
              <planeGeometry args={[s.hb * 2, 1.4]} />
            </mesh>
          </group>
        )
      case 'sofa':
        return (
          <group key={i}>
            <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.42} mat={mats.leather} />
            <Bx a={s.a} b={s.b - s.hb + 0.1} ha={s.ha} hb={0.1} h={s.h} mat={mats.leather} />
          </group>
        )
      case 'low':
        return <Bx key={i} {...s} mat={mats.top} />
      case 'high':
        return (
          <group key={i} position={[s.a, 0, s.b]}>
            <mesh position={[0, s.h, 0]} material={mats.top}>
              <cylinderGeometry args={[s.ha + 0.05, s.ha + 0.05, 0.04, 20]} />
            </mesh>
            <mesh position={[0, s.h / 2, 0]} material={mats.steel}>
              <cylinderGeometry args={[0.04, 0.04, s.h, 6]} />
            </mesh>
            {[0, 2.1, 4.2].map((r) => (
              <mesh key={r} position={[Math.cos(r) * 0.62, 0.38, Math.sin(r) * 0.62]} material={mats.pink}>
                <cylinderGeometry args={[0.17, 0.17, 0.76, 12]} />
              </mesh>
            ))}
          </group>
        )
      case 'dj':
        return (
          <group key={i}>
            <Bx {...s} mat={mats.top} />
            <Bx a={s.a} b={s.b - s.hb - 0.01} ha={s.ha} hb={0.01} h={0.05} y0={s.h - 0.25} mat={mats.strip} />
            {[-0.8, 0.8].map((k) => (
              <mesh key={k} position={[s.a + k, s.h + 0.04, s.b]} material={mats.disc}>
                <cylinderGeometry args={[0.18, 0.18, 0.04, 20]} />
              </mesh>
            ))}
            <Bx a={s.a} b={s.b} ha={0.22} hb={0.2} h={0.08} y0={s.h} mat={mats.steel} />
          </group>
        )
      case 'platform':
        return (
          <group key={i}>
            <Bx {...s} mat={mats.top} />
            <Bx a={s.a} b={s.b - s.hb - 0.01} ha={s.ha} hb={0.01} h={0.04} y0={s.h - 0.06} mat={mats.strip} />
          </group>
        )
      case 'booth':
        return (
          <group key={i}>
            <Bx {...s} h={0.42} mat={mats.red} />
            <Bx a={s.a + s.ha - 0.1} b={s.b} ha={0.1} hb={s.hb} h={s.h + 0.2} mat={mats.red} />
          </group>
        )
      case 'vipTable':
        return (
          <group key={i}>
            <Bx {...s} mat={mats.top} />
            {/* A bottle in an ice bucket. */}
            <mesh position={[s.a, s.h + 0.12, s.b]} material={mats.steel}>
              <cylinderGeometry args={[0.1, 0.08, 0.22, 12]} />
            </mesh>
            <mesh position={[s.a, s.h + 0.3, s.b]} material={mats.gold}>
              <cylinderGeometry args={[0.03, 0.04, 0.3, 8]} />
            </mesh>
          </group>
        )
      default:
        return null
    }
  }
  return (
    <group>
      {/* Floors: planks in the café, black in the club. */}
      <mesh rotation-x={-Math.PI / 2} position={[(room.a0 + room.a1) / 2, 0.005, D / 2]} material={mats.black} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[(plan.dance.a0 + plan.dance.a1) / 2, 0.015, (plan.dance.b0 + plan.dance.b1) / 2]} material={mats.floorGlow}>
        <planeGeometry args={[plan.dance.a1 - plan.dance.a0, plan.dance.b1 - plan.dance.b0]} />
      </mesh>
      {/* LED strips along the tops of the club's walls. */}
      {walls
        .filter((w) => !w.glass)
        .map((w, i) => (
          <mesh key={`strip${i}`} position={[w.a, WALL_H + 0.02, w.b]} rotation-y={w.ry} material={mats.strip}>
            <boxGeometry args={[w.len, 0.04, 0.22]} />
          </mesh>
        ))}
      <mesh rotation-x={-Math.PI / 2} position={[(lobby.a1 + room.a1) / 2, 0.012, split / 2]} material={mats.plank} receiveShadow>
        <planeGeometry args={[room.a1 - lobby.a1, split]} />
      </mesh>
      {walls.map((w, i) => (
        <mesh key={i} position={[w.a, (w.glass ? WALL_H + 0.4 : WALL_H) / 2, w.b]} rotation-y={w.ry} material={w.glass ? mats.glass : mats.wall}>
          <boxGeometry args={[w.len, w.glass ? WALL_H + 0.4 : WALL_H, w.glass ? 0.06 : 0.2]} />
        </mesh>
      ))}
      {plan.boxes.map(box)}
      {/* Café ceiling: zebra print, seen only from below. */}
      <mesh rotation-x={-Math.PI / 2} position={[(lobby.a1 + room.a1) / 2, CEIL - 0.3, split / 2]} material={mats.zebra}>
        <planeGeometry args={[room.a1 - lobby.a1, split]} />
      </mesh>
      {/* Antler chandeliers over the sofas. */}
      {plan.boxes
        .filter((s) => s.kind === 'low')
        .map((s, i) => (
          <group key={i} position={[s.a, 2.45, s.b - 0.4]}>
            <mesh material={mats.gold}>
              <sphereGeometry args={[0.12, 10, 8]} />
            </mesh>
            <mesh position={[0, 0.4, 0]} material={mats.top}>
              <cylinderGeometry args={[0.01, 0.01, 0.8, 4]} />
            </mesh>
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <mesh key={k} position={[Math.cos(k) * 0.28, 0.08, Math.sin(k) * 0.28]} rotation={[Math.sin(k) * 0.8, 0, Math.cos(k) * 0.8]} material={mats.gold}>
                <cylinderGeometry args={[0.015, 0.025, 0.42, 5]} />
              </mesh>
            ))}
            {[0, 2, 4].map((k) => (
              <mesh key={`b${k}`} position={[Math.cos(k) * 0.36, 0.2, Math.sin(k) * 0.36]} material={mats.bulb}>
                <sphereGeometry args={[0.04, 6, 5]} />
              </mesh>
            ))}
          </group>
        ))}
      {/* The club's LED sail ceiling over the lobby, bar and floor. */}
      <mesh rotation-x={-Math.PI / 2} position={[(room.a0 + room.a1) / 2, CEIL, (split + D) / 2]} material={mats.dots}>
        <planeGeometry args={[W, D - split]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[(room.a0 + lobby.a1) / 2, CEIL, split / 2]} material={mats.dots}>
        <planeGeometry args={[lobby.a1 - room.a0, split]} />
      </mesh>
      {/* The LED wall behind the DJ. */}
      <mesh position={[djA, 1.75, D - 0.12]} rotation-y={Math.PI} material={mats.wallDots}>
        <planeGeometry args={[10, 2.6]} />
      </mesh>
      {/* Toilet door at the back corner. */}
      <mesh position={[room.a0 + 3.4, 1.05, D - 0.12]} rotation-y={Math.PI} material={mats.toilet}>
        <planeGeometry args={[0.9, 2.1]} />
      </mesh>
      {/* The cover board over reception, tilted to read from above. */}
      <mesh position={[lobby.a0 + 1.0, WALL_H + 0.45, lobby.b - 0.1]} rotation={[0.75, Math.PI, 0]} material={mats.cover}>
        <planeGeometry args={[1.6, 1.2]} />
      </mesh>
      {/* The arch into the club: white stripes curving over the opening. */}
      {[0, 1, 2].map((k) => (
        <mesh key={k} position={[(arch.a0 + arch.a1) / 2, 1.15, split + (k - 1) * 0.25]} material={mats.white}>
          <torusGeometry args={[(arch.a1 - arch.a0) / 2 + 0.05, 0.04, 6, 24, Math.PI]} />
        </mesh>
      ))}
      {plan.signs.map(([key, a, b], i) =>
        b < 0 || key === 'cover' ? null : (
          <mesh key={i} position={[a, WALL_H + 0.3, b]} rotation={[1.05, Math.PI, 0]} material={mats.signs[i]}>
            <planeGeometry args={[1.5, 0.56]} />
          </mesh>
        ),
      )}
      {/* Lasers from the booth. */}
      <group ref={lasers} position={[djA, 2.9, D - 1.0]}>
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <mesh key={k} material={k % 2 ? mats.laser2 : mats.laser}>
            <cylinderGeometry args={[0.012, 0.012, 22, 4, 1, true]} />
          </mesh>
        ))}
      </group>
      {mode === 'club' ? (
        <>
          <pointLight ref={spotA} intensity={22} distance={12} decay={1.2} color="#ff3aa0" />
          <pointLight ref={spotB} intensity={22} distance={12} decay={1.2} color="#3a8bff" />
          <pointLight position={[room.a0 + 2, 2.6, D / 2]} intensity={10} distance={14} decay={1.2} color="#cfe4ff" />
          <pointLight position={[room.a1 - 2, 2.6, (split + D) / 2]} intensity={8} distance={12} decay={1.2} color="#ff5a6a" />
          <pointLight position={[(lobby.a1 + room.a1) / 2, 2.8, split / 2]} intensity={6} distance={14} decay={1.3} color="#ffb070" />
          <pointLight position={[0, 2.6, 2.4]} intensity={6} distance={8} decay={1.3} color="#f0f0ff" />
          <ambientLight intensity={0.45} />
        </>
      ) : (
        <>
          <pointLight position={[(lobby.a1 + room.a1) / 2, 2.8, split / 2]} intensity={mode === 'cafe' ? 12 : 3} distance={22} decay={1.2} color="#ffe2b8" />
          <pointLight position={[(room.a0 + room.a1) / 2, 2.8, (split + D) / 2]} intensity={mode === 'cafe' ? 8 : 2} distance={26} decay={1.2} color="#f2f2ff" />
          <ambientLight intensity={mode === 'cafe' ? 0.35 : 0.15} />
        </>
      )}
    </group>
  )
}
