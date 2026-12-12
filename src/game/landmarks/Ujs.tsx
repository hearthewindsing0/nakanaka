import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { InteriorPlace } from '../interior'
import { ujsPlan } from '../interiors/ujs'
import { groundAt, tileGroundAt, type GameMap, type MapTile } from '../map'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { Bin, buildingNear, canvas, findPoi, fitRoom, inside, openWalls, ringOf, segDist, seeThrough, texture, type OpenWall } from './common'

// UJS日本語学校 (UJS Language Institute), 3-3-29 Roppongi, on a side street
// between Roppongi-itchome and the crossing: a Japanese language school
// since 1986, with morning and afternoon classes for students from abroad.
// The building is the one at its OpenStreetMap point (a POI named "UJS
// Language Institute"), or failing that at its Google Maps pin (35.6630908,
// 139.7364197). The front is the wall of that building facing the street
// nearest that point. You can walk in
// (interiors/ujs.ts): a lobby with the reception window, and a classroom.

/** The school's map pin in Roppongi's map meters (scripts/geo.mjs
 *  latLonToFrame of the lat/lon above). */
const PIN: Record<string, [number, number]> = { roppongi: [1400.5, 1158.1] }
const NAVY = '#1d4e89'
const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'
const FRONT_H = 3.0
const OUT = 0.06

type Building = MapTile['buildings'][number]

interface SchoolPlan {
  front: OpenWall
  base: number
  door: InteriorPlace
}

/** The school's building: the one at its map point, or the nearest to it. */
function findSchool(map: GameMap, tiles: MapTile[]) {
  const poi = findPoi(tiles, /^UJS\b/)
  const pin: [number, number] | undefined = poi ? [poi.poi.x, poi.poi.y] : PIN[map.id]
  if (!pin) return null
  let best: { tile: MapTile; b: Building; d: number } | null = null
  for (const tile of tiles) {
    if (pin[0] < tile.x0 - 30 || pin[1] < tile.y0 - 30 || pin[0] > tile.x1 + 30 || pin[1] > tile.y1 + 30) continue
    const b = buildingNear(tile, pin[0], pin[1], 15)
    if (!b) continue
    const ring = ringOf(b.p)
    let d = 0
    if (!inside(ring, pin[0], pin[1])) {
      d = Infinity
      for (let i = 0; i < ring.length; i++) d = Math.min(d, segDist(pin[0], pin[1], ...ring[i], ...ring[(i + 1) % ring.length]))
    }
    if (!best || d < best.d) best = { tile, b, d }
  }
  return best && { tile: best.tile, b: best.b, pin }
}

function schoolPlan(map: GameMap, tile: MapTile, b: Building, pin: [number, number]): SchoolPlan | null {
  const ring = ringOf(b.p)
  if (ring.length < 3) return null
  const walls = openWalls(map, tile, b, 3)
  if (!walls.length) return null
  // The front: the open wall nearest the pin, long enough for a door and
  // a window either side.
  const dist = (w: OpenWall) => segDist(pin[0], pin[1], w.l[0], w.l[1], w.r[0], w.r[1])
  const long = walls.filter((w) => w.len >= 5)
  const front = (long.length ? long : walls).reduce((a, w) => (dist(w) < dist(a) ? w : a))
  // The door: the pin moved onto the wall, kept 2.5 m from its ends.
  const ex = front.r[0] - front.l[0]
  const ey = front.r[1] - front.l[1]
  const t0 = ((pin[0] - front.l[0]) * ex + (pin[1] - front.l[1]) * ey) / (front.len * front.len)
  const m = Math.min(0.5, 2.5 / front.len)
  const t = Math.max(m, Math.min(1 - m, t0))
  const at: [number, number] = [front.l[0] + ex * t, front.l[1] + ey * t]
  const room = fitRoom(ring, front, at, 6.5, 12)
  const z = tileGroundAt(tile, at[0] + front.n[0] * 1.2, at[1] + front.n[1] * 1.2)
  return {
    front,
    base: z,
    door: { id: 'ujs', x: at[0], y: at[1], z, ux: room.ux, uy: room.uy, front: front.len, room: { a0: room.a0, a1: room.a1, depth: room.depth } },
  }
}

/** The school's front door, for walking in (see interior.ts). */
export function ujsDoor(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null {
  if (!map) return null
  const f = findSchool(map, tiles)
  return (f && schoolPlan(map, f.tile, f.b, f.pin)?.door) ?? null
}

/** The ground-floor front: big windows onto the lobby and classroom, white
 *  frames, a navy band with the school's name over them. */
function paintFront(width: number) {
  const PX = 64
  const w = Math.max(64, Math.round(width * PX))
  const h = Math.round(FRONT_H * PX)
  const [color, c] = canvas(w, h)
  const [glow, e] = canvas(w, h)
  e.fillStyle = '#000'
  e.fillRect(0, 0, w, h)
  const band = 0.55 * PX
  // Inside: pale walls under bright ceiling lights.
  const g = c.createLinearGradient(0, band, 0, h)
  g.addColorStop(0, '#dfe6ea')
  g.addColorStop(1, '#b9c4ca')
  c.fillStyle = g
  c.fillRect(0, band, w, h - band)
  e.fillStyle = 'rgba(235,245,255,0.55)'
  e.fillRect(0, band + 6, w, h - band - 6)
  for (let x = 40; x < w; x += 160) {
    c.fillStyle = '#ffffff'
    c.fillRect(x, band + 14, 80, 8)
    e.fillStyle = 'rgba(255,255,255,0.95)'
    e.fillRect(x - 6, band + 10, 92, 16)
  }
  // Glass, catching the sky.
  c.fillStyle = 'rgba(190,215,225,0.25)'
  c.fillRect(0, band, w, h - band)
  c.fillStyle = 'rgba(255,255,255,0.14)'
  for (let x = 0; x < w; x += 260) {
    c.beginPath()
    c.moveTo(x, h)
    c.lineTo(x + 110, band)
    c.lineTo(x + 150, band)
    c.lineTo(x + 40, h)
    c.fill()
  }
  // White aluminium frames every 1.8 m, a sill.
  c.fillStyle = '#f2f4f5'
  for (let x = 0; x <= w; x += 1.8 * PX) c.fillRect(x - 4, band, 8, h - band)
  c.fillRect(0, h - 12, w, 12)
  e.fillStyle = '#000'
  for (let x = 0; x <= w; x += 1.8 * PX) e.fillRect(x - 4, band, 8, h - band)
  // The band: navy, with the name in white.
  c.fillStyle = NAVY
  c.fillRect(0, 0, w, band)
  c.fillStyle = '#ffffff'
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.font = `800 ${Math.round(band * 0.5)}px ${GOTHIC}`
  const name = 'UJS日本語学校　UJS Language Institute'
  c.fillText(name, w / 2, band / 2 + 1)
  e.fillStyle = 'rgba(255,255,255,0.8)'
  e.font = c.font
  e.textBaseline = 'middle'
  e.textAlign = 'center'
  e.fillText(name, w / 2, band / 2 + 1)
  return { tc: texture(color), tg: texture(glow) }
}

/** The glass door. */
function paintDoor() {
  const [color, c] = canvas(128, 256)
  c.fillStyle = '#2b3a44'
  c.fillRect(0, 0, 128, 256)
  c.fillStyle = 'rgba(200,225,235,0.35)'
  c.fillRect(10, 10, 108, 236)
  c.fillStyle = '#c9ced2'
  c.fillRect(60, 10, 8, 236)
  c.fillRect(48, 120, 4, 40)
  c.fillRect(76, 120, 4, 40)
  // 自動ドア sticker.
  c.fillStyle = '#ffffff'
  c.font = `700 14px ${GOTHIC}`
  c.textAlign = 'center'
  c.fillText('自動ドア', 64, 104)
  return texture(color)
}

/** The board out front: the school's name, the courses, and 生徒募集中
 *  (now taking students). */
function paintBoard() {
  const [cv, c] = canvas(256, 384)
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, 256, 384)
  c.fillStyle = NAVY
  c.fillRect(0, 0, 256, 92)
  c.fillStyle = '#ffffff'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `800 40px ${GOTHIC}`
  c.fillText('UJS', 128, 34)
  c.font = `700 22px ${GOTHIC}`
  c.fillText('日本語学校', 128, 70)
  c.fillStyle = '#d6303a'
  c.font = `800 34px ${GOTHIC}`
  c.fillText('生徒募集中', 128, 136)
  c.fillStyle = '#222'
  c.font = `600 20px ${GOTHIC}`
  ;['午前クラス 9:00〜', '午後クラス 13:20〜', '1月・4月・7月・10月', '入学'].forEach((t, i) => c.fillText(t, 128, 190 + i * 34))
  c.fillStyle = NAVY
  c.font = `600 16px ${GOTHIC}`
  c.fillText('Japanese Language School', 128, 352)
  return texture(cv)
}

interface Built {
  group: THREE.Group
  glow: THREE.MeshLambertMaterial[]
  dispose(): void
}

function build(p: SchoolPlan, uniforms: ReturnType<typeof seeThroughUniforms>): Built {
  const bin = new Bin()
  const group = new THREE.Group()
  group.name = 'ujs'
  const glow: THREE.MeshLambertMaterial[] = []
  const { door } = p
  const plan = ujsPlan(door)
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
  // The windows and name band, a hair off the wall, from a0 to a1. Turned
  // to face the street (-b); seen from there +a is on the left, which is
  // where the turned plane puts the texture's left edge.
  const front = paintFront(a1 - a0)
  bin.add(front.tc)
  bin.add(front.tg)
  const frontMat = bin.add(
    seeThrough(new THREE.MeshLambertMaterial({ map: front.tc, emissive: '#ffffff', emissiveMap: front.tg, emissiveIntensity: 0, side: THREE.DoubleSide }), uniforms, door.z),
  )
  glow.push(frontMat)
  put(new THREE.PlaneGeometry(a1 - a0, FRONT_H), frontMat, (a0 + a1) / 2, -OUT, FRONT_H / 2, Math.PI)
  // The door, a little proud of the windows, and a small canopy over it.
  const doorTex = bin.add(paintDoor())
  const doorMat = bin.add(new THREE.MeshLambertMaterial({ map: doorTex }))
  put(new THREE.PlaneGeometry(plan.door.a1 - plan.door.a0, 2.2), doorMat, 0, -OUT * 2, 1.1, Math.PI)
  const white = bin.add(new THREE.MeshLambertMaterial({ color: '#f2f4f5' }))
  put(new THREE.BoxGeometry(2.2, 0.08, 0.9), white, 0, -0.45, 2.55)
  // The standing board on the pavement, by the door.
  const boardTex = bin.add(paintBoard())
  const boardMat = bin.add(new THREE.MeshLambertMaterial({ map: boardTex }))
  const legMat = bin.add(new THREE.MeshLambertMaterial({ color: '#3a3f44' }))
  const side = plan.side
  for (const s of [-1, 1]) {
    const m = put(new THREE.PlaneGeometry(0.5, 0.75), boardMat, side * 1.5, -0.55 + s * 0.12, 0.62, s < 0 ? Math.PI : 0)
    m.rotation.x = s * 0.17
  }
  put(new THREE.BoxGeometry(0.04, 1.0, 0.04), legMat, side * 1.5 - 0.24, -0.55, 0.5)
  put(new THREE.BoxGeometry(0.04, 1.0, 0.04), legMat, side * 1.5 + 0.24, -0.55, 0.5)
  return { group, glow, dispose: () => bin.dispose() }
}

export function Ujs({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const found = useMemo(() => findSchool(map, tiles), [map, tiles])
  const plan = useMemo(() => (found ? schoolPlan(map, found.tile, found.b, found.pin) : null), [map, found])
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
