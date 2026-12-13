import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { InteriorPlace } from '../interior'
import { frijolesPlan } from '../interiors/frijoles'
import { groundAt, isBlocked, tileGroundAt, type GameMap, type MapTile } from '../map'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { Bin, canvas, fitRoom, openWalls, ringOf, segDist, seeThrough, texture, type OpenWall } from './common'

// Frijoles (フリホーレス), the burrito and taco place on the ground floor of
// the Piramide building, 6-6-9 Roppongi, one of Henry's old haunts (in
// data/places/roppongi.json). The shop front is the building's open wall
// facing south (Henry remembers the door on the south side) nearest the
// sign the map build put up, and looks like the shop's own 2024 photos on
// Tabelog: dark grey tiles, a big window in black
// frames with a counter and silver chairs behind it, a glowing amber panel
// under the glass, and a glass sign standing beside the door with FRIJOLES
// in gold down it. The terrace is under the building's overhang: round
// steel tables and aluminium chairs with wooden slats. You can walk in
// (interiors/frijoles.ts).

/** The sign text the map build gives it (data/places/roppongi.json). */
export const FRIJOLES_SIGN = 'FRIJOLES'
const GOLD = '#e0a83c'
const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'
const FRONT_H = 3.0
const OUT = 0.06

interface ShopPlan {
  front: OpenWall
  door: InteriorPlace
  /** Terrace tables outside: (a, b) from the door. */
  terrace: [number, number][]
}

/** The shop's building and front wall, from its sign. */
function findShop(map: GameMap, tiles: MapTile[]): ShopPlan | null {
  for (const tile of tiles) {
    const s = tile.signs.find((x) => x.t === FRIJOLES_SIGN)
    if (!s) continue
    const b = tile.buildings[s.b]
    if (!b) continue
    const ring = ringOf(b.p)
    if (ring.length < 3) continue
    const walls = openWalls(map, tile, b, 3)
    if (!walls.length) continue
    const dist = (w: OpenWall) => segDist(s.x, s.y, w.l[0], w.l[1], w.r[0], w.r[1])
    // The door is on the building's south side (Henry, who went there):
    // the open wall nearest the sign among those facing south, if any.
    const th = ((map.rotationDeg ?? 0) * Math.PI) / 180
    const south: [number, number] = [-Math.sin(th), Math.cos(th)]
    const facing = walls.filter((w) => w.n[0] * south[0] + w.n[1] * south[1] > 0.5)
    const front = (facing.length ? facing : walls).reduce((a, w) => (dist(w) < dist(a) ? w : a))
    // The door: the sign's spot on the wall, kept 2.5 m from its ends.
    const ex = front.r[0] - front.l[0]
    const ey = front.r[1] - front.l[1]
    const t0 = ((s.x - front.l[0]) * ex + (s.y - front.l[1]) * ey) / (front.len * front.len)
    const m = Math.min(0.5, 2.5 / front.len)
    const t = Math.max(m, Math.min(1 - m, t0))
    const at: [number, number] = [front.l[0] + ex * t, front.l[1] + ey * t]
    const room = fitRoom(ring, front, at, 4.5, 9)
    const z = tileGroundAt(tile, at[0] + front.n[0] * 1.2, at[1] + front.n[1] * 1.2)
    const door: InteriorPlace = { id: 'frijoles', x: at[0], y: at[1], z, ux: room.ux, uy: room.uy, front: front.len, room: { a0: room.a0, a1: room.a1, depth: room.depth } }
    // Terrace tables in the open ground in front, two rows, skipping the
    // path to the door and anywhere blocked.
    const terrace: [number, number][] = []
    for (const b2 of [-2.4, -4.4])
      for (let a = room.a0 + 0.8; a <= room.a1 - 0.8; a += 2.2) {
        if (Math.abs(a) < 1.4) continue
        const [x, y] = room.toMap(a, b2)
        if ([0, 1, -1].every((k) => !isBlocked(map, x + k * 0.8 * front.n[1], y - k * 0.8 * front.n[0])) && !isBlocked(map, ...room.toMap(a, b2 - 1))) terrace.push([a, b2])
      }
    return { front, door, terrace }
  }
  return null
}

/** The shop's front door, for walking in (see interior.ts). */
export function frijolesDoor(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null {
  return (map && findShop(map, tiles)?.door) ?? null
}

/** The front: dark tiles over a big window onto the shop, black frames,
 *  a glowing amber panel along the bottom. */
function paintFront(width: number) {
  const PX = 64
  const w = Math.max(64, Math.round(width * PX))
  const h = Math.round(FRONT_H * PX)
  const [color, c] = canvas(w, h)
  const [glow, e] = canvas(w, h)
  e.fillStyle = '#000'
  e.fillRect(0, 0, w, h)
  const top = 0.45 * PX
  const base = h - 0.55 * PX
  // Dark grey tiles above the glass.
  c.fillStyle = '#3b3e42'
  c.fillRect(0, 0, w, top)
  c.fillStyle = 'rgba(0,0,0,0.35)'
  for (let y = 0; y < top; y += 10) c.fillRect(0, y, w, 1)
  for (let y = 0, r = 0; y < top; y += 10, r++) for (let x = (r % 2) * 22; x < w; x += 44) c.fillRect(x, y, 1, 10)
  // Inside: white walls under warm light, the line's steel, chairs.
  const g = c.createLinearGradient(0, top, 0, base)
  g.addColorStop(0, '#f3ece0')
  g.addColorStop(1, '#bdb4a6')
  c.fillStyle = g
  c.fillRect(0, top, w, base - top)
  e.fillStyle = 'rgba(255,236,200,0.6)'
  e.fillRect(0, top + 6, w, base - top - 6)
  c.fillStyle = 'rgba(40,40,44,0.55)'
  for (let x = 30; x < w - 30; x += 90) c.fillRect(x, top + 20, 50, 30)
  c.fillStyle = 'rgba(150,110,70,0.8)'
  c.fillRect(0, base - 0.35 * PX, w, 8)
  c.fillStyle = 'rgba(205,210,215,0.9)'
  for (let x = 24; x < w; x += 0.75 * PX) {
    c.fillRect(x, base - 0.62 * PX, 26, 4)
    c.fillRect(x, base - 0.62 * PX, 4, 0.62 * PX)
    c.fillRect(x + 22, base - 0.62 * PX, 4, 0.62 * PX)
  }
  // Glass, catching the sky.
  c.fillStyle = 'rgba(190,215,225,0.2)'
  c.fillRect(0, top, w, base - top)
  c.fillStyle = 'rgba(255,255,255,0.13)'
  for (let x = 0; x < w; x += 240) {
    c.beginPath()
    c.moveTo(x, base)
    c.lineTo(x + 100, top)
    c.lineTo(x + 140, top)
    c.lineTo(x + 40, base)
    c.fill()
  }
  // The amber panel along the bottom, lit from inside.
  const amber = c.createLinearGradient(0, base, 0, h)
  amber.addColorStop(0, '#f4b860')
  amber.addColorStop(1, '#c97a2a')
  c.fillStyle = amber
  c.fillRect(0, base, w, h - base)
  c.fillStyle = 'rgba(255,255,255,0.12)'
  for (let x = 0; x < w; x += 37) c.fillRect(x, base + ((x * 7) % 20), 18, 3)
  e.fillStyle = 'rgba(255,190,110,0.95)'
  e.fillRect(0, base, w, h - base)
  // Stainless frames every 2.4 m and round the glass (Henry's photos).
  c.fillStyle = '#b9bec2'
  for (let x = 0; x <= w; x += 2.4 * PX) c.fillRect(x - 4, top, 8, base - top)
  c.fillRect(0, top, w, 6)
  c.fillRect(0, base - 6, w, 6)
  e.fillStyle = '#000'
  for (let x = 0; x <= w; x += 2.4 * PX) e.fillRect(x - 4, top, 8, base - top)
  return { tc: texture(color), tg: texture(glow) }
}

/** The glass sign beside the door: FRIJOLES in gold, down it, and
 *  BURRITOS & TACOS beside. */
function paintSign() {
  const [color, c] = canvas(160, 448)
  c.fillStyle = 'rgba(70,74,70,0.92)'
  c.fillRect(0, 0, 160, 448)
  c.fillStyle = 'rgba(255,255,255,0.08)'
  c.fillRect(0, 0, 160, 448)
  c.save()
  c.translate(80, 224)
  c.rotate(Math.PI / 2)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = GOLD
  c.font = `800 74px ${GOTHIC}`
  c.fillText('FRIJOLES', 0, -22)
  c.font = `700 30px ${GOTHIC}`
  c.fillText('BURRITOS & TACOS', 0, 42)
  c.restore()
  return texture(color)
}

function paintDoor() {
  const [color, c] = canvas(128, 256)
  c.fillStyle = '#b9bec2'
  c.fillRect(0, 0, 128, 256)
  c.fillStyle = 'rgba(220,230,232,0.4)'
  c.fillRect(10, 10, 108, 236)
  c.fillStyle = '#c9ced2'
  c.fillRect(96, 100, 6, 60)
  c.fillStyle = GOLD
  c.font = `800 16px ${GOTHIC}`
  c.textAlign = 'center'
  c.fillText('OPEN', 64, 70)
  c.font = `600 12px ${GOTHIC}`
  c.fillText('11:00 - 21:00', 64, 90)
  return texture(color)
}

/** The A-board by the door: today's menu. */
function paintBoard() {
  const [cv, c] = canvas(256, 384)
  c.fillStyle = '#1f2321'
  c.fillRect(0, 0, 256, 384)
  c.strokeStyle = '#a8774f'
  c.lineWidth = 10
  c.strokeRect(5, 5, 246, 374)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = GOLD
  c.font = `900 40px ${GOTHIC}`
  c.fillText('FRIJOLES', 128, 46)
  c.fillStyle = '#ffffff'
  c.font = `700 24px ${GOTHIC}`
  ;['ブリトー', 'タコス', 'ブリトーボウル', 'サラダ'].forEach((t, i) => c.fillText(t, 128, 110 + i * 40))
  c.fillStyle = '#f1a3a3'
  c.font = `700 22px ${GOTHIC}`
  c.fillText('ワカモレ +¥250', 128, 284)
  c.fillStyle = '#cfe8c4'
  c.font = `600 18px ${GOTHIC}`
  c.fillText('English menu OK', 128, 340)
  return texture(cv)
}

interface Built {
  group: THREE.Group
  glow: THREE.MeshLambertMaterial[]
  dispose(): void
}

function build(p: ShopPlan, uniforms: ReturnType<typeof seeThroughUniforms>): Built {
  const bin = new Bin()
  const group = new THREE.Group()
  group.name = 'frijoles'
  const glow: THREE.MeshLambertMaterial[] = []
  const { door } = p
  const plan = frijolesPlan(door)
  const { a0, a1 } = plan.room
  const len = Math.hypot(door.ux, door.uy) || 1
  const ux = door.ux / len
  const uy = door.uy / len
  const toMap = (a: number, b: number): [number, number] => [door.x + a * ux - b * uy, door.y + a * uy + b * ux]
  const ry = Math.atan2(-uy, ux)
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, a: number, b: number, y: number, rot = 0) => {
    bin.add(geo)
    const [x, z] = toMap(a, b)
    const mesh = new THREE.Mesh(geo, m)
    mesh.position.set(x, door.z + y, z)
    mesh.rotation.y = ry + rot
    mesh.castShadow = true
    group.add(mesh)
    return mesh
  }
  // The window and tiles, a hair off the wall, turned to face out (-b).
  const front = paintFront(a1 - a0)
  bin.add(front.tc)
  bin.add(front.tg)
  const frontMat = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: front.tc, emissive: '#ffffff', emissiveMap: front.tg, emissiveIntensity: 0, side: THREE.DoubleSide }), uniforms, door.z))
  glow.push(frontMat)
  put(new THREE.PlaneGeometry(a1 - a0, FRONT_H), frontMat, (a0 + a1) / 2, -OUT, FRONT_H / 2, Math.PI)
  const doorTex = bin.add(paintDoor())
  const doorMat = bin.add(new THREE.MeshLambertMaterial({ map: doorTex }))
  put(new THREE.PlaneGeometry(plan.door.a1 - plan.door.a0, 2.2), doorMat, 0, -OUT * 2, 1.1, Math.PI)
  // The air curtain's louvred box over the door, and the round black bin
  // beside it (Henry's photos).
  const louvreMat = bin.add(new THREE.MeshLambertMaterial({ color: '#9ea4a9' }))
  put(new THREE.BoxGeometry(plan.door.a1 - plan.door.a0 + 0.3, 0.45, 0.25), louvreMat, 0, -0.15, 2.5)
  const binMat = bin.add(new THREE.MeshLambertMaterial({ color: '#22262a' }))
  put(new THREE.CylinderGeometry(0.3, 0.3, 0.95, 16), binMat, -plan.dir * 1.0, -0.45, 0.475)
  // The glass sign, standing out from the wall beside the door.
  const signTex = bin.add(paintSign())
  const signMat = bin.add(new THREE.MeshLambertMaterial({ map: signTex, transparent: true, emissive: '#ffffff', emissiveMap: signTex, emissiveIntensity: 0, side: THREE.DoubleSide }))
  glow.push(signMat)
  const sa = plan.dir * 1.25
  put(new THREE.PlaneGeometry(0.8, 2.25), signMat, sa, -0.18, 1.35, Math.PI)
  // The A-board by the door.
  const boardTex = bin.add(paintBoard())
  const boardMat = bin.add(new THREE.MeshLambertMaterial({ map: boardTex }))
  const legMat = bin.add(new THREE.MeshLambertMaterial({ color: '#3a3f44' }))
  const bs = plan.dir * 2.4
  for (const s of [-1, 1]) {
    const m = put(new THREE.PlaneGeometry(0.5, 0.75), boardMat, bs, -0.55 + s * 0.12, 0.62, s < 0 ? Math.PI : 0)
    m.rotation.x = s * 0.17
  }
  put(new THREE.BoxGeometry(0.04, 1.0, 0.04), legMat, bs - 0.24, -0.55, 0.5)
  put(new THREE.BoxGeometry(0.04, 1.0, 0.04), legMat, bs + 0.24, -0.55, 0.5)
  // Terrace (under the overhang): round steel tables, aluminium chairs
  // with wooden slats.
  const top = bin.add(new THREE.MeshLambertMaterial({ color: '#c7cbce' }))
  const steel = bin.add(new THREE.MeshLambertMaterial({ color: '#9aa0a5' }))
  const slat = bin.add(new THREE.MeshLambertMaterial({ color: '#a8743f' }))
  const tableGeo = bin.add(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 18))
  const legGeo = bin.add(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6))
  const footGeo = bin.add(new THREE.BoxGeometry(0.55, 0.03, 0.06))
  const seatGeo = bin.add(new THREE.BoxGeometry(0.42, 0.04, 0.42))
  const backGeo = bin.add(new THREE.BoxGeometry(0.42, 0.3, 0.03))
  const chairLeg = bin.add(new THREE.BoxGeometry(0.03, 0.45, 0.03))
  const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, a: number, b: number, y: number, rot = 0) => {
    const [x, z] = toMap(a, b)
    const o = new THREE.Mesh(geo, m)
    o.position.set(x, door.z + y, z)
    o.rotation.y = ry + rot
    o.castShadow = true
    group.add(o)
    return o
  }
  for (const [a, b] of p.terrace) {
    mesh(tableGeo, top, a, b, 0.73)
    mesh(legGeo, steel, a, b, 0.36)
    mesh(footGeo, steel, a, b, 0.02)
    mesh(footGeo, steel, a, b, 0.02, Math.PI / 2)
    for (const k of [-1, 1]) {
      mesh(seatGeo, slat, a + k * 0.62, b, 0.45)
      mesh(backGeo, slat, a + k * 0.83, b, 0.72, Math.PI / 2)
      for (const [da, db] of [
        [-0.18, -0.18],
        [0.18, -0.18],
        [-0.18, 0.18],
        [0.18, 0.18],
      ])
        mesh(chairLeg, steel, a + k * 0.62 + da, b + db, 0.225)
    }
  }
  return { group, glow, dispose: () => bin.dispose() }
}

export function Frijoles({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const plan = useMemo(() => findShop(map, tiles), [map, tiles])
  const key = plan ? JSON.stringify(plan.door) : ''
  const uniforms = useMemo(() => seeThroughUniforms(), [])
  const built = useMemo(
    () => (plan && typeof document !== 'undefined' ? build(plan, uniforms) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, uniforms],
  )
  useEffect(() => () => built?.dispose(), [built])
  const camera = useThree((s) => s.camera)
  useFrame(() => {
    const { x, y } = focus.current
    uniforms.uPlayer.value.set(x, groundAt(map, x, y) + 1.0, y)
    uniforms.uCam.value.copy(camera.position)
  })
  useEffect(() => {
    for (const m of built?.glow ?? []) m.emissiveIntensity = 0.2 + night * 0.8
  }, [built, night])
  return built ? <primitive object={built.group} /> : null
}
