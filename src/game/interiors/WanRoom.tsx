import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { Focus } from '../World'
import { Pets, type PetSpot } from './Pets'
import { CASE_D, CASE_H, shopTime, TIERS, WAN, wanPlan } from './wan'
import { cardGeometry, cardSheet, caseGeometry, petSpots } from './wanGeometry'

// Inside Pet Super WAN Roppongi, as a cutaway with low walls so the camera
// can see in: light wood floor, white walls, white-framed glass cases two
// high round the walls and along the window (the puppies look out at the
// street through the glass behind them), a low island of cases with the
// dark bench in front, each case with its price card, a water bottle and a
// pet sheet or straw bedding; the pet supplies by the door, the meeting
// table, the register at the far end, and bright shop lights.

const WALL_H = 2.6
const ORANGE = '#e5892b'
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

const noise = (i: number) => Math.abs(Math.sin(i * 91.7 + 13.1) * 43758.5) % 1

/** Pale oak-look floor planks. */
function floorTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      for (let i = 0; i < 8; i++) {
        const n = noise(i + 3)
        c.fillStyle = `rgb(${214 + n * 22},${190 + n * 20},${156 + n * 18})`
        c.fillRect(0, i * 32, 256, 32)
        c.fillStyle = 'rgba(120,90,60,0.25)'
        c.fillRect(0, i * 32, 256, 1.5)
        c.fillRect(((i * 83) % 200) + 20, i * 32, 1.5, 32)
        for (let k = 0; k < 6; k++) {
          c.fillStyle = 'rgba(150,115,80,0.12)'
          c.fillRect(0, i * 32 + 5 + k * 4.5, 256, 1)
        }
      }
    },
    true,
  )
}

/** A small plaque for the info signs: white with an orange edge. */
function plaqueTex(t: string, en: string) {
  return canvasTexture(512, 160, (c) => {
    c.fillStyle = '#ffffff'
    c.fillRect(0, 0, 512, 160)
    c.strokeStyle = ORANGE
    c.lineWidth = 8
    c.strokeRect(8, 8, 496, 144)
    c.fillStyle = '#3a2a1e'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 ${t.length > 12 ? 30 : t.length > 7 ? 40 : 56}px ${GOTHIC}`
    c.fillText(t, 256, 64)
    c.fillStyle = ORANGE
    c.font = `700 26px ${GOTHIC}`
    c.fillText(en.toUpperCase(), 256, 124)
  })
}

export function WanRoom({ it, now, focus }: { it: Interior; now: Date; focus: React.RefObject<Focus> }) {
  const plan = useMemo(() => wanPlan(it.place), [it.place])
  const { room, side } = plan
  const D = room.b1
  const tex = useMemo(() => {
    const sheet = cardSheet(plan.pets)
    return { floor: floorTex(), sheet, signs: plan.signs.map(([k]) => plaqueTex(WAN.signs[k].t, WAN.signs[k].en)) }
  }, [plan])
  useEffect(() => () => [tex.floor, tex.sheet.tex, ...tex.signs].forEach((t) => t.dispose()), [tex])
  const geo = useMemo(() => {
    const cases = caseGeometry(plan.cases, plan.pets, true)
    const cards = cardGeometry(plan.cases, plan.pets, tex.sheet.cols, tex.sheet.rows)
    return { ...cases, cards }
  }, [plan, tex])
  useEffect(() => () => [geo.solid, geo.glass, geo.cards].forEach((g) => g?.dispose()), [geo])
  const mats = useMemo(() => {
    tex.floor.repeat.set((room.a1 - room.a0) / 2.4, D / 2.4)
    return {
      floor: new THREE.MeshLambertMaterial({ map: tex.floor }),
      vc: new THREE.MeshLambertMaterial({ vertexColors: true }),
      caseGlass: new THREE.MeshLambertMaterial({ color: '#dff1f6', transparent: true, opacity: 0.18, depthWrite: false }),
      window: new THREE.MeshLambertMaterial({ color: '#b9d3dc', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
      wall: new THREE.MeshLambertMaterial({ color: '#f4f1ea' }),
      cabinet: new THREE.MeshLambertMaterial({ color: '#f7f6f2' }),
      wood: new THREE.MeshLambertMaterial({ color: '#c9a273' }),
      bench: new THREE.MeshLambertMaterial({ color: '#4a2f22' }),
      black: new THREE.MeshLambertMaterial({ color: '#1d1e22' }),
      ivy: new THREE.MeshLambertMaterial({ color: '#6c9a4a' }),
      towel: new THREE.MeshLambertMaterial({ color: '#f2b8c6' }),
      light: new THREE.MeshBasicMaterial({ color: '#fffaf0', toneMapped: false }),
      cards: new THREE.MeshBasicMaterial({ map: tex.sheet.tex }),
      signs: tex.signs.map((map) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })),
      goods: ['#e2453c', '#f2c230', '#3a8fd6', '#5cbf63', '#9b5cc6', '#f08a3c'].map((color) => new THREE.MeshLambertMaterial({ color })),
    }
  }, [tex, room, D])
  useEffect(
    () => () => {
      for (const m of Object.values(mats)) for (const x of Array.isArray(m) ? m : [m]) x.dispose()
    },
    [mats],
  )
  // Walls: glass along the window, white elsewhere, low for the cutaway.
  const walls = useMemo(() => {
    const runs: [number, number, number, number, boolean][] = [
      [room.a0, 0, plan.door.a0, 0, true],
      [plan.door.a1, 0, room.a1, 0, true],
      [room.a0, D, room.a1, D, false],
      [room.a0, 0, room.a0, D, false],
      [room.a1, 0, room.a1, D, false],
    ]
    return runs.map(([a0, b0, a1, b1, glass]) => ({ a: (a0 + a1) / 2, b: (b0 + b1) / 2, len: Math.hypot(a1 - a0, b1 - b0) + 0.1, ry: -Math.atan2(b1 - b0, a1 - a0), glass }))
  }, [room, plan, D])
  const pets = useMemo(() => petSpots(plan.cases, plan.pets), [plan])
  const lap = useMemo<PetSpot[]>(() => (plan.lap ? [{ key: 'lap', breed: plan.lap.breed, x: plan.lap.a, y: plan.lap.y, z: plan.lap.b, face: -side * (Math.PI / 2), roam: 0, front: 0, mood: 'sit', seed: plan.lap.seed }] : []), [plan, side])
  const closed = shopTime(now) === 'closed'
  const player = useMemo(() => {
    const p = it.place
    const len = Math.hypot(p.ux, p.uy) || 1
    const ux = p.ux / len
    const uy = p.uy / len
    return (): [number, number] | null => {
      const f = focus.current
      if (!f) return null
      const dx = f.x - p.x
      const dy = f.y - p.y
      return [dx * ux + dy * uy, -dx * uy + dy * ux]
    }
  }, [it.place, focus])
  const asleep = useMemo(() => () => closed, [closed])
  const lights = useMemo(() => {
    const out: [number, number][] = []
    for (let a = room.a0 + 1; a < room.a1 - 0.5; a += 1.8) for (const b of [D * 0.3, D * 0.72]) out.push([a, b])
    return out
  }, [room, D])
  const at = (u: number) => side * u
  const base = (s: { h: number }) => s.h - CASE_H - 0.08 - (s.h > 1.5 ? TIERS[1] - TIERS[0] : 0)
  const L = Math.abs(plan.far)
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[(room.a0 + room.a1) / 2, 0.01, D / 2]} material={mats.floor} receiveShadow>
        <planeGeometry args={[room.a1 - room.a0, D]} />
      </mesh>
      {walls.map((w, i) => (
        <mesh key={i} position={[w.a, (w.glass ? WALL_H + 0.3 : WALL_H) / 2, w.b]} rotation-y={w.ry} material={w.glass ? mats.window : mats.wall}>
          <boxGeometry args={[w.len, w.glass ? WALL_H + 0.3 : WALL_H, w.glass ? 0.04 : 0.12]} />
        </mesh>
      ))}
      {/* The cases, their glass and cards. */}
      <mesh geometry={geo.solid} material={mats.vc} castShadow receiveShadow />
      {geo.glass && <mesh geometry={geo.glass} material={mats.caseGlass} renderOrder={2} />}
      {geo.cards && <mesh geometry={geo.cards} material={mats.cards} />}
      {/* Furniture. */}
      {plan.boxes.map((s, i) => {
        switch (s.kind) {
          case 'cabinet':
            return (
              <group key={i}>
                <mesh position={[s.a, base(s) / 2, s.b]} material={mats.cabinet} castShadow>
                  <boxGeometry args={[s.ha * 2, base(s), s.hb * 2]} />
                </mesh>
                {/* Artificial ivy along the top, as in the shop. */}
                {s.h > 1.5 && (
                  <mesh position={[s.a, s.h + 0.04, s.b]} material={mats.ivy}>
                    <boxGeometry args={[s.ha * 2, 0.08, 0.16]} />
                  </mesh>
                )}
              </group>
            )
          case 'bench':
            return (
              <mesh key={i} position={[s.a, s.h / 2, s.b]} material={mats.bench} castShadow>
                <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
              </mesh>
            )
          case 'counter':
            return (
              <group key={i}>
                <mesh position={[s.a, s.h / 2, s.b]} material={mats.cabinet} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                <mesh position={[s.a, s.h + 0.02, s.b]} material={mats.wood}>
                  <boxGeometry args={[s.ha * 2 + 0.06, 0.04, s.hb * 2 + 0.06]} />
                </mesh>
                {/* The register and a stack of leaflets. */}
                <mesh position={[s.a, s.h + 0.15, s.b - s.hb * 0.5]} material={mats.black}>
                  <boxGeometry args={[0.3, 0.24, 0.32]} />
                </mesh>
                <mesh position={[s.a, s.h + 0.06, s.b + s.hb * 0.3]} material={mats.goods[1]}>
                  <boxGeometry args={[0.22, 0.04, 0.3]} />
                </mesh>
              </group>
            )
          case 'table':
            return (
              <group key={i}>
                <mesh position={[s.a, s.h, s.b]} material={mats.cabinet} castShadow>
                  <boxGeometry args={[s.ha * 2, 0.05, s.hb * 2]} />
                </mesh>
                <mesh position={[s.a, s.h / 2, s.b]} material={mats.wood}>
                  <boxGeometry args={[0.1, s.h, 0.1]} />
                </mesh>
                {/* A pink towel for the puppy to sit on. */}
                <mesh position={[s.a, s.h + 0.03, s.b]} material={mats.towel}>
                  <boxGeometry args={[0.42, 0.015, 0.34]} />
                </mesh>
              </group>
            )
          case 'stool':
            return (
              <group key={i}>
                <mesh position={[s.a, s.h, s.b]} material={mats.wood} castShadow>
                  <cylinderGeometry args={[s.ha, s.ha, 0.05, 14]} />
                </mesh>
                <mesh position={[s.a, s.h / 2, s.b]} material={mats.black}>
                  <cylinderGeometry args={[0.025, 0.12, s.h, 8]} />
                </mesh>
              </group>
            )
          case 'shelf': {
            // Pet supplies: bags of food, treats, toys, leads, on white shelves.
            const rows = [0.3, 0.75, 1.2]
            const n = Math.max(2, Math.floor((s.hb * 2) / 0.3))
            return (
              <group key={i}>
                <mesh position={[s.a, s.h / 2, s.b]} material={mats.cabinet} castShadow>
                  <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                </mesh>
                {rows.map((y, r) =>
                  Array.from({ length: n }, (_, k) => (
                    <mesh key={`${r}-${k}`} position={[s.a + side * (s.ha + 0.03), y + 0.13, s.b - s.hb + (k + 0.5) * ((s.hb * 2) / n)]} material={mats.goods[(k * 3 + r * 5) % mats.goods.length]}>
                      <boxGeometry args={[0.1, 0.24 + noise(k + r * 7) * 0.12, ((s.hb * 2) / n) * 0.8]} />
                    </mesh>
                  )),
                )}
              </group>
            )
          }
          default:
            return null
        }
      })}
      {/* The way upstairs (staff only here): a white door in the far wall. */}
      <mesh position={[plan.far - side * 0.07, 1.0, (plan.counter.b0 + plan.counter.b1) / 2]} rotation-y={(-side * Math.PI) / 2} material={mats.cabinet}>
        <planeGeometry args={[0.85, 2.0]} />
      </mesh>
      {/* The animals. */}
      <Pets pets={pets} player={player} asleep={asleep} />
      <Pets pets={lap} player={player} asleep={asleep} />
      {/* Info plaques hung over where they belong. */}
      {plan.signs.map(([, a, b], i) => (
        <mesh key={i} position={[a, WALL_H + 0.25, b]} rotation={[1.05, Math.PI, 0]} material={mats.signs[i]}>
          <planeGeometry args={[1.2, 0.375]} />
        </mesh>
      ))}
      {/* Round ceiling lights. */}
      {lights.map(([a, b], i) => (
        <mesh key={i} position={[a, WALL_H - 0.02, b]} rotation-x={Math.PI / 2} material={mats.light}>
          <circleGeometry args={[0.16, 16]} />
        </mesh>
      ))}
      <pointLight position={[at(L * 0.3), 2.4, D * 0.5]} intensity={3.2} distance={12} decay={1.2} color="#fff6ea" />
      <pointLight position={[at(L * 0.75), 2.4, D * 0.5]} intensity={3.2} distance={12} decay={1.2} color="#fff6ea" />
      <pointLight position={[at(L * 0.5), 1.6, CASE_D]} intensity={1.5} distance={7} decay={1.3} color="#ffffff" />
      <ambientLight intensity={0.3} />
    </group>
  )
}
