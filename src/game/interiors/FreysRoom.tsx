import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { FREYS_RED } from '../landmarks/Freys'
import { FREYS, freysPlan, type Box } from './freys'

// Inside Frey's Famous Pizzeria, as a cutaway with low walls so the camera
// can see in: white plaster walls and a warm plank floor; the long high
// counter with its pale wood top and cream stools with navy seats; behind
// it the kitchen bench with the chrome lever espresso machine, open white
// shelves and the marble for the dough; the brick wood-fired oven in
// the back corner, fire in its mouth and firewood stacked underneath, its
// flue going up into the ceiling; a glass case of toppings on the counter;
// the hand-written menu; two little dark wood tables by the window; bright
// ceiling light.

const WALL_H = 2.7
const SANS = '"Helvetica Neue", Arial, "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'
const MARKER = '"Marker Felt", "Comic Sans MS", "Chalkboard SE", "Hiragino Maru Gothic ProN", sans-serif'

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

/** Warm oak floorboards. */
function floorTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      for (let i = 0; i < 8; i++) {
        const n = noise(i + 3)
        c.fillStyle = `rgb(${150 + n * 30},${104 + n * 22},${64 + n * 14})`
        c.fillRect(0, i * 32, 256, 32)
        c.fillStyle = 'rgba(60,35,15,0.45)'
        c.fillRect(0, i * 32, 256, 2)
        c.fillRect(((i * 83) % 200) + 20, i * 32, 2, 32)
      }
    },
    true,
  )
}

/** Rough white plaster. */
function plasterTex() {
  return canvasTexture(
    128,
    128,
    (c) => {
      c.fillStyle = '#f2efe9'
      c.fillRect(0, 0, 128, 128)
      for (let i = 0; i < 260; i++) {
        c.fillStyle = `rgba(${noise(i) > 0.5 ? '255,255,255' : '160,150,140'},${0.08 + noise(i + 9) * 0.1})`
        c.fillRect(noise(i * 3) * 128, noise(i * 7) * 128, 2 + noise(i * 5) * 6, 2 + noise(i * 11) * 4)
      }
    },
    true,
  )
}

/** White marble with grey veins and a dusting of flour. */
function marbleTex() {
  return canvasTexture(256, 128, (c) => {
    c.fillStyle = '#ecebe7'
    c.fillRect(0, 0, 256, 128)
    c.strokeStyle = 'rgba(120,120,125,0.35)'
    for (let k = 0; k < 6; k++) {
      c.lineWidth = 1 + noise(k) * 1.5
      c.beginPath()
      c.moveTo(noise(k * 5) * 256, 0)
      c.bezierCurveTo(noise(k * 7) * 256, 40, noise(k * 9) * 256, 90, noise(k * 13) * 256, 128)
      c.stroke()
    }
    for (let i = 0; i < 400; i++) {
      c.fillStyle = 'rgba(255,255,255,0.6)'
      c.fillRect(60 + noise(i) * 140, 20 + noise(i + 77) * 90, 2, 2)
    }
  })
}

/** Old red brick with pale mortar, for the oven. */
function brickTex() {
  return canvasTexture(
    256,
    128,
    (c) => {
      c.fillStyle = '#d8cdbb'
      c.fillRect(0, 0, 256, 128)
      const bh = 16
      for (let r = 0; r < 128 / bh; r++) {
        const off = r % 2 ? 16 : 0
        for (let x = -off; x < 256; x += 32) {
          const k = r * 17 + x
          const l = 0.8 + noise(k) * 0.35
          c.fillStyle = `rgb(${Math.round(150 * l)},${Math.round(62 * l)},${Math.round(42 * l)})`
          c.fillRect(x + 1.5, r * bh + 1.5, 29, bh - 3)
          c.fillStyle = `rgba(30,15,10,${0.1 + noise(k + 9) * 0.25})`
          c.fillRect(x + 1.5, r * bh + 1.5, 29, 3)
        }
      }
      // Soot round the top, where the heat comes out.
      const g = c.createLinearGradient(0, 0, 0, 128)
      g.addColorStop(0, 'rgba(20,12,8,0.35)')
      g.addColorStop(0.5, 'rgba(20,12,8,0)')
      c.fillStyle = g
      c.fillRect(0, 0, 256, 128)
    },
    true,
  )
}

/** The mouth of the oven: an arch of firelight. */
function fireTex() {
  return canvasTexture(128, 128, (c) => {
    c.clearRect(0, 0, 128, 128)
    const g = c.createRadialGradient(64, 110, 6, 64, 96, 70)
    g.addColorStop(0, '#fff3c0')
    g.addColorStop(0.35, '#ffb347')
    g.addColorStop(0.75, '#d9531e')
    g.addColorStop(1, '#5a1a08')
    c.fillStyle = g
    c.beginPath()
    c.moveTo(8, 128)
    c.lineTo(8, 70)
    c.arc(64, 70, 56, Math.PI, 0)
    c.lineTo(120, 128)
    c.closePath()
    c.fill()
  })
}

/** The hand-written menu: red and blue marker on white paper. */
function menuTex() {
  return canvasTexture(320, 440, (c) => {
    c.fillStyle = '#fbfaf6'
    c.fillRect(0, 0, 320, 440)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = FREYS_RED
    c.font = `700 40px ${MARKER}`
    c.fillText("FREY'S", 160, 44)
    c.strokeStyle = '#2a5bb5'
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(90, 70)
    c.lineTo(230, 70)
    c.stroke()
    FREYS.pizzas.slice(0, 4).forEach((p, i) => {
      const y = 112 + i * 72
      c.fillStyle = FREYS_RED
      c.font = `700 30px ${MARKER}`
      c.fillText(p.en, 160, y)
      c.fillStyle = '#2a5bb5'
      c.font = `600 15px ${SANS}`
      c.fillText(p.ja, 160, y - 24)
      c.font = `500 13px ${SANS}`
      c.fillText(p.what.length > 40 ? `${p.what.slice(0, 38)}…` : p.what, 160, y + 24)
    })
    c.fillStyle = '#2a5bb5'
    c.font = `700 20px ${MARKER}`
    c.fillText('Salad & Espresso Set', 160, 404)
  })
}

/** A poster on the wall: a pizza and a slogan, in the shop's colors. */
function posterTex() {
  return canvasTexture(200, 280, (c) => {
    c.fillStyle = '#f4b8c6'
    c.fillRect(0, 0, 200, 280)
    c.fillStyle = '#fff6ec'
    c.beginPath()
    c.arc(100, 120, 70, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#d63a2f'
    c.beginPath()
    c.arc(100, 120, 56, 0, Math.PI * 2)
    c.fill()
    for (let k = 0; k < 7; k++) {
      c.fillStyle = k % 2 ? '#f7f1e3' : '#2f7a3a'
      c.beginPath()
      c.arc(100 + Math.cos(k * 2.4) * 34, 120 + Math.sin(k * 2.4) * 30, k % 2 ? 10 : 6, 0, Math.PI * 2)
      c.fill()
    }
    c.fillStyle = '#1d2c6b'
    c.textAlign = 'center'
    c.font = `900 22px ${SANS}`
    c.fillText('NAPOLI', 100, 222)
    c.font = `700 14px ${SANS}`
    c.fillText('via NEW YORK', 100, 246)
  })
}

/** A small plaque for the info signs: white on Frey's red. */
function plaqueTex(t: string, en: string) {
  return canvasTexture(512, 160, (c) => {
    c.fillStyle = FREYS_RED
    c.fillRect(0, 0, 512, 160)
    c.strokeStyle = '#ffffff'
    c.lineWidth = 6
    c.strokeRect(8, 8, 496, 144)
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 ${t.length > 8 ? 36 : 56}px ${SANS}`
    c.fillText(t, 256, 64)
    c.fillStyle = '#ffe2e6'
    c.font = `700 26px ${SANS}`
    c.fillText(en.toUpperCase(), 256, 124)
  })
}

/** A pizza on its plate, from above. */
function pizzaTex() {
  return canvasTexture(128, 128, (c) => {
    c.clearRect(0, 0, 128, 128)
    c.fillStyle = '#ffffff'
    c.beginPath()
    c.arc(64, 64, 63, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#d9a35c'
    c.beginPath()
    c.arc(64, 64, 52, 0, Math.PI * 2)
    c.fill()
    for (let k = 0; k < 14; k++) {
      c.fillStyle = 'rgba(60,30,10,0.6)'
      c.beginPath()
      c.arc(64 + Math.cos(k * 0.45) * 49, 64 + Math.sin(k * 0.45) * 49, 3 + noise(k) * 3, 0, Math.PI * 2)
      c.fill()
    }
    c.fillStyle = '#c8381f'
    c.beginPath()
    c.arc(64, 64, 42, 0, Math.PI * 2)
    c.fill()
    for (let k = 0; k < 9; k++) {
      c.fillStyle = '#f6f0e0'
      c.beginPath()
      c.arc(64 + (noise(k) - 0.5) * 60, 64 + (noise(k + 20) - 0.5) * 60, 7, 0, Math.PI * 2)
      c.fill()
    }
    for (let k = 0; k < 4; k++) {
      c.fillStyle = '#2f7a3a'
      c.beginPath()
      c.ellipse(64 + (noise(k + 40) - 0.5) * 50, 64 + (noise(k + 60) - 0.5) * 50, 6, 3, k, 0, Math.PI * 2)
      c.fill()
    }
  })
}

export function FreysRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => freysPlan(it.place), [it.place])
  const { room, side, oven } = plan
  const W = room.a1 - room.a0
  const tex = useMemo(
    () => ({
      floor: floorTex(),
      plaster: plasterTex(),
      marble: marbleTex(),
      brick: brickTex(),
      fire: fireTex(),
      menu: menuTex(),
      poster: posterTex(),
      pizza: pizzaTex(),
      signs: plan.signs.map(([k]) => plaqueTex(FREYS.signs[k].t, FREYS.signs[k].en)),
    }),
    [plan],
  )
  useEffect(() => () => [tex.floor, tex.plaster, tex.marble, tex.brick, tex.fire, tex.menu, tex.poster, tex.pizza, ...tex.signs].forEach((t) => t.dispose()), [tex])
  const mats = useMemo(() => {
    tex.floor.repeat.set(W / 2.4, (room.b1 - room.b0) / 2.4)
    tex.plaster.repeat.set(3, 1)
    tex.brick.repeat.set(3, 1.5)
    return {
      floor: new THREE.MeshLambertMaterial({ map: tex.floor }),
      wall: new THREE.MeshLambertMaterial({ map: tex.plaster }),
      glass: new THREE.MeshLambertMaterial({ color: '#b8ccd2', transparent: true, opacity: 0.28, side: THREE.DoubleSide }),
      red: new THREE.MeshLambertMaterial({ color: FREYS_RED }),
      top: new THREE.MeshLambertMaterial({ color: '#b98d5c' }),
      cream: new THREE.MeshLambertMaterial({ color: '#efe9dc' }),
      navy: new THREE.MeshLambertMaterial({ color: '#1f2a44' }),
      darkWood: new THREE.MeshLambertMaterial({ color: '#4a3020' }),
      wood: new THREE.MeshLambertMaterial({ color: '#8a5a32' }),
      log: new THREE.MeshLambertMaterial({ color: '#7a5634' }),
      marble: new THREE.MeshLambertMaterial({ map: tex.marble }),
      stainless: new THREE.MeshLambertMaterial({ color: '#c9cdd1' }),
      chrome: new THREE.MeshPhongMaterial({ color: '#dfe3e6', shininess: 90, specular: '#ffffff' }),
      black: new THREE.MeshLambertMaterial({ color: '#141518' }),
      ovenBrick: new THREE.MeshLambertMaterial({ map: tex.brick }),
      soot: new THREE.MeshLambertMaterial({ color: '#2a1d16' }),
      fire: new THREE.MeshBasicMaterial({ map: tex.fire, transparent: true, toneMapped: false }),
      white: new THREE.MeshLambertMaterial({ color: '#fbfaf7' }),
      shelf: new THREE.MeshLambertMaterial({ color: '#f7f5f0' }),
      bottle: new THREE.MeshLambertMaterial({ color: '#4a2d14' }),
      wine: new THREE.MeshLambertMaterial({ color: '#2b3a1e' }),
      jar: new THREE.MeshLambertMaterial({ color: '#d8c49a' }),
      beer: new THREE.MeshLambertMaterial({ color: '#d99a3a', emissive: '#6a3a0c', emissiveIntensity: 0.25 }),
      menu: new THREE.MeshLambertMaterial({ map: tex.menu }),
      poster: new THREE.MeshLambertMaterial({ map: tex.poster }),
      pizza: new THREE.MeshLambertMaterial({ map: tex.pizza, transparent: true, alphaTest: 0.4 }),
      toppings: ['#c8381f', '#f3eedf', '#2f7a3a', '#8a5a3a', '#e6c14a', '#7b2a1e'].map((color) => new THREE.MeshLambertMaterial({ color })),
      ceiling: new THREE.MeshLambertMaterial({ color: '#e7e4dd' }),
      lamp: new THREE.MeshBasicMaterial({ color: '#fff8ea', toneMapped: false }),
      signs: tex.signs.map((map) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })),
    }
  }, [tex, room, W])
  useEffect(
    () => () => {
      for (const m of Object.values(mats)) for (const x of Array.isArray(m) ? m : [m]) x.dispose()
    },
    [mats],
  )
  // Walls: glass either side of the door in front, white plaster round
  // the rest.
  const walls = useMemo(() => {
    const runs: [number, number, number, number, boolean][] = [
      [room.a0, room.b0, plan.door.a0, room.b0, true],
      [plan.door.a1, room.b0, room.a1, room.b0, true],
      [room.a0, room.b1, room.a1, room.b1, false],
      [room.a0, room.b0, room.a0, room.b1, false],
      [room.a1, room.b0, room.a1, room.b1, false],
    ]
    return runs.map(([a0, b0, a1, b1, glass]) => ({ a: (a0 + a1) / 2, b: (b0 + b1) / 2, len: Math.hypot(a1 - a0, b1 - b0) + 0.2, ry: -Math.atan2(b1 - b0, a1 - a0), glass }))
  }, [room, plan])
  const inK = (d: number) => plan.wall - side * d
  const face = (s: Box) => s.face ?? 1
  // Pizzas waiting on the counter, and a couple at the tables.
  const counterSpots = useMemo(() => {
    const st = plan.boxes.filter((s) => s.kind === 'stool' && s.b > 1.5)
    return st.filter((_, i) => i % 3 !== 2).map((s) => s.b)
  }, [plan])
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[(room.a0 + room.a1) / 2, 0.01, (room.b0 + room.b1) / 2]} material={mats.floor} receiveShadow>
        <planeGeometry args={[W, room.b1 - room.b0]} />
      </mesh>
      {walls.map((w, i) => (
        <group key={i}>
          <mesh position={[w.a, (w.glass ? WALL_H + 0.3 : WALL_H) / 2, w.b]} rotation-y={w.ry} material={w.glass ? mats.glass : mats.wall}>
            <boxGeometry args={[w.len, w.glass ? WALL_H + 0.3 : WALL_H, w.glass ? 0.05 : 0.2]} />
          </mesh>
          {w.glass && (
            // Red window frames: sill, head and mullions.
            <>
              <mesh position={[w.a, 0.2, w.b]} rotation-y={w.ry} material={mats.red}>
                <boxGeometry args={[w.len, 0.4, 0.1]} />
              </mesh>
              <mesh position={[w.a, 2.3, w.b]} rotation-y={w.ry} material={mats.red}>
                <boxGeometry args={[w.len, 0.07, 0.1]} />
              </mesh>
            </>
          )}
        </group>
      ))}
      {/* The door frame, red. */}
      {[plan.door.a0, plan.door.a1].map((a) => (
        <mesh key={a} position={[a, 1.15, 0]} material={mats.red}>
          <boxGeometry args={[0.07, 2.3, 0.12]} />
        </mesh>
      ))}
      {plan.boxes.map((s, i) => {
        const at: [number, number, number] = [s.a, 0, s.b]
        switch (s.kind) {
          case 'counter':
            return (
              <group key={i} position={at}>
                {/* Cream front, a pale wood top that overhangs the guest side. */}
                <mesh position={[0, s.h / 2, 0]} material={mats.cream} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                <mesh position={[0, 0.1, 0]} material={mats.wood}>
                  <boxGeometry args={[s.ha * 2 + 0.02, 0.2, s.hb * 2 + 0.02]} />
                </mesh>
                <mesh position={[-side * 0.08, s.h + 0.025, 0]} material={mats.top} castShadow>
                  <boxGeometry args={[s.ha * 2 + 0.2, 0.05, s.hb * 2 + 0.08]} />
                </mesh>
                {/* A low glass guard on the kitchen side. */}
                <mesh position={[side * (s.ha - 0.05), s.h + 0.2, 0]} material={mats.glass}>
                  <boxGeometry args={[0.02, 0.35, s.hb * 2]} />
                </mesh>
              </group>
            )
          case 'kitchen':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h / 2, 0]} material={mats.stainless} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
              </group>
            )
          case 'marble':
            return (
              <group key={i} position={at}>
                <mesh position={[0, (s.h - 0.06) / 2, 0]} material={mats.stainless}>
                  <boxGeometry args={[s.ha * 2, s.h - 0.06, s.hb * 2]} />
                </mesh>
                <mesh position={[0, s.h - 0.03, 0]} material={mats.marble} castShadow>
                  <boxGeometry args={[s.ha * 2 + 0.04, 0.06, s.hb * 2 + 0.04]} />
                </mesh>
                {/* A ball of dough and a stack of wooden dough boxes. */}
                <mesh position={[0, s.h + 0.04, -s.hb * 0.3]} material={mats.cream}>
                  <sphereGeometry args={[0.07, 10, 6]} />
                </mesh>
                <mesh position={[side * 0.1, s.h + 0.12, s.hb * 0.5]} material={mats.log}>
                  <boxGeometry args={[0.4, 0.24, 0.3]} />
                </mesh>
              </group>
            )
          case 'espresso': {
            const y = 0.9
            return (
              <group key={i} position={[s.a, y, s.b]}>
                <mesh position={[0, s.h / 2, 0]} material={mats.chrome} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                {/* Two lever groups facing the counter. */}
                {[-0.15, 0.15].map((d) => (
                  <group key={d} position={[-side * (s.ha + 0.02), s.h * 0.55, d]}>
                    <mesh material={mats.chrome}>
                      <cylinderGeometry args={[0.04, 0.04, 0.12, 8]} />
                    </mesh>
                    <mesh position={[0, 0.25, 0]} material={mats.black}>
                      <cylinderGeometry args={[0.015, 0.015, 0.4, 6]} />
                    </mesh>
                  </group>
                ))}
                {[-0.2, -0.1, 0, 0.1].map((d) => (
                  <mesh key={d} position={[0, s.h + 0.04, d]} material={mats.white}>
                    <cylinderGeometry args={[0.03, 0.025, 0.06, 8]} />
                  </mesh>
                ))}
              </group>
            )
          }
          case 'shelf':
            return (
              <group key={i} position={at}>
                {[1.45, 1.85].map((y, k) => (
                  <group key={y}>
                    <mesh position={[0, y, 0]} material={mats.shelf}>
                      <boxGeometry args={[0.26, 0.03, s.hb * 2]} />
                    </mesh>
                    {Array.from({ length: Math.floor((s.hb * 2) / 0.16) }, (_, j) => (
                      <mesh key={j} position={[-side * 0.02, y + 0.1, -s.hb + 0.08 + j * 0.16]} material={(j + k) % 3 === 0 ? mats.wine : (j + k) % 3 === 1 ? mats.jar : mats.white}>
                        <cylinderGeometry args={[0.035, 0.04, (j + k) % 3 === 0 ? 0.28 : 0.16, 8]} />
                      </mesh>
                    ))}
                  </group>
                ))}
              </group>
            )
          case 'case':
            return (
              <group key={i} position={[s.a, 1.07, s.b]}>
                <mesh position={[0, s.h / 2, 0]} material={mats.glass}>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                <mesh position={[0, 0.02, 0]} material={mats.stainless}>
                  <boxGeometry args={[s.ha * 2, 0.04, s.hb * 2]} />
                </mesh>
                {mats.toppings.map((m, k) => (
                  <mesh key={k} position={[((k % 2) - 0.5) * s.ha, 0.07, -s.hb + 0.14 + Math.floor(k / 2) * ((s.hb * 2 - 0.28) / 2)]} material={m}>
                    <boxGeometry args={[s.ha * 0.85, 0.06, 0.2]} />
                  </mesh>
                ))}
              </group>
            )
          case 'oven': {
            // A brick dome on a brick base, firewood stacked in the niche
            // under it, an arched mouth with the fire inside towards the
            // front, and the black flue to the ceiling.
            const r = s.ha
            return (
              <group key={i} position={at}>
                <mesh position={[0, 0.45, 0]} material={mats.ovenBrick} castShadow>
                  <boxGeometry args={[r * 2, 0.9, r * 2]} />
                </mesh>
                <mesh position={[0, 0.4, -r + 0.2]} material={mats.soot}>
                  <boxGeometry args={[r * 1.2, 0.6, 0.42]} />
                </mesh>
                {[0, 1, 2].map((k) => (
                  <mesh key={k} position={[0, 0.17 + k * 0.13, -r - 0.005]} rotation-z={Math.PI / 2} material={mats.log}>
                    <boxGeometry args={[0.12, r * 1.1, 0.2]} />
                  </mesh>
                ))}
                <mesh position={[0, 0.92, 0]} material={mats.marble}>
                  <boxGeometry args={[r * 2 + 0.06, 0.05, r * 2 + 0.06]} />
                </mesh>
                <mesh position={[0, 0.95 + (s.h - 0.95) * 0.35, 0]} material={mats.ovenBrick} castShadow>
                  <cylinderGeometry args={[r, r, (s.h - 0.95) * 0.7, 24]} />
                </mesh>
                <mesh position={[0, 0.95 + (s.h - 0.95) * 0.7, 0]} scale={[1, ((s.h - 0.95) * 0.3 + 0.25) / r, 1]} material={mats.ovenBrick}>
                  <sphereGeometry args={[r, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                </mesh>
                <mesh position={[0, 1.15, -r - 0.005]} rotation-y={Math.PI} material={mats.fire}>
                  <planeGeometry args={[r * 0.9, r * 0.75]} />
                </mesh>
                <mesh position={[0, 1.15 + r * 0.075, -r - 0.03]} material={mats.ovenBrick}>
                  <torusGeometry args={[r * 0.5, 0.07, 6, 16, Math.PI]} />
                </mesh>
                <mesh position={[0, 0.98, -r - 0.1]} material={mats.marble}>
                  <boxGeometry args={[r * 1.0, 0.04, 0.22]} />
                </mesh>
                <mesh position={[0, s.h + (WALL_H + 0.6 - s.h) / 2, 0]} material={mats.black}>
                  <cylinderGeometry args={[0.13, 0.13, WALL_H + 0.6 - s.h, 10]} />
                </mesh>
                <pointLight position={[0, 1.15, -r - 0.4]} intensity={2.4} distance={3.5} decay={1.6} color="#ff8a3a" />
              </group>
            )
          }
          case 'stool':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h, 0]} material={mats.navy} castShadow>
                  <cylinderGeometry args={[s.ha, s.ha, 0.05, 12]} />
                </mesh>
                {[-1, 1].map((x) =>
                  [-1, 1].map((z) => (
                    <mesh key={`${x}${z}`} position={[x * 0.12, s.h / 2, z * 0.12]} material={mats.cream}>
                      <boxGeometry args={[0.025, s.h, 0.025]} />
                    </mesh>
                  )),
                )}
                <mesh position={[0, 0.3, 0]} material={mats.cream}>
                  <boxGeometry args={[0.26, 0.02, 0.26]} />
                </mesh>
              </group>
            )
          case 'ledge':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h, 0]} material={mats.top} castShadow>
                  <boxGeometry args={[s.ha * 2, 0.05, s.hb * 2]} />
                </mesh>
                {[-1, 1].map((k) => (
                  <mesh key={k} position={[k * (s.ha - 0.05), s.h / 2, 0]} material={mats.cream}>
                    <boxGeometry args={[0.04, s.h, 0.04]} />
                  </mesh>
                ))}
              </group>
            )
          case 'table':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h, 0]} material={mats.darkWood} castShadow>
                  <boxGeometry args={[s.ha * 2, 0.04, s.hb * 2]} />
                </mesh>
                {[-1, 1].map((x) =>
                  [-1, 1].map((z) => (
                    <mesh key={`${x}${z}`} position={[x * (s.ha - 0.06), s.h / 2, z * (s.hb - 0.06)]} material={mats.black}>
                      <boxGeometry args={[0.04, s.h, 0.04]} />
                    </mesh>
                  )),
                )}
                <mesh position={[s.ha * 0.3, s.h + 0.03, 0]} rotation-x={-Math.PI / 2} material={mats.pizza}>
                  <circleGeometry args={[0.17, 20]} />
                </mesh>
                <mesh position={[-s.ha * 0.4, s.h + 0.09, 0.1]} material={mats.beer}>
                  <cylinderGeometry args={[0.035, 0.03, 0.14, 8]} />
                </mesh>
              </group>
            )
          case 'chair': {
            const f = face(s)
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h, 0]} material={mats.darkWood} castShadow>
                  <boxGeometry args={[0.38, 0.04, 0.38]} />
                </mesh>
                <mesh position={[0, s.h + 0.22, -f * 0.18]} material={mats.darkWood}>
                  <boxGeometry args={[0.38, 0.4, 0.03]} />
                </mesh>
                {[-1, 1].map((x) =>
                  [-1, 1].map((z) => (
                    <mesh key={`${x}${z}`} position={[x * 0.16, s.h / 2, z * 0.16]} material={mats.black}>
                      <boxGeometry args={[0.03, s.h, 0.03]} />
                    </mesh>
                  )),
                )}
              </group>
            )
          }
          case 'wc':
            return (
              <group key={i} position={at}>
                <mesh position={[0, s.h / 2, 0]} material={mats.white}>
                  <boxGeometry args={[s.ha * 2, s.h, 0.04]} />
                </mesh>
                <mesh position={[s.ha * 0.7, 1.0, -0.04]} material={mats.chrome}>
                  <boxGeometry args={[0.03, 0.03, 0.08]} />
                </mesh>
              </group>
            )
          default:
            return null
        }
      })}
      {/* Pizzas and beers along the counter. */}
      {counterSpots.map((b, i) => (
        <group key={b}>
          <mesh position={[plan.counter.front - side * 0.02 + side * 0.18, 1.075, b]} rotation-x={-Math.PI / 2} material={mats.pizza}>
            <circleGeometry args={[0.17, 20]} />
          </mesh>
          {i % 2 === 0 && (
            <mesh position={[plan.counter.front + side * 0.42, 1.14, b + 0.2]} material={mats.beer}>
              <cylinderGeometry args={[0.035, 0.03, 0.14, 8]} />
            </mesh>
          )}
        </group>
      ))}
      {/* Brooklyn bottles at the front end of the counter. */}
      {[0, 1, 2, 3, 4].map((k) => (
        <mesh key={k} position={[plan.counter.a + side * 0.12, 1.17, plan.counter.b0 + 0.15 + k * 0.08]} material={mats.bottle}>
          <cylinderGeometry args={[0.03, 0.03, 0.22, 8]} />
        </mesh>
      ))}
      {/* The menu on the kitchen wall, facing the counter. */}
      <mesh position={[plan.wall - side * 0.11, 2.05, (plan.counter.b0 + plan.counter.b1) / 2 - 0.4]} rotation-y={(side * Math.PI) / 2 + Math.PI} material={mats.menu}>
        <planeGeometry args={[0.55, 0.75]} />
      </mesh>
      {/* A poster on the table wall. */}
      <mesh position={[(side > 0 ? room.a0 : room.a1) + side * 0.11, 1.75, Math.min(room.b1 - 1.4, 3.1)]} rotation-y={(side * Math.PI) / 2} material={mats.poster}>
        <planeGeometry args={[0.6, 0.84]} />
      </mesh>
      {/* Info plaques hung over where they belong. */}
      {plan.signs.map(([, a, b], i) =>
        b < 0 ? null : (
          <mesh key={i} position={[a, WALL_H + 0.25, b]} rotation={[1.05, Math.PI, 0]} material={mats.signs[i]}>
            <planeGeometry args={[1.2, 0.375]} />
          </mesh>
        ),
      )}
      {/* Bright ceiling lights: flat panels down the room. */}
      {Array.from({ length: Math.max(2, Math.floor(room.b1 / 2.2)) }, (_, k) => (room.b1 * (k + 0.5)) / Math.max(2, Math.floor(room.b1 / 2.2))).map((b) => (
        <mesh key={b} position={[(room.a0 + room.a1) / 2, WALL_H + 0.28, b]} rotation-x={Math.PI / 2} material={mats.lamp}>
          <circleGeometry args={[0.12, 12]} />
        </mesh>
      ))}
      <pointLight position={[(room.a0 + room.a1) / 2, 2.6, room.b1 * 0.3]} intensity={6} distance={10} decay={1.2} color="#fff4e2" />
      <pointLight position={[(room.a0 + room.a1) / 2, 2.6, room.b1 * 0.72]} intensity={6} distance={10} decay={1.2} color="#fff1dc" />
      <pointLight position={[inK(1.0), 2.3, oven.b - 1.4]} intensity={3} distance={5} decay={1.3} color="#ffe2b8" />
      <ambientLight intensity={0.35} />
    </group>
  )
}
