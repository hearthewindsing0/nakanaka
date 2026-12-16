import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { InteriorPlace } from '../interior'
import { CLUB_LEVEL, FLOOR_H, kamasutraPlan } from '../interiors/kamasutra'
import { groundAt, tileGroundAt, type GameMap, type MapTile } from '../map'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { Bin, buildingNear, canvas, fitRoom, inside, openWalls, ringOf, segDist, seeThrough, texture, type OpenWall } from './common'

// KAMASUTRA, 4F, on Gaien-Higashi-dori past Gas Panic toward Tokyo Tower
// (closed since; the spot is from Henry's memory: the curated place
// `kamasutra` in data/places/roppongi.json). From the street it's what
// most Roppongi bars look like: a narrow building, a glass door into a
// small hall with the elevator, and a tower sign (袖看板) sticking out over
// the pavement that lists who's on each floor, with KAMASUTRA glowing pink
// on 4F; a standing board by the door with the prices. Inside: elevator
// up to the club (interiors/kamasutra.ts). The building is made tall
// enough for a 4th floor if the map's is shorter.

/** The curated place's spot in Roppongi's map meters, if the manifest
 *  doesn't list it (scripts/geo.mjs latLonToFrame of 35.66195, 139.7366). */
const PIN: Record<string, [number, number]> = { roppongi: [1350.1, 1274.9] }
const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'
const PINK = '#ff2e88'
const OUT = 0.06
/** The building has to reach over the club's floor and ceiling. */
const MIN_H = (CLUB_LEVEL + 1) * FLOOR_H + 1.2

type Building = MapTile['buildings'][number]

interface ClubPlan {
  front: OpenWall
  b: Building
  base: number
  door: InteriorPlace
}

/** Kamasutra's building: the one nearest its spot. */
function findClub(map: GameMap, tiles: MapTile[]) {
  const pin = map.places?.find((p) => p.id === 'kamasutra') ?? null
  const at: [number, number] | undefined = pin ? [pin.x, pin.y] : PIN[map.id]
  if (!at) return null
  let best: { tile: MapTile; b: Building; d: number } | null = null
  for (const tile of tiles) {
    if (at[0] < tile.x0 - 30 || at[1] < tile.y0 - 30 || at[0] > tile.x1 + 30 || at[1] > tile.y1 + 30) continue
    const b = buildingNear(tile, at[0], at[1], 15)
    if (!b) continue
    const ring = ringOf(b.p)
    let d = 0
    if (!inside(ring, at[0], at[1])) {
      d = Infinity
      for (let i = 0; i < ring.length; i++) d = Math.min(d, segDist(at[0], at[1], ...ring[i], ...ring[(i + 1) % ring.length]))
    }
    if (!best || d < best.d) best = { tile, b, d }
  }
  return best && { tile: best.tile, b: best.b, pin: at }
}

function clubPlan(map: GameMap, tile: MapTile, b: Building, pin: [number, number]): ClubPlan | null {
  const ring = ringOf(b.p)
  if (ring.length < 3) return null
  const walls = openWalls(map, tile, b, 3)
  if (!walls.length) return null
  // The front: the open wall nearest the spot.
  const dist = (w: OpenWall) => segDist(pin[0], pin[1], w.l[0], w.l[1], w.r[0], w.r[1])
  const front = walls.reduce((a, w) => (dist(w) < dist(a) ? w : a))
  // The door: the spot moved onto the wall, kept 1.2 m from its ends.
  const ex = front.r[0] - front.l[0]
  const ey = front.r[1] - front.l[1]
  const t0 = ((pin[0] - front.l[0]) * ex + (pin[1] - front.l[1]) * ey) / (front.len * front.len)
  const m = Math.min(0.5, 1.2 / front.len)
  const t = Math.max(m, Math.min(1 - m, t0))
  const at: [number, number] = [front.l[0] + ex * t, front.l[1] + ey * t]
  const room = fitRoom(ring, front, at, 8, 12)
  const z = tileGroundAt(tile, at[0] + front.n[0] * 1.2, at[1] + front.n[1] * 1.2)
  return {
    front,
    b,
    base: z,
    door: { id: 'kamasutra', x: at[0], y: at[1], z, ux: room.ux, uy: room.uy, front: front.len, room: { a0: room.a0, a1: room.a1, depth: room.depth } },
  }
}

/** The street door, for walking in (see interior.ts). */
export function kamasutraDoor(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null {
  if (!map) return null
  const f = findClub(map, tiles)
  return (f && clubPlan(map, f.tile, f.b, f.pin)?.door) ?? null
}

/** One panel of the tower sign: the floor and the name. */
function paintTower() {
  const rows: [string, string, string, string][] = [
    ['5F', 'BAR 楓', '#1d2b3a', '#ffffff'],
    ['4F', 'KAMASUTRA', '#16000c', PINK],
    ['3F', 'スナック 和', '#f6e7c8', '#8a1c1c'],
    ['2F', '居酒屋 ほたる', '#ffffff', '#1f4e2c'],
  ]
  const W = 128
  const H = 160
  const [color, c] = canvas(W, H * rows.length)
  const [glow, e] = canvas(W, H * rows.length)
  e.fillStyle = '#000'
  e.fillRect(0, 0, W, H * rows.length)
  rows.forEach(([f, name, bg, fg], i) => {
    const y = i * H
    c.fillStyle = bg
    c.fillRect(0, y, W, H)
    e.fillStyle = i === 1 ? 'rgba(255,80,160,0.9)' : 'rgba(255,255,255,0.35)'
    e.fillRect(0, y, W, H)
    c.fillStyle = '#222'
    c.fillRect(0, y + H - 4, W, 4)
    c.fillStyle = fg
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 22px ${GOTHIC}`
    c.fillText(f, W / 2, y + 24)
    // Names run down the panel, one character a line (vertical sign).
    const chars = [...name]
    const size = Math.min(30, (H - 50) / Math.max(1, chars.length > 6 ? Math.ceil(chars.length / 2) : chars.length))
    c.font = `800 ${Math.round(size)}px ${GOTHIC}`
    if (chars.length > 6) {
      const half = Math.ceil(chars.length / 2)
      chars.forEach((ch, k) => c.fillText(ch, W / 2 + (k < half ? -18 : 18), y + 52 + (k % half) * size))
    } else chars.forEach((ch, k) => c.fillText(ch, W / 2, y + 52 + k * size))
  })
  return { tc: texture(color), tg: texture(glow) }
}

/** The glass door into the hall: dark frame, the lit hall beyond. */
function paintDoor() {
  const [cv, c] = canvas(128, 256)
  c.fillStyle = '#1a1a1a'
  c.fillRect(0, 0, 128, 256)
  const g = c.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, '#d9cdb4')
  g.addColorStop(1, '#8a7f6c')
  c.fillStyle = g
  c.fillRect(10, 10, 108, 236)
  c.fillStyle = 'rgba(160,190,210,0.25)'
  c.fillRect(10, 10, 108, 236)
  c.fillStyle = '#b9b9b9'
  c.fillRect(96, 110, 6, 50)
  c.fillStyle = '#333'
  c.font = `700 13px ${GOTHIC}`
  c.textAlign = 'center'
  c.fillText('PUSH', 64, 140)
  return texture(cv)
}

/** The standing board by the door: name, floor, show times and prices. */
function paintBoard() {
  const [cv, c] = canvas(256, 384)
  c.fillStyle = '#0b0b0b'
  c.fillRect(0, 0, 256, 384)
  c.strokeStyle = PINK
  c.lineWidth = 6
  c.strokeRect(6, 6, 244, 372)
  c.fillStyle = '#ffd1e6'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `italic 800 40px Georgia, serif`
  c.fillText('Kamasutra', 128, 50)
  c.fillStyle = '#ffffff'
  c.font = `800 30px ${GOTHIC}`
  c.fillText('4F ↑', 128, 100)
  c.fillStyle = '#d4af37'
  c.font = `700 20px ${GOTHIC}`
  ;['SHOW TIME 21:00〜', 'SET 60分 ¥5,000', '飲み放題', 'OPEN 20:00〜5:00', 'FOREIGNERS WELCOME'].forEach((t, i) => c.fillText(t, 128, 156 + i * 40))
  return texture(cv)
}

interface Built {
  group: THREE.Group
  glow: THREE.MeshLambertMaterial[]
  dispose(): void
}

function build(p: ClubPlan, uniforms: ReturnType<typeof seeThroughUniforms>): Built {
  const bin = new Bin()
  const group = new THREE.Group()
  group.name = 'kamasutra'
  const glow: THREE.MeshLambertMaterial[] = []
  const { door } = p
  const plan = kamasutraPlan(door)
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
    group.add(mesh)
    return mesh
  }
  // A short building gets more floors on top: the same outline, plain
  // grey tile, up to the club's ceiling and a bit.
  if (p.b.h < MIN_H) {
    const ring = ringOf(p.b.p)
    const shape = new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, -y)))
    const geo = new THREE.ExtrudeGeometry(shape, { depth: MIN_H - p.b.h, bevelEnabled: false })
    geo.rotateX(-Math.PI / 2)
    bin.add(geo)
    const mat = bin.add(seeThrough(new THREE.MeshLambertMaterial({ color: '#8c8a86' }), uniforms, door.z))
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.y = p.base + p.b.h
    group.add(mesh)
  }
  // The glass door, a hair off the wall.
  const doorTex = bin.add(paintDoor())
  put(new THREE.PlaneGeometry(plan.door.a1 - plan.door.a0, 2.2), bin.add(new THREE.MeshLambertMaterial({ map: doorTex })), 0, -OUT, 1.1, Math.PI)
  const frame = bin.add(new THREE.MeshLambertMaterial({ color: '#1a1a1a' }))
  put(new THREE.BoxGeometry(1.7, 0.12, 0.2), frame, 0, -0.1, 2.3)
  // The tower sign: a tall lit box out from the wall beside the door,
  // panels down both faces, from the 2nd floor up.
  const tower = paintTower()
  bin.add(tower.tc)
  bin.add(tower.tg)
  const towerMat = bin.add(new THREE.MeshLambertMaterial({ map: tower.tc, emissive: '#ffffff', emissiveMap: tower.tg, emissiveIntensity: 0, side: THREE.DoubleSide }))
  glow.push(towerMat)
  const towerH = 4 * 1.7
  const towerA = plan.side * -1.1
  const y0 = 3.0
  const box = put(new THREE.BoxGeometry(0.12, towerH, 0.75), frame, towerA, -0.45, y0 + towerH / 2)
  void box
  for (const s of [-1, 1]) put(new THREE.PlaneGeometry(0.72, towerH), towerMat, towerA + s * 0.065, -0.45, y0 + towerH / 2, (s * Math.PI) / 2)
  // The standing board on the pavement.
  const boardTex = bin.add(paintBoard())
  const boardMat = bin.add(new THREE.MeshLambertMaterial({ map: boardTex, emissive: '#ffffff', emissiveMap: boardTex, emissiveIntensity: 0 }))
  glow.push(boardMat)
  const legMat = bin.add(new THREE.MeshLambertMaterial({ color: '#2a2a2a' }))
  const ba = plan.side * 1.3
  for (const s of [-1, 1]) {
    const m = put(new THREE.PlaneGeometry(0.5, 0.75), boardMat, ba, -0.6 + s * 0.12, 0.62, s < 0 ? Math.PI : 0)
    m.rotation.x = s * 0.17
  }
  put(new THREE.BoxGeometry(0.04, 1.0, 0.04), legMat, ba - 0.24, -0.6, 0.5)
  put(new THREE.BoxGeometry(0.04, 1.0, 0.04), legMat, ba + 0.24, -0.6, 0.5)
  return { group, glow, dispose: () => bin.dispose() }
}

export function Kamasutra({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const found = useMemo(() => findClub(map, tiles), [map, tiles])
  const plan = useMemo(() => (found ? clubPlan(map, found.tile, found.b, found.pin) : null), [map, found])
  const key = plan ? JSON.stringify(plan.door) + plan.b.h : ''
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
    for (const m of built?.glow ?? []) m.emissiveIntensity = 0.25 + night * 0.75
  }, [built, night])
  return built ? <primitive object={built.group} /> : null
}
