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
// data/places/roppongi.json). The map build already put its sign on the
// wall nearest its point; that wall is the shop front here: glass with a
// yellow band and the name in maroon, a glass door, and terrace tables
// with umbrellas outside. You can walk in (interiors/frijoles.ts).

/** The sign text the map build gives it (data/places/roppongi.json). */
export const FRIJOLES_SIGN = 'FRIJOLES'
const YELLOW = '#f4c430'
const MAROON = '#7a1f1f'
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
    const front = walls.reduce((a, w) => (dist(w) < dist(a) ? w : a))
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

/** The front: a yellow band with the name over glass onto the shop. */
function paintFront(width: number) {
  const PX = 64
  const w = Math.max(64, Math.round(width * PX))
  const h = Math.round(FRONT_H * PX)
  const [color, c] = canvas(w, h)
  const [glow, e] = canvas(w, h)
  e.fillStyle = '#000'
  e.fillRect(0, 0, w, h)
  const band = 0.62 * PX
  // Inside: white walls, warm light.
  const g = c.createLinearGradient(0, band, 0, h)
  g.addColorStop(0, '#f6efe0')
  g.addColorStop(1, '#d9cdb6')
  c.fillStyle = g
  c.fillRect(0, band, w, h - band)
  e.fillStyle = 'rgba(255,236,200,0.6)'
  e.fillRect(0, band + 6, w, h - band - 6)
  // The yellow band low on the far wall, seen through the glass.
  c.fillStyle = 'rgba(244,196,48,0.55)'
  c.fillRect(0, band + (h - band) * 0.45, w, (h - band) * 0.25)
  c.fillStyle = 'rgba(190,215,225,0.22)'
  c.fillRect(0, band, w, h - band)
  c.fillStyle = 'rgba(255,255,255,0.14)'
  for (let x = 0; x < w; x += 240) {
    c.beginPath()
    c.moveTo(x, h)
    c.lineTo(x + 100, band)
    c.lineTo(x + 140, band)
    c.lineTo(x + 40, h)
    c.fill()
  }
  // Black frames every 1.5 m, a sill.
  c.fillStyle = '#26282b'
  for (let x = 0; x <= w; x += 1.5 * PX) c.fillRect(x - 3, band, 6, h - band)
  c.fillRect(0, h - 10, w, 10)
  e.fillStyle = '#000'
  for (let x = 0; x <= w; x += 1.5 * PX) e.fillRect(x - 3, band, 6, h - band)
  // The band: yellow, FRIJOLES in maroon, BURRITOS & TACOS beside it.
  c.fillStyle = YELLOW
  c.fillRect(0, 0, w, band)
  c.fillStyle = MAROON
  c.fillRect(0, band - 5, w, 5)
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.font = `900 ${Math.round(band * 0.6)}px ${GOTHIC}`
  c.fillText('FRIJOLES', w / 2, band / 2 - 4)
  c.font = `700 ${Math.round(band * 0.22)}px ${GOTHIC}`
  c.fillText('BURRITOS & TACOS  ·  フリホーレス', w / 2, band - 13)
  e.fillStyle = 'rgba(255,220,120,0.6)'
  e.fillRect(0, 0, w, band)
  return { tc: texture(color), tg: texture(glow) }
}

function paintDoor() {
  const [color, c] = canvas(128, 256)
  c.fillStyle = '#26282b'
  c.fillRect(0, 0, 128, 256)
  c.fillStyle = 'rgba(220,230,232,0.4)'
  c.fillRect(10, 10, 108, 236)
  c.fillStyle = '#c9ced2'
  c.fillRect(96, 100, 6, 60)
  c.fillStyle = MAROON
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
  c.fillStyle = YELLOW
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
  // The glass and name band, a hair off the wall, turned to face out (-b).
  const front = paintFront(a1 - a0)
  bin.add(front.tc)
  bin.add(front.tg)
  const frontMat = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: front.tc, emissive: '#ffffff', emissiveMap: front.tg, emissiveIntensity: 0, side: THREE.DoubleSide }), uniforms, door.z))
  glow.push(frontMat)
  put(new THREE.PlaneGeometry(a1 - a0, FRONT_H), frontMat, (a0 + a1) / 2, -OUT, FRONT_H / 2, Math.PI)
  const doorTex = bin.add(paintDoor())
  const doorMat = bin.add(new THREE.MeshLambertMaterial({ map: doorTex }))
  put(new THREE.PlaneGeometry(plan.door.a1 - plan.door.a0, 2.2), doorMat, 0, -OUT * 2, 1.1, Math.PI)
  // A maroon awning over the front.
  const awning = bin.add(new THREE.MeshLambertMaterial({ color: MAROON, side: THREE.DoubleSide }))
  const aw = put(new THREE.PlaneGeometry(a1 - a0, 1.1), awning, (a0 + a1) / 2, -0.5, FRONT_H - 0.75)
  aw.rotation.x = -Math.PI / 2 + 0.35
  aw.rotation.order = 'YXZ'
  // The A-board by the door.
  const boardTex = bin.add(paintBoard())
  const boardMat = bin.add(new THREE.MeshLambertMaterial({ map: boardTex }))
  const legMat = bin.add(new THREE.MeshLambertMaterial({ color: '#3a3f44' }))
  const bs = -plan.dir * 1.4
  for (const s of [-1, 1]) {
    const m = put(new THREE.PlaneGeometry(0.5, 0.75), boardMat, bs, -0.55 + s * 0.12, 0.62, s < 0 ? Math.PI : 0)
    m.rotation.x = s * 0.17
  }
  put(new THREE.BoxGeometry(0.04, 1.0, 0.04), legMat, bs - 0.24, -0.55, 0.5)
  put(new THREE.BoxGeometry(0.04, 1.0, 0.04), legMat, bs + 0.24, -0.55, 0.5)
  // Terrace: round tables, two chairs each, a yellow umbrella.
  const top = bin.add(new THREE.MeshLambertMaterial({ color: '#e9e6df' }))
  const steel = bin.add(new THREE.MeshLambertMaterial({ color: '#8d9297' }))
  const chair = bin.add(new THREE.MeshLambertMaterial({ color: '#2f3336' }))
  const umb = bin.add(new THREE.MeshLambertMaterial({ color: YELLOW, side: THREE.DoubleSide }))
  const tableGeo = bin.add(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 18))
  const legGeo = bin.add(new THREE.CylinderGeometry(0.03, 0.05, 0.72, 6))
  const seatGeo = bin.add(new THREE.BoxGeometry(0.4, 0.05, 0.4))
  const backGeo = bin.add(new THREE.BoxGeometry(0.4, 0.4, 0.04))
  const poleGeo = bin.add(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 6))
  const umbGeo = bin.add(new THREE.ConeGeometry(1.1, 0.45, 8, 1, true))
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
    mesh(tableGeo, top, a, b, 0.74)
    mesh(legGeo, steel, a, b, 0.36)
    for (const k of [-1, 1]) {
      mesh(seatGeo, chair, a + k * 0.62, b, 0.45)
      mesh(backGeo, chair, a + k * 0.82, b, 0.68, Math.PI / 2)
    }
    mesh(poleGeo, steel, a, b, 1.15)
    mesh(umbGeo, umb, a, b, 2.3)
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
