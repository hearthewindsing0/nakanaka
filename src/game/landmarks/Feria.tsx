import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { InteriorPlace } from '../interior'
import { FLOOR_H, HIGH, feriaPlan } from '../interiors/feria'
import { groundAt, tileGroundAt, type GameMap, type MapTile } from '../map'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { Bin, buildingNear, canvas, inside, openWalls, ringOf, segDist, seeThrough, texture, type OpenWall, type Ring } from './common'

// FERIA TOKYO, 7-13-7 Roppongi (2006 to December 2015), on the lane a
// block from Tokyo Midtown, with Shamrock by Abbot's Choice next door at
// 7-13-6 (landmarks/Shamrock.tsx). The map has the block as one outline;
// its wall on the lane, nearest Feria's point, is the front of both: Feria
// takes the 7.8 m at the south end, the pub the stretch north of it.
//
// From the photos (Goodcom Asset's design page, Tokyo Club Map): a narrow
// building, black, with a vertical garden in a bronze frame up most of its
// front and a bar of spotlights sticking out over it at the top; the door
// and a slot of narrow windows in the black strip at the south end; a
// glass brasserie front on the ground floor. Five floors (B1 to 4F, the
// 4F a roof terrace behind a parapet). You can walk in
// (interiors/feria.ts).

/** Feria's map point (scripts/geo.mjs latLonToFrame of 35.664042,
 *  139.7305223, OSM node 5174668722), if the manifest has no `feria`. */
const PIN: Record<string, [number, number]> = { roppongi: [995.6, 795.4] }
const SERIF = '"Hiragino Mincho ProN", "Yu Mincho", Georgia, "Times New Roman", serif'
const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'
const OUT = 0.07
/** Feria's stretch of the front: from the south end, and the door's
 *  distance in from that end. */
export const FERIA_W = 7.8
const DOOR_IN = 1.6
/** The pub's stretch, north of Feria. */
export const PUB = { from: 8.2, to: 14.3 }
/** The ground floor's glass front, and where the 4F terrace's parapet
 *  tops out; the 4F bar's roof behind. */
const STORE_H = 3.4
const PARAPET = HIGH * FLOOR_H + 1.05
const TOP = HIGH * FLOOR_H + 3.6

type Building = MapTile['buildings'][number]

/** The block's lane front: the wall, `ux, uy` along it (+a toward the
 *  south end) with the inside at (-uy, ux), its south end, and street
 *  height. */
export interface LaneFront {
  tile: MapTile
  b: Building
  ring: Ring
  wall: OpenWall
  ux: number
  uy: number
  end: [number, number]
  len: number
}

export function laneFront(map: GameMap, tiles: MapTile[]): LaneFront | null {
  const place = map.places?.find((p) => p.id === 'feria')
  const pin: [number, number] | undefined = place ? [place.x, place.y] : PIN[map.id]
  if (!pin) return null
  let best: { tile: MapTile; b: Building; d: number } | null = null
  for (const tile of tiles) {
    if (pin[0] < tile.x0 || pin[1] < tile.y0 || pin[0] >= tile.x1 || pin[1] >= tile.y1) continue
    const b = buildingNear(tile, pin[0], pin[1], 10)
    if (!b) continue
    const ring = ringOf(b.p)
    let d = 0
    if (!inside(ring, pin[0], pin[1])) {
      d = Infinity
      for (let i = 0; i < ring.length; i++) d = Math.min(d, segDist(pin[0], pin[1], ...ring[i], ...ring[(i + 1) % ring.length]))
    }
    if (!best || d < best.d) best = { tile, b, d }
  }
  if (!best) return null
  const ring = ringOf(best.b.p)
  const walls = openWalls(map, best.tile, best.b, 3).filter((w) => w.len >= PUB.to + 0.3)
  if (!walls.length) return null
  const dist = (w: OpenWall) => segDist(pin[0], pin[1], w.l[0], w.l[1], w.r[0], w.r[1])
  const wall = walls.reduce((a, w) => (dist(w) < dist(a) ? w : a))
  // Into the building is -n: (-uy, ux) = -n.
  const ux = -wall.n[1]
  const uy = wall.n[0]
  // The south end is the end furthest along +a (seen from the lane it's
  // the left end, l).
  const along = (p: [number, number]) => p[0] * ux + p[1] * uy
  const end = along(wall.l) > along(wall.r) ? wall.l : wall.r
  return { tile: best.tile, b: best.b, ring, wall, ux, uy, end, len: wall.len }
}

/** A point on the front `s` meters north of its south end, `b` in. */
export const frontAt = (f: LaneFront, s: number, b = 0): [number, number] => [f.end[0] - s * f.ux - b * f.uy, f.end[1] - s * f.uy + b * f.ux]

/** How deep the building goes behind a stretch of the front. */
export function depthBehind(f: LaneFront, s0: number, s1: number, max = 14) {
  let depth = 3
  for (let d = 3.5; d <= max; d += 0.25) {
    for (let s = s0 + 0.2; s <= s1 - 0.2 + 1e-6; s += 0.4) if (!inside(f.ring, ...frontAt(f, s, d + 0.3))) return depth
    depth = d
  }
  return depth
}

/** Feria's door, for walking in (see interior.ts). */
export function feriaDoor(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null {
  if (!map) return null
  const f = laneFront(map, tiles)
  if (!f) return null
  const [x, y] = frontAt(f, DOOR_IN)
  const depth = depthBehind(f, 0.1, FERIA_W)
  const z = tileGroundAt(f.tile, ...frontAt(f, DOOR_IN, -1.2))
  // a runs south (toward the end); the room spans from FERIA_W north of the
  // end to the end, measured from the door.
  return { id: 'feria', x, y, z, ux: f.ux, uy: f.uy, front: FERIA_W, room: { a0: -(FERIA_W - DOOR_IN) + 0.1, a1: DOOR_IN - 0.1, depth } }
}

/** The vertical garden: a hundred greens, ferns and a few reddish leaves. */
function paintGarden(w: number, h: number) {
  const PX = 40
  const [cv, c] = canvas(Math.round(w * PX), Math.round(h * PX))
  c.fillStyle = '#1d3a1a'
  c.fillRect(0, 0, cv.width, cv.height)
  const greens = ['#2f5f28', '#3f7a33', '#557f2c', '#6a9a3a', '#284d22', '#7da847', '#46702f', '#8a4a32']
  let seed = 7
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < (cv.width * cv.height) / 26; i++) {
    const x = r() * cv.width
    const y = r() * cv.height
    const s = 3 + r() * 9
    c.fillStyle = greens[Math.floor(r() * (y > cv.height * 0.7 && r() < 0.12 ? greens.length : greens.length - 1))]
    c.beginPath()
    c.ellipse(x, y, s, s * (0.4 + r() * 0.6), r() * Math.PI, 0, Math.PI * 2)
    c.fill()
  }
  // Light falling down from the spotlights on top.
  const g = c.createLinearGradient(0, 0, 0, cv.height)
  g.addColorStop(0, 'rgba(255,240,170,0.35)')
  g.addColorStop(0.4, 'rgba(255,240,170,0.08)')
  g.addColorStop(1, 'rgba(0,0,0,0.15)')
  c.fillStyle = g
  c.fillRect(0, 0, cv.width, cv.height)
  return texture(cv)
}

/** The black strip with its slot windows. */
function paintStrip(w: number, h: number) {
  const PX = 40
  const [cv, c] = canvas(Math.round(w * PX), Math.round(h * PX))
  const [gl, e] = canvas(cv.width, cv.height)
  c.fillStyle = '#17171a'
  c.fillRect(0, 0, cv.width, cv.height)
  e.fillStyle = '#000'
  e.fillRect(0, 0, cv.width, cv.height)
  for (let k = 0; k < 4; k++) {
    const y = cv.height - (k + 1) * FLOOR_H * PX + 0.9 * PX
    if (y < 0) continue
    for (const x of [0.35, 0.65]) {
      c.fillStyle = '#3a2f22'
      c.fillRect(cv.width * x - 0.2 * PX, y, 0.4 * PX, 1.9 * PX)
      e.fillStyle = 'rgba(255,200,130,0.85)'
      e.fillRect(cv.width * x - 0.2 * PX, y, 0.4 * PX, 1.9 * PX)
    }
  }
  return { tc: texture(cv), tg: texture(gl) }
}

/** The brasserie's glass front, with the door. */
function paintStore(w: number, doorAt: number) {
  const PX = 64
  const [cv, c] = canvas(Math.round(w * PX), Math.round(STORE_H * PX))
  const [gl, e] = canvas(cv.width, cv.height)
  const H = cv.height
  const g = c.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#3a2a1c')
  g.addColorStop(1, '#6a4a2e')
  c.fillStyle = g
  c.fillRect(0, 0, cv.width, H)
  // (Emissive maps use the color, not the alpha: start from black.)
  e.fillStyle = '#000'
  e.fillRect(0, 0, cv.width, H)
  e.fillStyle = 'rgba(255,190,120,0.55)'
  e.fillRect(0, 0, cv.width, H)
  // Pendant globes and table candles inside.
  for (let x = 30; x < cv.width; x += 70) {
    c.fillStyle = '#ffe2a8'
    c.beginPath()
    c.arc(x, H * 0.3, 7, 0, Math.PI * 2)
    c.fill()
    e.fillStyle = '#fff0c8'
    e.beginPath()
    e.arc(x, H * 0.3, 10, 0, Math.PI * 2)
    e.fill()
  }
  // Bronze frame and mullions; the door's frame.
  c.fillStyle = '#7a5a34'
  e.fillStyle = '#000'
  for (let x = 0; x <= cv.width; x += 1.3 * PX) {
    c.fillRect(x - 3, 0, 6, H)
    e.fillRect(x - 3, 0, 6, H)
  }
  c.fillRect(0, 0, cv.width, 10)
  e.fillRect(0, 0, cv.width, 10)
  c.fillRect(0, H - 14, cv.width, 14)
  const dx = doorAt * PX
  c.fillStyle = '#0d0d0f'
  c.fillRect(dx - 0.75 * PX, H - 2.4 * PX, 1.5 * PX, 2.4 * PX)
  e.fillStyle = '#000'
  e.fillRect(dx - 0.75 * PX, H - 2.4 * PX, 1.5 * PX, 2.4 * PX)
  c.fillStyle = 'rgba(255,200,140,0.35)'
  c.fillRect(dx - 0.68 * PX, H - 2.3 * PX, 1.36 * PX, 2.2 * PX)
  c.fillStyle = '#cfa64a'
  c.fillRect(dx + 0.45 * PX, H - 1.6 * PX, 5, 0.8 * PX)
  return { tc: texture(cv), tg: texture(gl) }
}

/** The name in white over the door, as on the building. */
function paintName() {
  const [cv, c] = canvas(512, 192)
  c.clearRect(0, 0, 512, 192)
  c.fillStyle = '#ffffff'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `italic 700 118px ${SERIF}`
  c.fillText('Feria', 256, 82)
  c.font = `600 30px ${GOTHIC}`
  c.fillText('T  O  K  Y  O', 256, 160)
  return texture(cv)
}

interface Built {
  group: THREE.Group
  glow: THREE.MeshLambertMaterial[]
  dispose(): void
}

function build(f: LaneFront, door: InteriorPlace, uniforms: ReturnType<typeof seeThroughUniforms>): Built {
  const bin = new Bin()
  const group = new THREE.Group()
  group.name = 'feria'
  const glow: THREE.MeshLambertMaterial[] = []
  const plan = feriaPlan(door)
  const { a0, a1 } = plan.room
  const A0 = a0 - 0.1
  const A1 = a1 + 0.1
  const W = A1 - A0
  const D = plan.room.b1
  const len = Math.hypot(door.ux, door.uy) || 1
  const ux = door.ux / len
  const uy = door.uy / len
  const toMap = (a: number, b: number): [number, number] => [door.x + a * ux - b * uy, door.y + a * uy + b * ux]
  const ry = Math.atan2(-uy, ux)
  const base = door.z
  const mat = <M extends THREE.Material>(m: M) => bin.add(seeThrough(m, uniforms, base))
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, a: number, b: number, y: number, rot = 0) => {
    bin.add(geo)
    const [x, z] = toMap(a, b)
    const mesh = new THREE.Mesh(geo, m)
    mesh.position.set(x, base + y, z)
    mesh.rotation.y = ry + rot
    mesh.castShadow = true
    group.add(mesh)
    return mesh
  }
  const black = mat(new THREE.MeshLambertMaterial({ color: '#141416' }))
  const bronze = mat(new THREE.MeshStandardMaterial({ color: '#8a6234', roughness: 0.45, metalness: 0.7 }))
  // The strip at the south end (the door's end): from the top of the
  // glass front up; the garden over the rest.
  const stripW = 2.6
  const sA = A1 - stripW / 2
  const gA0 = A0
  const gA1 = A1 - stripW
  const gW = gA1 - gA0
  const strip = paintStrip(stripW, PARAPET - STORE_H)
  bin.add(strip.tc)
  bin.add(strip.tg)
  const stripMat = mat(new THREE.MeshLambertMaterial({ map: strip.tc, emissive: '#ffffff', emissiveMap: strip.tg, emissiveIntensity: 0 }))
  glow.push(stripMat)
  put(new THREE.PlaneGeometry(stripW, PARAPET - STORE_H), stripMat, sA, -OUT, STORE_H + (PARAPET - STORE_H) / 2, Math.PI)
  const garden = bin.add(paintGarden(gW - 0.4, PARAPET - STORE_H - 0.6))
  const gardenMat = mat(new THREE.MeshLambertMaterial({ map: garden, emissive: '#ffffff', emissiveMap: garden, emissiveIntensity: 0 }))
  glow.push(gardenMat)
  // The bronze frame round the garden, the garden a little proud of it.
  put(new THREE.BoxGeometry(gW, PARAPET - STORE_H, 0.12), bronze, (gA0 + gA1) / 2, -OUT - 0.06, STORE_H + (PARAPET - STORE_H) / 2)
  put(new THREE.BoxGeometry(gW - 0.4, PARAPET - STORE_H - 0.6, 0.3), mat(new THREE.MeshLambertMaterial({ color: '#2a4a22' })), (gA0 + gA1) / 2, -OUT - 0.2, STORE_H + (PARAPET - STORE_H) / 2)
  put(new THREE.PlaneGeometry(gW - 0.4, PARAPET - STORE_H - 0.6), gardenMat, (gA0 + gA1) / 2, -OUT - 0.36, STORE_H + (PARAPET - STORE_H) / 2, Math.PI)
  // The glass front on the ground floor.
  const store = paintStore(W, A1)
  bin.add(store.tc)
  bin.add(store.tg)
  const storeMat = mat(new THREE.MeshLambertMaterial({ map: store.tc, emissive: '#ffffff', emissiveMap: store.tg, emissiveIntensity: 0, side: THREE.DoubleSide }))
  glow.push(storeMat)
  put(new THREE.PlaneGeometry(W, STORE_H), storeMat, (A0 + A1) / 2, -OUT, STORE_H / 2, Math.PI)
  // The name over the door on the strip.
  const nameTex = bin.add(paintName())
  const nameMat = mat(new THREE.MeshLambertMaterial({ map: nameTex, transparent: true, emissive: '#ffffff', emissiveMap: nameTex, emissiveIntensity: 0 }))
  glow.push(nameMat)
  put(new THREE.PlaneGeometry(2.2, 0.82), nameMat, sA, -OUT - 0.02, STORE_H + 0.75, Math.PI)
  // The shell: black walls up from where the map's block stops (it's
  // lower), the terrace's parapet and the 4F bar's box behind it.
  const low = Math.max(0, f.b.h - 0.3)
  const terrace = plan.terrace
  const shell = (aa0: number, bb0: number, aa1: number, bb1: number, y0: number, y1: number) => {
    const L = Math.hypot(aa1 - aa0, bb1 - bb0)
    if (L < 0.05 || y1 <= y0) return
    put(new THREE.BoxGeometry(L, y1 - y0, 0.2), black, (aa0 + aa1) / 2, (bb0 + bb1) / 2, (y0 + y1) / 2, -Math.atan2(bb1 - bb0, aa1 - aa0))
  }
  shell(A0, 0, A0, terrace, low, PARAPET)
  shell(A1, 0, A1, terrace, low, PARAPET)
  shell(A0, terrace, A0, D, low, TOP)
  shell(A1, terrace, A1, D, low, TOP)
  shell(A0, D, A1, D, low, TOP)
  shell(A0, terrace, A1, terrace, PARAPET, TOP)
  put(new THREE.BoxGeometry(W, 0.25, D - terrace), black, (A0 + A1) / 2, (terrace + D) / 2, TOP)
  // The bar of spotlights out over the garden at the top.
  put(new THREE.BoxGeometry(gW, 0.14, 0.14), bronze, (gA0 + gA1) / 2, -1.1, PARAPET + 0.25)
  for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.08, 0.08, 1.2), bronze, (gA0 + gA1) / 2 + s * (gW / 2 - 0.1), -0.5, PARAPET + 0.25)
  const lamp = bin.add(new THREE.MeshLambertMaterial({ color: '#fff4c8', emissive: '#fff0b0', emissiveIntensity: 0 }))
  glow.push(lamp)
  for (let k = 0; k < 8; k++) put(new THREE.CylinderGeometry(0.06, 0.08, 0.14, 8), lamp, gA0 + 0.3 + (k * (gW - 0.6)) / 7, -1.1, PARAPET + 0.12)
  // A low black plinth with the lit name under the garden, by the door.
  return { group, glow, dispose: () => bin.dispose() }
}

export function Feria({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const front = useMemo(() => laneFront(map, tiles), [map, tiles])
  const door = useMemo(() => feriaDoor(map, tiles), [map, tiles])
  const key = door ? JSON.stringify(door) : ''
  const uniforms = useMemo(() => seeThroughUniforms(), [])
  const built = useMemo(
    () => (front && door && typeof document !== 'undefined' ? build(front, door, uniforms) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, uniforms],
  )
  useEffect(() => () => built?.dispose(), [built])
  const camera = useThree((s) => s.camera)
  useFrame(() => {
    const { x, y } = focus.current
    uniforms.uPlayer.value.set(x, (focus.current.z ?? groundAt(map, x, y)) + 1.0, y)
    uniforms.uCam.value.copy(camera.position)
  })
  useEffect(() => {
    for (const m of built?.glow ?? []) m.emissiveIntensity = 0.2 + night * 0.8
  }, [built, night])
  return built ? <primitive object={built.group} /> : null
}
