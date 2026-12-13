import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { FRIJOLES, frijolesPlan } from './frijoles'

// Inside Frijoles: a cutaway of the shop with low walls so the camera can
// see in. Pale floor, white walls with a yellow band, the white counter
// with its chrome sneeze guard over the pans of rice, beans, meats and
// salsas, the steel kitchen behind under the menu board, a drinks fridge,
// window seats along the glass and one table.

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

/** Pale grey tiles. */
function floorTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      c.fillStyle = '#d9d6cf'
      c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const n = Math.abs(Math.sin((i * 4 + j) * 51.3) * 9137.1) % 1
          c.fillStyle = `rgba(120,110,100,${0.04 + n * 0.06})`
          c.fillRect(i * 64 + 2, j * 64 + 2, 60, 60)
        }
      c.fillStyle = 'rgba(90,85,80,0.35)'
      for (let k = 0; k <= 256; k += 64) {
        c.fillRect(k - 1, 0, 2, 256)
        c.fillRect(0, k - 1, 256, 2)
      }
    },
    true,
  )
}

/** Walls: white, a yellow band with a maroon line at chair-rail height. */
function wallTex() {
  return canvasTexture(
    512,
    256,
    (c) => {
      c.fillStyle = '#f5f3ee'
      c.fillRect(0, 0, 512, 256)
      c.fillStyle = YELLOW
      c.fillRect(0, 150, 512, 106)
      c.fillStyle = MAROON
      c.fillRect(0, 146, 512, 6)
      // Small framed photos of Mexico.
      const art = ['#c0533a', '#3f7f6e', '#e2a23b', '#5b6fa8']
      for (let k = 0; k < 3; k++) {
        const x = 50 + k * 160
        c.fillStyle = '#2a2420'
        c.fillRect(x, 50, 90, 70)
        c.fillStyle = art[k % art.length]
        c.fillRect(x + 5, 55, 80, 60)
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

/** Counter front: white, with the name in maroon. */
function counterTex() {
  return canvasTexture(1024, 128, (c) => {
    c.fillStyle = '#fbfaf7'
    c.fillRect(0, 0, 1024, 128)
    c.fillStyle = YELLOW
    c.fillRect(0, 108, 1024, 20)
    c.fillStyle = MAROON
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `900 54px ${GOTHIC}`
    c.fillText('FRIJOLES', 512, 54)
  })
}

/** Fridge front: glass over rows of bottles and cans. */
function fridgeTex() {
  return canvasTexture(128, 256, (c) => {
    c.fillStyle = '#1e2226'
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
      signs: plan.signs.map(([k]) => signTex(FRIJOLES.signs[k].t, FRIJOLES.signs[k].en)),
    }),
    [plan],
  )
  useEffect(() => () => [tex.floor, tex.wall, tex.board, tex.pans, tex.counter, tex.fridge, ...tex.signs].forEach((t) => t.dispose()), [tex])
  const mats = useMemo(() => {
    tex.floor.repeat.set((room.a1 - room.a0) / 2, (room.b1 - room.b0) / 2)
    return {
      floor: new THREE.MeshLambertMaterial({ map: tex.floor }),
      wall: new THREE.MeshLambertMaterial({ map: tex.wall }),
      glass: new THREE.MeshLambertMaterial({ color: '#b9d3d6', transparent: true, opacity: 0.3, side: THREE.DoubleSide }),
      guard: new THREE.MeshLambertMaterial({ color: '#e6f2f4', transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
      board: new THREE.MeshBasicMaterial({ map: tex.board, side: THREE.DoubleSide }),
      pans: new THREE.MeshLambertMaterial({ map: tex.pans, emissive: '#ffffff', emissiveMap: tex.pans, emissiveIntensity: 0.2 }),
      counterFront: new THREE.MeshLambertMaterial({ map: tex.counter }),
      fridge: new THREE.MeshLambertMaterial({ map: tex.fridge, emissive: '#ffffff', emissiveMap: tex.fridge, emissiveIntensity: 0.3 }),
      white: new THREE.MeshLambertMaterial({ color: '#fbfaf7' }),
      steel: new THREE.MeshLambertMaterial({ color: '#c3c7ca' }),
      dark: new THREE.MeshLambertMaterial({ color: '#2b2d2f' }),
      wood: new THREE.MeshLambertMaterial({ color: '#a8774f' }),
      chair: new THREE.MeshLambertMaterial({ color: '#3a3d40' }),
      seat: new THREE.MeshLambertMaterial({ color: MAROON }),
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
    for (let a = room.a0 + 1.5; a < room.a1 - 1; a += 2.5) out.push([a, 1.4])
    return out
  }, [room, plan])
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
            // Box faces: +x, -x, +y, -y, +z, -z; the front faces -z (the door).
            return (
              <group key={i} position={[s.a, 0, s.b]}>
                <mesh position={[0, s.h / 2, 0]} material={[mats.white, mats.white, mats.steel, mats.white, mats.white, mats.counterFront]} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                {/* The pans, set into the top. */}
                <mesh position={[0, s.h + 0.005, 0.05]} rotation-x={-Math.PI / 2} material={mats.pans}>
                  <planeGeometry args={[s.ha * 2 - 0.1, s.hb * 1.4]} />
                </mesh>
                {/* The sneeze guard: glass on chrome posts, leaning over the pans. */}
                <mesh position={[0, s.h + 0.42, -0.12]} rotation-x={-0.45} material={mats.guard}>
                  <planeGeometry args={[s.ha * 2, 0.45]} />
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
          case 'register':
            return (
              <group key={i} position={[s.a, 0, s.b]}>
                <mesh position={[0, s.h / 2, 0]} material={mats.white} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                <mesh position={[0, s.h + 0.17, 0.05]} rotation-x={-0.35} material={mats.dark}>
                  <boxGeometry args={[0.38, 0.28, 0.03]} />
                </mesh>
                <mesh position={[0.35, s.h + 0.03, -0.1]} material={mats.foil}>
                  <boxGeometry args={[0.28, 0.06, 0.2]} />
                </mesh>
              </group>
            )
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
                {[-1, 1].map((k) => (
                  <mesh key={k} position={[k * (s.ha - 0.05), s.h / 2, 0]} material={mats.steel}>
                    <boxGeometry args={[0.04, s.h, s.hb * 1.6]} />
                  </mesh>
                ))}
              </group>
            )
          case 'table':
            return (
              <group key={i} position={[s.a, 0, s.b]}>
                <mesh position={[0, s.h, 0]} material={mats.wood} castShadow>
                  <boxGeometry args={[s.ha * 2, 0.05, s.hb * 2]} />
                </mesh>
                <mesh position={[0, s.h / 2, 0]} material={mats.steel}>
                  <cylinderGeometry args={[0.05, 0.05, s.h, 8]} />
                </mesh>
                {/* A burrito in foil and a basket of chips. */}
                <mesh position={[-0.15, s.h + 0.05, 0.1]} rotation-z={Math.PI / 2} material={mats.foil}>
                  <cylinderGeometry args={[0.045, 0.045, 0.2, 10]} />
                </mesh>
                <mesh position={[0.18, s.h + 0.04, -0.08]} material={mats.basket}>
                  <cylinderGeometry args={[0.1, 0.08, 0.06, 12]} />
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
            <boxGeometry args={[0.38, 0.05, 0.38]} />
          </mesh>
          <mesh position={[0, 0.7, -0.18]} material={mats.chair}>
            <boxGeometry args={[0.38, 0.4, 0.04]} />
          </mesh>
          <mesh position={[0, 0.22, 0]} material={mats.chair}>
            <boxGeometry args={[0.05, 0.44, 0.05]} />
          </mesh>
        </group>
      ))}
      {/* The menu board above the kitchen, tilted to read from above. */}
      <mesh position={[(room.a0 + room.a1) / 2, WALL_H + 0.55, room.b1 - 0.25]} rotation={[0.7, Math.PI, 0]} material={mats.board}>
        <planeGeometry args={[Math.min(room.a1 - room.a0 - 1, 4.4), Math.min(room.a1 - room.a0 - 1, 4.4) * 0.375]} />
      </mesh>
      {plan.signs.map(([, a, b], i) =>
        b < 0 ? null : (
          <mesh key={i} position={[a, WALL_H + 0.3, b]} rotation={[1.05, Math.PI, 0]} material={mats.signs[i]}>
            <planeGeometry args={[1.3, 0.49]} />
          </mesh>
        ),
      )}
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
