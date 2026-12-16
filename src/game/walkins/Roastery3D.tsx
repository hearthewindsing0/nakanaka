// The Starbucks Reserve Roastery Tokyo, outside and in. Outside: Kengo
// Kuma's front, glass behind deep timber eaves at every floor, with the
// roastery's name and its star-R mark. Inside: the copper cask under
// its petals rising through the atrium, the main bar, the roaster, Princi,
// the timber ceiling and the upper floors' edges round the void (see
// roastery.ts).
import { useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { FLOORS, FLOOR_H, ROASTERY, roasteryFront, roasteryPlan } from './roastery'
import type { Front } from './kit'
import { Blk, Floor, Plaques, Wall, noise, paint, planks, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

const COPPER = '#b87333'
const CEDAR: [number, number, number] = [176, 128, 82]

/** The star-R mark: a star in a circle with an R. */
function markR(c: CanvasRenderingContext2D, x: number, y: number, s: number, color = '#f4efe6') {
  c.save()
  c.translate(x, y)
  c.strokeStyle = color
  c.lineWidth = s * 0.08
  c.beginPath()
  c.arc(0, 0, s, 0, Math.PI * 2)
  c.stroke()
  c.fillStyle = color
  c.font = `700 ${s * 1.2}px Georgia, serif`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('R', s * 0.1, s * 0.08)
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? s * 0.12 : s * 0.3
    const t = (i * Math.PI) / 5 - Math.PI / 2
    c.lineTo(-s * 0.45 + Math.cos(t) * r, -s * 0.45 + Math.sin(t) * r)
  }
  c.fill()
  c.restore()
}

/** Glass with the warm room behind, mullions; `lit` for the night. */
function glassTex(w: number, h: number, lit: boolean) {
  const PX = 24
  return paint(Math.max(64, Math.round(w * PX)), Math.round(h * PX), (c, cw, ch) => {
    const g = c.createLinearGradient(0, 0, 0, ch)
    g.addColorStop(0, lit ? '#ffcf8a' : '#6c665d')
    g.addColorStop(1, lit ? '#d98a3d' : '#3d3a35')
    c.fillStyle = g
    c.fillRect(0, 0, cw, ch)
    c.fillStyle = lit ? '#3b2616' : '#2d2a27'
    for (let x = 0; x < cw; x += 1.5 * PX) c.fillRect(x, 0, 2, ch)
    // People and shelves as soft shapes.
    for (let x = 10; x < cw; x += 23) {
      const n = noise(x)
      if (n > 0.55) {
        c.fillStyle = lit ? 'rgba(60,30,10,0.45)' : 'rgba(20,18,15,0.5)'
        c.fillRect(x, ch * (0.45 + n * 0.1), 7, ch * 0.5)
      }
    }
  })
}

function nameTex() {
  return paint(1024, 160, (c) => {
    c.clearRect(0, 0, 1024, 160)
    markR(c, 80, 80, 56)
    c.fillStyle = '#f4efe6'
    c.font = `600 54px Georgia, serif`
    c.textAlign = 'left'
    c.textBaseline = 'middle'
    c.fillText('STARBUCKS RESERVE', 160, 62)
    c.font = `500 40px Georgia, serif`
    c.fillText('ROASTERY  TOKYO', 160, 120)
  })
}

function drawFront(f: Front, k: FrontKit) {
  const { door, wall } = f
  const len = Math.hypot(door.ux, door.uy) || 1
  const ux = door.ux / len
  const uy = door.uy / len
  const along = (x: number, y: number) => (x - door.x) * ux + (y - door.y) * uy
  const ends = [along(...wall.l), along(...wall.r)].sort((p, q) => p - q)
  const a0 = ends[0]
  const a1 = ends[1]
  const W = a1 - a0
  const H = Math.min(FLOORS * FLOOR_H, f.host.b.h + 1)
  const day = k.bin.add(glassTex(W, H, false))
  const lit = k.bin.add(glassTex(W, H, true))
  const gm = k.bin.add(k.see(new THREE.MeshLambertMaterial({ map: day, emissive: '#ffffff', emissiveMap: lit, emissiveIntensity: 0 })))
  k.glow.push(gm)
  k.put(new THREE.PlaneGeometry(W, H), gm, (a0 + a1) / 2, -0.08, H / 2, Math.PI)
  // Deep cedar eaves at each floor: slats on a thin roof.
  const cedarT = k.bin.add(paint(256, 32, (c) => planks(c, 256, 32, CEDAR, 16, true), true))
  cedarT.repeat.set(W / 3, 1)
  const cedar = k.bin.add(new THREE.MeshLambertMaterial({ map: cedarT }))
  for (let fl = 1; fl <= Math.round(H / FLOOR_H); fl++) {
    const y = Math.min(H, fl * FLOOR_H) - 0.15
    const depth = fl === Math.round(H / FLOOR_H) ? 1.6 : 1.1
    k.put(new THREE.BoxGeometry(W + 0.6, 0.18, depth), cedar, (a0 + a1) / 2, -depth / 2, y)
    // Slats hanging down the eave's edge.
    k.put(new THREE.BoxGeometry(W + 0.6, 0.45, 0.06), cedar, (a0 + a1) / 2, -depth, y - 0.22)
  }
  // Name and mark over the door, lit at night.
  const nt = k.bin.add(nameTex())
  const nm = k.bin.add(new THREE.MeshLambertMaterial({ map: nt, transparent: true, emissive: '#ffffff', emissiveMap: nt, emissiveIntensity: 0 }))
  k.glow.push(nm)
  k.put(new THREE.PlaneGeometry(4.2, 0.66), nm, 0, -0.14, 3.6, Math.PI)
  // The doors: dark bronze frames.
  const bronze = k.bin.add(new THREE.MeshLambertMaterial({ color: '#3a2c22' }))
  for (const s of [-1, 1]) k.put(new THREE.BoxGeometry(0.08, 2.6, 0.08), bronze, s * 1.2, -0.12, 1.3)
}

export function RoasteryFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, roasteryFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

/** Copper petals in overlapping rows. */
function petalsTex() {
  return paint(
    256,
    256,
    (c) => {
      c.fillStyle = '#7a4320'
      c.fillRect(0, 0, 256, 256)
      for (let row = 0; row < 16; row++)
        for (let col = 0; col < 12; col++) {
          const x = col * 22 + (row % 2) * 11
          const y = row * 16
          const n = noise(row * 31 + col)
          c.fillStyle = `rgb(${170 + n * 60},${95 + n * 40},${45 + n * 25})`
          c.beginPath()
          c.ellipse(x, y, 10, 7, 0.4, 0, Math.PI * 2)
          c.fill()
          c.fillStyle = 'rgba(255,220,180,0.25)'
          c.beginPath()
          c.ellipse(x - 2, y - 2, 4, 2, 0.4, 0, Math.PI * 2)
          c.fill()
        }
    },
    true,
  )
}

/** Folded timber ceiling panels. */
function ceilingTex() {
  return paint(
    256,
    256,
    (c) => {
      c.fillStyle = '#b48858'
      c.fillRect(0, 0, 256, 256)
      for (let y = 0; y < 256; y += 32)
        for (let x = 0; x < 256; x += 32) {
          const n = noise(x + y * 3)
          c.fillStyle = `rgb(${160 + n * 40},${118 + n * 30},${76 + n * 20})`
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x + 32, y + 8)
          c.lineTo(x + 24, y + 32)
          c.lineTo(x + 4, y + 26)
          c.fill()
        }
    },
    true,
  )
}

function breadTex() {
  return paint(
    256,
    64,
    (c) => {
      c.fillStyle = '#efe5d3'
      c.fillRect(0, 0, 256, 64)
      for (let x = 6; x < 256; x += 18) {
        const n = noise(x)
        c.fillStyle = `rgb(${190 + n * 40},${130 + n * 40},${60 + n * 30})`
        c.beginPath()
        c.ellipse(x + 6, 34, 8, 6 + n * 4, 0, 0, Math.PI * 2)
        c.fill()
      }
    },
    true,
  )
}

export function RoasteryRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => roasteryPlan(it.place), [it.place])
  const { room, cask, void: atrium } = plan
  const D = room.b1
  const W = room.a1 - room.a0
  const mid = (room.a0 + room.a1) / 2
  const tex = useTextures(
    () => ({
      floor: paint(128, 128, (c) => planks(c, 128, 128, [120, 84, 52], 5), true),
      petals: petalsTex(),
      ceiling: ceilingTex(),
      bread: breadTex(),
      shelf: paint(640, 320, (c) => {
        c.fillStyle = '#452e24'
        c.fillRect(0, 0, 640, 320)
        for (let row = 0; row < 4; row++) {
          const y = row * 80
          const light = c.createLinearGradient(0, y, 0, y + 80)
          light.addColorStop(0, '#f4bc74')
          light.addColorStop(0.45, '#885735')
          light.addColorStop(1, '#513321')
          c.fillStyle = light
          c.fillRect(5, y, 630, 72)
          for (let j = 0; j < 16; j++) {
            const x = j * 39 + 14
            c.fillStyle = ['#f5ede2', '#282424', '#004e42', '#91492e'][(Math.floor(j / 4) + row) % 4]
            const top = y + (row % 2 ? 21 : 32)
            c.beginPath()
            c.roundRect(x, top, 29, y + 71 - top, 3)
            c.fill()
            c.fillStyle = '#d9a76d'
            c.fillRect(x, top + 3, 29, 2)
            markR(c, x + 14, top + 22, 9, '#d9a76d')
          }
          c.fillStyle = '#b97a49'
          c.fillRect(0, y + 72, 640, 6)
        }
      }),
      wall: paint(128, 128, (c) => planks(c, 128, 128, CEDAR, 10, true), true),
    }),
    [],
  )
  const mats = useMats(
    () => ({
      petals: new THREE.MeshLambertMaterial({ map: tex.petals, emissive: '#5a2a0e', emissiveIntensity: 0.25 }),
      shelf: new THREE.MeshLambertMaterial({ map: tex.shelf, emissive: '#ffdcac', emissiveMap: tex.shelf, emissiveIntensity: 0.24 }),
      copper: new THREE.MeshStandardMaterial({ color: COPPER, metalness: 0.2, roughness: 0.46 }),
      walnut: new THREE.MeshLambertMaterial({ color: '#4a3324' }),
      marble: new THREE.MeshLambertMaterial({ color: '#ebe7df' }),
      black: new THREE.MeshLambertMaterial({ color: '#1c1c1f' }),
      cedar: new THREE.MeshLambertMaterial({ color: '#b48858' }),
      glass: new THREE.MeshLambertMaterial({ color: '#d9e6ea', transparent: true, opacity: 0.3 }),
      ceiling: new THREE.MeshLambertMaterial({ map: tex.ceiling, side: THREE.DoubleSide }),
      bread: new THREE.MeshLambertMaterial({ map: tex.bread, emissive: '#ffffff', emissiveMap: tex.bread, emissiveIntensity: 0.15 }),
      lamp: new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }),
      white: new THREE.MeshLambertMaterial({ color: '#f1ede4' }),
      green: new THREE.MeshLambertMaterial({ color: '#00704a' }),
    }),
    [tex],
  )
  // Cut away for the camera: the cask stands 10 m (it's 17 m, through all
  // four floors), and only the floors behind it are shown.
  const top = Math.min(FLOORS * FLOOR_H, 10.5)
  // Upper floor slabs: the room minus the atrium, as four strips.
  const slabs = useMemo(() => {
    const out: { a0: number; a1: number; b0: number; b1: number }[] = []
    out.push({ a0: room.a0, a1: room.a1, b0: atrium.b1, b1: D })
    return out.filter((s) => s.a1 - s.a0 > 0.2 && s.b1 - s.b0 > 0.2)
  }, [room, atrium, D])
  return (
    <group>
      <Floor r={room} tex={tex.floor} per={2} />
      {/* Walls: glass on the river front, cedar slats elsewhere. */}
      <Wall a0={room.a0} b0={0} a1={plan.door.a0} b1={0} h={3.0} glass />
      <Wall a0={plan.door.a1} b0={0} a1={room.a1} b1={0} h={3.0} glass />
      <Wall a0={room.a0} b0={D} a1={room.a1} b1={D} h={2 * FLOOR_H + 1.2} tex={tex.wall} per={3} />
      <Wall a0={room.a0} b0={0} a1={room.a0} b1={D} h={3.0} tex={tex.wall} per={3} />
      <Wall a0={room.a1} b0={0} a1={room.a1} b1={D} h={3.0} tex={tex.wall} per={3} />
      {/* Upper floors' slabs with the folded timber ceiling under them, and
          glass rails round the void. */}
      {Array.from({ length: 2 }, (_, fl) =>
        slabs.map((s, i) => (
          <group key={`${fl}-${i}`}>
            <mesh position={[(s.a0 + s.a1) / 2, (fl + 1) * FLOOR_H, (s.b0 + s.b1) / 2]} material={mats.ceiling}>
              <boxGeometry args={[s.a1 - s.a0, 0.3, s.b1 - s.b0]} />
            </mesh>
          </group>
        )),
      )}
      {Array.from({ length: 2 }, (_, fl) => (
        <group key={`rail-${fl}`} position={[0, (fl + 1) * FLOOR_H + 0.15, 0]}>
          <Blk a={(room.a0 + room.a1) / 2} b={atrium.b1} ha={(room.a1 - room.a0) / 2} hb={0.03} h={1.0} mat={mats.glass} cast={false} />
        </group>
      ))}
      {/* The cask: a copper drum with petals, on a plinth, its bands. */}
      <mesh position={[cask.a, 0.4, cask.b]} material={mats.walnut}>
        <cylinderGeometry args={[cask.r + 0.4, cask.r + 0.5, 0.8, 32]} />
      </mesh>
      <mesh position={[cask.a, 0.8 + (top - 2.3) / 2, cask.b]} material={mats.petals} castShadow>
        <cylinderGeometry args={[cask.r, cask.r, top - 2.3, 32, 1, true]} />
      </mesh>
      {[0.25, 0.5, 0.75].map((t) => (
        <mesh key={t} position={[cask.a, 0.8 + (top - 2.3) * t, cask.b]} material={mats.copper}>
          <torusGeometry args={[cask.r + 0.02, 0.05, 6, 40]} />
        </mesh>
      ))}
      {/* Bean pipes from the roaster up over the bar to the cask. */}
      {[0, 1, 2].map((k) => {
        const x0 = plan.roaster.a
        const len = Math.abs(cask.a - x0)
        return (
          <mesh key={k} position={[(x0 + cask.a) / 2, 3.6 + k * 0.18, plan.roaster.b - 0.3 + k * 0.25]} rotation-z={Math.PI / 2} material={mats.copper}>
            <cylinderGeometry args={[0.06, 0.06, len, 8]} />
          </mesh>
        )
      })}
      {plan.boxes.map((s, i) => {
        const y = s.y ?? 0
        switch (s.kind) {
          case 'bar':
          case 'barend':
          case 'princi':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h - 0.05} y={y} mat={mats.walnut} />
                <Blk a={s.a} b={s.b} ha={s.ha + 0.04} hb={s.hb + 0.04} h={0.05} y={y + s.h - 0.05} mat={mats.marble} />
                {s.kind === 'princi' && (
                  <mesh position={[s.a + (s.face ?? 1) * (s.ha + 0.01), y + 0.6, s.b]} rotation-y={((s.face ?? 1) * Math.PI) / 2} material={mats.bread}>
                    <planeGeometry args={[s.hb * 2, 0.5]} />
                  </mesh>
                )}
                {s.kind === 'bar' &&
                  Array.from({ length: Math.floor(s.ha / 1.2) }, (_, k) => (
                    <group key={k} position={[s.a - s.ha + 0.8 + k * 2.4, y + s.h, s.b + 0.15]}>
                      <Blk a={0} b={0} ha={0.25} hb={0.2} h={0.45} mat={mats.black} cast={false} />
                      <Blk a={0.5} b={0} ha={0.08} hb={0.08} h={0.35} mat={mats.glass} cast={false} />
                    </group>
                  ))}
              </group>
            )
          case 'stool':
            return (
              <group key={i}>
                <mesh position={[s.a, y + s.h, s.b]} material={mats.walnut}>
                  <cylinderGeometry args={[s.ha, s.ha, 0.06, 12]} />
                </mesh>
                <mesh position={[s.a, y + s.h / 2, s.b]} material={mats.black}>
                  <cylinderGeometry args={[0.03, 0.14, s.h, 6]} />
                </mesh>
              </group>
            )
          case 'roaster':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={1.0} y={y} mat={mats.black} />
                <mesh position={[s.a, y + 1.5, s.b]} rotation-x={Math.PI / 2} material={mats.copper}>
                  <cylinderGeometry args={[0.65, 0.65, 1.6, 20]} />
                </mesh>
                <mesh position={[s.a, y + 2.6, s.b - 0.4]} material={mats.copper}>
                  <cylinderGeometry args={[0.18, 0.18, 1.6, 10]} />
                </mesh>
                <mesh position={[s.a, y + 0.9, s.b - s.hb - 0.35]} rotation-x={-Math.PI / 2} material={mats.copper}>
                  <cylinderGeometry args={[0.7, 0.7, 0.1, 24]} />
                </mesh>
              </group>
            )
          case 'rail':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.copper} cast={false} />
          case 'oven':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.white} />
                <Blk a={s.a} b={s.b} ha={s.ha + 0.01} hb={0.5} h={0.5} y={y + 0.9} mat={mats.lamp} cast={false} />
              </group>
            )
          case 'merch':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.cedar} />
                <Blk a={s.a} b={s.b} ha={s.ha + 0.025} hb={s.hb + 0.025} h={0.045} y={y + s.h - 0.045} mat={mats.walnut} />
                {Array.from({ length: 6 }, (_, k) => (
                  <mesh key={k} position={[s.a - s.ha + 0.2 + (k % 3) * 0.6, y + s.h + 0.08, s.b - 0.25 + Math.floor(k / 3) * 0.5]} material={k % 2 ? mats.white : mats.green}>
                    <cylinderGeometry args={[0.05, 0.05, 0.16, 10]} />
                  </mesh>
                ))}
              </group>
            )
          case 'merchwall': {
            const side = s.a < mid ? 1 : -1
            return (
              <group key={i} position={[s.a, y, s.b]} rotation-y={side * Math.PI / 2}>
                <Blk a={0} b={0} ha={s.hb} hb={s.ha} h={s.h} mat={mats.walnut} />
                <mesh position={[0, s.h / 2, s.ha + 0.01]} material={mats.shelf}>
                  <planeGeometry args={[s.hb * 2 - 0.1, s.h - 0.12]} />
                </mesh>
                {[0, 1, 2, 3, 4].map((row) => (
                  <Blk key={row} a={0} b={s.ha} ha={s.hb} hb={0.085} h={0.045} y={0.02 + row * (s.h - 0.08) / 4} mat={mats.cedar} />
                ))}
              </group>
            )
          }
          case 'table':
            return (
              <group key={i}>
                <mesh position={[s.a, y + s.h, s.b]} material={mats.marble}>
                  <cylinderGeometry args={[s.ha, s.ha, 0.04, 16]} />
                </mesh>
                <Blk a={s.a} b={s.b} ha={0.04} hb={0.04} h={s.h} y={y} mat={mats.black} />
              </group>
            )
          case 'stairs':
            return (
              <group key={i}>
                {Array.from({ length: 10 }, (_, k) => (
                  <Blk key={k} a={s.a} b={s.b + s.hb - (k + 0.5) * ((s.hb * 2) / 10)} ha={s.ha} hb={s.hb / 10} h={0.3 * (k + 1)} y={y} mat={mats.cedar} />
                ))}
              </group>
            )
          default:
            return null
        }
      })}
      {/* Pendant lamps over the bar. */}
      {Array.from({ length: Math.max(3, Math.floor(plan.bar.ha)) }, (_, k) => (
        <mesh key={k} position={[plan.bar.a - plan.bar.ha + 0.5 + (k * (plan.bar.ha * 2 - 1)) / Math.max(2, Math.floor(plan.bar.ha) - 1), 2.7, plan.bar.b]} material={mats.lamp}>
          <sphereGeometry args={[0.12, 10, 8]} />
        </mesh>
      ))}
      <Plaques plan={plan} data={ROASTERY.signs} h={3.0} colors={['#1f1a16', '#f4efe6', '#d49a5a']} />
      <pointLight position={[mid, 3.6, D * 0.3]} intensity={10} distance={22} decay={1.2} color="#ffd6a0" />
      <pointLight position={[cask.a, 8, cask.b]} intensity={10} distance={24} decay={1.1} color="#ffc488" />
      <pointLight position={[mid + W / 4, 3.4, D * 0.75]} intensity={6} distance={16} decay={1.2} color="#ffd6a0" />
      <ambientLight intensity={0.3} />
    </group>
  )
}
