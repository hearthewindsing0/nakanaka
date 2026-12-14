import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { Focus } from '../World'
import { TSITE, UP, tsitePlan, type Box } from './tsite'

// Inside Tsutaya Books, Building 2: a cutaway of the ground floor like the
// other walk-in places, low walls so the camera sees in from above. Dark
// wood floor and bookcases, books in every colour, magazine racks with
// their covers facing out down the Magazine Street, tables of new books
// laid face up, cream genre signs, leather armchairs and warm light.

const WALL_H = 3.0
const GOTHIC = '"Hiragino Kaku Gothic ProN", "Noto Sans JP", "M PLUS 1 Variable", "Yu Gothic", sans-serif'
const FUTURA = '"Futura", "Avenir Next", "Helvetica Neue", Arial, sans-serif'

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

const rand = (n: number) => Math.abs(Math.sin(n * 12.9898 + 78.233) * 43758.5453) % 1

/** Book colours, by genre: art books bright, architecture pale and grey,
 *  fashion glossy, foreign books mixed. */
const PALETTE: Record<string, string[]> = {
  art: ['#c0392b', '#e1b12c', '#273c75', '#f5f0e6', '#2d3436', '#e17055', '#6c5ce7'],
  design: ['#f5f5f0', '#111111', '#e84118', '#fbc531', '#0097e6', '#dcdde1'],
  architecture: ['#dfe4ea', '#a4b0be', '#57606f', '#f1f2f6', '#2f3542', '#ced6e0'],
  photo: ['#111', '#f5f6fa', '#353b48', '#7f8fa6', '#c23616', '#dcdde1'],
  fashion: ['#e84393', '#fd79a8', '#111', '#f8efe6', '#d63031', '#b2bec3'],
  foreign: ['#0a3d62', '#b71540', '#f6b93b', '#78e08f', '#eae6dc', '#3c6382', '#6a0572'],
  magazines: ['#ff4757', '#ffa502', '#2ed573', '#1e90ff', '#f1f2f6', '#2f3542', '#ff6b81'],
  old: ['#c8a46a', '#a5432f', '#d9cbb0', '#5f7f8a', '#b8763d', '#e3d6b8', '#6b4d3a', '#8c9b6e'],
  new: ['#f6e58d', '#ffbe76', '#ff7979', '#badc58', '#dff9fb', '#7ed6df', '#e056fd', '#686de0'],
}

/** A bookcase face 2 m wide: dark wood frame, five shelves of spines. */
function spinesTex(seed: number, genre: string, rows = 5) {
  const pal = PALETTE[genre] ?? PALETTE.foreign
  return canvasTexture(
    256,
    320,
    (c) => {
      c.fillStyle = '#2e2118'
      c.fillRect(0, 0, 256, 320)
      const rowH = 320 / rows
      for (let r = 0; r < rows; r++) {
        const y0 = r * rowH + 6
        // The back of the shelf, a little lit.
        c.fillStyle = '#3d2c20'
        c.fillRect(6, y0, 244, rowH - 12)
        let x = 8
        let k = 0
        while (x < 246) {
          const n = seed * 131 + r * 17 + k++
          // Now and then a book faces out, its cover showing.
          if (rand(n) > 0.93 && x < 200) {
            c.fillStyle = pal[Math.floor(rand(n + 4) * pal.length)]
            c.fillRect(x, y0 + 4, 40, rowH - 16)
            c.fillStyle = 'rgba(0,0,0,0.25)'
            c.fillRect(x + 6, y0 + 12, 28, 4)
            c.fillRect(x + 6, y0 + 20, 20, 3)
            x += 44
            continue
          }
          const bw = 4 + rand(n + 1) * 9
          const bh = (rowH - 14) * (0.62 + rand(n + 2) * 0.38)
          c.fillStyle = pal[Math.floor(rand(n + 3) * pal.length)]
          c.fillRect(x, y0 + rowH - 12 - bh, bw, bh)
          c.fillStyle = 'rgba(255,255,255,0.18)'
          c.fillRect(x + 1, y0 + rowH - 12 - bh + 4, Math.max(1, bw - 2), 2)
          x += bw + (rand(n + 5) > 0.85 ? 3 : 0.6)
        }
        // The shelf board.
        c.fillStyle = '#5a3f2b'
        c.fillRect(0, y0 + rowH - 12, 256, 7)
      }
      c.fillStyle = '#4a3324'
      c.fillRect(0, 0, 6, 320)
      c.fillRect(250, 0, 6, 320)
    },
    true,
  )
}

/** Magazines facing out on a sloped rack: rows of covers. */
function magsTex(seed: number, old = false) {
  const pal = old ? PALETTE.old : PALETTE.magazines
  return canvasTexture(
    512,
    256,
    (c) => {
      c.fillStyle = '#3a2a1f'
      c.fillRect(0, 0, 512, 256)
      const rows = 3
      for (let r = 0; r < rows; r++) {
        let x = 6
        let k = 0
        while (x < 500) {
          const n = seed * 71 + r * 13 + k++
          const w = 54 + rand(n) * 10
          const y = r * 85 + 8
          const bg = pal[Math.floor(rand(n + 1) * pal.length)]
          c.fillStyle = bg
          c.fillRect(x, y, w, 72)
          // A cover photo block and the masthead.
          c.fillStyle = `hsl(${Math.floor(rand(n + 2) * 360)},30%,${45 + rand(n + 3) * 30}%)`
          c.fillRect(x + 4, y + 18, w - 8, 46)
          c.fillStyle = rand(n + 4) > 0.5 ? '#fff' : '#111'
          c.font = `800 ${13 + Math.floor(rand(n + 5) * 4)}px ${FUTURA}`
          c.fillText(['BRUTUS', 'POPEYE', 'casa', 'VOGUE', 'GINZA', 'Pen', 'AXIS', 'MONOCLE', 'Kinfolk', 'an・an', 'Hanako', 'ELLE'][Math.floor(rand(n + 6) * 12)], x + 4, y + 15)
          c.fillStyle = '#5a3f2b'
          c.fillRect(x - 3, y + 72, w + 6, 5)
          x += w + 6
        }
      }
    },
    true,
  )
}

/** Anjin's walls: white, with black floating shelves lit from above,
 *  holding rows of books, stacks lying flat, framed prints and objects. */
function whiteShelvesTex() {
  return canvasTexture(
    512,
    256,
    (c) => {
      c.fillStyle = '#f3f1ec'
      c.fillRect(0, 0, 512, 256)
      const pal = PALETTE.foreign.concat(PALETTE.old)
      for (let r = 0; r < 4; r++) {
        const y = 18 + r * 60
        const g = c.createLinearGradient(0, y, 0, y + 50)
        g.addColorStop(0, 'rgba(255,236,200,0.9)')
        g.addColorStop(1, 'rgba(255,255,255,0)')
        c.fillStyle = g
        c.fillRect(0, y, 512, 50)
        let x = 6
        let k = 0
        while (x < 500) {
          const n = r * 131 + k++
          const kind = rand(n)
          if (kind < 0.62) {
            // A run of upright books.
            const run = 4 + Math.floor(rand(n + 1) * 10)
            for (let q = 0; q < run && x < 500; q++) {
              const w = 4 + rand(n + q) * 5
              const h = 30 + rand(n + q + 3) * 16
              c.fillStyle = pal[Math.floor(rand(n + q + 5) * pal.length)]
              c.fillRect(x, y + 48 - h, w, h)
              x += w + 0.5
            }
          } else if (kind < 0.8) {
            // A stack lying flat.
            for (let q = 0; q < 4; q++) {
              c.fillStyle = pal[Math.floor(rand(n + q * 7) * pal.length)]
              c.fillRect(x, y + 48 - (q + 1) * 6, 34 - q * 2, 5)
            }
            x += 36
          } else if (kind < 0.9) {
            // A framed print.
            c.fillStyle = '#1b1b1b'
            c.fillRect(x, y + 8, 30, 40)
            c.fillStyle = `hsl(${Math.floor(rand(n + 9) * 360)},35%,62%)`
            c.fillRect(x + 4, y + 12, 22, 32)
            x += 34
          } else {
            // A small object: a vase or a figure.
            c.fillStyle = rand(n + 4) > 0.5 ? '#d8d2c4' : '#8a6d4b'
            c.beginPath()
            c.ellipse(x + 8, y + 38, 7, 11, 0, 0, Math.PI * 2)
            c.fill()
            x += 18
          }
          x += 10 + rand(n + 2) * 14
        }
        c.fillStyle = '#111'
        c.fillRect(0, y + 48, 512, 6)
      }
    },
    true,
  )
}

/** The bar's front: books stacked flat, spines out, in every colour. */
function stackedBooksTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      c.fillStyle = '#2a1d14'
      c.fillRect(0, 0, 256, 256)
      const pal = PALETTE.foreign.concat(PALETTE.new, PALETTE.old)
      let y = 0
      let n = 0
      while (y < 256) {
        const h = 6 + rand(n) * 7
        let x = -rand(n + 1) * 40
        while (x < 256) {
          const w = 50 + rand(n * 3 + x) * 40
          c.fillStyle = pal[Math.floor(rand(n * 7 + x) * pal.length)]
          c.fillRect(x, y, w - 1.5, h - 0.8)
          c.fillStyle = 'rgba(255,255,255,0.25)'
          c.fillRect(x + 6, y + h / 2 - 0.6, Math.min(24, w * 0.4), 1.2)
          x += w
        }
        y += h
        n++
      }
    },
    true,
  )
}

/** The gold screen: a big painted folding screen, gold leaf clouds over a
 *  crowd of bright figures, flowers and machines. */
function goldScreenTex() {
  return canvasTexture(512, 220, (c) => {
    const g = c.createLinearGradient(0, 0, 512, 220)
    g.addColorStop(0, '#c9a13b')
    g.addColorStop(0.5, '#e6c35c')
    g.addColorStop(1, '#b8892c')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 220)
    for (let k = 0; k < 140; k++) {
      c.fillStyle = ['#c0392b', '#2e86de', '#27ae60', '#8e44ad', '#f39c12', '#ecf0f1', '#2c3e50', '#e84393'][k % 8]
      c.globalAlpha = 0.85
      c.beginPath()
      c.arc(rand(k) * 512, 40 + rand(k + 1) * 170, 3 + rand(k + 2) * 11, 0, Math.PI * 2)
      c.fill()
    }
    c.globalAlpha = 1
    c.fillStyle = 'rgba(255,240,190,0.55)'
    for (let k = 0; k < 9; k++) c.fillRect(rand(k + 50) * 460, rand(k + 60) * 180, 60 + rand(k + 70) * 60, 10)
    c.fillStyle = 'rgba(0,0,0,0.35)'
    c.fillRect(255, 0, 2, 220)
  })
}

/** Rust woven carpet. */
function carpetTex() {
  return canvasTexture(
    128,
    128,
    (c) => {
      c.fillStyle = '#8a4a26'
      c.fillRect(0, 0, 128, 128)
      for (let y = 0; y < 128; y += 4)
        for (let x = 0; x < 128; x += 4) {
          c.fillStyle = (x + y) % 8 ? 'rgba(60,25,10,0.25)' : 'rgba(230,150,90,0.18)'
          c.fillRect(x, y, 3, 3)
        }
    },
    true,
  )
}

/** Behind the bar: lit shelves of bottles over a wooden back counter. */
function bottlesTex() {
  return canvasTexture(
    512,
    256,
    (c) => {
      c.fillStyle = '#24170f'
      c.fillRect(0, 0, 512, 256)
      for (let r = 0; r < 3; r++) {
        const y = 20 + r * 62
        const g = c.createLinearGradient(0, y, 0, y + 56)
        g.addColorStop(0, 'rgba(255,200,130,0.45)')
        g.addColorStop(1, 'rgba(255,200,130,0.05)')
        c.fillStyle = g
        c.fillRect(0, y, 512, 56)
        let x = 8
        let k = 0
        while (x < 500) {
          const n = r * 97 + k++
          const w = 10 + rand(n) * 8
          const h = 30 + rand(n + 1) * 22
          c.fillStyle = ['#3d6b35', '#7a3b1d', '#c9a227', '#e8e2d0', '#2b3f5c', '#9c2b2b', '#5a3a1a'][Math.floor(rand(n + 2) * 7)]
          c.fillRect(x, y + 56 - h, w, h)
          c.fillRect(x + w / 2 - 2, y + 56 - h - 10, 4, 10)
          c.fillStyle = 'rgba(255,255,255,0.35)'
          c.fillRect(x + 2, y + 56 - h + 4, 2, h - 8)
          x += w + 4
        }
        c.fillStyle = '#6b4a31'
        c.fillRect(0, y + 56, 512, 5)
      }
      c.fillStyle = '#3a2618'
      c.fillRect(0, 210, 512, 46)
    },
    true,
  )
}

/** A table of books laid face up, in neat rows and a few piles. */
function tableTopTex(seed: number, genre: string) {
  const pal = PALETTE[genre] ?? PALETTE.new
  return canvasTexture(256, 140, (c) => {
    c.fillStyle = '#2c1f16'
    c.fillRect(0, 0, 256, 140)
    for (let r = 0; r < 2; r++)
      for (let k = 0; k < 6; k++) {
        const n = seed * 37 + r * 11 + k
        const x = 8 + k * 41 + rand(n) * 4
        const y = 10 + r * 64 + rand(n + 1) * 4
        c.fillStyle = 'rgba(0,0,0,0.35)'
        c.fillRect(x + 3, y + 3, 34, 52)
        c.fillStyle = pal[Math.floor(rand(n + 2) * pal.length)]
        c.fillRect(x, y, 34, 52)
        c.fillStyle = 'rgba(0,0,0,0.4)'
        c.fillRect(x + 5, y + 8, 22, 4)
        c.fillStyle = `hsl(${Math.floor(rand(n + 3) * 360)},35%,60%)`
        c.fillRect(x + 5, y + 18, 24, 24)
        // A small handwritten POP card on some.
        if (rand(n + 7) > 0.8) {
          c.fillStyle = '#fbf6ea'
          c.fillRect(x + 18, y + 34, 18, 22)
        }
      }
  })
}

/** Dark oiled oak planks. */
function floorTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      c.fillStyle = '#4a3324'
      c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 8; i++) {
        const y = i * 32
        c.fillStyle = `hsl(25,${30 + rand(i) * 10}%,${18 + rand(i + 9) * 8}%)`
        c.fillRect(0, y, 256, 31)
        c.fillStyle = 'rgba(0,0,0,0.35)'
        c.fillRect(0, y + 31, 256, 1)
        const cut = Math.floor(rand(i + 3) * 200)
        c.fillRect(cut, y, 1, 31)
        c.fillStyle = 'rgba(255,220,170,0.05)'
        for (let k = 0; k < 6; k++) c.fillRect(rand(i * 7 + k) * 256, y + 4 + rand(i + k) * 20, 40, 1)
      }
    },
    true,
  )
}

/** Hanging genre sign: cream card, black gothic, the English in small caps. */
function signTex(t: string, en: string) {
  return canvasTexture(512, 176, (c) => {
    c.fillStyle = '#efe8d8'
    c.fillRect(0, 0, 512, 176)
    c.strokeStyle = '#3a2a1f'
    c.lineWidth = 4
    c.strokeRect(8, 8, 496, 160)
    c.fillStyle = '#1e1a16'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `700 ${t.length > 7 ? 46 : 64}px ${GOTHIC}`
    c.fillText(t, 256, 72)
    const label = en.length > 14 ? en.toUpperCase() : en.toUpperCase().split('').join(' ')
    c.font = `500 ${en.length > 18 ? 24 : 28}px ${FUTURA}`
    c.fillText(label, 256, 138, 470)
  })
}

/** The cream wall over the bookcases, the T logo pressed into it (as in
 *  Anjin upstairs). */
function wallTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      c.fillStyle = '#ece7dc'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = 'rgba(0,0,0,0.06)'
      for (let k = 0; k < 2; k++) {
        const x = 64 + k * 128
        c.fillRect(x - 40, 40 + k * 100, 80, 14)
        c.fillRect(x - 7, 54 + k * 100, 14, 50)
      }
    },
    true,
  )
}

export function TSiteRoom({ it, focus, night = false }: { it: Interior; focus: React.RefObject<Focus>; night?: boolean }) {
  const plan = useMemo(() => tsitePlan(it.place), [it.place])
  const { room } = plan
  const tex = useMemo(() => {
    const genres = ['art', 'design', 'architecture', 'photo', 'fashion', 'foreign', 'new']
    return {
      floor: floorTex(),
      wall: wallTex(),
      spines: Object.fromEntries(genres.map((g, i) => [g, spinesTex(i + 3, g)])) as Record<string, THREE.Texture>,
      mags: [magsTex(1), magsTex(2)],
      old: [magsTex(5, true), magsTex(6, true)],
      bottles: bottlesTex(),
      white: whiteShelvesTex(),
      stacked: stackedBooksTex(),
      gold: goldScreenTex(),
      carpet: carpetTex(),
      tops: plan.boxes.map((b, i) => (b.kind === 'table' ? tableTopTex(i + 1, b.genre ?? 'new') : null)),
      signs: plan.signs.map(([k]) => signTex(TSITE.signs[k].t, TSITE.signs[k].en)),
      upSigns: plan.upper.signs.map(([k]) => signTex(TSITE.signs[k].t, TSITE.signs[k].en)),
    }
  }, [plan])
  useEffect(
    () => () => {
      for (const t of [tex.floor, tex.wall, tex.bottles, tex.white, tex.stacked, tex.gold, tex.carpet, ...Object.values(tex.spines), ...tex.mags, ...tex.old, ...tex.signs, ...tex.upSigns, ...tex.tops]) t?.dispose()
    },
    [tex],
  )
  const mats = useMemo(() => {
    tex.floor.repeat.set((room.a1 - room.a0) / 3, (room.b1 - room.b0) / 3)
    tex.carpet.repeat.set((room.a1 - room.a0) / 1.5, (room.b1 - room.b0) / 1.5)
    tex.stacked.repeat.set(4, 1)
    const lit = (map: THREE.Texture) => new THREE.MeshLambertMaterial({ map, emissive: '#ffe2b8', emissiveMap: map, emissiveIntensity: 0.18 })
    return {
      floor: new THREE.MeshLambertMaterial({ map: tex.floor }),
      wall: new THREE.MeshLambertMaterial({ map: tex.wall }),
      glass: new THREE.MeshLambertMaterial({ color: '#9fb4bf', transparent: true, opacity: 0.25, depthWrite: false }),
      mullion: new THREE.MeshLambertMaterial({ color: '#cfd3d6' }),
      wood: new THREE.MeshLambertMaterial({ color: '#4a3324' }),
      darkWood: new THREE.MeshLambertMaterial({ color: '#2c1f16' }),
      cream: new THREE.MeshLambertMaterial({ color: '#efe8d8' }),
      leather: new THREE.MeshLambertMaterial({ color: '#7a4a2a' }),
      steel: new THREE.MeshLambertMaterial({ color: '#8d9399' }),
      shade: new THREE.MeshLambertMaterial({ color: '#8a5a32', emissive: '#ffb066', emissiveIntensity: 0.5 }),
      bulb: new THREE.MeshBasicMaterial({ color: '#fff1d6' }),
      spines: Object.fromEntries(Object.entries(tex.spines).map(([k, t]) => [k, lit(t)])) as Record<string, THREE.MeshLambertMaterial>,
      mags: tex.mags.map(lit),
      old: tex.old.map(lit),
      bottles: lit(tex.bottles),
      white: lit(tex.white),
      stacked: lit(tex.stacked),
      gold: new THREE.MeshLambertMaterial({ map: tex.gold, emissive: '#ffd27a', emissiveMap: tex.gold, emissiveIntensity: 0.25 }),
      carpet: new THREE.MeshLambertMaterial({ map: tex.carpet }),
      plainWhite: new THREE.MeshLambertMaterial({ color: '#f3f1ec' }),
      black: new THREE.MeshLambertMaterial({ color: '#141414' }),
      gloss: new THREE.MeshPhongMaterial({ color: '#0d0d0f', shininess: 90, specular: '#666666' }),
      grey: new THREE.MeshLambertMaterial({ color: '#8f939b' }),
      walnut: new THREE.MeshLambertMaterial({ color: '#7a5233' }),
      red: new THREE.MeshLambertMaterial({ color: '#6e1f1c' }),
      goldLamp: new THREE.MeshLambertMaterial({ color: '#d9b45a', emissive: '#ffcf70', emissiveIntensity: 0.6 }),
      upSigns: tex.upSigns.map((map) => new THREE.MeshBasicMaterial({ map })),
      tops: tex.tops.map((t) => (t ? lit(t) : null)),
      signs: tex.signs.map((map) => new THREE.MeshBasicMaterial({ map })),
    }
  }, [tex, room])
  useEffect(
    () => () => {
      for (const m of Object.values(mats)) for (const x of Array.isArray(m) ? m : m instanceof THREE.Material ? [m] : Object.values(m)) x?.dispose()
    },
    [mats],
  )
  // A material per box, its texture repeated to the box's length.
  const boxMats = useMemo(() => {
    const matsFor = (list: Box[]) =>
      list.map((s) => {
        if (s.kind !== 'wall' && s.kind !== 'shelf' && s.kind !== 'mags' && s.kind !== 'magwall' && s.kind !== 'backbar' && s.kind !== 'lowcase') return null
        const base =
          s.kind === 'mags' ? mats.mags[Math.round(s.a) & 1] : s.kind === 'magwall' ? mats.white : s.kind === 'lowcase' ? mats.old[Math.round(s.b) & 1] : s.kind === 'backbar' ? mats.bottles : (mats.spines[s.genre ?? 'foreign'] ?? mats.spines.foreign)
        const m = base.clone()
        m.map = base.map!.clone()
        const len = Math.max(s.ha, s.hb) * 2
        m.map.repeat.set(len / (s.kind === 'wall' || s.kind === 'shelf' ? 2 : 4), 1)
        m.map.needsUpdate = true
        m.emissiveMap = m.map
        return m
      })
    // Downstairs first, then Anjin's (box() offsets into this).
    return [...matsFor(plan.boxes), ...matsFor(plan.upper.boxes)]
  }, [plan, mats])
  useEffect(() => () => boxMats.forEach((m) => (m?.map?.dispose(), m?.dispose())), [boxMats])

  // Walls: glass along the front (with the door gap), cream elsewhere.
  const walls = useMemo(() => {
    const runs: [number, number, number, number, boolean][] = [
      [room.a0, room.b0, plan.door.a0, room.b0, true],
      [plan.door.a1, room.b0, room.a1, room.b0, true],
      [room.a0, room.b1, room.a1, room.b1, false],
      [room.a0, room.b0, room.a0, room.b1, false],
      [room.a1, room.b0, room.a1, room.b1, false],
    ]
    return runs.map(([a0, b0, a1, b1, glass]) => ({ a: (a0 + a1) / 2, b: (b0 + b1) / 2, a0, a1, len: Math.hypot(a1 - a0, b1 - b0) + 0.2, ry: -Math.atan2(b1 - b0, a1 - a0), glass }))
  }, [room, plan])

  // Downlights over the street and the tables.
  const lights = useMemo(() => {
    const out: [number, number][] = []
    const sb = (plan.street.b0 + plan.street.b1) / 2
    for (let a = room.a0 + 3; a < room.a1 - 2; a += 6) out.push([a, sb])
    out.push([0, 2.2])
    return out
  }, [room, plan])

  const box = (off: number) => (s: Box, j: number) => {
    const i = j + off
    if (s.kind === 'wall' || s.kind === 'shelf') {
      const m = boxMats[i]!
      // Faces: +x, -x, +y, -y, +z, -z. Books face the room.
      const alongA = s.ha >= s.hb
      const faces = alongA ? [mats.wood, mats.wood, mats.darkWood, mats.wood, m, m] : [m, m, mats.darkWood, mats.wood, mats.wood, mats.wood]
      return (
        <mesh key={i} position={[s.a, s.h / 2, s.b]} material={faces} castShadow receiveShadow>
          <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
        </mesh>
      )
    }
    if (s.kind === 'mags') {
      const m = boxMats[i]!
      // A low A-frame: two sloped faces of covers.
      return (
        <group key={i} position={[s.a, 0, s.b]}>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[0, s.h / 2, side * s.hb * 0.45]} rotation-x={side * 0.28} material={[mats.wood, mats.wood, mats.wood, mats.wood, side > 0 ? m : mats.wood, side < 0 ? m : mats.wood]} castShadow>
              <boxGeometry args={[s.ha * 2, s.h, 0.12]} />
            </mesh>
          ))}
          <mesh position={[0, 0.06, 0]} material={mats.darkWood}>
            <boxGeometry args={[s.ha * 2, 0.12, s.hb * 2]} />
          </mesh>
        </group>
      )
    }
    if (s.kind === 'table') {
      const top = mats.tops[i] ?? mats.darkWood
      const rnd = (k: number) => rand(i * 19 + k)
      return (
        <group key={i} position={[s.a, 0, s.b]}>
          <mesh position={[0, s.h - 0.03, 0]} material={[mats.darkWood, mats.darkWood, top, mats.darkWood, mats.darkWood, mats.darkWood]} castShadow receiveShadow>
            <boxGeometry args={[s.ha * 2, 0.06, s.hb * 2]} />
          </mesh>
          {[-1, 1].flatMap((x) =>
            [-1, 1].map((z) => (
              <mesh key={`${x}${z}`} position={[x * (s.ha - 0.08), (s.h - 0.06) / 2, z * (s.hb - 0.08)]} material={mats.darkWood}>
                <boxGeometry args={[0.06, s.h - 0.06, 0.06]} />
              </mesh>
            )),
          )}
          {/* A few piles of the same book, stacked. */}
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[(rnd(k) - 0.5) * s.ha * 1.4, s.h + 0.06 + rnd(k + 5) * 0.05, (rnd(k + 2) - 0.5) * s.hb]} material={mats.spines[(['art', 'design', 'photo', 'fashion'] as const)[k % 4]]}>
              <boxGeometry args={[0.24, 0.12 + rnd(k + 5) * 0.1, 0.32]} />
            </mesh>
          ))}
        </group>
      )
    }
    if (s.kind === 'counter')
      return (
        <group key={i} position={[s.a, 0, s.b]}>
          <mesh position={[0, s.h / 2, 0]} material={mats.wood} castShadow>
            <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
          </mesh>
          <mesh position={[0, s.h + 0.02, 0]} material={mats.cream}>
            <boxGeometry args={[s.ha * 2 + 0.06, 0.04, s.hb * 2 + 0.06]} />
          </mesh>
          {/* Two registers and a stack of paper bags. */}
          {[-0.7, 0.7].map((x) => (
            <mesh key={x} position={[x, s.h + 0.16, -0.05]} material={mats.steel}>
              <boxGeometry args={[0.36, 0.24, 0.3]} />
            </mesh>
          ))}
          <mesh position={[0, s.h + 0.1, 0.1]} material={mats.cream}>
            <boxGeometry args={[0.3, 0.16, 0.2]} />
          </mesh>
        </group>
      )
    if (s.kind === 'stairs') {
      const n = 10
      return (
        <group key={i} position={[s.a, 0, s.b]}>
          {Array.from({ length: n }, (_, k) => (
            <mesh key={k} position={[0, ((k + 1) * s.h) / n / 2, -s.hb + ((k + 0.5) * s.hb * 2) / n]} material={mats.wood} castShadow>
              <boxGeometry args={[s.ha * 2, ((k + 1) * s.h) / n, (s.hb * 2) / n]} />
            </mesh>
          ))}
          <mesh position={[s.ha + 0.03, s.h / 2 + 0.5, 0]} rotation-x={-Math.atan2(s.h, s.hb * 2)} material={mats.steel}>
            <boxGeometry args={[0.04, 0.04, Math.hypot(s.h, s.hb * 2)]} />
          </mesh>
        </group>
      )
    }
    if (s.kind === 'armchair') {
      const f = s.face ?? 1
      const ry = s.to ? Math.atan2(s.to[0] - s.a, s.to[1] - s.b) : f > 0 ? Math.PI / 2 : -Math.PI / 2
      return (
        <group key={i} position={[s.a, 0, s.b]} rotation-y={ry}>
          <mesh position={[0, 0.22, 0]} material={mats.leather} castShadow>
            <boxGeometry args={[0.8, 0.44, 0.78]} />
          </mesh>
          <mesh position={[0, 0.62, -0.32]} material={mats.leather} castShadow>
            <boxGeometry args={[0.8, 0.5, 0.16]} />
          </mesh>
          {[-1, 1].map((x) => (
            <mesh key={x} position={[x * 0.36, 0.55, 0]} material={mats.leather}>
              <boxGeometry args={[0.1, 0.22, 0.72]} />
            </mesh>
          ))}
        </group>
      )
    }
    if (s.kind === 'lowtable')
      return (
        <mesh key={i} position={[s.a, s.h / 2, s.b]} material={mats.darkWood} castShadow>
          <cylinderGeometry args={[s.ha, s.ha, s.h, 20]} />
        </mesh>
      )
    if (s.kind === 'lamp')
      return (
        <group key={i} position={[s.a, 0, s.b]}>
          <mesh position={[0, s.h / 2, 0]} material={mats.steel}>
            <cylinderGeometry args={[0.02, 0.02, s.h, 6]} />
          </mesh>
          <mesh position={[0, s.h, 0]} material={mats.shade}>
            <cylinderGeometry args={[0.18, 0.24, 0.3, 16, 1, true]} />
          </mesh>
        </group>
      )
    if (s.kind === 'magwall' || s.kind === 'backbar') {
      const m = boxMats[i]!
      // The face toward the room carries the magazines (or bottles).
      const faces =
        s.ha >= s.hb
          ? [mats.wood, mats.wood, mats.darkWood, mats.wood, mats.wood, m]
          : s.a < 0
            ? [m, mats.wood, mats.darkWood, mats.wood, mats.wood, mats.wood]
            : [mats.wood, m, mats.darkWood, mats.wood, mats.wood, mats.wood]
      return (
        <mesh key={i} position={[s.a, s.h / 2, s.b]} material={faces} castShadow>
          <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
        </mesh>
      )
    }
    const turn = s.to ? Math.atan2(s.to[0] - s.a, s.to[1] - s.b) : 0
    if (s.kind === 'bar')
      return (
        <group key={i} position={[s.a, 0, s.b]}>
          {/* Faces: +x, -x, +y, -y, +z, -z; the room side is built of books. */}
          <mesh position={[0, s.h / 2, 0]} material={[mats.darkWood, mats.stacked, mats.darkWood, mats.darkWood, mats.darkWood, mats.darkWood]} castShadow>
            <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
          </mesh>
          <mesh position={[-0.05, s.h + 0.03, 0]} material={mats.black}>
            <boxGeometry args={[s.ha * 2 + 0.25, 0.06, s.hb * 2 + 0.1]} />
          </mesh>
          {/* Brown-shaded lamps along the counter, and the espresso machine. */}
          {Array.from({ length: Math.max(1, Math.floor((s.hb * 2) / 2.6)) }, (_, k) => (
            <group key={k} position={[0.05, s.h + 0.06, -s.hb + 1.3 + k * 2.6]}>
              <mesh position={[0, 0.2, 0]} material={mats.steel}>
                <cylinderGeometry args={[0.015, 0.015, 0.4, 6]} />
              </mesh>
              <mesh position={[0, 0.45, 0]} material={mats.shade}>
                <cylinderGeometry args={[0.1, 0.16, 0.2, 14, 1, true]} />
              </mesh>
            </group>
          ))}
          <mesh position={[0.1, s.h + 0.28, s.hb - 0.6]} material={mats.steel}>
            <boxGeometry args={[0.45, 0.45, 0.7]} />
          </mesh>
        </group>
      )
    if (s.kind === 'stool')
      return (
        <group key={i} position={[s.a, 0, s.b]} rotation-y={turn}>
          <mesh position={[0, s.h - 0.04, 0]} material={mats.darkWood}>
            <boxGeometry args={[0.42, 0.08, 0.42]} />
          </mesh>
          <mesh position={[0, s.h + 0.35, -0.2]} material={mats.darkWood}>
            <boxGeometry args={[0.42, 0.7, 0.05]} />
          </mesh>
          {[-1, 1].flatMap((x) =>
            [-1, 1].map((z) => (
              <mesh key={`${x}${z}`} position={[x * 0.17, (s.h - 0.08) / 2, z * 0.17]} material={mats.darkWood}>
                <boxGeometry args={[0.04, s.h - 0.08, 0.04]} />
              </mesh>
            )),
          )}
        </group>
      )
    if (s.kind === 'roundtable')
      return (
        <group key={i} position={[s.a, 0, s.b]}>
          <mesh position={[0, s.h - 0.03, 0]} material={mats.walnut} castShadow>
            <cylinderGeometry args={[s.ha, s.ha, 0.06, 24]} />
          </mesh>
          <mesh position={[0, (s.h - 0.06) / 2, 0]} material={mats.darkWood}>
            <cylinderGeometry args={[0.06, 0.2, s.h - 0.06, 10]} />
          </mesh>
        </group>
      )
    if (s.kind === 'woodchair')
      return (
        <group key={i} position={[s.a, 0, s.b]} rotation-y={turn}>
          {/* Walnut frame, the back curving round, a grey cushion. */}
          <mesh position={[0, 0.22, 0]} material={mats.walnut} castShadow>
            <boxGeometry args={[0.62, 0.3, 0.6]} />
          </mesh>
          <mesh position={[0, 0.42, 0.03]} material={mats.grey}>
            <boxGeometry args={[0.5, 0.12, 0.5]} />
          </mesh>
          <mesh position={[0, 0.62, -0.27]} material={mats.walnut}>
            <boxGeometry args={[0.62, 0.45, 0.06]} />
          </mesh>
          {[-1, 1].map((x) => (
            <mesh key={x} position={[x * 0.3, 0.55, -0.05]} material={mats.walnut}>
              <boxGeometry args={[0.05, 0.3, 0.48]} />
            </mesh>
          ))}
        </group>
      )
    if (s.kind === 'sofa')
      return (
        <group key={i} position={[s.a, 0, s.b]} rotation-y={turn}>
          <mesh position={[0, 0.22, 0]} material={mats.red} castShadow>
            <boxGeometry args={[s.ha * 2, 0.44, s.hb * 2]} />
          </mesh>
          <mesh position={[0, 0.58, -s.hb + 0.1]} material={mats.red}>
            <boxGeometry args={[s.ha * 2, 0.5, 0.2]} />
          </mesh>
          {[-1, 1].map((x) => (
            <mesh key={x} position={[x * (s.ha - 0.08), 0.52, 0]} material={mats.red}>
              <boxGeometry args={[0.16, 0.3, s.hb * 2]} />
            </mesh>
          ))}
        </group>
      )
    if (s.kind === 'booklamp')
      return (
        <group key={i} position={[s.a, 0, s.b]}>
          {Array.from({ length: 7 }, (_, k) => (
            <mesh key={k} position={[(rand(i + k) - 0.5) * 0.05, 0.04 + k * 0.08, 0]} rotation-y={(rand(i * 3 + k) - 0.5) * 0.3} material={mats.spines[(['art', 'foreign', 'photo', 'fashion', 'design'] as const)[k % 5]]}>
              <boxGeometry args={[0.46, 0.08, 0.34]} />
            </mesh>
          ))}
          <mesh position={[0, 0.85, 0]} material={mats.goldLamp}>
            <boxGeometry args={[0.32, 0.36, 0.32]} />
          </mesh>
        </group>
      )
    if (s.kind === 'screen')
      return (
        <mesh key={i} position={[s.a, s.h / 2 + 0.2, s.b]} material={[mats.black, mats.black, mats.black, mats.black, mats.black, mats.gold]}>
          <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
        </mesh>
      )
    if (s.kind === 'piano')
      return (
        <group key={i} position={[s.a, 0, s.b]}>
          {/* A black grand: the body, its lid propped open, the bench. */}
          <mesh position={[0, 0.82, 0]} material={mats.gloss} castShadow>
            <boxGeometry args={[s.ha * 2, 0.3, s.hb * 2]} />
          </mesh>
          <mesh position={[-s.ha + 0.05, 1.22, 0]} rotation-z={-0.9} material={mats.gloss}>
            <boxGeometry args={[0.03, s.ha * 1.6, s.hb * 2]} />
          </mesh>
          {[-1, 1].map((z) => (
            <mesh key={z} position={[0, 0.34, z * (s.hb - 0.15)]} material={mats.gloss}>
              <cylinderGeometry args={[0.04, 0.04, 0.68, 8]} />
            </mesh>
          ))}
          <mesh position={[0, 0.25, -s.hb - 0.45]} material={mats.black}>
            <boxGeometry args={[0.7, 0.5, 0.35]} />
          </mesh>
        </group>
      )
    if (s.kind === 'pillar')
      return (
        <mesh key={i} position={[s.a, s.h / 2, s.b]} material={mats.gloss}>
          <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
        </mesh>
      )
    if (s.kind === 'lowcase') {
      const m = boxMats[i]!
      return (
        <group key={i}>
          <mesh position={[s.a, s.h / 2, s.b]} material={[m, mats.darkWood, mats.darkWood, mats.darkWood, mats.darkWood, mats.darkWood]}>
            <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
          </mesh>
          <mesh position={[s.a - s.ha, s.h + 0.25, s.b]} material={mats.steel}>
            <boxGeometry args={[0.04, 0.04, s.hb * 2]} />
          </mesh>
        </group>
      )
    }
    if (s.kind === 'rug')
      return (
        <mesh key={i} position={[s.a, 0.015, s.b]} rotation={[-Math.PI / 2, 0, s.face ?? 0]} receiveShadow>
          <planeGeometry args={[s.ha * 2, s.hb * 2]} />
          <meshLambertMaterial color={s.color} />
        </mesh>
      )
    if (s.kind === 'stool')
      return (
        <group key={i} position={[s.a, 0, s.b]}>
          <mesh position={[0, s.h - 0.03, 0]} material={mats.leather}>
            <cylinderGeometry args={[0.2, 0.2, 0.07, 14]} />
          </mesh>
          <mesh position={[0, (s.h - 0.06) / 2, 0]} material={mats.steel}>
            <cylinderGeometry args={[0.03, 0.03, s.h - 0.06, 6]} />
          </mesh>
        </group>
      )
    return null
  }

  // Only the floor you're on: upstairs hides the shop (its tall shelves
  // would poke through Anjin's floor), downstairs hides Anjin. The two
  // lights move with you.
  const ground = useRef<THREE.Group>(null)
  const upstairs = useRef<THREE.Group>(null)
  const lightsRef = useRef<THREE.Group>(null)
  const lamps = useRef<THREE.PointLight[]>([])
  useFrame(() => {
    const up = (focus.current.z ?? it.z) - it.z > UP - 1.2
    if (ground.current) ground.current.visible = !up
    if (upstairs.current) upstairs.current.visible = up
    if (lightsRef.current) lightsRef.current.position.y = up ? UP : 0
    // Anjin at night: the room lights down low, the lamps glowing.
    const dim = up && night
    for (const l of lamps.current) if (l) l.intensity = dim ? 4.5 : 10
    mats.shade.emissiveIntensity = dim ? 1.4 : 0.5
  })
  const { stair } = plan
  const hole = stair.a + stair.w / 2 + 0.1
  const wallMesh = (w: (typeof walls)[number], i: number) =>
    w.glass ? (
      <group key={i}>
        <mesh position={[w.a, WALL_H / 2, w.b]} rotation-y={w.ry} material={mats.glass}>
          <boxGeometry args={[w.len, WALL_H, 0.04]} />
        </mesh>
        {Array.from({ length: Math.max(1, Math.floor(w.len / 1.8)) + 1 }, (_, k) => (
          <mesh key={k} position={[Math.min(w.a0, w.a1) + k * 1.8, WALL_H / 2, w.b]} material={mats.mullion}>
            <boxGeometry args={[0.05, WALL_H, 0.08]} />
          </mesh>
        ))}
      </group>
    ) : (
      <mesh key={i} position={[w.a, WALL_H / 2, w.b]} rotation-y={w.ry} material={mats.wall}>
        <boxGeometry args={[w.len, WALL_H, 0.2]} />
      </mesh>
    )
  // Signs hung on wires: a card the same on both faces, leaning a little so
  // it reads from the camera above.
  const hanging = (list: [unknown, number, number, unknown?][], m: THREE.Material[]) =>
    list.map(([, a, b], i) => (
      <group key={i} position={[a, WALL_H + 0.1, b]}>
        {[0, Math.PI].map((ry) => (
          <group key={ry} rotation-y={ry}>
            <mesh rotation-x={-0.25} material={m[i]}>
              <planeGeometry args={[1.5, 0.52]} />
            </mesh>
          </group>
        ))}
      </group>
    ))
  return (
    <group>
      <group ref={upstairs} position-y={UP} visible={false}>
        {/* Anjin's floor, open over the stairwell: rust carpet with a dark
            wood edge. */}
        <mesh rotation-x={-Math.PI / 2} position={[(room.a0 + room.a1) / 2, 0.01, (stair.b1 + room.b1) / 2]} material={mats.floor} receiveShadow>
          <planeGeometry args={[room.a1 - room.a0, room.b1 - stair.b1]} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position={[(hole + room.a1) / 2, 0.01, stair.b1 / 2]} material={mats.floor} receiveShadow>
          <planeGeometry args={[room.a1 - hole, stair.b1]} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position={[(hole + 0.6 + room.a1 - 0.6) / 2, 0.02, (0.6 + room.b1 - 0.6) / 2]} material={mats.carpet} receiveShadow>
          <planeGeometry args={[room.a1 - hole - 1.2, room.b1 - 1.2]} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position={[(room.a0 + 0.6 + hole) / 2, 0.02, (stair.b1 + 0.6 + room.b1 - 0.6) / 2]} material={mats.carpet} receiveShadow>
          <planeGeometry args={[hole - room.a0 - 0.6, room.b1 - stair.b1 - 1.2]} />
        </mesh>
        {walls.map((w, k) => (w.glass ? wallMesh(w, k) : <mesh key={k} position={[w.a, WALL_H / 2, w.b]} rotation-y={w.ry} material={mats.plainWhite}><boxGeometry args={[w.len, WALL_H, 0.2]} /></mesh>))}
        {/* Over the door downstairs, glass. */}
        <mesh position={[(plan.door.a0 + plan.door.a1) / 2, WALL_H / 2, room.b0]} material={mats.glass}>
          <boxGeometry args={[plan.door.a1 - plan.door.a0, WALL_H, 0.04]} />
        </mesh>
        {plan.upper.boxes.map(box(plan.boxes.length))}
        {hanging(plan.upper.signs, mats.upSigns)}
      </group>
      <group ref={ground}>
        <mesh rotation-x={-Math.PI / 2} position={[(room.a0 + room.a1) / 2, 0.01, (room.b0 + room.b1) / 2]} material={mats.floor} receiveShadow>
          <planeGeometry args={[room.a1 - room.a0, room.b1 - room.b0]} />
        </mesh>
        {walls.map(wallMesh)}
        {plan.boxes.map(box(0))}
        {hanging(plan.signs, mats.signs)}
        {/* Downlights: small warm discs, and the light they give. */}
        {lights.map(([a, b], i) => (
          <group key={i}>
            <mesh position={[a, WALL_H - 0.05, b]} rotation-x={Math.PI / 2} material={mats.bulb}>
              <circleGeometry args={[0.12, 12]} />
            </mesh>
          </group>
        ))}
      </group>
      {/* Two warm lights for the floor you're on (cheap on phones); the
          books glow a little on their own. */}
      <group ref={lightsRef}>
        <pointLight ref={(l) => void (lamps.current[0] = l!)} position={[(room.a0 + room.a1) / 2 - (room.a1 - room.a0) / 4, 3.4, (room.b0 + room.b1) / 2]} intensity={10} distance={26} decay={1.1} color="#ffd9a8" />
        <pointLight ref={(l) => void (lamps.current[1] = l!)} position={[(room.a0 + room.a1) / 2 + (room.a1 - room.a0) / 4, 3.4, (room.b0 + room.b1) / 2]} intensity={10} distance={26} decay={1.1} color="#ffd9a8" />
      </group>
      <ambientLight intensity={0.35} color="#ffe9cc" />
    </group>
  )
}
