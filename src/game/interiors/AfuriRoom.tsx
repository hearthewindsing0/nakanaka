import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { drawMountain } from '../landmarks/Afuri'
import { AFURI, afuriPlan, RISE, STEPS, type Box } from './afuri'

// Inside AFURI Roppongi Crossing, as a cutaway with low walls so the camera
// can see in, after the designer's 2014 photos: pale painted concrete walls
// with form-tie dots, dark plank floor, the long counter with its thick
// rounded orange-brown wooden top and dark front, black stools, a raised
// steel ledge where the bowls go up, and behind it the open stainless
// kitchen: noodle boilers in steam, big stock pots, the charcoal grill
// glowing under its hood, bowls stacked on the shelves; black ducts along
// the top and bare Edison bulbs hanging over the counter. The steps come up
// inside the door from the street.

const WALL_H = 2.6
const GOTHIC = '"Hiragino Kaku Gothic ProN", "Noto Sans JP", "M PLUS 1 Variable", "Yu Gothic", sans-serif'
const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif'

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

/** Painted concrete: warm off-white, faint panel joints and the round
 *  form-tie holes in a grid. */
function concreteTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      c.fillStyle = '#ece4d4'
      c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 300; i++) {
        c.fillStyle = `rgba(150,130,100,${noise(i) * 0.08})`
        c.fillRect(noise(i + 7) * 256, noise(i + 11) * 256, 6 + noise(i + 3) * 18, 4 + noise(i + 5) * 10)
      }
      c.strokeStyle = 'rgba(120,105,85,0.25)'
      c.lineWidth = 1
      c.strokeRect(0.5, 0.5, 255, 127)
      c.strokeRect(0.5, 128.5, 255, 127)
      c.fillStyle = 'rgba(110,95,78,0.55)'
      for (const y of [32, 96, 160, 224])
        for (const x of [40, 128, 216]) {
          c.beginPath()
          c.arc(x, y, 3.2, 0, Math.PI * 2)
          c.fill()
        }
    },
    true,
  )
}

/** Dark stained floorboards. */
function floorTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      for (let i = 0; i < 10; i++) {
        const n = noise(i)
        c.fillStyle = `rgb(${62 + n * 22},${42 + n * 14},${28 + n * 10})`
        c.fillRect(0, i * 25.6, 256, 25.6)
        c.fillStyle = 'rgba(15,8,4,0.5)'
        c.fillRect(0, i * 25.6, 256, 2)
        c.fillRect(((i * 97) % 200) + 20, i * 25.6, 2, 25.6)
      }
    },
    true,
  )
}

/** The menu board on the aisle wall: the bowls and their prices. */
function menuTex() {
  const m = AFURI.menu
  return canvasTexture(512, 120 + m.length * 52, (c) => {
    c.fillStyle = '#151515'
    c.fillRect(0, 0, 512, 120 + m.length * 52)
    drawMountain(c, 60, 52, 70, '#7fd1b9')
    c.fillStyle = '#ffffff'
    c.textBaseline = 'middle'
    c.font = `500 40px ${MINCHO}`
    c.fillText('阿夫利  品書き', 110, 54)
    c.fillStyle = '#7fd1b9'
    c.fillRect(20, 96, 472, 3)
    m.forEach((it, i) => {
      const y = 130 + i * 52
      c.fillStyle = it.star ? '#ffe9a8' : '#f1ede4'
      c.font = `${it.star ? 800 : 600} 28px ${GOTHIC}`
      c.textAlign = 'left'
      c.fillText(it.ja, 26, y)
      c.textAlign = 'right'
      c.font = `700 28px ${GOTHIC}`
      c.fillText(`¥${it.yen.toLocaleString('en-US')}`, 490, y)
    })
    c.textAlign = 'left'
  })
}

/** The ticket machine's face: rows of lit buttons. */
function ticketTex() {
  const m = AFURI.menu
  return canvasTexture(256, 448, (c) => {
    c.fillStyle = '#d8dadc'
    c.fillRect(0, 0, 256, 448)
    c.fillStyle = '#1b1b1d'
    c.fillRect(14, 14, 228, 40)
    c.fillStyle = '#7fd1b9'
    c.font = `700 22px ${GOTHIC}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('食券  TICKETS', 128, 35)
    for (let i = 0; i < 12; i++) {
      const x = 18 + (i % 3) * 76
      const y = 66 + Math.floor(i / 3) * 52
      const it = m[i]
      c.fillStyle = it ? (it.star ? '#ffe08a' : '#ffffff') : '#c9cbcd'
      c.fillRect(x, y, 68, 44)
      c.strokeStyle = '#8b8e91'
      c.strokeRect(x + 0.5, y + 0.5, 67, 43)
      if (!it) continue
      c.fillStyle = '#1a1a1a'
      c.font = `700 ${it.ja.length > 6 ? 9 : 11}px ${GOTHIC}`
      c.fillText(it.ja, x + 34, y + 16)
      c.font = `700 12px ${GOTHIC}`
      c.fillText(`${it.yen}`, x + 34, y + 33)
    }
    // Coin and note slots, the change cup.
    c.fillStyle = '#2a2a2c'
    c.fillRect(30, 290, 80, 12)
    c.fillRect(140, 286, 90, 20)
    c.fillStyle = '#4a4c4f'
    c.fillRect(80, 360, 96, 50)
  })
}

/** A small plaque for the info signs: white on black, a mint rule. */
function plaqueTex(t: string, en: string) {
  return canvasTexture(512, 160, (c) => {
    c.fillStyle = '#141414'
    c.fillRect(0, 0, 512, 160)
    c.fillStyle = '#7fd1b9'
    c.fillRect(0, 150, 512, 10)
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 ${t.length > 9 ? 30 : t.length > 6 ? 40 : 54}px ${GOTHIC}`
    c.fillText(t, 256, 60)
    c.fillStyle = '#bfeadc'
    c.font = `700 26px ${GOTHIC}`
    c.fillText(en.toUpperCase(), 256, 120)
  })
}

/** The seat numbers on the counter edge. */
function numberTex(n: number) {
  return canvasTexture(64, 64, (c) => {
    c.clearRect(0, 0, 64, 64)
    c.fillStyle = '#ffffff'
    c.font = `800 40px ${GOTHIC}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(String(n), 32, 34)
  })
}

export function AfuriRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => afuriPlan(it.place), [it.place])
  const { room, stairs, counter, kitchen } = plan
  const tex = useMemo(
    () => ({
      floor: floorTex(),
      wall: concreteTex(),
      menu: menuTex(),
      ticket: ticketTex(),
      signs: plan.signs.map(([k]) => plaqueTex(AFURI.signs[k].t, AFURI.signs[k].en)),
      numbers: plan.seats.map((s) => numberTex(s.n)),
    }),
    [plan],
  )
  useEffect(() => () => [tex.floor, tex.wall, tex.menu, tex.ticket, ...tex.signs, ...tex.numbers].forEach((t) => t.dispose()), [tex])
  const mats = useMemo(() => {
    tex.floor.repeat.set((room.a1 - room.a0) / 2.6, (room.b1 - room.b0) / 2.6)
    return {
      floor: new THREE.MeshLambertMaterial({ map: tex.floor }),
      glass: new THREE.MeshLambertMaterial({ color: '#9fb8c2', transparent: true, opacity: 0.28, side: THREE.DoubleSide }),
      frame: new THREE.MeshLambertMaterial({ color: '#0f0f11' }),
      top: new THREE.MeshLambertMaterial({ color: '#a2622f' }),
      topDark: new THREE.MeshLambertMaterial({ color: '#4a2a17' }),
      front: new THREE.MeshLambertMaterial({ color: '#241a14' }),
      steel: new THREE.MeshLambertMaterial({ color: '#aab0b5' }),
      steelDark: new THREE.MeshLambertMaterial({ color: '#8d9398' }),
      black: new THREE.MeshLambertMaterial({ color: '#141416' }),
      duct: new THREE.MeshLambertMaterial({ color: '#1c1c1e' }),
      seat: new THREE.MeshLambertMaterial({ color: '#1a1a1c' }),
      step: new THREE.MeshLambertMaterial({ color: '#9a9284' }),
      stepEdge: new THREE.MeshLambertMaterial({ color: '#4a463f' }),
      coal: new THREE.MeshBasicMaterial({ color: '#ff6a1a', toneMapped: false }),
      water: new THREE.MeshLambertMaterial({ color: '#3a2a1a', emissive: '#2a1a08', emissiveIntensity: 0.3 }),
      steam: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, depthWrite: false }),
      bowl: new THREE.MeshLambertMaterial({ color: '#f4f2ec' }),
      bowlBlack: new THREE.MeshLambertMaterial({ color: '#1f1f22' }),
      soup: new THREE.MeshLambertMaterial({ color: '#c99a52' }),
      cup: new THREE.MeshLambertMaterial({ color: '#d8e4ea', transparent: true, opacity: 0.7 }),
      bulb: new THREE.MeshBasicMaterial({ color: '#ffc46b', toneMapped: false }),
      cord: new THREE.MeshLambertMaterial({ color: '#222' }),
      menu: new THREE.MeshLambertMaterial({ map: tex.menu, emissive: '#ffffff', emissiveMap: tex.menu, emissiveIntensity: 0.3 }),
      ticket: new THREE.MeshLambertMaterial({ map: tex.ticket, emissive: '#ffffff', emissiveMap: tex.ticket, emissiveIntensity: 0.35 }),
      tv: new THREE.MeshBasicMaterial({ color: '#3d6fa8', toneMapped: false }),
      door: new THREE.MeshLambertMaterial({ color: '#2a2a2c' }),
      signs: tex.signs.map((map) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })),
      numbers: tex.numbers.map((map) => new THREE.MeshBasicMaterial({ map, transparent: true })),
    }
  }, [tex, room])
  // Walls: glass across the front (the door in it), painted concrete
  // elsewhere, the texture repeated to their length.
  const walls = useMemo(() => {
    const runs: [number, number, number, number, 'glass' | 'wall'][] = [
      [room.a0, room.b0, plan.door.a0, room.b0, 'glass'],
      [plan.door.a1, room.b0, room.a1, room.b0, 'glass'],
      [room.a0, room.b1, room.a1, room.b1, 'wall'],
      [room.a0, room.b0, room.a0, room.b1, 'wall'],
      [room.a1, room.b0, room.a1, room.b1, 'wall'],
    ]
    return runs.map(([a0, b0, a1, b1, kind]) => {
      const len = Math.hypot(a1 - a0, b1 - b0) + 0.2
      let mat: THREE.Material = mats.glass
      if (kind === 'wall') {
        const map = tex.wall.clone()
        map.repeat.set(len / 2.4, (WALL_H + RISE) / 2.4)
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
  // Bare bulbs on long cords over the counter, and two over the window end.
  const bulbs = useMemo(() => {
    const out: [number, number, number][] = []
    for (let b = counter.b0 + 0.4; b < counter.b1; b += 0.9) out.push([counter.a + 0.15 + (noise(b) - 0.5) * 0.1, b, 1.85 + noise(b * 3) * 0.25])
    for (let a = counter.a + 0.9; a < counter.kEnd - 0.2; a += 0.9) out.push([a, counter.end + 0.2, 1.9 + noise(a * 5) * 0.2])
    return out
  }, [counter])
  const lineA = room.a1 - 0.38
  const stepD = stairs.b1 / STEPS
  const box = (s: Box) => [s.a, 0, s.b] as [number, number, number]
  return (
    <group>
      {/* Floor: the raised shop floor, minus the stairwell. */}
      <mesh rotation-x={-Math.PI / 2} position={[(room.a0 + room.a1) / 2, 0.01, (stairs.b1 + room.b1) / 2]} material={mats.floor} receiveShadow>
        <planeGeometry args={[room.a1 - room.a0, room.b1 - stairs.b1]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[(stairs.a1 + room.a1) / 2, 0.01, stairs.b1 / 2]} material={mats.floor} receiveShadow>
        <planeGeometry args={[room.a1 - stairs.a1, stairs.b1]} />
      </mesh>
      {walls.map((w, i) => (
        <mesh key={i} position={[w.a, (WALL_H - RISE) / 2, w.b]} rotation-y={w.ry} material={w.mat}>
          <boxGeometry args={[w.len, WALL_H + RISE, w.glass ? 0.06 : 0.2]} />
        </mesh>
      ))}
      {/* The glass front's black frame: sill at floor level, mullions. */}
      <mesh position={[(room.a0 + room.a1) / 2, 0.02, room.b0]} material={mats.frame}>
        <boxGeometry args={[room.a1 - room.a0, 0.06, 0.1]} />
      </mesh>
      {[plan.door.a0, plan.door.a1, room.a1 - 0.02].map((a) => (
        <mesh key={a} position={[a, (WALL_H - RISE) / 2, room.b0]} material={mats.frame}>
          <boxGeometry args={[0.07, WALL_H + RISE, 0.1]} />
        </mesh>
      ))}
      {/* The steps up from the street, and a steel handrail on the wall. */}
      {Array.from({ length: STEPS }, (_, k) => {
        const top = -RISE + ((k + 1) * RISE) / STEPS
        return (
          <group key={k}>
            <mesh position={[(stairs.a0 + stairs.a1) / 2, (top - RISE) / 2, k * stepD + stepD / 2]} material={k % 2 ? mats.step : mats.stepEdge}>
              <boxGeometry args={[stairs.a1 - stairs.a0, top + RISE, stepD]} />
            </mesh>
          </group>
        )
      })}
      <mesh position={[stairs.a1 + 0.06, -RISE / 2, stairs.b1 / 2]} material={mats.front}>
        <boxGeometry args={[0.12, RISE, stairs.b1]} />
      </mesh>
      <mesh position={[stairs.a0 + 0.04, 0.9 - RISE / 2, stairs.b1 / 2]} rotation-x={Math.atan2(RISE, stairs.b1)} material={mats.steel}>
        <boxGeometry args={[0.04, 0.04, Math.hypot(stairs.b1, RISE)]} />
      </mesh>
      {plan.boxes.map((s, i) => {
        switch (s.kind) {
          case 'counter':
            return (
              <group key={i} position={box(s)}>
                {/* Dark wood front, the thick orange-brown top with its
                    rounded edge standing proud. */}
                <mesh position={[0, (s.h - 0.06) / 2, 0]} material={mats.front} castShadow>
                  <boxGeometry args={[s.ha * 2 - 0.06, s.h - 0.06, s.hb * 2 - 0.06]} />
                </mesh>
                <mesh position={[0, s.h - 0.03, 0]} material={mats.top} castShadow>
                  <boxGeometry args={[s.ha * 2 + 0.08, 0.07, s.hb * 2 + 0.08]} />
                </mesh>
                <mesh position={[0, s.h + 0.006, 0]} material={mats.topDark}>
                  <boxGeometry args={[s.ha * 2 - 0.04, 0.01, s.hb * 2 - 0.04]} />
                </mesh>
              </group>
            )
          case 'ledge':
            return (
              <group key={i}>
                <mesh position={[s.a, (s.h + 0.86) / 2, s.b]} material={mats.front}>
                  <boxGeometry args={[s.ha * 2, s.h - 0.86, s.hb * 2]} />
                </mesh>
                <mesh position={[s.a, s.h + 0.01, s.b]} material={mats.steelDark}>
                  <boxGeometry args={[s.ha * 2 + 0.06, 0.02, s.hb * 2 + 0.06]} />
                </mesh>
              </group>
            )
          case 'stool':
            return (
              <group key={i} position={box(s)}>
                <mesh position={[0, s.h, 0]} material={mats.seat} castShadow>
                  <cylinderGeometry args={[s.ha, s.ha, 0.08, 14]} />
                </mesh>
                <mesh position={[0, s.h / 2, 0]} material={mats.black}>
                  <cylinderGeometry args={[0.03, 0.03, s.h, 6]} />
                </mesh>
                <mesh position={[0, 0.02, 0]} material={mats.black}>
                  <cylinderGeometry args={[0.15, 0.17, 0.04, 12]} />
                </mesh>
                <mesh position={[0, 0.22, 0]} rotation-x={Math.PI / 2} material={mats.black}>
                  <torusGeometry args={[0.13, 0.012, 4, 14]} />
                </mesh>
              </group>
            )
          case 'line':
            return (
              <mesh key={i} position={[s.a, s.h / 2, s.b]} material={mats.steel} castShadow>
                <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
              </mesh>
            )
          case 'boiler':
            // The noodle boiler: a steel tank of bubbling water with the
            // strainer baskets (てぼ) hooked in, steam rising.
            return (
              <group key={i} position={box(s)}>
                <mesh position={[0, s.h / 2, 0]} material={mats.steelDark}>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                <mesh position={[0, s.h + 0.005, 0]} rotation-x={-Math.PI / 2} material={mats.water}>
                  <planeGeometry args={[s.ha * 1.6, s.hb * 1.7]} />
                </mesh>
                {[-0.3, -0.1, 0.1, 0.3].map((d) => (
                  <group key={d} position={[0, s.h, d * s.hb * 2]}>
                    <mesh position={[0, 0.02, 0]} material={mats.steel}>
                      <cylinderGeometry args={[0.07, 0.06, 0.12, 10, 1, true]} />
                    </mesh>
                    <mesh position={[-0.2, 0.1, 0]} rotation-z={Math.PI / 2.6} material={mats.black}>
                      <cylinderGeometry args={[0.012, 0.012, 0.3, 4]} />
                    </mesh>
                  </group>
                ))}
                {[0, 1, 2].map((k) => (
                  <mesh key={k} position={[(k - 1) * 0.12, s.h + 0.35 + k * 0.25, (k - 1) * 0.15]} material={mats.steam}>
                    <sphereGeometry args={[0.18 + k * 0.06, 8, 6]} />
                  </mesh>
                ))}
              </group>
            )
          case 'pots':
            // Big stock pots on a low range.
            return (
              <group key={i} position={box(s)}>
                <mesh position={[0, s.h / 2, 0]} material={mats.black}>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                {[-0.3, 0.3].map((d) => (
                  <mesh key={d} position={[0, s.h + 0.25, d * s.hb * 1.6]} material={mats.steel} castShadow>
                    <cylinderGeometry args={[0.24, 0.24, 0.5, 16]} />
                  </mesh>
                ))}
                <mesh position={[0, s.h + 0.8, 0]} material={mats.steam}>
                  <sphereGeometry args={[0.25, 8, 6]} />
                </mesh>
              </group>
            )
          case 'grill':
            // The charcoal grill (炭火焼台): glowing coals under a grate,
            // the pork on it, a black hood above.
            return (
              <group key={i} position={box(s)}>
                <mesh position={[0, s.h / 2, 0]} material={mats.steelDark}>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                <mesh position={[0, s.h + 0.005, 0]} rotation-x={-Math.PI / 2} material={mats.coal}>
                  <planeGeometry args={[s.ha * 1.5, s.hb * 1.6]} />
                </mesh>
                {[-0.2, 0, 0.2].map((d) => (
                  <mesh key={d} position={[-0.05, s.h + 0.04, d * s.hb * 2]} rotation-z={Math.PI / 2} material={mats.topDark}>
                    <cylinderGeometry args={[0.04, 0.04, 0.3, 8]} />
                  </mesh>
                ))}
                <mesh position={[0.1, 2.3, 0]} material={mats.duct}>
                  <boxGeometry args={[s.ha * 2, 0.35, s.hb * 2 + 0.2]} />
                </mesh>
                <pointLight position={[-0.1, s.h + 0.25, 0]} color="#ff7a2a" intensity={2.5} distance={2.5} decay={1.6} />
              </group>
            )
          case 'shelf':
            return (
              <group key={i} position={box(s)}>
                <mesh position={[0, s.h / 2, 0]} material={mats.steel}>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                {Array.from({ length: Math.max(1, Math.floor((s.ha * 2) / 0.3)) }, (_, k) => (
                  <group key={k} position={[-s.ha + 0.15 + k * 0.3, s.h, 0]}>
                    {[0, 1, 2, 3].map((j) => (
                      <mesh key={j} position={[0, 0.04 + j * 0.07, 0]} material={k % 2 ? mats.bowlBlack : mats.bowl}>
                        <cylinderGeometry args={[0.11, 0.06, 0.07, 12]} />
                      </mesh>
                    ))}
                  </group>
                ))}
              </group>
            )
          case 'ticket':
            // The ticket machine, face to the room.
            return (
              <group key={i} position={box(s)}>
                <mesh position={[0, s.h / 2, 0]} material={mats.steelDark} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                <mesh position={[0, s.h * 0.55, s.hb + 0.005]} material={mats.ticket}>
                  <planeGeometry args={[s.ha * 1.8, s.h * 0.7]} />
                </mesh>
              </group>
            )
          case 'water':
            // A water cooler and stacked cups.
            return (
              <group key={i} position={box(s)}>
                <mesh position={[0, 0.45, 0]} material={mats.steel}>
                  <boxGeometry args={[s.ha * 2, 0.9, s.hb * 2]} />
                </mesh>
                <mesh position={[0, 0.98, -0.08]} material={mats.cup}>
                  <cylinderGeometry args={[0.035, 0.03, 0.16, 8]} />
                </mesh>
                <mesh position={[0, 0.98, 0.08]} material={mats.cup}>
                  <cylinderGeometry args={[0.035, 0.03, 0.16, 8]} />
                </mesh>
              </group>
            )
          default:
            return null
        }
      })}
      {/* Seat numbers on the counter edge, and a bowl, a jug of water and a
          cup at some places. */}
      {plan.seats.map((s, i) => {
        const [a, b] = s.at
        const pos: [number, number, number] = s.end ? [a, 0.86, counter.end - 0.005] : [counter.a - 0.005, 0.86, b]
        return (
          <mesh key={i} position={pos} rotation-y={s.end ? Math.PI : -Math.PI / 2} material={mats.numbers[i]}>
            <planeGeometry args={[0.1, 0.1]} />
          </mesh>
        )
      })}
      {plan.seats
        .filter((_, i) => i % 3 !== 1)
        .map((s, i) => {
          const at: [number, number, number] = s.end ? [s.at[0], 0.95, counter.end + 0.2] : [counter.a + 0.2, 0.95, s.at[1]]
          return (
            <group key={i} position={at}>
              <mesh material={mats.bowlBlack}>
                <cylinderGeometry args={[0.1, 0.055, 0.08, 14]} />
              </mesh>
              <mesh position={[0, 0.041, 0]} rotation-x={-Math.PI / 2} material={mats.soup}>
                <circleGeometry args={[0.09, 14]} />
              </mesh>
              <mesh position={s.end ? [0.17, 0.02, 0] : [0, 0.02, 0.17]} material={mats.cup}>
                <cylinderGeometry args={[0.03, 0.025, 0.1, 8]} />
              </mesh>
            </group>
          )
        })}
      {/* The menu board on the aisle wall by the steps, a little TV high on
          the back wall, the staff door and the restroom door at the back. */}
      <mesh position={[room.a0 + 0.11, 1.55, counter.end + 1.6]} rotation-y={Math.PI / 2} material={mats.menu}>
        <planeGeometry args={[0.9, 0.9 * ((120 + AFURI.menu.length * 52) / 512)]} />
      </mesh>
      <mesh position={[(room.a0 + room.a1) / 2 - 0.4, 2.15, room.b1 - 0.12]} rotation-y={Math.PI} material={mats.tv}>
        <planeGeometry args={[0.7, 0.4]} />
      </mesh>
      <mesh position={[room.a0 + 0.11, 1.0, room.b1 - 0.6]} rotation-y={Math.PI / 2} material={mats.door}>
        <planeGeometry args={[0.75, 2.0]} />
      </mesh>
      {/* Black ducts along the top of both long walls, and across the back. */}
      {[room.a0 + 0.25, room.a1 - 0.3].map((a, k) => (
        <mesh key={a} position={[a, WALL_H - 0.1, (room.b0 + room.b1) / 2]} rotation-x={Math.PI / 2} material={mats.duct}>
          <cylinderGeometry args={[0.13 + k * 0.05, 0.13 + k * 0.05, room.b1 - room.b0 - 0.3, 10]} />
        </mesh>
      ))}
      {/* The kitchen's hood over the boilers and pots. */}
      <mesh position={[lineA + 0.1, 2.35, (plan.line.boiler + plan.line.pots) / 2]} material={mats.duct}>
        <boxGeometry args={[0.6, 0.3, plan.line.pots - plan.line.boiler + 1.2]} />
      </mesh>
      {/* Info plaques hung over where they belong. */}
      {plan.signs.map(([, a, b], i) => (
        <mesh key={i} position={[a, WALL_H + 0.2, b]} rotation={[1.05, Math.PI, 0]} material={mats.signs[i]}>
          <planeGeometry args={[1.1, 0.34]} />
        </mesh>
      ))}
      {bulbs.map(([a, b, y], i) => (
        <group key={i} position={[a, y, b]}>
          <mesh position={[0, (WALL_H - y) / 2 + 0.06, 0]} material={mats.cord}>
            <cylinderGeometry args={[0.006, 0.006, WALL_H - y, 4]} />
          </mesh>
          <mesh material={mats.bulb}>
            <sphereGeometry args={[0.06, 8, 6]} />
          </mesh>
        </group>
      ))}
      <pointLight position={[counter.a, 2.2, room.b1 * 0.3]} intensity={6} distance={10} decay={1.3} color="#ffd29a" />
      <pointLight position={[counter.a, 2.2, room.b1 * 0.7]} intensity={6} distance={10} decay={1.3} color="#ffd29a" />
      <pointLight position={[(kitchen.a0 + kitchen.a1) / 2, 2.4, (kitchen.b0 + kitchen.b1) / 2]} intensity={2.5} distance={8} decay={1.4} color="#f4f6ff" />
      <pointLight position={[0, 1.2, 0.6]} intensity={2} distance={4} decay={1.4} color="#fff0d8" />
      <ambientLight intensity={0.25} />
    </group>
  )
}
