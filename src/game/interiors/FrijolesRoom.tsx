import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { FRIJOLES, frijolesPlan } from './frijoles'

// Inside Frijoles: a cutaway of the shop with low walls so the camera can
// see in. As in the photos: grey concrete floor, white walls and ceiling,
// the steel counter with a wooden edge and a flat glass guard over the pans
// of rice, beans, meats and salsas, maroon menu boards hung over it from a
// steel rack, the steel kitchen behind with wooden cupboards, a glass-door
// drinks fridge, a wooden counter along the window and small round tables,
// all with aluminium chairs.

const WALL_H = 2.6
const YELLOW = '#f4c430'
const MAROON = '#7a1f1f'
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

/** Polished grey concrete. */
function floorTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      c.fillStyle = '#8e9193'
      c.fillRect(0, 0, 256, 256)
      for (let k = 0; k < 400; k++) {
        const x = Math.abs(Math.sin(k * 12.9898) * 43758.5) % 256
        const y = Math.abs(Math.sin(k * 78.233) * 12345.6) % 256
        const n = Math.abs(Math.sin(k * 3.7)) % 1
        c.fillStyle = n > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'
        c.fillRect(x, y, 6 + n * 18, 3 + n * 8)
      }
      c.fillStyle = 'rgba(60,60,60,0.25)'
      c.fillRect(0, 0, 256, 1)
      c.fillRect(0, 0, 1, 256)
    },
    true,
  )
}

/** Walls: white over a warm wood panel. */
function wallTex() {
  return canvasTexture(
    512,
    256,
    (c) => {
      c.fillStyle = '#f4f2ee'
      c.fillRect(0, 0, 512, 256)
      c.fillStyle = '#b07a48'
      c.fillRect(0, 150, 512, 106)
      c.fillStyle = 'rgba(70,40,20,0.25)'
      for (let x = 0; x < 512; x += 64) c.fillRect(x, 150, 2, 106)
      c.strokeStyle = 'rgba(90,55,25,0.18)'
      for (let y = 158; y < 256; y += 9) {
        c.beginPath()
        c.moveTo(0, y)
        c.bezierCurveTo(160, y + 3, 340, y - 3, 512, y + 1)
        c.stroke()
      }
    },
    true,
  )
}

/** The menu board above the kitchen: maroon, menu in white. */
function boardTex() {
  return canvasTexture(1024, 384, (c) => {
    c.fillStyle = MAROON
    c.fillRect(0, 0, 1024, 384)
    c.strokeStyle = YELLOW
    c.lineWidth = 8
    c.strokeRect(6, 6, 1012, 372)
    c.textBaseline = 'middle'
    c.fillStyle = YELLOW
    c.font = `900 40px ${GOTHIC}`
    c.fillText('MENU メニュー', 36, 44)
    FRIJOLES.menu.forEach(([ja, en, price], i) => {
      const y = 96 + i * 40
      c.fillStyle = '#ffffff'
      c.font = `700 28px ${GOTHIC}`
      c.fillText(ja, 36, y)
      c.fillStyle = '#f1d7c8'
      c.font = `400 18px ${GOTHIC}`
      c.fillText(en, 300, y + 2)
      c.fillStyle = YELLOW
      c.font = `700 26px ${GOTHIC}`
      c.textAlign = 'right'
      c.fillText(price, 560, y)
      c.textAlign = 'left'
    })
    c.fillStyle = YELLOW
    c.font = `900 30px ${GOTHIC}`
    c.fillText('具材 FILLINGS', 620, 44)
    FRIJOLES.fillings.forEach(([ja, en], i) => {
      c.fillStyle = '#ffffff'
      c.font = `700 26px ${GOTHIC}`
      c.fillText(ja, 620, 92 + i * 36)
      c.fillStyle = '#f1d7c8'
      c.font = `400 18px ${GOTHIC}`
      c.fillText(en, 800, 94 + i * 36)
    })
    c.fillStyle = YELLOW
    c.font = `900 30px ${GOTHIC}`
    c.fillText('ドリンク DRINKS', 620, 250)
    FRIJOLES.drinks.forEach(([ja, , price], i) => {
      c.fillStyle = '#ffffff'
      c.font = `700 22px ${GOTHIC}`
      c.fillText(ja, 620 + (i % 2) * 200, 292 + Math.floor(i / 2) * 36)
      c.fillStyle = YELLOW
      c.fillText(price, 740 + (i % 2) * 200, 292 + Math.floor(i / 2) * 36)
    })
  })
}

/** Hanging sign: maroon with the text in white, English under it. */
function signTex(t: string, en: string) {
  return canvasTexture(512, 192, (c) => {
    c.fillStyle = MAROON
    c.fillRect(0, 0, 512, 192)
    c.strokeStyle = YELLOW
    c.lineWidth = 6
    c.strokeRect(10, 10, 492, 172)
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 ${t.length > 7 ? 48 : t.length > 5 ? 60 : 76}px ${GOTHIC}`
    c.fillText(t, 256, 80)
    c.fillStyle = YELLOW
    c.font = `700 32px ${GOTHIC}`
    c.fillText(en.toUpperCase(), 256, 150)
  })
}

/** The pans under the sneeze guard, seen from above. */
function pansTex() {
  return canvasTexture(1024, 96, (c) => {
    c.fillStyle = '#9ea3a7'
    c.fillRect(0, 0, 1024, 96)
    // tortillas, rice, black beans, pinto beans, chicken, carnitas, steak,
    // fajita veg, pico, corn, green salsa, red salsa, sour cream, cheese,
    // lettuce, guacamole
    const food = ['#efe2bf', '#f7f4ea', '#2b2320', '#8a5a3c', '#c9965a', '#9b6a45', '#5a3726', '#6f8f3a', '#d2483a', '#f0c94a', '#7fae4a', '#b8322a', '#f6f3ee', '#f2c45a', '#9fd06a', '#7da23f']
    const w = 1024 / food.length
    food.forEach((col, i) => {
      c.fillStyle = '#d8dcdf'
      c.fillRect(i * w + 2, 6, w - 4, 84)
      c.fillStyle = col
      c.fillRect(i * w + 6, 12, w - 12, 72)
      c.fillStyle = 'rgba(255,255,255,0.18)'
      for (let k = 0; k < 6; k++) c.fillRect(i * w + 8 + ((k * 23) % (w - 16)), 16 + ((k * 37) % 60), 5, 4)
    })
  })
}

/** Counter front: brushed steel under a wooden edge. */
function counterTex() {
  return canvasTexture(512, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, '#c9cdd0')
    g.addColorStop(1, '#9fa4a8')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = 'rgba(255,255,255,0.12)'
    for (let y = 18; y < 128; y += 3) c.fillRect(0, y, 512, 1)
    c.fillStyle = '#b07a48'
    c.fillRect(0, 0, 512, 16)
  })
}

/** Fridge front: glass over rows of bottles and cans. */
function fridgeTex() {
  return canvasTexture(128, 256, (c) => {
    c.fillStyle = '#f4f4f2'
    c.fillRect(0, 0, 128, 256)
    c.fillStyle = '#e8f1f4'
    c.fillRect(8, 8, 112, 240)
    const cols = ['#f2d24a', '#d9e6c8', '#b2262b', '#5a2b1a', '#2f7ac0', '#2b8a3e']
    for (let row = 0; row < 5; row++) {
      c.fillStyle = '#c9d2d6'
      c.fillRect(8, 50 + row * 46, 112, 3)
      for (let k = 0; k < 6; k++) {
        c.fillStyle = cols[(k + row) % cols.length]
        c.fillRect(14 + k * 17, 20 + row * 46, 11, 28)
      }
    }
    c.fillStyle = 'rgba(255,255,255,0.25)'
    c.fillRect(8, 8, 20, 240)
  })
}

type LineMats = { steel: THREE.Material; counterFront: THREE.Material; pans: THREE.Material; guard: THREE.Material }

/** A stretch of the food line: steel counter, pans, and the glass guard,
 *  its front facing local -z. */
function GlassLine({ a, b, ry, s, mats }: { a: number; b: number; ry: number; s: { ha: number; hb: number; h: number }; mats: LineMats }) {
  return (
    <group position={[a, 0, b]} rotation-y={ry}>
      <mesh position={[0, s.h / 2, 0]} material={[mats.steel, mats.steel, mats.steel, mats.steel, mats.steel, mats.counterFront]} castShadow>
        <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
      </mesh>
      {/* The pans, set into the top. */}
      <mesh position={[0, s.h + 0.005, 0.05]} rotation-x={-Math.PI / 2} material={mats.pans}>
        <planeGeometry args={[s.ha * 2 - 0.1, s.hb * 1.4]} />
      </mesh>
      {/* The guard: a flat glass shelf on steel posts over the pans,
                    a glass front leaning down toward you. */}
      <mesh position={[0, s.h + 0.5, -0.05]} rotation-x={-Math.PI / 2} material={mats.guard}>
        <planeGeometry args={[s.ha * 2, 0.6]} />
      </mesh>
      <mesh position={[0, s.h + 0.32, -0.38]} rotation-x={-0.35} material={mats.guard}>
        <planeGeometry args={[s.ha * 2, 0.36]} />
      </mesh>
      {Array.from({ length: Math.max(2, Math.round(s.ha / 0.8) + 1) }, (_, k) => k).map((k, _, arr) => (
        <mesh key={k} position={[-s.ha + (2 * s.ha * k) / (arr.length - 1), s.h + 0.25, -0.2]} material={mats.steel}>
          <cylinderGeometry args={[0.015, 0.015, 0.5, 6]} />
        </mesh>
      ))}
      {/* Tray rail along the front. */}
      <mesh position={[0, s.h - 0.05, -s.hb - 0.12]} material={mats.steel}>
        <boxGeometry args={[s.ha * 2, 0.03, 0.25]} />
      </mesh>
    </group>
  )
}

export function FrijolesRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => frijolesPlan(it.place), [it.place])
  const { room } = plan
  const tex = useMemo(
    () => ({
      floor: floorTex(),
      wall: wallTex(),
      board: boardTex(),
      pans: pansTex(),
      counter: counterTex(),
      fridge: fridgeTex(),
      pickup: canvasTexture(256, 86, (c) => {
        c.fillStyle = '#ffffff'
        c.fillRect(0, 0, 256, 86)
        c.strokeStyle = '#222'
        c.lineWidth = 4
        c.strokeRect(2, 2, 252, 82)
        c.fillStyle = '#222'
        c.font = `800 44px ${GOTHIC}`
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText('PICK UP', 128, 45)
      }),
      signs: plan.signs.map(([k]) => signTex(FRIJOLES.signs[k].t, FRIJOLES.signs[k].en)),
    }),
    [plan],
  )
  useEffect(() => () => [tex.floor, tex.wall, tex.board, tex.pans, tex.counter, tex.fridge, tex.pickup, ...tex.signs].forEach((t) => t.dispose()), [tex])
  const mats = useMemo(() => {
    tex.floor.repeat.set((room.a1 - room.a0) / 2, (room.b1 - room.b0) / 2)
    return {
      floor: new THREE.MeshLambertMaterial({ map: tex.floor }),
      wall: new THREE.MeshLambertMaterial({ map: tex.wall }),
      glass: new THREE.MeshLambertMaterial({ color: '#b9d3d6', transparent: true, opacity: 0.3, side: THREE.DoubleSide }),
      doorGlass: new THREE.MeshLambertMaterial({ color: '#cfe3e6', transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
      mat: new THREE.MeshLambertMaterial({ color: '#2f2a26' }),
      guard: new THREE.MeshLambertMaterial({ color: '#e6f2f4', transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
      board: new THREE.MeshBasicMaterial({ map: tex.board, side: THREE.DoubleSide }),
      pans: new THREE.MeshLambertMaterial({ map: tex.pans, emissive: '#ffffff', emissiveMap: tex.pans, emissiveIntensity: 0.2 }),
      counterFront: new THREE.MeshLambertMaterial({ map: tex.counter }),
      fridge: new THREE.MeshLambertMaterial({ map: tex.fridge, emissive: '#ffffff', emissiveMap: tex.fridge, emissiveIntensity: 0.3 }),
      white: new THREE.MeshLambertMaterial({ color: '#f4f4f2' }),
      pickup: new THREE.MeshBasicMaterial({ map: tex.pickup, side: THREE.DoubleSide }),
      tile: new THREE.MeshLambertMaterial({ color: '#25272a' }),
      steel: new THREE.MeshLambertMaterial({ color: '#c3c7ca' }),
      dark: new THREE.MeshLambertMaterial({ color: '#2b2d2f' }),
      wood: new THREE.MeshLambertMaterial({ color: '#a8774f' }),
      chair: new THREE.MeshLambertMaterial({ color: '#c3c8cc' }),
      seat: new THREE.MeshLambertMaterial({ color: '#cfd3d6' }),
      foil: new THREE.MeshLambertMaterial({ color: '#dfe3e6' }),
      basket: new THREE.MeshLambertMaterial({ color: '#c0392b' }),
      lamp: new THREE.MeshBasicMaterial({ color: '#ffe3b0' }),
      signs: tex.signs.map((map) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })),
    }
  }, [tex, room])
  useEffect(
    () => () => {
      for (const m of Object.values(mats)) for (const x of Array.isArray(m) ? m : [m]) x.dispose()
    },
    [mats],
  )
  // Walls: glass at the front (with the door gap), white round the rest.
  const walls = useMemo(() => {
    const runs: [number, number, number, number, boolean][] = [
      [room.a0, room.b0, plan.door.a0, room.b0, true],
      [plan.door.a1, room.b0, room.a1, room.b0, true],
      [room.a0, room.b1, room.a1, room.b1, false],
      [room.a0, room.b0, room.a0, room.b1, false],
      [room.a1, room.b0, room.a1, room.b1, false],
    ]
    return runs.map(([a0, b0, a1, b1, glass]) => {
      const len = Math.hypot(a1 - a0, b1 - b0) + 0.2
      let mat: THREE.Material = mats.glass
      if (!glass) {
        const m = mats.wall.clone()
        m.map = mats.wall.map!.clone()
        m.map.repeat.set(len / 4, 1)
        m.map.needsUpdate = true
        mat = m
      }
      return { a: (a0 + a1) / 2, b: (b0 + b1) / 2, len, ry: -Math.atan2(b1 - b0, a1 - a0), mat, glass }
    })
  }, [room, plan, mats])
  useEffect(() => () => walls.forEach((w) => !w.glass && ((w.mat as THREE.MeshLambertMaterial).map?.dispose(), w.mat.dispose())), [walls])
  const lamps = useMemo(() => {
    const out: [number, number][] = []
    const { start, end, b } = plan.line
    const n = Math.max(2, Math.round(Math.abs(end - start) / 1.6))
    for (let i = 0; i < n; i++) out.push([start + ((end - start) * (i + 0.5)) / n, b])
    out.push([plan.leg.a, plan.leg.reg])
    if (plan.leg.bar) out.push([(plan.leg.bar[0] + plan.leg.bar[1]) / 2, plan.leg.reg])
    for (let a = room.a0 + 1.5; a < room.a1 - 1; a += 2.5) out.push([a, 1.4])
    return out
  }, [room, plan])
  // The curve between the line and the leg: a quarter ring of counter
  // from the line's end (heading +dir along a) round to the leg (heading
  // back into the room), drawn in (a, -b) and extruded up.
  const corner = useMemo(() => {
    const { end: turn, b: cb } = plan.line
    const cx = turn
    const cy = -(cb + plan.R)
    const r0 = plan.R - 0.4
    const r1 = plan.R + 0.4
    const sh = new THREE.Shape()
    const pts = 16
    const ang = (k: number) => (plan.dir > 0 ? Math.PI / 2 - (k / pts) * (Math.PI / 2) : Math.PI / 2 + (k / pts) * (Math.PI / 2))
    for (let k = 0; k <= pts; k++) {
      const p = [cx + Math.cos(ang(k)) * r1, cy + Math.sin(ang(k)) * r1]
      if (k === 0) sh.moveTo(p[0], p[1])
      else sh.lineTo(p[0], p[1])
    }
    for (let k = pts; k >= 0; k--) sh.lineTo(cx + Math.cos(ang(k)) * r0, cy + Math.sin(ang(k)) * r0)
    sh.closePath()
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.95, bevelEnabled: false, curveSegments: 4 })
    g.rotateX(-Math.PI / 2)
    return g
  }, [plan])
  useEffect(() => () => corner.dispose(), [corner])
  // Chairs at every seat, facing the counter or table they're at.
  const chairs = plan.seats.map((s) => ({ a: s.at[0], b: s.at[1], ry: Math.atan2(s.to[0] - s.at[0], s.to[1] - s.at[1]) }))
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[(room.a0 + room.a1) / 2, 0.01, (room.b0 + room.b1) / 2]} material={mats.floor} receiveShadow>
        <planeGeometry args={[room.a1 - room.a0, room.b1 - room.b0]} />
      </mesh>
      {walls.map((w, i) => (
        <mesh key={i} position={[w.a, (w.glass ? WALL_H + 0.4 : WALL_H) / 2, w.b]} rotation-y={w.ry} material={w.mat}>
          <boxGeometry args={[w.len, w.glass ? WALL_H + 0.4 : WALL_H, w.glass ? 0.06 : 0.2]} />
        </mesh>
      ))}
      {plan.boxes.map((s, i) => {
        switch (s.kind) {
          case 'line':
            // The front faces -z (the door).
            return <GlassLine key={i} a={s.a} b={s.b} ry={0} s={s} mats={mats} />
          case 'leg':
            // Runs back into the room; its front faces the customers (+dir a).
            return <GlassLine key={i} a={s.a} b={s.b} ry={(-plan.dir * Math.PI) / 2} s={{ ha: s.hb, hb: s.ha, h: s.h }} mats={mats} />
          case 'register':
            // At the end of the leg: its front faces the customers (+dir).
            return (
              <group key={i} position={[s.a, 0, s.b]} rotation-y={(-plan.dir * Math.PI) / 2}>
                <mesh position={[0, s.h / 2, 0]} material={[mats.steel, mats.steel, mats.steel, mats.steel, mats.steel, mats.counterFront]} castShadow>
                  <boxGeometry args={[s.hb * 2, s.h, s.ha * 2]} />
                </mesh>
                {/* Red baskets of chips by the register. */}
                {[-0.4, -0.18].map((k) => (
                  <mesh key={k} position={[k, s.h + 0.05, -0.15]} material={mats.basket}>
                    <cylinderGeometry args={[0.09, 0.07, 0.1, 10]} />
                  </mesh>
                ))}
                <mesh position={[0.1, s.h + 0.17, 0.05]} rotation-x={-0.35} material={mats.dark}>
                  <boxGeometry args={[0.38, 0.28, 0.03]} />
                </mesh>
                <mesh position={[0.42, s.h + 0.03, -0.1]} material={mats.foil}>
                  <boxGeometry args={[0.24, 0.06, 0.2]} />
                </mesh>
              </group>
            )
          case 'bar':
            // The bit of counter past the register where two people sit.
            return (
              <group key={i} position={[s.a, 0, s.b]}>
                <mesh position={[0, s.h / 2, 0]} material={mats.steel} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                <mesh position={[0, s.h + 0.015, 0]} material={mats.wood}>
                  <boxGeometry args={[s.ha * 2 + 0.06, 0.03, s.hb * 2 + 0.06]} />
                </mesh>
                <mesh position={[-plan.dir * 0.05, s.h + 0.06, -s.hb * 0.4]} rotation-x={Math.PI / 2} material={mats.foil}>
                  <cylinderGeometry args={[0.045, 0.045, 0.2, 10]} />
                </mesh>
              </group>
            )
          case 'corner':
            return <mesh key={i} geometry={corner} material={[mats.steel, mats.steel]} castShadow />
          case 'kitchen':
            return (
              <group key={i} position={[s.a, 0, s.b]}>
                <mesh position={[0, s.h / 2, 0]} material={mats.steel} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                {/* The flat-top grill, a rice cooker and a tortilla press. */}
                <mesh position={[-s.ha * 0.45, s.h + 0.03, 0]} material={mats.dark}>
                  <boxGeometry args={[Math.min(1.4, s.ha * 0.8), 0.06, s.hb * 1.6]} />
                </mesh>
                <mesh position={[s.ha * 0.2, s.h + 0.18, 0]} material={mats.steel}>
                  <cylinderGeometry args={[0.2, 0.2, 0.36, 14]} />
                </mesh>
                <mesh position={[s.ha * 0.55, s.h + 0.1, 0]} material={mats.dark}>
                  <boxGeometry args={[0.4, 0.2, 0.4]} />
                </mesh>
                {/* Black tiles up the back wall, wooden cupboards above. */}
                <mesh position={[0, 1.55, s.hb + 0.06]} material={mats.tile}>
                  <boxGeometry args={[s.ha * 2, 1.25, 0.04]} />
                </mesh>
                <mesh position={[s.ha * 0.4, 2.35, s.hb - 0.1]} material={mats.wood}>
                  <boxGeometry args={[s.ha * 1.1, 0.5, 0.35]} />
                </mesh>
                {/* Hood over the grill. */}
                <mesh position={[-s.ha * 0.45, 2.1, 0.05]} material={mats.steel}>
                  <boxGeometry args={[Math.min(1.6, s.ha * 0.9), 0.4, s.hb * 2 + 0.2]} />
                </mesh>
              </group>
            )
          case 'fridge':
            return (
              <mesh key={i} position={[s.a, s.h / 2, s.b]} rotation-y={s.a > 0 ? -Math.PI / 2 : Math.PI / 2} material={[mats.dark, mats.dark, mats.dark, mats.dark, mats.fridge, mats.dark]}>
                <boxGeometry args={[s.hb * 2, s.h, s.ha * 2]} />
              </mesh>
            )
          case 'napkins':
            return (
              <group key={i} position={[s.a, 0, s.b]}>
                <mesh position={[0, s.h / 2, 0]} material={mats.wood}>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                {[-0.2, 0, 0.2].map((k, j) => (
                  <mesh key={k} position={[0, s.h + 0.09, k]} material={j === 1 ? mats.white : mats.basket}>
                    <cylinderGeometry args={[0.035, 0.035, 0.18, 8]} />
                  </mesh>
                ))}
              </group>
            )
          case 'window':
            return (
              <group key={i} position={[s.a, 0, s.b]}>
                <mesh position={[0, s.h, 0]} material={mats.wood} castShadow>
                  <boxGeometry args={[s.ha * 2, 0.05, s.hb * 2]} />
                </mesh>
                {/* Steel legs at the two ends of its long side. */}
                {[-1, 1].map((k) =>
                  s.hb > s.ha ? (
                    <mesh key={k} position={[0, s.h / 2, k * (s.hb - 0.05)]} material={mats.steel}>
                      <boxGeometry args={[s.ha * 1.6, s.h, 0.04]} />
                    </mesh>
                  ) : (
                    <mesh key={k} position={[k * (s.ha - 0.05), s.h / 2, 0]} material={mats.steel}>
                      <boxGeometry args={[0.04, s.h, s.hb * 1.6]} />
                    </mesh>
                  ),
                )}
              </group>
            )
          case 'table':
            return (
              <group key={i} position={[s.a, 0, s.b]}>
                <mesh position={[0, s.h, 0]} material={mats.steel} castShadow>
                  <cylinderGeometry args={[s.ha, s.ha, 0.03, 18]} />
                </mesh>
                <mesh position={[0, s.h / 2, 0]} material={mats.steel}>
                  <cylinderGeometry args={[0.03, 0.03, s.h, 6]} />
                </mesh>
                {/* A burrito in foil and a basket of chips. */}
                <mesh position={[-0.1, s.h + 0.05, 0.08]} rotation-z={Math.PI / 2} material={mats.foil}>
                  <cylinderGeometry args={[0.045, 0.045, 0.2, 10]} />
                </mesh>
                <mesh position={[0.12, s.h + 0.04, -0.08]} material={mats.basket}>
                  <cylinderGeometry args={[0.09, 0.07, 0.06, 12]} />
                </mesh>
              </group>
            )
          default:
            return null
        }
      })}
      {chairs.map((c, i) => (
        <group key={i} position={[c.a, 0, c.b]} rotation-y={c.ry}>
          <mesh position={[0, 0.44, 0]} material={mats.seat}>
            <boxGeometry args={[0.38, 0.04, 0.38]} />
          </mesh>
          {/* The back: two uprights and three bars, like the aluminium chairs in the photos. */}
          {[-0.17, 0.17].map((x) => (
            <mesh key={x} position={[x, 0.66, -0.18]} material={mats.chair}>
              <boxGeometry args={[0.03, 0.44, 0.03]} />
            </mesh>
          ))}
          <mesh position={[0, 0.82, -0.18]} material={mats.chair}>
            <boxGeometry args={[0.36, 0.08, 0.03]} />
          </mesh>
          {[-0.08, 0, 0.08].map((x) => (
            <mesh key={x} position={[x, 0.63, -0.18]} material={mats.chair}>
              <boxGeometry args={[0.025, 0.32, 0.02]} />
            </mesh>
          ))}
          {[
            [-0.16, -0.16],
            [0.16, -0.16],
            [-0.16, 0.16],
            [0.16, 0.16],
          ].map(([x, z]) => (
            <mesh key={`${x}${z}`} position={[x, 0.22, z]} material={mats.chair}>
              <boxGeometry args={[0.03, 0.44, 0.03]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* The menu boards hang from a steel rack over the line, tilted to
          read from the queue (and from above). */}
      <mesh position={[(plan.line.start + plan.line.end) / 2, 2.55, plan.line.b + 0.15]} material={mats.steel}>
        <boxGeometry args={[Math.abs(plan.line.end - plan.line.start), 0.05, 0.7]} />
      </mesh>
      <mesh position={[(plan.line.start + plan.line.end) / 2, WALL_H + 0.45, plan.line.b + 0.3]} rotation={[0.7, Math.PI, 0]} material={mats.board}>
        <planeGeometry args={[Math.min(Math.abs(plan.line.end - plan.line.start), 4.4), Math.min(Math.abs(plan.line.end - plan.line.start), 4.4) * 0.375]} />
      </mesh>
      {plan.signs.map(([, a, b], i) =>
        b < 0 ? null : (
          <mesh key={i} position={[a, WALL_H + 0.3, b]} rotation={[1.05, Math.PI, 0]} material={mats.signs[i]}>
            <planeGeometry args={[1.05, 0.4]} />
          </mesh>
        ),
      )}
      {/* The front door: a black frame in the glass, the glass door swung
          open inward, and a mat inside it. */}
      {[plan.door.a0, plan.door.a1].map((a) => (
        <mesh key={a} position={[a, 1.2, 0]} material={mats.dark}>
          <boxGeometry args={[0.08, 2.4, 0.12]} />
        </mesh>
      ))}
      <mesh position={[0, 2.4, 0]} material={mats.dark}>
        <boxGeometry args={[plan.door.a1 - plan.door.a0 + 0.08, 0.1, 0.12]} />
      </mesh>
      <group position={[plan.door.a1 - 0.04, 0, 0.02]} rotation-y={1.2}>
        <mesh position={[-(plan.door.a1 - plan.door.a0) / 2, 1.15, 0]} material={mats.doorGlass}>
          <boxGeometry args={[plan.door.a1 - plan.door.a0 - 0.08, 2.25, 0.03]} />
        </mesh>
        <mesh position={[-(plan.door.a1 - plan.door.a0) + 0.08, 1.15, 0]} material={mats.dark}>
          <boxGeometry args={[0.06, 2.25, 0.05]} />
        </mesh>
        <mesh position={[-0.1, 1.05, 0.06]} material={mats.steel}>
          <boxGeometry args={[0.03, 0.5, 0.03]} />
        </mesh>
      </group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0.55]} material={mats.mat}>
        <planeGeometry args={[plan.door.a1 - plan.door.a0 + 0.2, 0.9]} />
      </mesh>
      {/* PICK UP over the register (Henry's photos). */}
      <mesh position={[plan.leg.a + plan.dir * 0.1, 2.25, plan.leg.reg]} rotation={[0, (plan.dir * Math.PI) / 2, 0]} material={mats.pickup}>
        <planeGeometry args={[0.9, 0.3]} />
      </mesh>
      {/* Pendant lights over the line and the window seats. */}
      {lamps.map(([a, b], i) => (
        <mesh key={i} position={[a, 2.3, b]} material={mats.lamp}>
          <sphereGeometry args={[0.12, 10, 8]} />
        </mesh>
      ))}
      <pointLight position={[(room.a0 + room.a1) / 2, 3.0, room.b1 / 2]} intensity={10} distance={20} decay={1.2} color="#fff1d6" />
      <pointLight position={[(plan.line.start + plan.line.end) / 2, 2.6, plan.line.b]} intensity={6} distance={10} decay={1.2} color="#ffffff" />
      <ambientLight intensity={0.35} />
    </group>
  )
}
