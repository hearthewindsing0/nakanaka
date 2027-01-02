// Gonpachi Nishi-Azabu, outside and in. Outside: the front of an old
// Japanese merchant house in dark timber and white plaster, a tiled eave
// over the ground floor, the long wooden signboard, big red lanterns
// either side of the door and an indigo noren over it. Inside: the
// two-storey hall (see gonpachi.ts).
import { useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { GONPACHI, HALL_H, UP, gonpachiFront, gonpachiPlan } from './gonpachi'
import { sceneOf, useScene } from '../scenes/director'
import type { Front } from './kit'
import { Blk, Floor, GOTHIC, MINCHO, Plaques, RoomWalls, Wall, lanternTex, noise, norenTex, paint, planks, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

const TIMBER = '#2b1d14'
const PLASTER = '#ece6d8'

/** Timber frame and plaster: posts and beams over white panels, with
 *  lattice (koshi) on the ground floor. */
function frameTex(w: number, h: number, lit: boolean) {
  const PX = 40
  return paint(Math.max(64, Math.round(w * PX)), Math.round(h * PX), (c, cw, ch) => {
    c.fillStyle = PLASTER
    c.fillRect(0, 0, cw, ch)
    const post = 0.22 * PX
    c.fillStyle = TIMBER
    for (let x = 0; x <= cw; x += 1.8 * PX) c.fillRect(x - post / 2, 0, post, ch)
    for (const y of [0, 0.42, 0.62, 0.98]) c.fillRect(0, y * ch - post / 2, cw, post)
    // Ground floor lattice, warm light behind it at night.
    const top = 0.62 * ch
    c.fillStyle = lit ? '#e5a34f' : '#5b4128'
    c.fillRect(0, top + post / 2, cw, ch - top - post)
    c.fillStyle = TIMBER
    for (let x = 0; x < cw; x += 0.12 * PX) c.fillRect(x, top, 0.05 * PX, ch - top)
    // Upper floor: small windows with shoji.
    for (let x = 0.9 * PX; x < cw - 0.6 * PX; x += 1.8 * PX) {
      c.fillStyle = lit ? '#f7dca2' : '#e9e1cc'
      c.fillRect(x - 0.45 * PX, 0.12 * ch, 0.9 * PX, 0.22 * ch)
      c.strokeStyle = TIMBER
      c.lineWidth = 2
      for (let k = 1; k < 4; k++) {
        c.beginPath()
        c.moveTo(x - 0.45 * PX + k * 0.225 * PX, 0.12 * ch)
        c.lineTo(x - 0.45 * PX + k * 0.225 * PX, 0.34 * ch)
        c.stroke()
      }
    }
  })
}

function signboardTex() {
  return paint(512, 128, (c) => {
    planks(c, 512, 128, [92, 62, 36], 3)
    c.strokeStyle = '#1a120c'
    c.lineWidth = 8
    c.strokeRect(4, 4, 504, 120)
    c.fillStyle = '#f4ead2'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `900 86px ${MINCHO}`
    c.fillText('権 八', 256, 62)
  })
}

function roofTex() {
  return paint(
    256,
    64,
    (c) => {
      c.fillStyle = '#3d4247'
      c.fillRect(0, 0, 256, 64)
      for (let x = 0; x < 256; x += 16) {
        c.fillStyle = '#4e555b'
        c.fillRect(x, 0, 9, 64)
        c.fillStyle = '#262a2e'
        c.fillRect(x + 12, 0, 2, 64)
      }
    },
    true,
  )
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
  const H = Math.min(8, f.host.b.h * 0.9)
  const day = frameTex(W, H, false)
  const lit = frameTex(W, H, true)
  k.bin.add(day)
  k.bin.add(lit)
  const face = k.see(new THREE.MeshLambertMaterial({ map: day, emissive: '#ffffff', emissiveMap: lit, emissiveIntensity: 0 }))
  k.bin.add(face)
  k.glow.push(face)
  k.put(new THREE.PlaneGeometry(W, H), face, (a0 + a1) / 2, -0.07, H / 2, Math.PI)
  // The tiled eave over the ground floor.
  const roof = k.bin.add(roofTex())
  roof.repeat.set(W / 2, 1)
  const tile = k.bin.add(new THREE.MeshLambertMaterial({ map: roof }))
  const eave = k.put(new THREE.BoxGeometry(W + 0.4, 0.12, 1.4), tile, (a0 + a1) / 2, -0.62, H * 0.4)
  eave.rotation.x = -0.32
  // Signboard over the door.
  const sb = k.bin.add(signboardTex())
  const sbm = k.bin.add(new THREE.MeshLambertMaterial({ map: sb, emissive: '#ffffff', emissiveMap: sb, emissiveIntensity: 0 }))
  k.glow.push(sbm)
  k.put(new THREE.BoxGeometry(2.8, 0.7, 0.08), sbm, 0, -0.12, H * 0.4 + 0.75, 0)
  k.put(new THREE.PlaneGeometry(2.8, 0.7), sbm, 0, -0.17, H * 0.4 + 0.75, Math.PI)
  // Noren over the door.
  const nt = k.bin.add(norenTex('権八', '#1f2a44'))
  const nm = k.bin.add(new THREE.MeshLambertMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, alphaTest: 0.2 }))
  k.put(new THREE.PlaneGeometry(1.9, 1.0), nm, 0, -0.35, 2.15, Math.PI)
  // A dark doorway behind it.
  const dark = k.bin.add(new THREE.MeshBasicMaterial({ color: '#1a120b' }))
  k.put(new THREE.PlaneGeometry(1.8, 2.3), dark, 0, -0.1, 1.15, Math.PI)
  // Big red lanterns either side of the door, and a row of small ones
  // under the eave.
  const lt = k.bin.add(lanternTex('権八'))
  const lm = k.bin.add(new THREE.MeshLambertMaterial({ map: lt, emissive: '#ffffff', emissiveMap: lt, emissiveIntensity: 0 }))
  k.glow.push(lm)
  for (const s of [-1, 1]) {
    const m = k.put(new THREE.CylinderGeometry(0.42, 0.42, 1.25, 20, 1, true), lm, s * 1.6, -0.75, 2.2)
    m.rotation.y += Math.PI
    k.put(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 16), k.bin.add(new THREE.MeshLambertMaterial({ color: '#141414' })), s * 1.6, -0.75, 2.86)
  }
  const small = k.bin.add(lanternTex('酒', false))
  const sm = k.bin.add(new THREE.MeshLambertMaterial({ map: small, emissive: '#ffffff', emissiveMap: small, emissiveIntensity: 0 }))
  k.glow.push(sm)
  for (let a = a0 + 1.2; a < a1 - 1; a += 2.2) if (Math.abs(a) > 2.6) k.put(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 14, 1, true), sm, a, -1.0, H * 0.4 - 0.6)
  // Stone steps up to the door.
  const stone = k.bin.add(new THREE.MeshLambertMaterial({ color: '#8c8a84' }))
  k.put(new THREE.BoxGeometry(3.2, 0.12, 1.2), stone, 0, -0.65, 0.02).receiveShadow = true
}

export function GonpachiFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, gonpachiFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

/** Rough stone floor. */
function stoneTex() {
  return paint(
    256,
    256,
    (c) => {
      c.fillStyle = '#56524c'
      c.fillRect(0, 0, 256, 256)
      for (let y = 0, r = 0; y < 256; y += 42, r++)
        for (let x = r % 2 ? -32 : 0, i = 0; x < 256; x += 64, i++) {
          const n = noise(r * 17 + i)
          c.fillStyle = `rgb(${92 + n * 30},${88 + n * 28},${80 + n * 24})`
          c.fillRect(x + 2, y + 2, 60, 38)
        }
    },
    true,
  )
}

/** Hall walls: timber posts on plaster, darker wainscot below. */
function hallWallTex() {
  return paint(
    256,
    256,
    (c) => {
      c.fillStyle = '#e2d8c3'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = TIMBER
      c.fillRect(0, 0, 22, 256)
      c.fillRect(0, 120, 256, 14)
      c.fillStyle = '#4a3322'
      c.fillRect(0, 190, 256, 66)
    },
    true,
  )
}

function menuTex() {
  const items = GONPACHI.menu
  return paint(1024, 256, (c) => {
    planks(c, 1024, 256, [150, 112, 70], 2, true)
    c.fillStyle = '#1a120c'
    c.textAlign = 'center'
    const w = 1024 / items.length
    items.forEach(([ja, , yen], i) => {
      c.fillStyle = '#f3ead6'
      c.fillRect(i * w + 6, 8, w - 12, 240)
      c.fillStyle = '#1a120c'
      const chars = [...String(ja)]
      const size = Math.min(30, 190 / chars.length)
      c.font = `800 ${size}px ${MINCHO}`
      chars.forEach((ch, j) => c.fillText(ch, i * w + w / 2, 34 + j * size * 1.02))
      c.font = `700 20px ${GOTHIC}`
      c.fillStyle = '#a3261b'
      c.fillText(`${yen}円`, i * w + w / 2, 236)
    })
  })
}

export function GonpachiRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => gonpachiPlan(it.place), [it.place])
  const { room, deck, side } = plan
  // (No signs over Sean's table in the story: scenes/DinnerSet.tsx.)
  const story = useScene((s) => sceneOf(s.id)?.place === 'gonpachi')
  const tex = useTextures(() => ({ stone: stoneTex(), wall: hallWallTex(), menu: menuTex(), lantern: lanternTex('権八'), white: lanternTex('焼鳥', false) }), [])
  const mats = useMats(
    () => ({
      timber: new THREE.MeshLambertMaterial({ color: TIMBER }),
      wood: new THREE.MeshLambertMaterial({ color: '#7a5332' }),
      table: new THREE.MeshLambertMaterial({ color: '#5a3b22' }),
      tatami: new THREE.MeshLambertMaterial({ color: '#b9b076' }),
      steel: new THREE.MeshLambertMaterial({ color: '#8e9397' }),
      ember: new THREE.MeshBasicMaterial({ color: '#ff7a2a', toneMapped: false }),
      white: new THREE.MeshLambertMaterial({ color: '#f1ede4' }),
      lantern: new THREE.MeshLambertMaterial({ map: tex.lantern, emissive: '#ffffff', emissiveMap: tex.lantern, emissiveIntensity: 0.6 }),
      paper: new THREE.MeshLambertMaterial({ map: tex.white, emissive: '#ffffff', emissiveMap: tex.white, emissiveIntensity: 0.55 }),
      menu: new THREE.MeshLambertMaterial({ map: tex.menu }),
      beer: new THREE.MeshLambertMaterial({ color: '#e0a23a', emissive: '#6a3a0c', emissiveIntensity: 0.3 }),
      dark: new THREE.MeshLambertMaterial({ color: '#1d140d' }),
    }),
    [tex],
  )
  const D = room.b1
  const mid = (room.a0 + room.a1) / 2
  const W = room.a1 - room.a0
  // Lanterns hung through the hall.
  const lanterns = useMemo(() => {
    const out: [number, number, number, boolean][] = []
    for (let b = 3; b < D - 3; b += 2.6) for (let a = room.a0 + deck + 1.4; a < room.a1 - deck - 1; a += 2.4) out.push([a, b, 4.3 + noise(a * 3 + b) * 1.2, noise(a + b * 7) > 0.35])
    return out
  }, [room, deck, D])
  const railA = (s: number) => (s > 0 ? room.a1 - deck : room.a0 + deck)
  return (
    <group>
      <Floor r={room} tex={tex.stone} per={2.6} />
      {/* Cut away: walls stop at the balcony, so the camera sees in; the
          balcony has its own low outer wall. */}
      <RoomWalls r={room} h={2.7} door={plan.door} tex={tex.wall} per={3} />
      {/* The balcony decks: plank floors on beams, a dark underside. */}
      {plan.floors
        .filter((f) => f.y > 0)
        .map((f, i) => (
          <group key={i}>
            <mesh position={[(f.a0 + f.a1) / 2, f.y - 0.12, (f.b0 + f.b1) / 2]} material={mats.wood} receiveShadow castShadow>
              <boxGeometry args={[f.a1 - f.a0, 0.24, f.b1 - f.b0]} />
            </mesh>
            {/* The deck's outer wall, waist high (a cutaway). */}
            {f.a1 >= room.a1 - 0.01 && <Wall a0={room.a1} b0={f.b0} a1={room.a1} b1={f.b1} h={1.1} y={f.y} tex={tex.wall} per={3} />}
            {f.a0 <= room.a0 + 0.01 && <Wall a0={room.a0} b0={f.b0} a1={room.a0} b1={f.b1} h={1.1} y={f.y} tex={tex.wall} per={3} />}
            {f.b1 >= D - 0.01 && <Wall a0={f.a0} b0={D} a1={f.a1} b1={D} h={1.1} y={f.y} tex={tex.wall} per={3} />}
          </group>
        ))}
      {/* Posts holding the balcony up, at its inner edge. */}
      {[-1, 1].flatMap((s) =>
        Array.from({ length: Math.max(2, Math.floor((D - 2.5) / 3)) }, (_, i) => {
          const b = 2.2 + i * 3
          return b < D - 0.5 ? <Blk key={`${s}-${i}`} a={railA(s)} b={b} ha={0.13} hb={0.13} h={UP + 1.0} mat={mats.timber} /> : null
        }),
      )}
      {plan.boxes.map((s, i) => {
        const y = s.y ?? 0
        switch (s.kind) {
          case 'kitchen':
            return <Blk key={i} {...s} y={y} mat={mats.steel} />
          case 'grill':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.dark} />
                <mesh position={[s.a, y + s.h + 0.02, s.b]} rotation-x={-Math.PI / 2} material={mats.ember}>
                  <planeGeometry args={[s.ha * 2 - 0.2, s.hb * 2 - 0.15]} />
                </mesh>
                {/* The hood over it. */}
                <Blk a={s.a} b={s.b} ha={s.ha + 0.2} hb={s.hb + 0.2} h={0.5} y={2.4} mat={mats.timber} cast={false} />
              </group>
            )
          case 'counter':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.timber} />
                <Blk a={s.a} b={s.b - 0.05} ha={s.ha + 0.05} hb={s.hb + 0.08} h={0.06} y={y + s.h} mat={mats.wood} />
                {/* Plates of skewers on the counter. */}
                {Array.from({ length: Math.floor(s.ha / 0.9) }, (_, k) => (
                  <Blk key={k} a={s.a - s.ha + 0.6 + k * 1.8} b={s.b} ha={0.14} hb={0.08} h={0.03} y={y + s.h + 0.06} mat={mats.white} cast={false} />
                ))}
              </group>
            )
          case 'stool':
            return (
              <group key={i}>
                <mesh position={[s.a, y + s.h, s.b]} material={mats.wood} castShadow>
                  <cylinderGeometry args={[s.ha, s.ha, 0.06, 10]} />
                </mesh>
                <mesh position={[s.a, y + s.h / 2, s.b]} material={mats.timber}>
                  <cylinderGeometry args={[0.05, 0.07, s.h, 6]} />
                </mesh>
              </group>
            )
          case 'table':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.06} y={y + s.h - 0.06} mat={mats.table} />
                <Blk a={s.a} b={s.b} ha={0.1} hb={0.1} h={s.h - 0.06} y={y} mat={mats.timber} />
                {[-0.3, 0.3].map((d) => (
                  <mesh key={d} position={[s.a + d * s.ha, y + s.h + 0.07, s.b + d * 0.2]} material={mats.beer}>
                    <cylinderGeometry args={[0.04, 0.035, 0.13, 8]} />
                  </mesh>
                ))}
              </group>
            )
          case 'tatami':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h - 0.06} y={y} mat={mats.timber} />
                <Blk a={s.a} b={s.b} ha={s.ha - 0.04} hb={s.hb - 0.04} h={0.06} y={y + s.h - 0.06} mat={mats.tatami} />
              </group>
            )
          case 'lowtable':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.06} y={y + s.h - 0.06} mat={mats.table} />
          case 'soba':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.wood} />
                <Blk a={s.a} b={s.b} ha={s.ha - 0.15} hb={s.hb - 0.12} h={0.02} y={y + s.h} color="#d9cfb4" cast={false} />
              </group>
            )
          case 'host':
            return <Blk key={i} {...s} y={y} mat={mats.timber} />
          case 'rail':
          case 'stairrail':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={Math.max(s.ha, 0.04)} hb={Math.max(s.hb, 0.04)} h={0.08} y={y + s.h - 0.08} mat={mats.timber} />
                <Blk a={s.a} b={s.b} ha={Math.max(s.ha, 0.03)} hb={Math.max(s.hb, 0.03)} h={0.06} y={y + 0.35} mat={mats.timber} cast={false} />
              </group>
            )
          default:
            return null
        }
      })}
      {/* The stairs: treads up the wall to the balcony. */}
      {plan.stairs.map((st, i) => {
        const n = 16
        return (
          <group key={i}>
            {Array.from({ length: n }, (_, k) => {
              const t = (k + 0.5) / n
              const b = st.b0 + (st.b1 - st.b0) * t
              const y = st.y0 + (st.y1 - st.y0) * t
              return <Blk key={k} a={st.a} b={b} ha={st.w / 2} hb={(st.b1 - st.b0) / n / 2 + 0.01} h={0.08} y={y - 0.08} mat={mats.wood} />
            })}
          </group>
        )
      })}
      {/* The menu tags along the wall by the door. */}
      <mesh position={[mid, 2.4, 0.13]} material={mats.menu}>
        <planeGeometry args={[Math.min(W - 4, 6), 1.5]} />
      </mesh>
      {/* Lanterns. */}
      {lanterns.map(([a, b, y, red], i) => (
        <group key={i} position={[a, y, b]}>
          <mesh position={[0, (HALL_H - y) / 2, 0]}>
            <cylinderGeometry args={[0.008, 0.008, HALL_H - y, 4]} />
            <meshLambertMaterial color="#222" />
          </mesh>
          <mesh material={red ? mats.lantern : mats.paper}>
            <cylinderGeometry args={[0.32, 0.32, 0.95, 16, 1, true]} />
          </mesh>
        </group>
      ))}
      {!story && <Plaques plan={plan} data={GONPACHI.signs} h={2.6} colors={['#20150d', '#f4ead2', '#e0a24a']} />}
      <pointLight position={[mid, 5.5, D * 0.35]} intensity={9} distance={22} decay={1.2} color="#ffbe78" />
      <pointLight position={[mid, 5.5, D * 0.75]} intensity={8} distance={22} decay={1.2} color="#ffb46a" />
      <pointLight position={[mid, 2.2, D - 1.2]} intensity={4} distance={8} decay={1.3} color="#ff9a50" />
      <pointLight position={[side > 0 ? room.a1 - deck / 2 : room.a0 + deck / 2, UP + 2, D / 2]} intensity={3} distance={10} decay={1.3} color="#ffc98a" />
      <ambientLight intensity={0.25} />
    </group>
  )
}
