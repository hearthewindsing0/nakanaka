import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { drawLogo } from '../landmarks/HardRock'
import type { Focus } from '../World'
import { HARDROCK, UP, hardrockPlan, type Floor, type WallThing } from './hardrock'

// Inside Hard Rock Cafe Roppongi, as a cutaway with low walls so the camera
// can see in. The ground floor: wood planks, black damask walls, the long
// red tufted banquette under lit memorabilia cases, red velvet curtains at
// the windows, the bar with its glossy red back bar, lit bottle niches,
// brass taps and a rack of hanging glasses, and the Rock Shop by the door.
// Upstairs: black and white striped floor, orange-brown damask, tan leather
// banquettes, black crystal chandeliers, a second bar with brass gooseneck
// taps, and the little stage. Only the floor you're on is drawn.

const WALL_H = 2.9
const SANS = '"Arial Black", "Helvetica Neue", Impact, sans-serif'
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

/** 0 .. n-1. */
const range = (n: number) => Array.from({ length: n }, (_, k) => k)

const noise = (i: number) => Math.abs(Math.sin(i * 91.7 + 13.1) * 43758.5) % 1

/** Damask wallpaper: a repeating flourish in a slightly glossier tone. */
function damaskTex(base: string, ink: string) {
  return canvasTexture(
    128,
    128,
    (c) => {
      c.fillStyle = base
      c.fillRect(0, 0, 128, 128)
      c.strokeStyle = ink
      c.fillStyle = ink
      c.lineWidth = 3
      for (const [ox, oy] of [
        [64, 64],
        [0, 0],
        [128, 0],
        [0, 128],
        [128, 128],
      ]) {
        c.save()
        c.translate(ox, oy)
        // A diamond of curls round a leaf.
        c.beginPath()
        c.ellipse(0, 0, 9, 20, 0, 0, Math.PI * 2)
        c.fill()
        for (const s of [-1, 1]) {
          c.beginPath()
          c.arc(s * 16, -12, 10, Math.PI * 0.2, Math.PI * 1.4)
          c.stroke()
          c.beginPath()
          c.arc(s * 16, 12, 10, -Math.PI * 1.4, -Math.PI * 0.2)
          c.stroke()
          c.beginPath()
          c.arc(s * 26, 0, 4, 0, Math.PI * 2)
          c.fill()
        }
        c.restore()
      }
    },
    true,
  )
}

/** Mid-brown wood planks, long and narrow. */
function plankTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      for (let i = 0; i < 8; i++) {
        const n = noise(i)
        c.fillStyle = `rgb(${128 + n * 30},${86 + n * 20},${52 + n * 14})`
        c.fillRect(0, i * 32, 256, 32)
        c.fillStyle = 'rgba(40,22,10,0.45)'
        c.fillRect(0, i * 32, 256, 2)
        c.fillRect(((i * 97) % 200) + 20, i * 32, 2, 32)
        c.fillStyle = 'rgba(255,230,190,0.08)'
        c.fillRect(0, i * 32 + 6, 256, 6)
      }
    },
    true,
  )
}

/** Black and white stripes, as on the floor upstairs. */
function stripeTex() {
  return canvasTexture(
    128,
    128,
    (c) => {
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i % 2 ? '#1c1c1e' : '#e8e6e0'
        c.fillRect(0, i * 32, 128, 32)
      }
    },
    true,
  )
}

/** Tufted leather (red downstairs, tan upstairs). */
function leatherTex(base: string) {
  return canvasTexture(
    128,
    128,
    (c) => {
      c.fillStyle = base
      c.fillRect(0, 0, 128, 128)
      for (let y = 8; y < 128; y += 32)
        for (let x = (y / 32) % 2 ? 24 : 8; x < 128; x += 32) {
          c.fillStyle = 'rgba(30,5,3,0.5)'
          c.beginPath()
          c.arc(x, y, 3, 0, Math.PI * 2)
          c.fill()
          c.fillStyle = 'rgba(255,200,170,0.14)'
          c.fillRect(x - 12, y - 10, 10, 8)
        }
    },
    true,
  )
}

/** Velvet curtain folds. */
function curtainTex(base: string) {
  return canvasTexture(128, 256, (c) => {
    c.fillStyle = base
    c.fillRect(0, 0, 128, 256)
    for (let x = 0; x < 128; x += 16) {
      const g = c.createLinearGradient(x, 0, x + 16, 0)
      g.addColorStop(0, 'rgba(0,0,0,0.35)')
      g.addColorStop(0.5, 'rgba(255,255,255,0.12)')
      g.addColorStop(1, 'rgba(0,0,0,0.35)')
      c.fillStyle = g
      c.fillRect(x, 0, 16, 256)
    }
  })
}

/** The memorabilia, one picture per case: generic rock-star things on
 *  cream backing under a spotlight, with a small brass plaque. */
function caseTex(pic: number) {
  return canvasTexture(256, 220, (c) => {
    const g = c.createRadialGradient(128, 70, 10, 128, 110, 170)
    g.addColorStop(0, '#fff6dc')
    g.addColorStop(1, '#c9b48a')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 220)
    c.save()
    c.translate(128, 105)
    switch (pic % 7) {
      case 0: {
        // A white electric guitar, on its side.
        c.rotate(-0.5)
        c.fillStyle = '#f4f1ea'
        c.beginPath()
        c.ellipse(-30, 0, 36, 28, 0, 0, Math.PI * 2)
        c.fill()
        c.strokeStyle = '#333'
        c.lineWidth = 2
        c.stroke()
        c.fillStyle = '#6b4325'
        c.fillRect(0, -6, 95, 12)
        c.fillStyle = '#222'
        c.fillRect(92, -9, 20, 18)
        c.fillRect(-42, -10, 24, 20)
        break
      }
      case 1: {
        // A black leather jacket.
        c.fillStyle = '#1b1b1d'
        c.beginPath()
        c.moveTo(-40, -55)
        c.lineTo(40, -55)
        c.lineTo(70, 40)
        c.lineTo(48, 45)
        c.lineTo(40, 70)
        c.lineTo(-40, 70)
        c.lineTo(-48, 45)
        c.lineTo(-70, 40)
        c.closePath()
        c.fill()
        c.strokeStyle = '#9a9a9a'
        c.lineWidth = 2
        c.beginPath()
        c.moveTo(0, -55)
        c.lineTo(-10, 70)
        c.stroke()
        break
      }
      case 2: {
        // A gold record in a frame.
        c.fillStyle = '#e9e4d6'
        c.fillRect(-75, -70, 150, 140)
        c.fillStyle = '#d7b24a'
        c.beginPath()
        c.arc(0, -8, 52, 0, Math.PI * 2)
        c.fill()
        c.strokeStyle = 'rgba(120,90,20,0.6)'
        for (let r = 18; r < 52; r += 5) {
          c.beginPath()
          c.arc(0, -8, r, 0, Math.PI * 2)
          c.stroke()
        }
        c.fillStyle = '#b3121b'
        c.beginPath()
        c.arc(0, -8, 14, 0, Math.PI * 2)
        c.fill()
        c.fillStyle = '#333'
        c.fillRect(-40, 52, 80, 10)
        break
      }
      case 3: {
        // A sequined stage outfit.
        c.fillStyle = '#c7c9d6'
        c.beginPath()
        c.moveTo(-30, -60)
        c.lineTo(30, -60)
        c.lineTo(22, 0)
        c.lineTo(55, 75)
        c.lineTo(-55, 75)
        c.lineTo(-22, 0)
        c.closePath()
        c.fill()
        for (let i = 0; i < 60; i++) {
          c.fillStyle = i % 3 ? 'rgba(255,255,255,0.8)' : 'rgba(120,140,255,0.7)'
          c.fillRect(-40 + noise(i) * 80, -55 + noise(i + 9) * 125, 3, 3)
        }
        break
      }
      case 4: {
        // A black and white concert photo.
        c.fillStyle = '#ddd'
        c.fillRect(-85, -65, 170, 125)
        c.fillStyle = '#222'
        c.fillRect(-80, -60, 160, 115)
        c.fillStyle = '#eee'
        c.beginPath()
        c.arc(-10, -20, 12, 0, Math.PI * 2)
        c.fill()
        c.fillRect(-20, -8, 22, 45)
        c.fillStyle = '#999'
        c.fillRect(-60, 30, 120, 25)
        break
      }
      case 5: {
        // A signed white T-shirt.
        c.fillStyle = '#f7f7f4'
        c.beginPath()
        c.moveTo(-28, -60)
        c.lineTo(28, -60)
        c.lineTo(70, -35)
        c.lineTo(55, -10)
        c.lineTo(40, -18)
        c.lineTo(40, 70)
        c.lineTo(-40, 70)
        c.lineTo(-40, -18)
        c.lineTo(-55, -10)
        c.lineTo(-70, -35)
        c.closePath()
        c.fill()
        c.strokeStyle = '#1f3fa6'
        c.lineWidth = 3
        c.beginPath()
        for (let x = -30; x < 30; x += 4) c.lineTo(x, 10 + Math.sin(x * 0.4) * 8)
        c.stroke()
        break
      }
      default: {
        // Platform boots.
        c.fillStyle = '#7b1d6f'
        for (const s of [-1, 1]) {
          c.fillRect(s * 34 - 18, -55, 36, 90)
          c.fillRect(s * 34 - 18, 30, 52 * (s > 0 ? 1 : 1), 22)
          c.fillStyle = '#e8c33a'
          c.fillRect(s * 34 - 18, 52, 54, 14)
          c.fillStyle = '#7b1d6f'
        }
      }
    }
    c.restore()
    c.fillStyle = '#b08d3c'
    c.fillRect(98, 196, 60, 14)
  })
}

/** A TV: a lit music video, a singer in the spotlight. */
function tvTex(k: number) {
  return canvasTexture(160, 96, (c) => {
    const g = c.createLinearGradient(0, 0, 160, 96)
    g.addColorStop(0, k % 2 ? '#3b1d6e' : '#7a1020')
    g.addColorStop(1, k % 2 ? '#e2427a' : '#f0a020')
    c.fillStyle = g
    c.fillRect(0, 0, 160, 96)
    c.fillStyle = 'rgba(0,0,0,0.75)'
    c.beginPath()
    c.arc(80, 38, 12, 0, Math.PI * 2)
    c.fill()
    c.fillRect(66, 50, 28, 46)
    c.fillStyle = '#fff'
    c.font = `800 10px ${SANS}`
    c.fillText('Hard Rock', 112, 88)
  })
}

/** The round logo on a wall: red neon on black. */
function logoTex() {
  return canvasTexture(384, 160, (c) => {
    c.clearRect(0, 0, 384, 160)
    c.save()
    c.scale(1.5, 1)
    drawLogo(c, 128, 80, 250, '#ff3a3a', '#1a1214', 'TOKYO')
    c.restore()
  })
}

/** ROCK SHOP letters over the shop. */
function shopSignTex() {
  return canvasTexture(512, 96, (c) => {
    c.clearRect(0, 0, 512, 96)
    c.fillStyle = '#d6a96a'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `900 70px ${SANS}`
    c.shadowColor = '#ff8a4a'
    c.shadowBlur = 10
    c.fillText('ROCK SHOP', 256, 52)
  })
}

/** Walls of T-shirts: rows of folded and hanging tees. */
function teesTex() {
  return canvasTexture(256, 256, (c) => {
    c.fillStyle = '#2a2a2e'
    c.fillRect(0, 0, 256, 256)
    const cols = ['#111', '#f2f2ee', '#b3121b', '#1e3c7a', '#555', '#e6c34a']
    for (let row = 0; row < 4; row++)
      for (let k = 0; k < 6; k++) {
        const x = 8 + k * 41
        const y = 10 + row * 62
        c.fillStyle = cols[(row * 7 + k) % cols.length]
        c.fillRect(x, y + 8, 34, 44)
        c.fillRect(x - 5, y + 8, 44, 12)
        c.fillStyle = '#d2101e'
        c.beginPath()
        c.arc(x + 17, y + 30, 7, 0, Math.PI * 2)
        c.fill()
      }
  })
}

/** The guitar-shaped pin display: hundreds of little pins. */
function pinsTex() {
  return canvasTexture(128, 256, (c) => {
    c.fillStyle = '#18181b'
    c.fillRect(0, 0, 128, 256)
    c.fillStyle = '#3a2a1e'
    c.beginPath()
    c.ellipse(64, 180, 52, 60, 0, 0, Math.PI * 2)
    c.fill()
    c.fillRect(54, 10, 20, 130)
    for (let i = 0; i < 160; i++) {
      const x = 16 + noise(i) * 96
      const y = 14 + noise(i + 3) * 230
      const inBody = Math.hypot((x - 64) / 52, (y - 180) / 60) < 1 || (x > 54 && x < 74 && y < 140)
      if (!inBody) continue
      c.fillStyle = ['#d2101e', '#e6c34a', '#ffffff', '#3a7bd5', '#2fbf71'][i % 5]
      c.fillRect(x, y, 4, 4)
    }
  })
}

/** A small plaque for the info signs: white on black, red rule. */
function plaqueTex(t: string, en: string) {
  return canvasTexture(512, 160, (c) => {
    c.fillStyle = '#121214'
    c.fillRect(0, 0, 512, 160)
    c.strokeStyle = '#d2101e'
    c.lineWidth = 6
    c.strokeRect(8, 8, 496, 144)
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 ${t.length > 9 ? 34 : 54}px ${GOTHIC}`
    c.fillText(t, 256, 64, 480)
    c.fillStyle = '#ffb4b4'
    c.font = `700 26px ${GOTHIC}`
    c.fillText(en.toUpperCase(), 256, 124, 480)
  })
}

/** The restroom doors: men's and women's figures. */
function wcTex() {
  return canvasTexture(256, 256, (c) => {
    c.fillStyle = '#1a1a1c'
    c.fillRect(0, 0, 256, 256)
    for (const [x, col, skirt] of [
      [8, '#3a6fd8', false],
      [136, '#d8434f', true],
    ] as const) {
      c.fillStyle = '#2c2c30'
      c.fillRect(x, 8, 112, 240)
      c.fillStyle = col
      c.beginPath()
      c.arc(x + 56, 70, 12, 0, Math.PI * 2)
      c.fill()
      if (skirt) {
        c.beginPath()
        c.moveTo(x + 56, 88)
        c.lineTo(x + 76, 140)
        c.lineTo(x + 36, 140)
        c.closePath()
        c.fill()
      } else c.fillRect(x + 44, 88, 24, 52)
    }
  })
}

type Mats = ReturnType<typeof useMats>

function useMats(plan: ReturnType<typeof hardrockPlan>) {
  const { room } = plan
  const tex = useMemo(
    () => ({
      planks: plankTex(),
      stripes: stripeTex(),
      damaskDown: damaskTex('#151517', '#2a2a2f'),
      damaskShop: damaskTex('#3a3a3e', '#56565c'),
      damaskUp: damaskTex('#6e3a1c', '#9b5a2a'),
      red: leatherTex('#8d1c1e'),
      tan: leatherTex('#b07a48'),
      velvet: curtainTex('#8e101c'),
      grey: curtainTex('#4a4a50'),
      cases: Array.from({ length: 7 }, (_, k) => caseTex(k)),
      tvs: [tvTex(0), tvTex(1)],
      logo: logoTex(),
      shop: shopSignTex(),
      tees: teesTex(),
      pins: pinsTex(),
      wc: wcTex(),
    }),
    [],
  )
  const signs = useMemo(
    () => ({
      ground: plan.ground.signs.map(([k]) => plaqueTex(HARDROCK.signs[k].t, HARDROCK.signs[k].en)),
      upper: plan.upper.signs.map(([k]) => plaqueTex(HARDROCK.signs[k].t, HARDROCK.signs[k].en)),
    }),
    [plan],
  )
  useEffect(() => () => [...Object.values(tex).flat(), ...signs.ground, ...signs.upper].forEach((t) => (t as THREE.Texture).dispose()), [tex, signs])
  const mats = useMemo(() => {
    const W = room.a1 - room.a0
    const D = room.b1 - room.b0
    const planks = tex.planks.clone()
    planks.repeat.set(W / 2.2, D / 2.2)
    planks.needsUpdate = true
    const stripes = tex.stripes.clone()
    stripes.repeat.set(1, D / 2.4)
    stripes.needsUpdate = true
    const lit = (map: THREE.Texture, k = 0.35) => new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: k })
    return {
      planks: new THREE.MeshLambertMaterial({ map: planks }),
      stripes: new THREE.MeshLambertMaterial({ map: stripes }),
      glass: new THREE.MeshLambertMaterial({ color: '#9fb0b8', transparent: true, opacity: 0.25, side: THREE.DoubleSide }),
      red: new THREE.MeshLambertMaterial({ map: tex.red }),
      tan: new THREE.MeshLambertMaterial({ map: tex.tan }),
      velvet: new THREE.MeshLambertMaterial({ map: tex.velvet, side: THREE.DoubleSide }),
      grey: new THREE.MeshLambertMaterial({ map: tex.grey, side: THREE.DoubleSide }),
      cases: tex.cases.map((m) => lit(m, 0.5)),
      tvs: tex.tvs.map((m) => new THREE.MeshBasicMaterial({ map: m, toneMapped: false })),
      logo: new THREE.MeshBasicMaterial({ map: tex.logo, transparent: true, toneMapped: false }),
      shop: new THREE.MeshBasicMaterial({ map: tex.shop, transparent: true, toneMapped: false }),
      tees: lit(tex.tees, 0.2),
      pins: lit(tex.pins, 0.3),
      wc: new THREE.MeshLambertMaterial({ map: tex.wc }),
      darkWood: new THREE.MeshLambertMaterial({ color: '#2e1d14' }),
      wood: new THREE.MeshLambertMaterial({ color: '#5a3a24' }),
      frame: new THREE.MeshLambertMaterial({ color: '#2a2622' }),
      gilt: new THREE.MeshLambertMaterial({ color: '#8c7442' }),
      black: new THREE.MeshLambertMaterial({ color: '#111113' }),
      chair: new THREE.MeshLambertMaterial({ color: '#2b211c' }),
      glossRed: new THREE.MeshPhongMaterial({ color: '#a5121a', shininess: 80, specular: '#ffb0b0' }),
      niche: new THREE.MeshBasicMaterial({ color: '#ffe6b0', toneMapped: false }),
      granite: new THREE.MeshLambertMaterial({ color: '#17171a' }),
      brass: new THREE.MeshPhongMaterial({ color: '#c9a240', shininess: 90, specular: '#fff2c0' }),
      steel: new THREE.MeshLambertMaterial({ color: '#b9bec3' }),
      bottles: [new THREE.MeshLambertMaterial({ color: '#2b4a2a' }), new THREE.MeshLambertMaterial({ color: '#7a4a1a' }), new THREE.MeshLambertMaterial({ color: '#c8d4dc', transparent: true, opacity: 0.7 })],
      beer: new THREE.MeshLambertMaterial({ color: '#d8892c', emissive: '#6a3a0c', emissiveIntensity: 0.3 }),
      plate: new THREE.MeshLambertMaterial({ color: '#f2f0ea' }),
      burger: new THREE.MeshLambertMaterial({ color: '#a8642c' }),
      crystal: new THREE.MeshPhongMaterial({ color: '#0d0d10', shininess: 100, specular: '#ffffff' }),
      bulb: new THREE.MeshBasicMaterial({ color: '#ffd89a', toneMapped: false }),
      stage: new THREE.MeshLambertMaterial({ color: '#1d1d20' }),
      amp: new THREE.MeshLambertMaterial({ color: '#202022' }),
      grille: new THREE.MeshLambertMaterial({ color: '#4a4136' }),
      cymbal: new THREE.MeshPhongMaterial({ color: '#c9a240', shininess: 70 }),
      drum: new THREE.MeshLambertMaterial({ color: '#8e101c' }),
      step: new THREE.MeshLambertMaterial({ color: '#3a2618' }),
      signs: {
        ground: signs.ground.map((map) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })),
        upper: signs.upper.map((map) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })),
      },
      damask: { down: tex.damaskDown, shop: tex.damaskShop, up: tex.damaskUp },
    }
  }, [tex, signs, room])
  useEffect(
    () => () => {
      const all: THREE.Material[] = []
      for (const [k, m] of Object.entries(mats)) {
        if (k === 'damask') continue
        if (k === 'signs') all.push(...(m as { ground: THREE.Material[]; upper: THREE.Material[] }).ground, ...(m as { ground: THREE.Material[]; upper: THREE.Material[] }).upper)
        else if (Array.isArray(m)) all.push(...m)
        else all.push(m as THREE.Material)
      }
      all.forEach((m) => m.dispose())
      ;(mats.planks.map as THREE.Texture).dispose()
      ;(mats.stripes.map as THREE.Texture).dispose()
    },
    [mats],
  )
  return mats
}

/** A wall of damask, its pattern repeated to the wall's size. */
function Wall({ a, b, len, ry, tex, h = WALL_H, y = 0 }: { a: number; b: number; len: number; ry: number; tex: THREE.Texture; h?: number; y?: number }) {
  const map = useMemo(() => {
    const m = tex.clone()
    m.repeat.set(len / 0.7, h / 0.7)
    m.needsUpdate = true
    return m
  }, [tex, len, h])
  useEffect(() => () => map.dispose(), [map])
  return (
    <mesh position={[a, y + h / 2, b]} rotation-y={ry}>
      <boxGeometry args={[len, h, 0.18]} />
      <meshLambertMaterial map={map} />
    </mesh>
  )
}

/** Things on the walls. */
function WallThings({ things, mats, up }: { things: WallThing[]; mats: Mats; up: boolean }) {
  return (
    <>
      {things.map((t, i) => {
        const ry = Math.atan2(t.n[0], t.n[1])
        const off: [number, number] = [t.n[0] * 0.04, t.n[1] * 0.04]
        const pos: [number, number, number] = [t.a + off[0], t.y, t.b + off[1]]
        switch (t.kind) {
          case 'case':
            return (
              <group key={i} position={pos} rotation-y={ry}>
                <mesh position={[0, 0, -0.03]} material={up ? mats.gilt : mats.frame}>
                  <boxGeometry args={[t.w + 0.22, t.h + 0.22, 0.08]} />
                </mesh>
                <mesh position={[0, 0, 0.02]} material={mats.cases[(t.pic ?? i) % mats.cases.length]}>
                  <planeGeometry args={[t.w, t.h]} />
                </mesh>
              </group>
            )
          case 'tv':
            return (
              <group key={i} position={pos} rotation-y={ry}>
                <mesh position={[0, 0, -0.03]} material={mats.black}>
                  <boxGeometry args={[t.w + 0.06, t.h + 0.06, 0.06]} />
                </mesh>
                <mesh position={[0, 0, 0.005]} material={mats.tvs[i % 2]}>
                  <planeGeometry args={[t.w, t.h]} />
                </mesh>
              </group>
            )
          case 'curtain':
            return (
              <group key={i} position={[pos[0], t.h / 2, pos[2]]} rotation-y={ry}>
                <mesh position={[0, 0, 0.06]} material={up ? mats.grey : mats.velvet}>
                  <boxGeometry args={[t.w, t.h, 0.1]} />
                </mesh>
              </group>
            )
          case 'logo':
            return (
              <mesh key={i} position={pos} rotation-y={ry} material={mats.logo}>
                <planeGeometry args={[t.w, t.h]} />
              </mesh>
            )
          case 'shopsign':
            return (
              <mesh key={i} position={pos} rotation-y={ry} material={mats.shop}>
                <planeGeometry args={[t.w, t.h]} />
              </mesh>
            )
          default:
            return null
        }
      })}
    </>
  )
}

/** Furniture and counters. */
function Boxes({ floor, mats, up, side }: { floor: Floor; mats: Mats; up: boolean; side: number }) {
  return (
    <>
      {floor.boxes.map((s, i) => {
        const at: [number, number, number] = [s.a, 0, s.b]
        switch (s.kind) {
          case 'table':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h, 0]} material={mats.darkWood} castShadow>
                  <boxGeometry args={[s.ha * 2, 0.05, s.hb * 2]} />
                </mesh>
                <mesh position={[0, s.h / 2, 0]} material={mats.black}>
                  <cylinderGeometry args={[0.05, 0.05, s.h, 6]} />
                </mesh>
                <mesh position={[0, 0.02, 0]} material={mats.black}>
                  <boxGeometry args={[0.5, 0.04, 0.5]} />
                </mesh>
                {/* A menu stand, and now and then a plate with a burger. */}
                <mesh position={[0, s.h + 0.1, 0]} material={mats.black}>
                  <boxGeometry args={[0.1, 0.16, 0.03]} />
                </mesh>
                {i % 3 === 0 && (
                  <group position={[s.ha * 0.45, s.h + 0.03, 0.1]}>
                    <mesh material={mats.plate}>
                      <cylinderGeometry args={[0.13, 0.13, 0.02, 14]} />
                    </mesh>
                    <mesh position={[0, 0.05, 0]} material={mats.burger}>
                      <cylinderGeometry args={[0.06, 0.065, 0.08, 10]} />
                    </mesh>
                  </group>
                )}
                {i % 4 === 1 && (
                  <mesh position={[-s.ha * 0.4, s.h + 0.1, -0.08]} material={mats.beer}>
                    <cylinderGeometry args={[0.04, 0.032, 0.15, 8]} />
                  </mesh>
                )}
              </group>
            )
          case 'chair': {
            const f = s.face ?? 1
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h, 0]} material={mats.chair} castShadow>
                  <boxGeometry args={[0.42, 0.07, 0.42]} />
                </mesh>
                <mesh position={[0, s.h + 0.3, -f * 0.19]} material={mats.chair}>
                  <boxGeometry args={[0.42, 0.55, 0.06]} />
                </mesh>
                {[-1, 1].map((x) =>
                  [-1, 1].map((z) => (
                    <mesh key={`${x}${z}`} position={[x * 0.17, s.h / 2, z * 0.17]} material={mats.black}>
                      <boxGeometry args={[0.035, s.h, 0.035]} />
                    </mesh>
                  )),
                )}
              </group>
            )
          }
          case 'banquette': {
            const f = s.face ?? 1
            const mat = up ? mats.tan : mats.red
            return (
              <group key={i} position={at}>
                <mesh position={[0, 0.23, 0]} material={mat} castShadow>
                  <boxGeometry args={[s.ha * 2, 0.46, s.hb * 2]} />
                </mesh>
                <mesh position={[0, 0.85, -f * (s.hb - 0.1)]} material={mat}>
                  <boxGeometry args={[s.ha * 2, 0.85, 0.2]} />
                </mesh>
              </group>
            )
          }
          case 'stool':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h, 0]} material={up ? mats.tan : mats.red} castShadow>
                  <cylinderGeometry args={[s.ha, s.ha, 0.08, 12]} />
                </mesh>
                <mesh position={[0, s.h / 2, 0]} material={mats.steel}>
                  <cylinderGeometry args={[0.03, 0.14, s.h, 8]} />
                </mesh>
              </group>
            )
          case 'counter':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h / 2, 0]} material={up ? mats.darkWood : mats.glossRed} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                <mesh position={[0, s.h + 0.03, 0]} material={mats.granite}>
                  <boxGeometry args={[s.ha * 2 + 0.16, 0.06, s.hb * 2 + 0.1]} />
                </mesh>
                {/* Brass foot rail. */}
                <mesh position={[-side * (s.ha + 0.12), 0.22, 0]} rotation-x={Math.PI / 2} material={mats.brass}>
                  <cylinderGeometry args={[0.025, 0.025, s.hb * 2, 8]} />
                </mesh>
              </group>
            )
          case 'backbar':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h / 2, 0]} material={mats.black}>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                {/* The glossy red wall behind, with lit niches of bottles. */}
                <mesh position={[side * (s.ha - 0.05), 1.85, 0]} material={mats.glossRed}>
                  <boxGeometry args={[0.1, 1.7, s.hb * 2]} />
                </mesh>
                {range(Math.max(1, Math.floor((s.hb * 2) / 1.05))).map((k, _, arr) => {
                  const b = -s.hb + ((s.hb * 2) / arr.length) * (k + 0.5)
                  return (
                    <group key={k} position={[side * (s.ha - 0.12), 0, b]}>
                      <mesh position={[0, 1.75, 0]} rotation-y={(-side * Math.PI) / 2} material={mats.niche}>
                        <planeGeometry args={[0.8, 1.2]} />
                      </mesh>
                      {[1.3, 1.75, 2.2].map((y) =>
                        [-0.3, -0.15, 0, 0.15, 0.3].map((d, j) => (
                          <mesh key={`${y}${d}`} position={[-side * 0.08, y + 0.12, d]} material={mats.bottles[(j + k) % 3]}>
                            <cylinderGeometry args={[0.03, 0.035, 0.26, 7]} />
                          </mesh>
                        )),
                      )}
                    </group>
                  )
                })}
              </group>
            )
          case 'host':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h / 2, 0]} material={mats.darkWood} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                <mesh position={[0, s.h + 0.02, 0]} material={mats.brass}>
                  <boxGeometry args={[s.ha * 2 + 0.06, 0.03, s.hb * 2 + 0.06]} />
                </mesh>
              </group>
            )
          case 'tees':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h / 2, 0]} material={mats.black}>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                <mesh position={[side * (s.ha + 0.005), s.h / 2 + 0.1, 0]} rotation-y={(side * Math.PI) / 2} material={mats.tees}>
                  <planeGeometry args={[s.hb * 2, s.h - 0.4]} />
                </mesh>
              </group>
            )
          case 'pins':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h / 2, 0]} material={mats.black}>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                <mesh position={[0, s.h / 2 + 0.1, s.hb + 0.005]} material={mats.pins}>
                  <planeGeometry args={[s.ha * 2 - 0.06, s.h - 0.3]} />
                </mesh>
              </group>
            )
          case 'shopcase':
            return (
              <group key={i} position={at}>
                <mesh position={[0, 0.3, 0]} material={mats.black}>
                  <boxGeometry args={[s.ha * 2, 0.6, s.hb * 2]} />
                </mesh>
                <mesh position={[0, 0.8, 0]} material={mats.glass}>
                  <boxGeometry args={[s.ha * 2, 0.4, s.hb * 2]} />
                </mesh>
                <mesh position={[0, 0.66, 0]} material={mats.pins}>
                  <boxGeometry args={[s.ha * 2 - 0.1, 0.02, s.hb * 2 - 0.1]} />
                </mesh>
              </group>
            )
          case 'partition':
            return <Wall key={i} a={s.a} b={s.b} len={s.ha * 2} ry={0} tex={mats.damask.shop} h={s.h} />
          case 'rail':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h, 0]} material={mats.brass}>
                  <boxGeometry args={[Math.max(0.05, s.ha * 2), 0.05, Math.max(0.05, s.hb * 2)]} />
                </mesh>
                <mesh position={[0, s.h / 2, 0]} material={mats.glass}>
                  <boxGeometry args={[Math.max(0.02, s.ha * 2 - 0.06), s.h - 0.05, Math.max(0.02, s.hb * 2 - 0.06)]} />
                </mesh>
              </group>
            )
          case 'stage':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h / 2, 0]} material={mats.stage} receiveShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                {/* Red velvet drape behind (against the front glass) and a
                    row of footlights along the edge. */}
                <mesh position={[0, s.h + 1.3, -s.hb + 0.12]} material={mats.velvet}>
                  <boxGeometry args={[s.ha * 2, 2.6, 0.1]} />
                </mesh>
                {range(8).map((k) => (
                  <mesh key={k} position={[-s.ha + 0.2 + k * ((s.ha * 2 - 0.4) / 7), s.h + 0.03, s.hb - 0.08]} material={mats.bulb}>
                    <sphereGeometry args={[0.04, 6, 5]} />
                  </mesh>
                ))}
              </group>
            )
          case 'amp':
            return (
              <group key={i} position={[s.a, 0.32, s.b]}>
                <mesh position={[0, s.h / 2, 0]} material={mats.amp}>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                <mesh position={[0, s.h * 0.4, s.hb + 0.005]} material={mats.grille}>
                  <planeGeometry args={[s.ha * 2 - 0.08, s.h * 0.6]} />
                </mesh>
              </group>
            )
          case 'drums':
            return (
              <group key={i} position={[s.a, 0.32, s.b]}>
                <mesh position={[0, 0.3, 0.1]} rotation-x={Math.PI / 2} material={mats.drum}>
                  <cylinderGeometry args={[0.28, 0.28, 0.4, 16]} />
                </mesh>
                {[-0.35, 0.35].map((x) => (
                  <mesh key={x} position={[x, 0.6, 0.2]} material={mats.drum}>
                    <cylinderGeometry args={[0.15, 0.15, 0.2, 12]} />
                  </mesh>
                ))}
                {[-0.55, 0.55].map((x) => (
                  <group key={x} position={[x, 0, -0.1]}>
                    <mesh position={[0, 0.5, 0]} material={mats.steel}>
                      <cylinderGeometry args={[0.012, 0.012, 1.0, 5]} />
                    </mesh>
                    <mesh position={[0, 1.0, 0]} material={mats.cymbal}>
                      <cylinderGeometry args={[0.22, 0.22, 0.01, 16]} />
                    </mesh>
                  </group>
                ))}
                {/* The mic stand out front. */}
                <mesh position={[0, 0.75, 1.0]} material={mats.steel}>
                  <cylinderGeometry args={[0.012, 0.012, 1.5, 5]} />
                </mesh>
                <mesh position={[0, 1.52, 1.0]} material={mats.black}>
                  <sphereGeometry args={[0.04, 8, 6]} />
                </mesh>
              </group>
            )
          default:
            return null
        }
      })}
    </>
  )
}

/** Brass taps on a bar: tall columns with a round badge, the ground floor
 *  straight, upstairs goosenecks. */
function Taps({ floor, mats, up, side }: { floor: Floor; mats: Mats; up: boolean; side: number }) {
  const { bar } = floor
  return (
    <>
      {bar.taps.map((b, i) => (
        <group key={i} position={[bar.a, 1.11, b]}>
          <mesh position={[0, 0.25, 0]} material={mats.brass}>
            <cylinderGeometry args={[0.035, 0.05, 0.5, 10]} />
          </mesh>
          <mesh position={[0, 0.55, 0]} rotation-z={Math.PI / 2} material={mats.brass}>
            <cylinderGeometry args={[0.07, 0.07, 0.03, 16]} />
          </mesh>
          {up && (
            <mesh position={[side * 0.08, 0.42, 0]} rotation-z={(side * Math.PI) / 2} material={mats.brass}>
              <torusGeometry args={[0.1, 0.02, 6, 12, Math.PI]} />
            </mesh>
          )}
          <mesh position={[-side * 0.07, 0.36, 0]} material={mats.black}>
            <cylinderGeometry args={[0.012, 0.016, 0.16, 6]} />
          </mesh>
        </group>
      ))}
      {/* Glasses at the end of the bar. */}
      {[0.4, 0.75].map((d) => (
        <mesh key={d} position={[bar.a, 1.2, bar.b1 - d]} material={mats.beer}>
          <cylinderGeometry args={[0.04, 0.032, 0.15, 8]} />
        </mesh>
      ))}
    </>
  )
}

/** Hanging glass rack over the ground floor bar. */
function GlassRack({ floor, mats }: { floor: Floor; mats: Mats }) {
  const { bar } = floor
  const n = Math.floor((bar.b1 - bar.b0) / 0.22)
  return (
    <group position={[bar.a, 2.3, (bar.b0 + bar.b1) / 2]}>
      <mesh material={mats.steel}>
        <boxGeometry args={[0.5, 0.03, bar.b1 - bar.b0]} />
      </mesh>
      {Array.from({ length: n }, (_, k) =>
        [-0.14, 0.14].map((x) => (
          <mesh key={`${k}${x}`} position={[x, -0.12, -(bar.b1 - bar.b0) / 2 + 0.11 + k * 0.22]} rotation-x={Math.PI} material={mats.glass}>
            <coneGeometry args={[0.045, 0.18, 8, 1, true]} />
          </mesh>
        )),
      )}
    </group>
  )
}

/** Info plaques, hanging at the top of the walls. */
function Plaques({ floor, mats }: { floor: Floor; mats: THREE.Material[] }) {
  return (
    <>
      {floor.signs.map(([, a, b], i) => (
        <mesh key={i} position={[a, WALL_H + 0.25, b]} rotation={[1.05, Math.PI, 0]} material={mats[i]}>
          <planeGeometry args={[1.2, 0.375]} />
        </mesh>
      ))}
    </>
  )
}

/** A black crystal chandelier: a ring of candle bulbs and hanging drops. */
function Chandelier({ at, mats }: { at: [number, number, number]; mats: Mats }) {
  return (
    <group position={at}>
      <mesh position={[0, 0.5, 0]} material={mats.black}>
        <cylinderGeometry args={[0.01, 0.01, 1.0, 4]} />
      </mesh>
      <mesh material={mats.crystal}>
        <torusGeometry args={[0.32, 0.025, 6, 16]} />
      </mesh>
      {Array.from({ length: 8 }, (_, k) => {
        const t = (k / 8) * Math.PI * 2
        return (
          <group key={k} position={[Math.cos(t) * 0.32, 0, Math.sin(t) * 0.32]}>
            <mesh position={[0, 0.08, 0]} material={mats.bulb}>
              <sphereGeometry args={[0.035, 6, 5]} />
            </mesh>
            <mesh position={[0, -0.14, 0]} material={mats.crystal}>
              <octahedronGeometry args={[0.05]} />
            </mesh>
          </group>
        )
      })}
      <mesh position={[0, -0.28, 0]} material={mats.crystal}>
        <octahedronGeometry args={[0.09]} />
      </mesh>
    </group>
  )
}

export function HardRockRoom({ it, focus }: { it: Interior; focus: React.RefObject<Focus> }) {
  const plan = useMemo(() => hardrockPlan(it.place), [it.place])
  const { room, side, stair, near, far } = plan
  const mats = useMats(plan)
  const D = room.b1
  const mid = (room.a0 + room.a1) / 2
  const W = room.a1 - room.a0
  const ground = useRef<THREE.Group>(null)
  const upstairs = useRef<THREE.Group>(null)
  const lights = useRef<THREE.Group>(null)
  useFrame(() => {
    const up = (focus.current.z ?? it.z) - it.z > UP - 1.2
    if (ground.current) ground.current.visible = !up
    if (upstairs.current) upstairs.current.visible = up
    if (lights.current) lights.current.position.y = up ? UP : 0
  })
  // Walls: the glass front with the door gap, the solid sides and back.
  const steps = useMemo(() => {
    const n = 18
    return Array.from({ length: n }, (_, k) => {
      const t = (k + 0.5) / n
      return { b: stair.b0 + (stair.b1 - stair.b0) * t, y: UP * t }
    })
  }, [stair])
  // Upstairs floor pieces (around the stairwell), as in hardrockLayout.
  const wellNear = stair.a - side * (stair.w / 2 + 0.1)
  const wellFar = stair.a + side * (stair.w / 2 + 0.1)
  const upFloors: [number, number, number, number][] = [
    [room.a0, stair.b1, room.a1, D],
    [Math.min(wellFar, far), 0, Math.max(wellFar, far), stair.b1],
    [Math.min(near, wellNear), 0, Math.max(near, wellNear), stair.b1],
    [Math.min(wellNear, wellFar), 0, Math.max(wellNear, wellFar), stair.b0 - 0.1],
  ]
  const front = (a0: number, a1: number) => ({ a: (a0 + a1) / 2, len: Math.abs(a1 - a0) })
  const fl = front(room.a0, plan.door.a0)
  const fr = front(plan.door.a1, room.a1)
  const toiletB = (stair.b0 + stair.b1) / 2
  return (
    <group>
      {/* Ground floor. */}
      <group ref={ground}>
        <mesh rotation-x={-Math.PI / 2} position={[mid, 0.01, D / 2]} material={mats.planks} receiveShadow>
          <planeGeometry args={[W, D]} />
        </mesh>
        {[fl, fr].map((f, i) => (
          <mesh key={i} position={[f.a, (WALL_H + 0.3) / 2, 0]} material={mats.glass}>
            <boxGeometry args={[f.len, WALL_H + 0.3, 0.06]} />
          </mesh>
        ))}
        <Wall a={mid} b={D} len={W + 0.2} ry={0} tex={mats.damask.down} />
        <Wall a={room.a0} b={D / 2} len={D + 0.2} ry={Math.PI / 2} tex={mats.damask.down} />
        <Wall a={room.a1} b={D / 2} len={D + 0.2} ry={Math.PI / 2} tex={mats.damask.down} />
        {/* The Rock Shop's walls in grey damask over the black. */}
        <mesh position={[near + side * 0.1, WALL_H / 2, 2.4]} rotation-y={Math.PI / 2}>
          <boxGeometry args={[4.8, WALL_H, 0.02]} />
          <meshLambertMaterial map={mats.damask.shop} />
        </mesh>
        {/* Restroom doors on the near wall behind the shop. */}
        <mesh position={[near + side * 0.11, 1.15, toiletB]} rotation-y={(side * Math.PI) / 2} material={mats.wc}>
          <planeGeometry args={[2.0, 2.3]} />
        </mesh>
        <Boxes floor={plan.ground} mats={mats} up={false} side={side} />
        <WallThings things={plan.ground.wall} mats={mats} up={false} />
        <Taps floor={plan.ground} mats={mats} up={false} side={side} />
        <GlassRack floor={plan.ground} mats={mats} />
        <Plaques floor={plan.ground} mats={mats.signs.ground} />
        {/* The stairs: dark wood steps climbing toward the back. */}
        {steps.map((s, k) => (
          <mesh key={k} position={[stair.a, s.y / 2, s.b]} material={mats.step}>
            <boxGeometry args={[stair.w, Math.max(0.05, s.y), (stair.b1 - stair.b0) / steps.length + 0.01]} />
          </mesh>
        ))}
        {/* Pendant lamps over the tables and the bar. */}
        {range(Math.max(2, Math.floor(W / 2.4))).map((k, _, arr) => {
          const a = room.a0 + (W / arr.length) * (k + 0.5)
          return [3.6, D - 1.6].map((b) => (
            <group key={`${k}-${b}`} position={[a, 2.55, b]}>
              <mesh position={[0, 0.3, 0]} material={mats.black}>
                <cylinderGeometry args={[0.008, 0.008, 0.6, 4]} />
              </mesh>
              <mesh material={mats.black}>
                <coneGeometry args={[0.16, 0.18, 12, 1, true]} />
              </mesh>
              <mesh position={[0, -0.06, 0]} material={mats.bulb}>
                <sphereGeometry args={[0.05, 8, 6]} />
              </mesh>
            </group>
          ))
        })}
        <mesh position={[0, 0.015, 0.6]} rotation-x={-Math.PI / 2} material={mats.black}>
          <planeGeometry args={[1.6, 1.0]} />
        </mesh>
      </group>
      {/* Upstairs. */}
      <group ref={upstairs} position-y={UP} visible={false}>
        {upFloors.map(([a0, b0, a1, b1], i) =>
          a1 - a0 > 0.05 && b1 - b0 > 0.05 ? (
            <mesh key={i} rotation-x={-Math.PI / 2} position={[(a0 + a1) / 2, 0.01, (b0 + b1) / 2]} material={mats.stripes} receiveShadow>
              <planeGeometry args={[a1 - a0, b1 - b0]} />
            </mesh>
          ) : null,
        )}
        {/* The top of the stairs, seen down the well. */}
        {steps.slice(-6).map((s, k) => (
          <mesh key={k} position={[stair.a, s.y / 2 - UP, s.b]} material={mats.step}>
            <boxGeometry args={[stair.w, Math.max(0.05, s.y), (stair.b1 - stair.b0) / steps.length + 0.01]} />
          </mesh>
        ))}
        {[fl, fr].map((f, i) => (
          <mesh key={i} position={[f.a, WALL_H / 2, 0]} material={mats.glass}>
            <boxGeometry args={[f.len, WALL_H, 0.06]} />
          </mesh>
        ))}
        <mesh position={[0, WALL_H / 2, 0]} material={mats.glass}>
          <boxGeometry args={[1.8, WALL_H, 0.06]} />
        </mesh>
        <Wall a={mid} b={D} len={W + 0.2} ry={0} tex={mats.damask.up} />
        <Wall a={room.a0} b={D / 2} len={D + 0.2} ry={Math.PI / 2} tex={mats.damask.up} />
        <Wall a={room.a1} b={D / 2} len={D + 0.2} ry={Math.PI / 2} tex={mats.damask.up} />
        <Boxes floor={plan.upper} mats={mats} up side={side} />
        <WallThings things={plan.upper.wall} mats={mats} up />
        <Taps floor={plan.upper} mats={mats} up side={side} />
        <Plaques floor={plan.upper} mats={mats.signs.upper} />
        {/* Black crystal chandeliers down the middle. */}
        {range(Math.max(2, Math.floor(W / 3.2))).map((k, _, arr) => {
          const a = room.a0 + (W / arr.length) * (k + 0.5)
          return [3.4, D - 3.2].map((b) => <Chandelier key={`${k}-${b}`} at={[a, 2.45, b]} mats={mats} />)
        })}
      </group>
      <group ref={lights}>
        <pointLight position={[mid - W / 4, 2.6, D * 0.35]} intensity={6} distance={13} decay={1.3} color="#ffd2a0" />
        <pointLight position={[mid + W / 4, 2.6, D * 0.35]} intensity={6} distance={13} decay={1.3} color="#ffd2a0" />
        <pointLight position={[mid, 2.6, D * 0.8]} intensity={6} distance={13} decay={1.3} color="#ffc890" />
        <pointLight position={[far - side * 1.5, 2.2, 4]} intensity={3} distance={7} decay={1.4} color="#ff6a6a" />
      </group>
      <ambientLight intensity={0.25} />
    </group>
  )
}
