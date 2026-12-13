import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { drawShield } from '../landmarks/BrewDog'
import { BREWDOG, brewdogPlan, type Box } from './brewdog'

// Inside BrewDog Roppongi, as a cutaway with low walls so the camera can
// see in: red brick walls, dark plank floor, the brick-faced bar with its
// tall black tap towers, the painted plank beer list and the guest board,
// blue and purple booths, the red Chesterfield by the glass, the cold room
// in old floorboards with its porthole, and the dark back room with the red
// banquette and the neon, all under bare Edison bulbs hung from perforated
// steel trays.

const WALL_H = 2.7
const BLUE = '#1fa2d9'
const GOTHIC = '"Hiragino Kaku Gothic ProN", "Noto Sans JP", "M PLUS 1 Variable", "Yu Gothic", sans-serif'
const STENCIL = '"Arial Black", "Helvetica Neue", Impact, sans-serif'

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

const noise = (i: number) => Math.abs(Math.sin(i * 91.7 + 13.1) * 43758.5) % 1

/** Old British brick: uneven reds and browns, pale mortar. `dark`: the
 *  back room's brick, painted over in near black. */
function drawBrick(c: CanvasRenderingContext2D, w: number, h: number, dark = false) {
  c.fillStyle = dark ? '#1b1a1c' : '#b9ab98'
  c.fillRect(0, 0, w, h)
  const bw = 32
  const bh = 12
  for (let row = 0, y = 0; y < h; row++, y += bh + 2) {
    for (let x = row % 2 ? -bw / 2 : 0, k = 0; x < w; x += bw + 2, k++) {
      const n = noise(row * 31 + k)
      c.fillStyle = dark ? `rgb(${30 + n * 14},${29 + n * 12},${32 + n * 12})` : `rgb(${120 + n * 60},${58 + n * 30},${40 + n * 22})`
      c.fillRect(x, y, bw, bh)
      if (!dark && n > 0.8) {
        c.fillStyle = 'rgba(30,20,15,0.35)'
        c.fillRect(x, y, bw, bh)
      }
    }
  }
}

function brickTex(dark = false) {
  return canvasTexture(256, 128, (c) => drawBrick(c, 256, 128, dark), true)
}

/** Dark stained floorboards. */
function floorTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      for (let i = 0; i < 10; i++) {
        const n = noise(i)
        c.fillStyle = `rgb(${70 + n * 26},${46 + n * 16},${30 + n * 10})`
        c.fillRect(0, i * 25.6, 256, 25.6)
        c.fillStyle = 'rgba(15,8,4,0.5)'
        c.fillRect(0, i * 25.6, 256, 2)
        c.fillRect(((i * 97) % 200) + 20, i * 25.6, 2, 25.6)
      }
    },
    true,
  )
}

/** The cold room's cladding: recycled floorboards, washed pale. */
function plankTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      for (let i = 0; i < 12; i++) {
        const n = noise(i + 40)
        c.fillStyle = `rgb(${190 + n * 40},${175 + n * 36},${150 + n * 30})`
        c.fillRect(0, i * 21.3, 256, 21.3)
        c.fillStyle = 'rgba(70,50,30,0.4)'
        c.fillRect(0, i * 21.3, 256, 2)
        c.fillRect(((i * 61) % 220) + 10, i * 21.3, 2, 21.3)
      }
    },
    true,
  )
}

/** The plank board: one painted plank per BrewDog beer, with its strength
 *  and price by size (June 2014). */
function boardTex() {
  const taps = BREWDOG.taps
  const H = 72
  return canvasTexture(512, 64 + taps.length * H, (c) => {
    c.fillStyle = '#5a4434'
    c.fillRect(0, 0, 512, 64 + taps.length * H)
    c.fillStyle = '#20252b'
    c.fillRect(0, 0, 512, 60)
    c.font = `900 40px ${STENCIL}`
    c.textBaseline = 'middle'
    c.fillStyle = '#4fb3ff'
    c.fillText('BREWDOG BEERS', 24, 32)
    const cols = ['#7fd3ff', '#9be27a', '#ff6f5e', '#ffe266', '#ffffff', '#5aa7ff', '#ff7fb5', '#ffb36b', '#8ef0c8', '#ff8f8f']
    taps.forEach((t, i) => {
      const y = 64 + i * H
      c.fillStyle = i % 2 ? '#2b2f33' : '#262a2e'
      c.fillRect(4, y + 3, 504, H - 6)
      c.fillStyle = cols[i % cols.length]
      c.font = `900 ${t.en.length > 14 ? 30 : 36}px ${STENCIL}`
      c.fillText(t.en, 18, y + H / 2 - 4)
      c.font = `600 15px ${GOTHIC}`
      c.fillStyle = '#d8d4cc'
      c.fillText(`${t.ja}${t.abv ? `  ${t.abv}%` : ''}`, 20, y + H - 13)
      c.textAlign = 'right'
      c.font = `800 22px ${GOTHIC}`
      c.fillStyle = '#ffffff'
      c.fillText(`${t.sizes[0]} ¥${t.yen[0]}`, 492, y + 22)
      c.fillText(`${t.sizes[1]} ¥${t.yen[1]}`, 492, y + 50)
      c.textAlign = 'left'
    })
  })
}

/** The flap board (パタパタ) of guest beers: white letters on black slats. */
function guestTex() {
  const g = BREWDOG.guests
  return canvasTexture(512, 80 + g.length * 52, (c) => {
    c.fillStyle = '#0d0e10'
    c.fillRect(0, 0, 512, 80 + g.length * 52)
    c.fillStyle = '#f1efe8'
    c.font = `800 30px ${GOTHIC}`
    c.textBaseline = 'middle'
    c.fillText('ゲストビール  GUEST BEERS', 20, 38)
    g.forEach((b, i) => {
      const y = 80 + i * 52
      for (let x = 14; x < 498; x += 24) {
        c.fillStyle = '#1d1f23'
        c.fillRect(x, y + 4, 22, 44)
        c.fillStyle = '#000'
        c.fillRect(x, y + 25, 22, 2)
      }
      c.fillStyle = '#f6f3ea'
      c.font = `700 24px ${GOTHIC}`
      c.fillText(`${b.ja}  ${b.en.toUpperCase()}`, 22, y + 26)
      c.textAlign = 'right'
      c.font = `600 18px ${GOTHIC}`
      c.fillStyle = '#ffd36b'
      c.fillText(b.from, 490, y + 26)
      c.textAlign = 'left'
    })
  })
}

/** The neon on the back wall. */
function neonTex() {
  return canvasTexture(512, 192, (c) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, 512, 192)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `500 54px "Marker Felt", "Comic Sans MS", ${GOTHIC}`
    c.shadowColor = '#fff6e0'
    c.shadowBlur = 18
    c.fillStyle = '#fffaf0'
    c.fillText('LOVE HOPS', 230, 60)
    c.fillText('LIVE THE DREAM', 270, 135)
  })
}

/** Counter front and the back wall's big shield. */
function shieldTex() {
  return canvasTexture(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256)
    drawShield(c, 128, 128, 110)
  })
}

/** A small plaque for the info signs: white on BrewDog blue. */
function plaqueTex(t: string, en: string) {
  return canvasTexture(512, 160, (c) => {
    c.fillStyle = '#16191d'
    c.fillRect(0, 0, 512, 160)
    c.strokeStyle = BLUE
    c.lineWidth = 6
    c.strokeRect(8, 8, 496, 144)
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 ${t.length > 8 ? 36 : 56}px ${GOTHIC}`
    c.fillText(t, 256, 64)
    c.fillStyle = '#9fdcff'
    c.font = `700 26px ${GOTHIC}`
    c.fillText(en.toUpperCase(), 256, 124)
  })
}

/** Tufted red leather. */
function leatherTex() {
  return canvasTexture(
    128,
    128,
    (c) => {
      c.fillStyle = '#8e2219'
      c.fillRect(0, 0, 128, 128)
      for (let y = 8; y < 128; y += 32)
        for (let x = (y / 32) % 2 ? 24 : 8; x < 128; x += 32) {
          c.fillStyle = 'rgba(40,5,3,0.55)'
          c.beginPath()
          c.arc(x, y, 3, 0, Math.PI * 2)
          c.fill()
          c.fillStyle = 'rgba(255,170,150,0.12)'
          c.fillRect(x - 12, y - 10, 10, 8)
        }
    },
    true,
  )
}

export function BrewDogRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => brewdogPlan(it.place), [it.place])
  const { room, side } = plan
  const q = -side
  const tex = useMemo(
    () => ({
      floor: floorTex(),
      brick: brickTex(),
      dark: brickTex(true),
      plank: plankTex(),
      board: boardTex(),
      guest: guestTex(),
      neon: neonTex(),
      shield: shieldTex(),
      leather: leatherTex(),
      signs: plan.signs.map(([k]) => plaqueTex(BREWDOG.signs[k].t, BREWDOG.signs[k].en)),
    }),
    [plan],
  )
  useEffect(() => () => [tex.floor, tex.brick, tex.dark, tex.plank, tex.board, tex.guest, tex.neon, tex.shield, tex.leather, ...tex.signs].forEach((t) => t.dispose()), [tex])
  const mats = useMemo(() => {
    tex.floor.repeat.set((room.a1 - room.a0) / 2.6, (room.b1 - room.b0) / 2.6)
    return {
      floor: new THREE.MeshLambertMaterial({ map: tex.floor }),
      glass: new THREE.MeshLambertMaterial({ color: '#9fb8c2', transparent: true, opacity: 0.3, side: THREE.DoubleSide }),
      plank: new THREE.MeshLambertMaterial({ map: tex.plank }),
      board: new THREE.MeshLambertMaterial({ map: tex.board, emissive: '#ffffff', emissiveMap: tex.board, emissiveIntensity: 0.35 }),
      guest: new THREE.MeshLambertMaterial({ map: tex.guest, emissive: '#ffffff', emissiveMap: tex.guest, emissiveIntensity: 0.3 }),
      neon: new THREE.MeshBasicMaterial({ map: tex.neon, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false }),
      shield: new THREE.MeshLambertMaterial({ map: tex.shield, transparent: true, emissive: '#ffffff', emissiveMap: tex.shield, emissiveIntensity: 0.2 }),
      leather: new THREE.MeshLambertMaterial({ map: tex.leather }),
      red: new THREE.MeshLambertMaterial({ color: '#8a2a20' }),
      velvet: new THREE.MeshLambertMaterial({ color: '#7d1b2a' }),
      booth: [new THREE.MeshLambertMaterial({ color: '#3d5aa8' }), new THREE.MeshLambertMaterial({ color: '#5b3f8f' })],
      wood: new THREE.MeshLambertMaterial({ color: '#7a5233' }),
      darkWood: new THREE.MeshLambertMaterial({ color: '#3a2618' }),
      zinc: new THREE.MeshLambertMaterial({ color: '#9aa1a6' }),
      steel: new THREE.MeshLambertMaterial({ color: '#c4c9cd' }),
      black: new THREE.MeshLambertMaterial({ color: '#141518' }),
      concrete: new THREE.MeshLambertMaterial({ color: '#cfc9bf' }),
      tray: new THREE.MeshLambertMaterial({ color: '#9ea4a8', side: THREE.DoubleSide }),
      bulb: new THREE.MeshBasicMaterial({ color: '#ffc46b', toneMapped: false }),
      cord: new THREE.MeshLambertMaterial({ color: '#222' }),
      bottle: new THREE.MeshLambertMaterial({ color: '#2b4a2a' }),
      beer: new THREE.MeshLambertMaterial({ color: '#d8892c', emissive: '#6a3a0c', emissiveIntensity: 0.3 }),
      porthole: new THREE.MeshLambertMaterial({ color: '#d6dde2', emissive: '#a9c4d6', emissiveIntensity: 0.25 }),
      handle: new THREE.MeshLambertMaterial({ color: '#0e0f11' }),
      signs: tex.signs.map((map) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })),
    }
  }, [tex, room])
  // Walls (brick, the back room's in black) with the texture repeated to
  // their length.
  const walls = useMemo(() => {
    const back = plan.backB < room.b1
    const runs: [number, number, number, number, 'glass' | 'brick' | 'dark'][] = [
      [room.a0, room.b0, plan.door.a0, room.b0, 'glass'],
      [plan.door.a1, room.b0, room.a1, room.b0, 'glass'],
      [room.a0, room.b1, room.a1, room.b1, back ? 'dark' : 'brick'],
      [room.a0, room.b0, room.a0, plan.backB, 'brick'],
      [room.a1, room.b0, room.a1, plan.backB, 'brick'],
    ]
    if (back) runs.push([room.a0, plan.backB, room.a0, room.b1, 'dark'], [room.a1, plan.backB, room.a1, room.b1, 'dark'])
    return runs.map(([a0, b0, a1, b1, kind]) => {
      const len = Math.hypot(a1 - a0, b1 - b0) + 0.2
      let mat: THREE.Material = mats.glass
      if (kind !== 'glass') {
        const map = (kind === 'dark' ? tex.dark : tex.brick).clone()
        map.repeat.set(len / 2.2, WALL_H / 1.1)
        map.needsUpdate = true
        mat = new THREE.MeshLambertMaterial({ map })
      }
      return { a: (a0 + a1) / 2, b: (b0 + b1) / 2, len, ry: -Math.atan2(b1 - b0, a1 - a0), mat, glass: kind === 'glass' }
    })
  }, [room, plan, mats, tex])
  useEffect(() => () => walls.forEach((w) => !w.glass && ((w.mat as THREE.MeshLambertMaterial).map?.dispose(), w.mat.dispose())), [walls])
  useEffect(
    () => () => {
      for (const m of Object.values(mats)) for (const x of Array.isArray(m) ? m : [m]) x.dispose()
    },
    [mats],
  )
  // Two steel trays down the room with bulbs hanging off them, and a row
  // over the back room.
  const trays = useMemo(() => {
    const mid = (room.a0 + room.a1) / 2
    const w = room.a1 - room.a0
    return [mid - w / 4, mid + w / 4]
  }, [room])
  const bulbs = useMemo(() => {
    const out: [number, number, number][] = []
    trays.forEach((a, i) => {
      for (let b = 1.2 + i * 0.45; b < room.b1 - 0.6; b += 0.9) out.push([a + (noise(b * 7) - 0.5) * 0.5, b, 2.05 + noise(b * 3 + i) * 0.35])
    })
    return out
  }, [trays, room])
  const counterFace = plan.counter.a - q * 0.36
  const shieldB = (plan.counter.b0 + plan.counter.b1) / 2
  const face = (s: Box) => s.face ?? 1
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[(room.a0 + room.a1) / 2, 0.01, (room.b0 + room.b1) / 2]} material={mats.floor} receiveShadow>
        <planeGeometry args={[room.a1 - room.a0, room.b1 - room.b0]} />
      </mesh>
      {walls.map((w, i) => (
        <mesh key={i} position={[w.a, (w.glass ? WALL_H + 0.3 : WALL_H) / 2, w.b]} rotation-y={w.ry} material={w.mat}>
          <boxGeometry args={[w.len, w.glass ? WALL_H + 0.3 : WALL_H, w.glass ? 0.06 : 0.2]} />
        </mesh>
      ))}
      {plan.boxes.map((s, i) => {
        const at: [number, number, number] = [s.a, 0, s.b]
        switch (s.kind) {
          case 'counter':
            return (
              <group key={i} position={at}>
                {/* Brick front, a pale concrete top. */}
                <mesh position={[0, s.h / 2, 0]} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                  <BrickMat tex={tex.brick} w={s.hb * 2} h={s.h} />
                </mesh>
                <mesh position={[0, s.h + 0.03, 0]} material={mats.concrete}>
                  <boxGeometry args={[s.ha * 2 + 0.12, 0.06, s.hb * 2 + 0.1]} />
                </mesh>
              </group>
            )
          case 'backbar':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h / 2, 0]} material={mats.darkWood}>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                {/* A shelf of bottles and glasses on the wall above. */}
                <mesh position={[q * 0.12, 1.55, 0]} material={mats.wood}>
                  <boxGeometry args={[0.3, 0.04, s.hb * 2]} />
                </mesh>
                {Array.from({ length: Math.floor((s.hb * 2) / 0.22) }, (_, k) => (
                  <mesh key={k} position={[q * 0.12, 1.68, -s.hb + 0.11 + k * 0.22]} material={k % 3 ? mats.bottle : mats.glass}>
                    <cylinderGeometry args={[0.035, 0.04, 0.24, 8]} />
                  </mesh>
                ))}
              </group>
            )
          case 'stool':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h, 0]} material={mats.darkWood} castShadow>
                  <cylinderGeometry args={[s.ha, s.ha, 0.05, 12]} />
                </mesh>
                <mesh position={[0, s.h / 2, 0]} material={mats.black}>
                  <cylinderGeometry args={[0.03, 0.12, s.h, 6]} />
                </mesh>
              </group>
            )
          case 'table':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h, 0]} material={mats.zinc} castShadow>
                  <boxGeometry args={[s.ha * 2, 0.05, s.hb * 2]} />
                </mesh>
                <mesh position={[0, s.h / 2, 0]} material={mats.black}>
                  <boxGeometry args={[0.08, s.h, 0.08]} />
                </mesh>
                {/* A couple of beers. */}
                {[-0.2, 0.22].map((d) => (
                  <mesh key={d} position={[d * s.ha * 2, s.h + 0.09, d * 0.3]} material={mats.beer}>
                    <cylinderGeometry args={[0.04, 0.032, 0.14, 8]} />
                  </mesh>
                ))}
              </group>
            )
          case 'high':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h, 0]} material={mats.darkWood} castShadow>
                  <cylinderGeometry args={[s.ha, s.ha, 0.05, 14]} />
                </mesh>
                <mesh position={[0, s.h / 2, 0]} material={mats.black}>
                  <cylinderGeometry args={[0.04, 0.2, s.h, 8]} />
                </mesh>
              </group>
            )
          case 'bench':
            return (
              <mesh key={i} position={[s.a, s.h / 2, s.b]} material={mats.booth[i % 2]} castShadow>
                <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
              </mesh>
            )
          case 'back':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h / 2, 0]} material={mats.wood} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                {/* Scaffold-pipe rail on the aisle end, as in the photos. */}
                <mesh position={[-side * (s.ha + 0.05), s.h * 0.55, 0]} material={mats.steel}>
                  <cylinderGeometry args={[0.025, 0.025, s.h * 1.1, 6]} />
                </mesh>
              </group>
            )
          case 'chesterfield':
          case 'banquette': {
            const f = face(s)
            const mat = s.kind === 'chesterfield' ? mats.leather : mats.red
            return (
              <group key={i} position={at}>
                <mesh position={[0, 0.22, 0]} material={mat} castShadow>
                  <boxGeometry args={[s.ha * 2, 0.44, s.hb * 2]} />
                </mesh>
                <mesh position={[0, 0.62, -f * (s.hb - 0.1)]} material={mat}>
                  <boxGeometry args={[s.ha * 2, 0.4, 0.2]} />
                </mesh>
                {s.kind === 'chesterfield' &&
                  [-1, 1].map((k) => (
                    <mesh key={k} position={[k * (s.ha - 0.1), 0.55, 0]} material={mat}>
                      <boxGeometry args={[0.2, 0.3, s.hb * 2]} />
                    </mesh>
                  ))}
              </group>
            )
          }
          case 'coffee':
            return (
              <mesh key={i} position={[s.a, s.h / 2, s.b]} material={mats.darkWood} castShadow>
                <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
              </mesh>
            )
          case 'cinema': {
            // Three old cinema seats in a row, along b, facing the room.
            const f = s.face ?? 1
            return (
              <group key={i} position={at}>
                <mesh position={[-f * 0.22, 0.5, 0]} material={mats.black}>
                  <boxGeometry args={[0.08, 1.0, s.hb * 2]} />
                </mesh>
                {[-0.55, 0, 0.55].map((d) => (
                  <group key={d} position={[0, 0, d]}>
                    <mesh position={[0, 0.42, 0]} material={mats.velvet}>
                      <boxGeometry args={[0.46, 0.1, 0.46]} />
                    </mesh>
                    <mesh position={[-f * 0.18, 0.75, 0]} material={mats.velvet}>
                      <boxGeometry args={[0.1, 0.56, 0.46]} />
                    </mesh>
                  </group>
                ))}
                {[-0.83, -0.28, 0.28, 0.83].map((d) => (
                  <mesh key={d} position={[0, 0.5, d]} material={mats.black}>
                    <boxGeometry args={[0.5, 0.5, 0.05]} />
                  </mesh>
                ))}
              </group>
            )
          }
          case 'cold':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h / 2, 0]} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                  <PlankMat tex={tex.plank} />
                </mesh>
                {/* The steel door with its porthole, facing the aisle. */}
                <group position={[-q * (s.ha + 0.02), 0, 0]} rotation-y={(-q * Math.PI) / 2}>
                  <mesh position={[0, 1.0, 0]} material={mats.steel}>
                    <planeGeometry args={[0.9, 2.0]} />
                  </mesh>
                  <mesh position={[0, 1.45, 0.01]} material={mats.porthole}>
                    <circleGeometry args={[0.2, 20]} />
                  </mesh>
                </group>
              </group>
            )
          default:
            return null
        }
      })}
      {/* Tap towers: tall black columns with the blue shield, two black
          handles each. */}
      {plan.taps.map((b, i) => (
        <group key={i} position={[plan.counter.a, 1.11, b]}>
          <mesh position={[0, 0.22, 0]} material={mats.black}>
            <cylinderGeometry args={[0.035, 0.045, 0.44, 10]} />
          </mesh>
          <mesh position={[-q * 0.047, 0.3, 0]} rotation-y={(-q * Math.PI) / 2} material={mats.shield}>
            <planeGeometry args={[0.07, 0.07]} />
          </mesh>
          {[-1, 1].map((k) => (
            <mesh key={k} position={[q * 0.05, 0.47, k * 0.04]} material={mats.handle}>
              <cylinderGeometry args={[0.01, 0.014, 0.18, 6]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Glasses on the bar. */}
      {[plan.counter.b0 + 4.2, plan.counter.b0 + 5.1, plan.counter.b1 - 0.6].map((b) => (
        <mesh key={b} position={[counterFace + q * 0.12, 1.2, b]} material={mats.beer}>
          <cylinderGeometry args={[0.04, 0.032, 0.15, 8]} />
        </mesh>
      ))}
      {/* The plank board and the guest board on the bar wall, and the big
          shield between, facing into the room. */}
      <mesh position={[plan.wall - q * 0.12, 2.15, plan.board]} rotation-y={(-q * Math.PI) / 2} material={mats.board}>
        <planeGeometry args={[1.25, 1.25 * ((64 + BREWDOG.taps.length * 72) / 512)]} />
      </mesh>
      <mesh position={[plan.wall - q * 0.12, 2.2, plan.guest]} rotation-y={(-q * Math.PI) / 2} material={mats.guest}>
        <planeGeometry args={[1.3, 1.3 * ((80 + BREWDOG.guests.length * 52) / 512)]} />
      </mesh>
      <mesh position={[plan.wall - q * 0.11, 2.1, shieldB - 2.6]} rotation-y={(-q * Math.PI) / 2} material={mats.shield}>
        <planeGeometry args={[1.1, 1.1]} />
      </mesh>
      {/* The neon over the banquette. */}
      {plan.backB < room.b1 && (
        <mesh position={[(room.a0 + room.a1) / 2, 2.05, room.b1 - 0.12]} rotation-y={Math.PI} material={mats.neon}>
          <planeGeometry args={[2.2, 0.82]} />
        </mesh>
      )}
      {/* Info plaques hung over where they belong. */}
      {plan.signs.map(([k, a, b], i) =>
        b < 0 || k === 'board' || k === 'guest' || k === 'neon' ? null : (
          <mesh key={i} position={[a, WALL_H + 0.25, b]} rotation={[1.05, Math.PI, 0]} material={mats.signs[i]}>
            <planeGeometry args={[1.2, 0.375]} />
          </mesh>
        ),
      )}
      {/* Steel trays and bulbs. */}
      {trays.map((a) => (
        <mesh key={a} position={[a, 2.6, room.b1 / 2]} rotation-x={Math.PI / 2} material={mats.tray}>
          <planeGeometry args={[0.16, room.b1 - 0.4]} />
        </mesh>
      ))}
      {bulbs.map(([a, b, y], i) => (
        <group key={i} position={[a, y, b]}>
          <mesh position={[0, (2.6 - y) / 2 + 0.06, 0]} material={mats.cord}>
            <cylinderGeometry args={[0.006, 0.006, 2.6 - y, 4]} />
          </mesh>
          <mesh material={mats.bulb}>
            <sphereGeometry args={[0.055, 8, 6]} />
          </mesh>
        </group>
      ))}
      <pointLight position={[(room.a0 + room.a1) / 2, 2.6, room.b1 * 0.3]} intensity={7} distance={14} decay={1.3} color="#ffc98a" />
      <pointLight position={[(room.a0 + room.a1) / 2, 2.6, room.b1 * 0.7]} intensity={6} distance={14} decay={1.3} color="#ffbe7a" />
      <pointLight position={[plan.counter.a, 2.2, shieldB]} intensity={4} distance={8} decay={1.3} color="#fff0d8" />
      <ambientLight intensity={0.22} />
    </group>
  )
}

/** Brick on a box, repeated to its size. */
function BrickMat({ tex, w, h }: { tex: THREE.Texture; w: number; h: number }) {
  const map = useMemo(() => {
    const m = tex.clone()
    m.repeat.set(w / 2.2, h / 1.1)
    m.needsUpdate = true
    return m
  }, [tex, w, h])
  useEffect(() => () => map.dispose(), [map])
  return <meshLambertMaterial map={map} />
}

function PlankMat({ tex }: { tex: THREE.Texture }) {
  return <meshLambertMaterial map={tex} />
}
