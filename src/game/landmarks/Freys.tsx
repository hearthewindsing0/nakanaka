import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { InteriorPlace } from '../interior'
import { freysPlan } from '../interiors/freys'
import { groundAt, tileGroundAt, type GameMap, type MapTile } from '../map'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { Bin, buildingNear, canvas, findPoi, fitRoom, inside, openWalls, ringOf, segDist, seeThrough, texture, type OpenWall } from './common'

// フレイズ フェイマス ピッツェリア (Frey's Famous Pizzeria), City Roppongi
// Daiichi Building 1F, 4-5-15 Roppongi, open since April 2011, on the
// backstreet that climbs from Roppongi-dori toward Hinokicho Park, where
// a little lane with steps comes up beside it. From the 2015 photos
// (OpenKyoto) and Tabelog's: a narrow front in small off-white glazed
// tiles; a red door with six panes in the middle; red-framed windows
// either side, the menu in gold letters on the left (margherita, marinara,
// broccolo, french fries, espresso, pizza to go) and FREY'S famous
// pizzeria on the right; the name in red neon script on the tiles above;
// a red and white striped awning with a scalloped edge; a small red sign
// sticking out; and a couple of stools, one teal and one red, outside. The
// building is the one at its OpenStreetMap point ("Fray's Famous
// Pizzeria"); the front is the wall on the street. You can walk in
// (interiors/freys.ts).

/** The pizzeria's map point and a point on the street in front of it, in
 *  Roppongi's map meters (OSM node "Fray's Famous Pizzeria"; scripts/geo.mjs
 *  latLonToFrame of 35.665159, 139.732602). */
const PIN: Record<string, [number, number]> = { roppongi: [1220.4, 785.2] }
const STREET: Record<string, [number, number]> = { roppongi: [1227.0, 786.4] }
export const FREYS_RED = '#c8102e'
const SANS = '"Helvetica Neue", Arial, "M PLUS 1 Variable", sans-serif'
const SCRIPT = '"Brush Script MT", "Snell Roundhand", "Segoe Script", cursive'
const FRONT_H = 3.5
const OUT = 0.07

type Building = MapTile['buildings'][number]

interface ShopPlan {
  front: OpenWall
  base: number
  door: InteriorPlace
}

function findShop(map: GameMap, tiles: MapTile[]) {
  const poi = findPoi(tiles, /^fr[ae]y'?s famous/i)
  const pin: [number, number] | undefined = poi ? [poi.poi.x, poi.poi.y] : PIN[map.id]
  if (!pin) return null
  let best: { tile: MapTile; b: Building; d: number } | null = null
  for (const tile of tiles) {
    if (pin[0] < tile.x0 - 30 || pin[1] < tile.y0 - 30 || pin[0] > tile.x1 + 30 || pin[1] > tile.y1 + 30) continue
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
  return best && { tile: best.tile, b: best.b, pin, street: STREET[map.id] }
}

function shopPlan(map: GameMap, tile: MapTile, b: Building, pin: [number, number], street?: [number, number]): ShopPlan | null {
  const ring = ringOf(b.p)
  if (ring.length < 3) return null
  const walls = openWalls(map, tile, b, 3)
  if (!walls.length) return null
  // The wall on the street: nearest the street point where there is one,
  // else nearest the pin.
  const to = street ?? pin
  const dist = (w: OpenWall) => segDist(to[0], to[1], w.l[0], w.l[1], w.r[0], w.r[1])
  const front = walls.reduce((a, w) => (dist(w) < dist(a) ? w : a))
  // The door in the middle of the front, as in the photos.
  const at: [number, number] = [(front.l[0] + front.r[0]) / 2, (front.l[1] + front.r[1]) / 2]
  const room = fitRoom(ring, front, at, 3.2, 11)
  const z = tileGroundAt(tile, at[0] + front.n[0] * 1.2, at[1] + front.n[1] * 1.2)
  return {
    front,
    base: z,
    door: { id: 'freys', x: at[0], y: at[1], z, ux: room.ux, uy: room.uy, front: front.len, room: { a0: room.a0, a1: room.a1, depth: room.depth } },
  }
}

/** The pizzeria's front door, for walking in (see interior.ts). */
export function freysDoor(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null {
  if (!map) return null
  const f = findShop(map, tiles)
  return (f && shopPlan(map, f.tile, f.b, f.pin, f.street)?.door) ?? null
}

const noise = (i: number) => Math.abs(Math.sin(i * 91.7 + 13.1) * 43758.5) % 1

/** Frey's in neon script, on clear. */
export function drawNeonName(c: CanvasRenderingContext2D, cx: number, cy: number, size: number, color = '#ff3b4a') {
  c.save()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `italic 700 ${Math.round(size)}px ${SCRIPT}`
  c.shadowColor = color
  c.shadowBlur = size * 0.25
  c.strokeStyle = color
  c.lineWidth = size * 0.07
  c.strokeText("Frey's", cx, cy)
  c.shadowBlur = 0
  c.strokeStyle = '#ffd7da'
  c.lineWidth = size * 0.025
  c.strokeText("Frey's", cx, cy)
  c.restore()
}

/** The front, `width` m wide: tiles, the two windows with their lettering,
 *  and the warm room behind them. The door (drawn separately) is at the
 *  middle; `a` = 0 is the middle, +a on the left as you face it. */
function paintFront(width: number, door: { a0: number; a1: number }) {
  const PX = 64
  const w = Math.max(64, Math.round(width * PX))
  const h = Math.round(FRONT_H * PX)
  const [color, c] = canvas(w, h)
  const [glow, e] = canvas(w, h)
  const px = (a: number) => (width / 2 - a) * PX
  const py = (y: number) => h - y * PX
  e.fillStyle = '#000'
  e.fillRect(0, 0, w, h)
  // Small off-white glazed tiles, 10 x 5 cm, a few a shade darker.
  c.fillStyle = '#b9b6ae'
  c.fillRect(0, 0, w, h)
  const tw = 6.4
  const th = 3.2
  for (let row = 0, y = 0; y < h; row++, y += th) {
    for (let x = row % 2 ? -tw / 2 : 0, k = 0; x < w; x += tw, k++) {
      const n = noise(row * 57 + k)
      const v = 226 + n * 16
      c.fillStyle = `rgb(${v},${v - 2},${v - 8})`
      c.fillRect(x + 0.5, y + 0.5, tw - 1, th - 1)
    }
  }
  // Grime along the bottom.
  const grime = c.createLinearGradient(0, py(0.5), 0, h)
  grime.addColorStop(0, 'rgba(90,80,70,0)')
  grime.addColorStop(1, 'rgba(90,80,70,0.35)')
  c.fillStyle = grime
  c.fillRect(0, py(0.5), w, PX * 0.5)
  const sill = 0.4
  const top = 2.3
  const windows: [number, number, 'menu' | 'name'][] = [
    [width / 2 - 0.4, door.a1 + 0.12, 'menu'],
    [door.a0 - 0.12, -width / 2 + 0.4, 'name'],
  ]
  for (const [aL, aR, kind] of windows) {
    const x0 = px(aL)
    const x1 = px(aR)
    if (x1 - x0 < 20) continue
    // The room behind: warm white walls, a wood counter, light.
    const g = c.createLinearGradient(0, py(top), 0, py(sill))
    g.addColorStop(0, '#f3e6cf')
    g.addColorStop(0.55, '#e8d2ae')
    g.addColorStop(0.62, '#b9874f')
    g.addColorStop(1, '#5a4330')
    c.fillStyle = g
    c.fillRect(x0, py(top), x1 - x0, (top - sill) * PX)
    e.fillStyle = 'rgba(255,220,170,0.7)'
    e.fillRect(x0, py(top), x1 - x0, (top - sill) * PX)
    // Stools in the window: cream legs, navy seats.
    for (let x = x0 + 22; x < x1 - 14; x += 34) {
      c.fillStyle = '#e9e4d6'
      c.fillRect(x - 9, py(1.0), 3, 0.6 * PX)
      c.fillRect(x + 6, py(1.0), 3, 0.6 * PX)
      c.fillStyle = '#1f2a44'
      c.fillRect(x - 11, py(1.02), 22, 5)
    }
    // Gold lettering.
    c.fillStyle = '#e8b94a'
    c.strokeStyle = '#6b4a10'
    c.lineWidth = 1
    c.textBaseline = 'middle'
    c.textAlign = 'left'
    // The letters glow less than the room behind (they're paint on the
    // glass), so they still read at night.
    e.fillStyle = '#6a4a14'
    for (const g of [c, e]) {
      g.textBaseline = 'middle'
      if (kind === 'menu') {
        const lines = ['margherita', 'marinara', 'broccolo', 'french fries', 'espresso', 'pizza to go']
        const size = Math.min(17, (x1 - x0 - 16) / 6.2)
        g.textAlign = 'left'
        g.font = `800 ${size}px ${SANS}`
        lines.forEach((t, i) => g.fillText(t, x0 + 10, py(top - 0.22) + i * size * 1.12))
      } else {
        const size = Math.min(26, (x1 - x0 - 16) / 4.2)
        g.textAlign = 'center'
        const mx = (x0 + x1) / 2
        g.font = `900 ${size}px ${SANS}`
        g.fillText("FREY'S", mx, py(top - 0.3))
        g.font = `700 ${size * 0.62}px ${SANS}`
        g.fillText('famous', mx, py(top - 0.3) + size * 0.95)
        g.fillText('pizzeria', mx, py(top - 0.3) + size * 1.6)
      }
    }
    // Red frames and the transom bar.
    c.fillStyle = FREYS_RED
    e.fillStyle = '#000'
    for (const [x, y, ww, hh] of [
      [x0 - 4, py(top) - 4, x1 - x0 + 8, 6],
      [x0 - 4, py(sill) - 2, x1 - x0 + 8, 6],
      [x0 - 4, py(top) - 4, 6, (top - sill) * PX + 8],
      [x1 - 2, py(top) - 4, 6, (top - sill) * PX + 8],
      [x0, py(top - 0.08) - 2, x1 - x0, 4],
    ] as const) {
      c.fillRect(x, y, ww, hh)
      e.fillRect(x, y, ww, hh)
    }
  }
  // Round the door: a red frame on the tiles.
  c.fillStyle = FREYS_RED
  c.fillRect(px(door.a1) - 5, py(top) - 5, (door.a1 - door.a0) * PX + 10, top * PX + 5)
  return { tc: texture(color), tg: texture(glow) }
}

/** The red door: six panes up top, a panel below, a brass handle. */
function paintDoor() {
  const [color, c] = canvas(128, 288)
  c.fillStyle = FREYS_RED
  c.fillRect(0, 0, 128, 288)
  c.fillStyle = 'rgba(0,0,0,0.18)'
  c.fillRect(0, 0, 4, 288)
  c.fillRect(124, 0, 4, 288)
  for (let r = 0; r < 3; r++)
    for (let k = 0; k < 2; k++) {
      c.fillStyle = '#e9d7b8'
      c.fillRect(18 + k * 48, 20 + r * 40, 42, 34)
      c.fillStyle = 'rgba(255,255,255,0.35)'
      c.fillRect(20 + k * 48, 22 + r * 40, 10, 30)
    }
  c.strokeStyle = 'rgba(0,0,0,0.25)'
  c.lineWidth = 3
  c.strokeRect(18, 160, 92, 110)
  c.fillStyle = '#d9b45a'
  c.fillRect(102, 140, 7, 26)
  c.fillStyle = '#ffffff'
  c.font = `700 11px ${SANS}`
  c.textAlign = 'center'
  c.fillText('OPEN', 64, 148)
  return texture(color)
}

/** The striped awning cloth, and its scalloped valance. */
function paintAwning(width: number) {
  const w = Math.max(64, Math.round(width * 64))
  const [cv, c] = canvas(w, 64)
  const stripe = 0.3 * 64
  for (let x = 0, k = 0; x < w; x += stripe, k++) {
    c.fillStyle = k % 2 ? '#f5f1ea' : FREYS_RED
    c.fillRect(x, 0, stripe, 64)
  }
  const [vv, v] = canvas(w, 32)
  v.clearRect(0, 0, w, 32)
  for (let x = 0, k = 0; x < w; x += stripe, k++) {
    v.fillStyle = k % 2 ? '#f5f1ea' : FREYS_RED
    v.beginPath()
    v.moveTo(x, 0)
    v.lineTo(x + stripe, 0)
    v.lineTo(x + stripe, 16)
    v.arc(x + stripe / 2, 16, stripe / 2, 0, Math.PI)
    v.closePath()
    v.fill()
  }
  return { cloth: texture(cv), valance: texture(vv) }
}

/** The neon name, on clear. */
function paintNeon() {
  const [cv, c] = canvas(512, 160)
  c.clearRect(0, 0, 512, 160)
  drawNeonName(c, 256, 84, 112)
  return texture(cv)
}

/** The little red sign sticking out: FREY'S / Famous Pizzeria. */
function paintBlade() {
  const [cv, c] = canvas(160, 200)
  c.fillStyle = '#f5f1ea'
  c.fillRect(0, 0, 160, 200)
  c.fillStyle = FREYS_RED
  c.fillRect(8, 8, 144, 184)
  c.fillStyle = '#ffffff'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `900 40px ${SANS}`
  c.fillText("FREY'S", 80, 62)
  c.font = `700 24px ${SANS}`
  c.fillText('Famous', 80, 112)
  c.fillText('Pizzeria', 80, 144)
  return texture(cv)
}

interface Built {
  group: THREE.Group
  glow: THREE.MeshLambertMaterial[]
  neon: THREE.MeshLambertMaterial[]
  dispose(): void
}

function build(p: ShopPlan, uniforms: ReturnType<typeof seeThroughUniforms>): Built {
  const bin = new Bin()
  const group = new THREE.Group()
  group.name = 'freys'
  const glow: THREE.MeshLambertMaterial[] = []
  const neon: THREE.MeshLambertMaterial[] = []
  const { door } = p
  const plan = freysPlan(door)
  const width = p.front.len
  const len = Math.hypot(door.ux, door.uy) || 1
  const ux = door.ux / len
  const uy = door.uy / len
  const toMap = (a: number, b: number): [number, number] => [door.x + a * ux - b * uy, door.y + a * uy + b * ux]
  const ry = Math.atan2(-uy, ux)
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, a: number, b: number, y: number, rot = 0, shadow = true) => {
    bin.add(geo)
    const [x, z] = toMap(a, b)
    const mesh = new THREE.Mesh(geo, m)
    mesh.position.set(x, door.z + y, z)
    mesh.rotation.y = ry + rot
    mesh.castShadow = shadow
    group.add(mesh)
    return mesh
  }
  // The tiled front with its windows, over the whole wall, a hair off it,
  // turned to face the street.
  const front = paintFront(width, plan.door)
  bin.add(front.tc)
  bin.add(front.tg)
  const frontMat = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: front.tc, emissive: '#ffffff', emissiveMap: front.tg, emissiveIntensity: 0, side: THREE.DoubleSide }), uniforms, door.z))
  glow.push(frontMat)
  put(new THREE.PlaneGeometry(width, FRONT_H), frontMat, 0, -OUT, FRONT_H / 2, Math.PI, false)
  // The door.
  const doorTex = bin.add(paintDoor())
  const doorMat = bin.add(new THREE.MeshLambertMaterial({ map: doorTex, emissive: '#ffffff', emissiveMap: doorTex, emissiveIntensity: 0 }))
  glow.push(doorMat)
  put(new THREE.PlaneGeometry(plan.door.a1 - plan.door.a0, 2.25), doorMat, 0, -OUT * 2, 1.125, Math.PI)
  // The neon name on the tiles over the door.
  const neonTex = bin.add(paintNeon())
  const neonMat = bin.add(new THREE.MeshLambertMaterial({ map: neonTex, transparent: true, emissive: '#ffffff', emissiveMap: neonTex, emissiveIntensity: 0.6, depthWrite: false }))
  neon.push(neonMat)
  put(new THREE.PlaneGeometry(1.7, 0.53), neonMat, 0, -OUT * 2.5, 2.62, Math.PI, false)
  // The awning: cloth sloping out over the windows, the scalloped edge
  // hanging from its front.
  const aw = width - 0.3
  const awn = paintAwning(aw)
  bin.add(awn.cloth)
  bin.add(awn.valance)
  awn.cloth.repeat.set(1, 1)
  const cloth = bin.add(new THREE.MeshLambertMaterial({ map: awn.cloth, side: THREE.DoubleSide }))
  const valance = bin.add(new THREE.MeshLambertMaterial({ map: awn.valance, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }))
  const out = 0.65
  const drop = 0.32
  const AW = 3.5
  const slope = Math.hypot(out, drop)
  const clothMesh = put(new THREE.PlaneGeometry(aw, slope), cloth, 0, -out / 2 - OUT, AW - drop / 2, Math.PI)
  clothMesh.rotateX(-Math.atan2(out, drop))
  put(new THREE.PlaneGeometry(aw, 0.28), valance, 0, -out - OUT, AW - drop - 0.14, Math.PI, false)
  // Ends of the awning.
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(out, -drop), new THREE.Vector2(0, -drop)])
    put(new THREE.ShapeGeometry(shape), cloth, (s * aw) / 2, -OUT, AW, Math.PI / 2, false)
  }
  // The little sign sticking out at the lane end (on the right as you
  // face the front), on a bracket.
  const end = -width / 2 + 0.25
  const bladeTex = bin.add(paintBlade())
  const bladeMat = bin.add(new THREE.MeshLambertMaterial({ map: bladeTex, emissive: '#ffffff', emissiveMap: bladeTex, emissiveIntensity: 0 }))
  glow.push(bladeMat)
  const steel = bin.add(new THREE.MeshLambertMaterial({ color: '#2b2f33' }))
  put(new THREE.BoxGeometry(0.04, 0.04, 0.75), steel, end, -0.38, 2.95)
  const blade = put(new THREE.BoxGeometry(0.06, 0.6, 0.48), bladeMat, end, -0.5, 2.6)
  blade.castShadow = true
  // Two stools outside under the window, one teal and one red.
  const teal = bin.add(new THREE.MeshLambertMaterial({ color: '#2fb5b0' }))
  const red = bin.add(new THREE.MeshLambertMaterial({ color: '#d42a2a' }))
  const sa = (plan.door.a0 + -width / 2) / 2
  ;[
    [sa - 0.25, teal],
    [sa + 0.3, red],
  ].forEach(([a, m]) => {
    put(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 14), m as THREE.Material, a as number, -0.45, 0.62)
    for (const [da, db] of [
      [-0.1, -0.1],
      [0.1, -0.1],
      [-0.1, 0.1],
      [0.1, 0.1],
    ])
      put(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 5), m as THREE.Material, (a as number) + da, -0.45 + db, 0.3, 0, false)
  })
  return { group, glow, neon, dispose: () => bin.dispose() }
}

export function Freys({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const found = useMemo(() => findShop(map, tiles), [map, tiles])
  const plan = useMemo(() => (found ? shopPlan(map, found.tile, found.b, found.pin, found.street) : null), [map, found])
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
    for (const m of built?.glow ?? []) m.emissiveIntensity = 0.25 + night * 1.0
    for (const m of built?.neon ?? []) m.emissiveIntensity = 0.9 + night * 1.8
  }, [built, night])
  return built ? <primitive object={built.group} /> : null
}
