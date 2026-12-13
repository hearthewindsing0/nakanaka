import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { InteriorPlace } from '../interior'
import { brewdogPlan } from '../interiors/brewdog'
import { groundAt, tileGroundAt, type GameMap, type MapTile } from '../map'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { Bin, buildingNear, canvas, findPoi, fitRoom, inside, openWalls, ringOf, segDist, seeThrough, texture, type OpenWall, type Ring } from './common'

// ブリュードッグ 六本木 (BrewDog Roppongi), Saito Building 1F, 5-3-2
// Roppongi, on the lane that runs down from the crossing behind
// Gaien-Higashi-dori. Open March 2014 to 28 December 2025; the game has it
// as it was in the mid-2010s. From the opening photos (Phile-web, 2014)
// and The City Lane's: a glass front about 8 m long, frosted white below
// with CRAFT BEER FOR THE PEOPLE, the shield and 日本 東京 / 六本木 painted
// on it; a wooden deck in front; the door at the end by the building's own
// entrance; and a round blue shield lightbox sticking out over the
// pavement. The building is the one at its OpenStreetMap point ("Brew
// Dog"); the front is that building's open wall nearest the point. You can
// walk in (interiors/brewdog.ts).

/** The bar's map point in Roppongi's map meters (scripts/geo.mjs
 *  latLonToFrame of 35.6621225, 139.7334482, OSM node 4164174389). */
const PIN: Record<string, [number, number]> = { roppongi: [1114.7, 1113.0] }
export const BREWDOG_BLUE = '#1fa2d9'
const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'
const STENCIL = '"Arial Black", "Helvetica Neue", Impact, sans-serif'
const FRONT_H = 2.45
const OUT = 0.06

type Building = MapTile['buildings'][number]

interface BarPlan {
  front: OpenWall
  base: number
  door: InteriorPlace
}

function findBar(map: GameMap, tiles: MapTile[]) {
  const poi = findPoi(tiles, /^brew ?dog/i)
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

/** The room behind the front: as big as fits, and if pulling the far side
 *  wall in a little lets it run much deeper (the real bar is long and
 *  deep), that instead. */
export function barRoom(ring: Ring, front: OpenWall, at: [number, number]) {
  const room = fitRoom(ring, front, at, 8, 18)
  const far = room.a1 > -room.a0 ? 1 : -1
  const depthFor = (a0: number, a1: number) => {
    let depth = 2
    for (let d = 2.5; d <= 18; d += 0.5) {
      for (let a = a0; a <= a1 + 1e-6; a += 0.5) if (!inside(ring, ...room.toMap(a, d + 0.4))) return depth
      depth = d
    }
    return depth
  }
  let best = { a0: room.a0, a1: room.a1, depth: room.depth }
  for (let cut = 0.25; cut <= 2; cut += 0.25) {
    const a0 = far < 0 ? room.a0 + cut : room.a0
    const a1 = far > 0 ? room.a1 - cut : room.a1
    if (a1 - a0 < 5.5) break
    const depth = depthFor(a0, a1)
    if (depth >= best.depth + 2) best = { a0, a1, depth }
  }
  return { room, best }
}

function barPlan(map: GameMap, tile: MapTile, b: Building, pin: [number, number]): BarPlan | null {
  const ring = ringOf(b.p)
  if (ring.length < 3) return null
  const walls = openWalls(map, tile, b, 3)
  if (!walls.length) return null
  const dist = (w: OpenWall) => segDist(pin[0], pin[1], w.l[0], w.l[1], w.r[0], w.r[1])
  const long = walls.filter((w) => w.len >= 5)
  const front = (long.length ? long : walls).reduce((a, w) => (dist(w) < dist(a) ? w : a))
  // The door: at the right-hand end as you face the front, by the
  // building's own entrance, 1.2 m in from the corner.
  const t = Math.max(0.5, 1 - 1.2 / front.len)
  const at: [number, number] = [front.l[0] + (front.r[0] - front.l[0]) * t, front.l[1] + (front.r[1] - front.l[1]) * t]
  const { room, best } = barRoom(ring, front, at)
  const z = tileGroundAt(tile, at[0] + front.n[0] * 1.2, at[1] + front.n[1] * 1.2)
  return {
    front,
    base: z,
    door: { id: 'brewdog', x: at[0], y: at[1], z, ux: room.ux, uy: room.uy, front: front.len, room: best },
  }
}

/** The bar's front door, for walking in (see interior.ts). */
export function brewdogDoor(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null {
  if (!map) return null
  const f = findBar(map, tiles)
  return (f && barPlan(map, f.tile, f.b, f.pin)?.door) ?? null
}

/** BrewDog's shield: flat top, curving to a point, BREW / DOG in white. */
export function drawShield(c: CanvasRenderingContext2D, cx: number, cy: number, size: number, fill = BREWDOG_BLUE) {
  const w = size * 0.82
  const h = size
  c.save()
  c.translate(cx, cy)
  c.beginPath()
  c.moveTo(-w / 2, -h / 2)
  c.lineTo(w / 2, -h / 2)
  c.lineTo(w / 2, 0)
  c.quadraticCurveTo(w / 2, h * 0.36, 0, h / 2)
  c.quadraticCurveTo(-w / 2, h * 0.36, -w / 2, 0)
  c.closePath()
  c.fillStyle = fill
  c.fill()
  c.lineWidth = size * 0.05
  c.strokeStyle = '#ffffff'
  c.stroke()
  c.fillStyle = '#ffffff'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `900 ${Math.round(size * 0.26)}px ${STENCIL}`
  c.fillText('BREW', 0, -h * 0.17)
  c.fillText('DOG', 0, h * 0.11)
  c.restore()
}

/** The glass front: warm bulbs and brick inside, the lower part frosted
 *  white with the painted slogan, the shield and the place names. */
function paintFront(width: number, doorAt: number) {
  const PX = 64
  const w = Math.max(64, Math.round(width * PX))
  const h = Math.round(FRONT_H * PX)
  const [color, c] = canvas(w, h)
  const [glow, e] = canvas(w, h)
  e.fillStyle = '#000'
  e.fillRect(0, 0, w, h)
  // Inside: dark ceiling, brick, warm light.
  const g = c.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#2a1d16')
  g.addColorStop(0.5, '#6e3d26')
  g.addColorStop(1, '#3a2418')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  e.fillStyle = 'rgba(255,170,90,0.35)'
  e.fillRect(0, 0, w, h)
  // Rows of bulbs.
  for (let row = 0; row < 3; row++)
    for (let x = 18 + row * 11; x < w; x += 36) {
      const y = 14 + row * 12 + ((x * 7) % 9)
      c.fillStyle = '#ffd48a'
      c.beginPath()
      c.arc(x, y, 3.2, 0, Math.PI * 2)
      c.fill()
      e.fillStyle = 'rgba(255,220,150,1)'
      e.beginPath()
      e.arc(x, y, 5, 0, Math.PI * 2)
      e.fill()
    }
  // Frosted band with the graphics.
  const band = Math.round(1.25 * PX)
  const top = h - band
  c.fillStyle = '#eceae4'
  c.fillRect(0, top, w, band)
  e.fillStyle = 'rgba(255,250,240,0.35)'
  e.fillRect(0, top, w, band)
  // Grungy black edge where the paint frays upward.
  c.fillStyle = '#eceae4'
  for (let x = 0; x < w; x += 6) {
    const r = Math.abs(Math.sin(x * 0.37) * 43758.5) % 1
    c.fillRect(x, top - r * 14, 6, r * 14 + 1)
  }
  c.fillStyle = '#111'
  c.textBaseline = 'middle'
  c.textAlign = 'left'
  const slogan = ['CRAFT', 'BEER', 'FOR THE', 'PEOPLE']
  const sx = 0.5 * PX
  slogan.forEach((t, i) => {
    c.font = `900 ${i === 2 ? 15 : 20}px ${STENCIL}`
    c.fillStyle = i === 1 ? '#7a3b1f' : '#151515'
    c.fillText(t, sx + (i % 2) * 10, top + 18 + i * 19)
  })
  // The shield and the place names, between the slogan and the door (the
  // door is at a = 0, which is doorAt m from the texture's left edge).
  const mid = Math.max(2.6 * PX, doorAt * PX - 2.7 * PX)
  drawShield(c, mid, top + band / 2 + 2, band * 0.8, '#151515')
  c.fillStyle = '#151515'
  c.textAlign = 'center'
  c.font = `800 ${Math.round(band * 0.11)}px ${STENCIL}`
  c.fillText('ROPPONGI', mid, top + band - 8)
  c.font = `800 ${Math.round(band * 0.2)}px ${GOTHIC}`
  for (const [k, col] of [
    ['日本', 0.85],
    ['東京', 1.2],
    ['六本木', 1.55],
  ] as const) {
    const x = mid + col * PX
    if (x > w - 10) continue
    ;[...k].forEach((ch, i) => c.fillText(ch, x, top + 22 + i * band * 0.24))
  }
  // Mullions.
  c.fillStyle = '#16181b'
  e.fillStyle = '#000'
  for (let x = 0; x <= w; x += 2.6 * PX) {
    c.fillRect(x - 3, 0, 6, h)
    e.fillRect(x - 3, 0, 6, h)
  }
  c.fillRect(0, 0, w, 5)
  return { tc: texture(color), tg: texture(glow) }
}

/** The glass door: dark frame, a long steel pull. */
function paintDoor() {
  const [color, c] = canvas(128, 256)
  c.fillStyle = '#16181b'
  c.fillRect(0, 0, 128, 256)
  c.fillStyle = 'rgba(120,80,50,0.9)'
  c.fillRect(8, 8, 112, 240)
  c.fillStyle = 'rgba(255,200,130,0.35)'
  c.fillRect(8, 8, 112, 120)
  c.fillStyle = '#c9ced2'
  c.fillRect(96, 70, 6, 110)
  c.fillStyle = '#ffffff'
  c.font = `700 13px ${GOTHIC}`
  c.textAlign = 'center'
  c.fillText('OPEN 17:00', 52, 150)
  c.fillText('ワンちゃんOK', 52, 170)
  return texture(color)
}

/** The round shield lightbox over the pavement. */
function paintLightbox() {
  const [cv, c] = canvas(256, 256)
  c.fillStyle = '#0b2a3f'
  c.beginPath()
  c.arc(128, 128, 126, 0, Math.PI * 2)
  c.fill()
  drawShield(c, 128, 132, 180)
  return texture(cv)
}

/** Deck boards. */
function paintDeck() {
  const [cv, c] = canvas(256, 128)
  for (let i = 0; i < 8; i++) {
    const n = Math.abs(Math.sin(i * 12.9) * 43758.5) % 1
    c.fillStyle = `rgb(${120 + n * 30},${84 + n * 20},${56 + n * 14})`
    c.fillRect(0, i * 16, 256, 16)
    c.fillStyle = 'rgba(30,18,10,0.6)'
    c.fillRect(0, i * 16, 256, 2)
  }
  const t = texture(cv, true)
  return t
}

interface Built {
  group: THREE.Group
  glow: THREE.MeshLambertMaterial[]
  dispose(): void
}

function build(p: BarPlan, uniforms: ReturnType<typeof seeThroughUniforms>): Built {
  const bin = new Bin()
  const group = new THREE.Group()
  group.name = 'brewdog'
  const glow: THREE.MeshLambertMaterial[] = []
  const { door } = p
  const plan = brewdogPlan(door)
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
  // The glass front, a hair off the wall, from a0 to a1, turned to face
  // the street (-b); seen from there +a is on the left, which is where the
  // turned plane puts the texture's left edge.
  const front = paintFront(a1 - a0, a1)
  bin.add(front.tc)
  bin.add(front.tg)
  const frontMat = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: front.tc, emissive: '#ffffff', emissiveMap: front.tg, emissiveIntensity: 0, side: THREE.DoubleSide }), uniforms, door.z))
  glow.push(frontMat)
  put(new THREE.PlaneGeometry(a1 - a0, FRONT_H), frontMat, (a0 + a1) / 2, -OUT, FRONT_H / 2, Math.PI)
  // The door, a little proud of the glass.
  const doorTex = bin.add(paintDoor())
  const doorMat = bin.add(new THREE.MeshLambertMaterial({ map: doorTex, emissive: '#ffffff', emissiveMap: doorTex, emissiveIntensity: 0 }))
  glow.push(doorMat)
  put(new THREE.PlaneGeometry(plan.door.a1 - plan.door.a0, 2.2), doorMat, 0, -OUT * 2, 1.1, Math.PI)
  // The wooden deck along the front.
  const deckTex = bin.add(paintDeck())
  deckTex.repeat.set((a1 - a0) / 2, 1)
  const deckMat = bin.add(new THREE.MeshLambertMaterial({ map: deckTex }))
  const deck = put(new THREE.BoxGeometry(a1 - a0 + 0.3, 0.08, 1.6), deckMat, (a0 + a1) / 2, -0.85, 0.04)
  deck.castShadow = false
  deck.receiveShadow = true
  // The round lightbox over the pavement at the door end, on a bracket.
  const end = plan.side > 0 ? a1 : a0
  const boxTex = bin.add(paintLightbox())
  const boxMat = bin.add(new THREE.MeshLambertMaterial({ map: boxTex, emissive: '#ffffff', emissiveMap: boxTex, emissiveIntensity: 0, transparent: true, side: THREE.DoubleSide }))
  glow.push(boxMat)
  const steel = bin.add(new THREE.MeshLambertMaterial({ color: '#2b2f33' }))
  put(new THREE.BoxGeometry(0.05, 0.05, 0.7), steel, end - plan.side * 0.4, -0.35, 3.15)
  put(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 24), steel, end - plan.side * 0.4, -0.8, 2.8, 0).rotation.set(0, ry, Math.PI / 2)
  for (const s of [-1, 1]) put(new THREE.CircleGeometry(0.38, 24), boxMat, end - plan.side * 0.4 + s * 0.055, -0.8, 2.8, (s * Math.PI) / 2)
  return { group, glow, dispose: () => bin.dispose() }
}

export function BrewDog({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const found = useMemo(() => findBar(map, tiles), [map, tiles])
  const plan = useMemo(() => (found ? barPlan(map, found.tile, found.b, found.pin) : null), [map, found])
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
    for (const m of built?.glow ?? []) m.emissiveIntensity = 0.25 + night * 0.75
  }, [built, night])
  return built ? <primitive object={built.group} /> : null
}
