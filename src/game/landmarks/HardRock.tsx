import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { InteriorPlace } from '../interior'
import { groundAt, tileGroundAt, type GameMap, type MapTile } from '../map'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { Bin, buildingNear, canvas, findPoi, fitRoom, inside, openWalls, ringOf, segDist, seeThrough, texture, type OpenWall } from './common'

// ハードロックカフェ 東京 (Hard Rock Cafe Tokyo), 5-4-20 Roppongi, behind
// the Roa Building: the chain's fourth café, open since 1983. The game has
// it as it was in the mid-2010s, after the 2012 makeover took the King Kong
// off the front. From the 2015 photos (Japan Travel): a giant neon guitar
// standing on the corner, its cream body ringed in red neon spikes with
// the round logo on it and the neck reaching above the roof; beside it a
// tall white front tiled in big panels with grey joints and a red tile
// coping, the round neon logo up in its top corner, and below a black
// canopy box with the name in red neon over the doors. The building is
// shared with Tony Roma's, which keeps the part past the guitar (the map's
// own facade). You can walk in (interiors/hardrock.ts).

/** The café's map point in Roppongi's map meters (scripts/geo.mjs
 *  latLonToFrame of 35.661713, 139.734090), and a point in the lane in
 *  front, to tell the front from the other open walls. */
const PIN: Record<string, [number, number]> = { roppongi: [1141.5, 1181.6] }
const STREET: Record<string, [number, number]> = { roppongi: [1152.5, 1192.5] }
export const HRC_RED = '#d2101e'
const SCRIPT = '"Brush Script MT", "Snell Roundhand", "Segoe Script", "Comic Sans MS", cursive'
const SANS = '"Arial Black", "Helvetica Neue", Impact, sans-serif'
/** The white front's height, and the café's width along the front. */
const FRONT_H = 9.4
const CAFE_W = 14
/** From the guitar to the door. */
const DOOR_FROM_GUITAR = 4.2

type Building = MapTile['buildings'][number]

interface CafePlan {
  front: OpenWall
  base: number
  door: InteriorPlace
  /** Along the front from the door: the guitar, and the far end of the
   *  café's white front. */
  guitarA: number
  endA: number
  /** The left end of the front (Tony Roma's), the building's height, and
   *  the far end of the side wall round the café's corner, in (a, b). */
  startA: number
  height: number
  corner: [number, number] | null
}

function findCafe(map: GameMap, tiles: MapTile[]) {
  const poi = findPoi(tiles, /^hard ?rock/i)
  const pin: [number, number] | undefined = poi ? [poi.poi.x, poi.poi.y] : PIN[map.id]
  if (!pin) return null
  let best: { tile: MapTile; b: Building; d: number } | null = null
  for (const tile of tiles) {
    if (pin[0] < tile.x0 - 30 || pin[1] < tile.y0 - 30 || pin[0] > tile.x1 + 30 || pin[1] > tile.y1 + 30) continue
    const b = buildingNear(tile, pin[0], pin[1], 12)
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

function cafePlan(map: GameMap, tile: MapTile, b: Building, pin: [number, number]): CafePlan | null {
  const ring = ringOf(b.p)
  if (ring.length < 3) return null
  const walls = openWalls(map, tile, b, 3)
  if (!walls.length) return null
  // The front: the long open wall that looks onto the lane.
  const street = STREET[map.id] ?? pin
  const score = (w: OpenWall) => {
    const mx = (w.l[0] + w.r[0]) / 2 + w.n[0] * 3
    const my = (w.l[1] + w.r[1]) / 2 + w.n[1] * 3
    return Math.hypot(mx - street[0], my - street[1])
  }
  const long = walls.filter((w) => w.len >= 9)
  const front = (long.length ? long : walls).reduce((x, w) => (score(w) < score(x) ? w : x))
  // The café takes the right-hand end of the front as you face it (Tony
  // Roma's has the left); the guitar stands where they meet, the door a
  // few meters to its right.
  const cw = Math.min(CAFE_W, Math.max(7, front.len - 5))
  const tDoor = Math.max(0.15, Math.min(0.85, (front.len - cw + DOOR_FROM_GUITAR) / front.len))
  const at: [number, number] = [front.l[0] + (front.r[0] - front.l[0]) * tDoor, front.l[1] + (front.r[1] - front.l[1]) * tDoor]
  const room = fitRoom(ring, front, at, 16, 12)
  const along = (x: number, y: number) => (x - at[0]) * room.ux + (y - at[1]) * room.uy
  const rA = along(...front.r)
  const s = Math.sign(rA) || 1
  const guitarA = -s * DOOR_FROM_GUITAR
  // Inside, the café stops short of the guitar line (Tony Roma's is past it).
  const a0 = s > 0 ? Math.max(room.a0, guitarA + 0.2) : room.a0
  const a1 = s > 0 ? room.a1 : Math.min(room.a1, guitarA - 0.2)
  let depth = 2
  for (let d = 2.5; d <= 12; d += 0.5) {
    let ok = true
    for (let a = a0; a <= a1 + 1e-6; a += 0.5) if (!inside(ring, ...room.toMap(a, d + 0.4))) ok = false
    if (!ok) break
    depth = d
  }
  const z = tileGroundAt(tile, at[0] + front.n[0] * 1.2, at[1] + front.n[1] * 1.2)
  // The wall round the corner from the café's end of the front.
  const local = (x: number, y: number): [number, number] => [along(x, y), -((x - at[0]) * front.n[0] + (y - at[1]) * front.n[1])]
  const ri = ring.findIndex((q) => Math.hypot(q[0] - front.r[0], q[1] - front.r[1]) < 0.01)
  let corner: [number, number] | null = null
  if (ri >= 0) {
    const nb = [ring[(ri + 1) % ring.length], ring[(ri + ring.length - 1) % ring.length]].find((q) => Math.hypot(q[0] - front.l[0], q[1] - front.l[1]) > 0.01)
    if (nb) corner = local(nb[0], nb[1])
  }
  return {
    front,
    base: z,
    guitarA,
    endA: rA,
    startA: along(...front.l),
    height: b.h,
    corner,
    door: { id: 'hardrock', x: at[0], y: at[1], z, ux: room.ux, uy: room.uy, front: front.len, room: { a0, a1, depth } },
  }
}

/** The café's front door, for walking in (see interior.ts). */
export function hardrockDoor(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null {
  if (!map) return null
  const f = findCafe(map, tiles)
  return (f && cafePlan(map, f.tile, f.b, f.pin)?.door) ?? null
}

/** The round logo: a ring, the name in script across it, CAFE under. */
export function drawLogo(c: CanvasRenderingContext2D, cx: number, cy: number, w: number, color = HRC_RED, fill: string | null = '#f3d27a', city = '') {
  c.save()
  c.translate(cx, cy)
  const R = w * 0.3
  if (fill) {
    c.fillStyle = fill
    c.beginPath()
    c.arc(0, 0, R, 0, Math.PI * 2)
    c.fill()
  }
  c.strokeStyle = color
  c.lineWidth = w * 0.03
  c.beginPath()
  c.arc(0, 0, R, 0, Math.PI * 2)
  c.stroke()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.font = `italic 700 ${Math.round(w * 0.2)}px ${SCRIPT}`
  c.fillText('Hard Rock', 0, -R * 0.12, w * 0.96)
  c.font = `900 ${Math.round(w * 0.085)}px ${SANS}`
  c.fillText('CAFE', 0, R * 0.48)
  if (city) {
    c.font = `800 ${Math.round(w * 0.05)}px ${SANS}`
    c.fillText(city, 0, R * 0.8)
  }
  c.restore()
}

/** The guitar body's outline, in meters from the bottom middle: two bouts
 *  (lower big, upper smaller) with a waist, and the cutaway on the upper
 *  treble side. `w` is the body's width. */
function bodyOutline(w: number): [number, number][] {
  const cx = 0
  const cy = 0.6 * w
  const circles: [number, number, number][] = [
    [0, 0.5 * w, 0.5 * w],
    [-0.05 * w, 0.98 * w, 0.37 * w],
  ]
  const out: [number, number][] = []
  const N = 96
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2
    const dx = Math.cos(t)
    const dy = Math.sin(t)
    let r = 0
    for (const [ox, oy, rr] of circles) {
      // Far intersection of the ray from (cx, cy) with this circle.
      const fx = cx - ox
      const fy = cy - oy
      const bq = fx * dx + fy * dy
      const cq = fx * fx + fy * fy - rr * rr
      const disc = bq * bq - cq
      if (disc >= 0) r = Math.max(r, -bq + Math.sqrt(disc))
    }
    // The cutaway: a scoop out of the upper right.
    const deg = (t * 180) / Math.PI
    if (deg > 28 && deg < 82) r *= 1 - 0.36 * Math.sin(((deg - 28) / 54) * Math.PI)
    out.push([cx + dx * r, cy + dy * r])
  }
  return out
}

/** The guitar's face: pale flamed maple, cream binding, the logo in red
 *  neon, black pickups, gold knobs. Drawn to the outline's box. */
function paintBody(outline: [number, number][], w: number) {
  const ys = outline.map((p) => p[1])
  const top = Math.max(...ys)
  const PX = 128
  const W = Math.round(w * PX * 1.04)
  const H = Math.round(top * PX * 1.02)
  const [cv, c] = canvas(W, H)
  const [gv, g] = canvas(W, H)
  const toPx = ([x, y]: [number, number]): [number, number] => [W / 2 + x * PX, H - y * PX]
  const path = (ctx: CanvasRenderingContext2D, inset = 0) => {
    ctx.beginPath()
    outline.forEach((p, i) => {
      const k = 1 - inset
      const [x, y] = toPx([p[0] * k, 0.6 * w + (p[1] - 0.6 * w) * k])
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    })
    ctx.closePath()
  }
  g.fillStyle = '#000'
  g.fillRect(0, 0, W, H)
  // Binding, then the top.
  path(c)
  c.fillStyle = '#efe4c8'
  c.fill()
  path(c, 0.04)
  const grad = c.createRadialGradient(W / 2, H * 0.62, 10, W / 2, H * 0.62, W * 0.6)
  grad.addColorStop(0, '#f2dcae')
  grad.addColorStop(1, '#c9935a')
  c.fillStyle = grad
  c.fill()
  // Flame figure: soft wavy lines.
  c.save()
  path(c, 0.04)
  c.clip()
  c.strokeStyle = 'rgba(150,95,45,0.25)'
  c.lineWidth = 2
  for (let y = 0; y < H; y += 9) {
    c.beginPath()
    for (let x = 0; x <= W; x += 12) c.lineTo(x, y + Math.sin(x * 0.03 + y * 0.11) * 6)
    c.stroke()
  }
  c.restore()
  // Pickups and the bridge, along the middle.
  c.fillStyle = '#141414'
  for (const fy of [0.8, 0.52]) {
    const [x, y] = toPx([0, fy * w])
    c.fillRect(x - 0.16 * PX * w, y - 0.07 * PX * w, 0.32 * PX * w, 0.14 * PX * w)
    c.fillStyle = '#c9b06a'
    for (let k = -2.5; k <= 2.5; k++) c.fillRect(x + k * 0.05 * PX * w - 2, y - 3, 4, 6)
    c.fillStyle = '#141414'
  }
  // Volume and tone knobs, gold, lower right.
  for (const [kx, ky] of [
    [0.3, 0.42],
    [0.22, 0.24],
  ]) {
    const [x, y] = toPx([kx * w, ky * w])
    c.fillStyle = '#c8a94e'
    c.beginPath()
    c.arc(x, y, 0.06 * PX * w, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#7d6420'
    c.font = `800 ${Math.round(0.03 * PX * w)}px ${SANS}`
    c.textAlign = 'center'
    c.fillText(ky > 0.3 ? 'VOLUME' : 'TONE', x, y + 4)
  }
  // The logo in red neon tubes (glow map too).
  const [lx, ly] = toPx([-0.04 * w, 0.48 * w])
  drawLogo(c, lx, ly, 0.95 * PX * w, '#9e1018', null)
  drawLogo(g, lx, ly, 0.95 * PX * w, '#ff3a3a', null)
  return { tc: texture(cv), tg: texture(gv), top }
}

/** The white front: big pale panels with grey joints over the dark ground
 *  floor (black, red-lit windows with the curtains behind). */
function paintFront(width: number, doorAt: number) {
  const PX = 40
  const w = Math.max(64, Math.round(width * PX))
  const h = Math.round(FRONT_H * PX)
  const [cv, c] = canvas(w, h)
  const [gv, g] = canvas(w, h)
  g.fillStyle = '#000'
  g.fillRect(0, 0, w, h)
  c.fillStyle = '#ecebe6'
  c.fillRect(0, 0, w, h)
  // Panels: about 1.6 m by 1.2 m, the joints a cool grey.
  c.strokeStyle = '#a7aab6'
  c.lineWidth = 3
  for (let x = 0; x <= w; x += 1.6 * PX) {
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x, h)
    c.stroke()
  }
  for (let y = 0.35 * PX; y < h; y += 1.2 * PX) {
    c.beginPath()
    c.moveTo(0, y)
    c.lineTo(w, y)
    c.stroke()
  }
  // Soft weathering under the coping.
  const wg = c.createLinearGradient(0, 0, 0, 1.5 * PX)
  wg.addColorStop(0, 'rgba(120,110,100,0.25)')
  wg.addColorStop(1, 'rgba(120,110,100,0)')
  c.fillStyle = wg
  c.fillRect(0, 0, w, 1.5 * PX)
  // The ground floor: black, with tall windows lit red.
  const gh = 3.3 * PX
  c.fillStyle = '#121214'
  c.fillRect(0, h - gh, w, gh)
  // The door is at doorAt m from the left edge as seen from the street.
  const dx = doorAt * PX
  for (let x = 0.4 * PX; x < w - 0.6 * PX; x += 2.0 * PX) {
    if (Math.abs(x + 0.7 * PX - dx) < 2.6 * PX) continue
    const wx = x
    const ww = 1.4 * PX
    const wy = h - gh + 0.5 * PX
    const wh = gh - 0.8 * PX
    const grad = c.createLinearGradient(0, wy, 0, wy + wh)
    grad.addColorStop(0, '#5b0b10')
    grad.addColorStop(1, '#a3121c')
    c.fillStyle = grad
    c.fillRect(wx, wy, ww, wh)
    // Curtain folds.
    c.fillStyle = 'rgba(0,0,0,0.25)'
    for (let k = 0; k < ww; k += 7) c.fillRect(wx + k, wy, 3, wh)
    g.fillStyle = 'rgba(255,60,60,0.55)'
    g.fillRect(wx, wy, ww, wh)
  }
  return { tc: texture(cv), tg: texture(gv) }
}

/** Tony Roma's front, next door: cream render, the ground floor dark wood
 *  with warm windows, its name in red over the door. */
function paintTony(width: number, height: number) {
  const PX = 40
  const w = Math.max(64, Math.round(width * PX))
  const h = Math.round(height * PX)
  const [cv, c] = canvas(w, h)
  const [gv, g] = canvas(w, h)
  g.fillStyle = '#000'
  g.fillRect(0, 0, w, h)
  c.fillStyle = '#d9cdb6'
  c.fillRect(0, 0, w, h)
  const gh = 3.0 * PX
  c.fillStyle = '#3b2a1e'
  c.fillRect(0, h - gh, w, gh)
  for (let x = 0.5 * PX; x < w - 1.2 * PX; x += 1.8 * PX) {
    c.fillStyle = '#e8b878'
    c.fillRect(x, h - gh + 0.6 * PX, 1.3 * PX, gh - 0.9 * PX)
    c.fillStyle = 'rgba(60,30,10,0.5)'
    c.fillRect(x + 0.62 * PX, h - gh + 0.6 * PX, 3, gh - 0.9 * PX)
    g.fillStyle = 'rgba(255,190,120,0.6)'
    g.fillRect(x, h - gh + 0.6 * PX, 1.3 * PX, gh - 0.9 * PX)
  }
  // Upper windows.
  for (let x = 0.6 * PX; x < w - 1.0 * PX; x += 2.2 * PX) {
    c.fillStyle = '#5b6670'
    c.fillRect(x, h - gh - 2.4 * PX, 1.2 * PX, 1.4 * PX)
  }
  for (const [ctx, col] of [
    [c, '#b3121b'],
    [g, '#ff5050'],
  ] as const) {
    ctx.fillStyle = col
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `italic 700 ${Math.round(0.55 * PX)}px ${SCRIPT}`
    ctx.fillText("Tony Roma's", w / 2, h - gh - 0.45 * PX, w * 0.9)
  }
  return { tc: texture(cv), tg: texture(gv) }
}

/** The canopy's front: black, Hard Rock Cafe in red neon script. */
function paintCanopy(width: number) {
  const W = Math.round(width * 128)
  const [cv, c] = canvas(W, 160)
  const [gv, g] = canvas(W, 160)
  c.fillStyle = '#0d0d0f'
  c.fillRect(0, 0, W, 160)
  g.fillStyle = '#000'
  g.fillRect(0, 0, W, 160)
  for (const [ctx, col] of [
    [c, '#e3202c'],
    [g, '#ff4040'],
  ] as const) {
    ctx.fillStyle = col
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `italic 700 92px ${SCRIPT}`
    ctx.fillText('Hard Rock Cafe', W / 2, 84, W * 0.9)
  }
  return { tc: texture(cv), tg: texture(gv) }
}

/** The big round logo up on the front, neon red on a gold disc. */
function paintSign() {
  const [cv, c] = canvas(512, 256)
  const [gv, g] = canvas(512, 256)
  c.clearRect(0, 0, 512, 256)
  g.fillStyle = '#000'
  g.fillRect(0, 0, 512, 256)
  c.save()
  c.scale(1.6, 1)
  drawLogo(c, 160, 128, 420, '#a4111b', '#e7b84a')
  c.restore()
  g.save()
  g.scale(1.6, 1)
  drawLogo(g, 160, 128, 420, '#ff3a3a', null)
  g.restore()
  return { tc: texture(cv), tg: texture(gv) }
}

/** The fretboard: rosewood, gold frets, white dots, red neon down the
 *  edges. */
function paintNeck() {
  const [cv, c] = canvas(64, 1024)
  const [gv, g] = canvas(64, 1024)
  c.fillStyle = '#2b1a12'
  c.fillRect(0, 0, 64, 1024)
  g.fillStyle = '#000'
  g.fillRect(0, 0, 64, 1024)
  let y = 1024
  let gap = 70
  while (y > 0) {
    c.fillStyle = '#d8c06a'
    c.fillRect(0, y - 3, 64, 3)
    y -= gap
    gap *= 0.955
  }
  c.fillStyle = '#efe7d0'
  for (let k = 0; k < 7; k++) {
    c.beginPath()
    c.arc(32, 1024 - 105 - k * 120, 5, 0, Math.PI * 2)
    c.fill()
  }
  for (const ctx of [c, g]) {
    ctx.fillStyle = ctx === c ? '#e3202c' : '#ff4040'
    ctx.fillRect(0, 0, 5, 1024)
    ctx.fillRect(59, 0, 5, 1024)
  }
  return { tc: texture(cv), tg: texture(gv) }
}

/** Double glass doors in black frames. */
function paintDoor() {
  const [cv, c] = canvas(256, 256)
  c.fillStyle = '#0c0c0e'
  c.fillRect(0, 0, 256, 256)
  for (const x of [10, 132]) {
    c.fillStyle = 'rgba(150,40,40,0.9)'
    c.fillRect(x, 10, 114, 240)
    c.fillStyle = 'rgba(255,190,140,0.3)'
    c.fillRect(x, 10, 114, 110)
    c.fillStyle = '#c9b06a'
    c.fillRect(x === 10 ? 112 : 138, 90, 6, 90)
  }
  c.fillStyle = '#ffffff'
  c.font = `700 14px ${SANS}`
  c.textAlign = 'center'
  c.fillText('OPEN 11:30', 66, 200)
  c.fillText('WELCOME', 190, 200)
  return texture(cv)
}

interface Built {
  group: THREE.Group
  glow: THREE.MeshLambertMaterial[]
  neon: THREE.MeshBasicMaterial[]
  dispose(): void
}

function build(p: CafePlan, uniforms: ReturnType<typeof seeThroughUniforms>): Built {
  const bin = new Bin()
  const group = new THREE.Group()
  group.name = 'hardrock'
  const glow: THREE.MeshLambertMaterial[] = []
  const neon: THREE.MeshBasicMaterial[] = []
  const { door, guitarA, endA } = p
  const len = Math.hypot(door.ux, door.uy) || 1
  const ux = door.ux / len
  const uy = door.uy / len
  const toMap = (a: number, b: number): [number, number] => [door.x + a * ux - b * uy, door.y + a * uy + b * ux]
  const ry = Math.atan2(-uy, ux)
  const z0 = door.z
  const put = (geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], a: number, b: number, y: number, rot = 0) => {
    bin.add(geo)
    const [x, zz] = toMap(a, b)
    const mesh = new THREE.Mesh(geo, m)
    mesh.position.set(x, z0 + y, zz)
    mesh.rotation.y = ry + rot
    mesh.castShadow = true
    group.add(mesh)
    return mesh
  }
  const lam = (o: THREE.MeshLambertMaterialParameters, see = true) => {
    const m = bin.add(new THREE.MeshLambertMaterial(o))
    return see ? seeThrough(m, uniforms, z0) : m
  }
  // The white front, a slab on the wall from the guitar to the end of the
  // building. Its -z face looks onto the street, where +a is on the left,
  // so the texture's left edge is at the higher a.
  const fa0 = Math.min(guitarA, endA)
  const fa1 = Math.max(guitarA, endA)
  const fw = fa1 - fa0
  const front = paintFront(fw, fa1)
  bin.add(front.tc)
  bin.add(front.tg)
  const frontMat = lam({ map: front.tc, emissive: '#ffffff', emissiveMap: front.tg, emissiveIntensity: 0 })
  glow.push(frontMat)
  const white = lam({ color: '#dcdad4' })
  const black = lam({ color: '#0f0f11' })
  const slab = put(new THREE.BoxGeometry(fw, FRONT_H, 0.3), [white, white, white, white, white, frontMat], (fa0 + fa1) / 2, 0.0, FRONT_H / 2)
  slab.receiveShadow = true
  // Round the corner: the white front carries on down the side wall.
  if (p.corner) {
    const [ca2, cb2] = p.corner
    const sl = Math.hypot(ca2 - endA, cb2)
    if (sl > 1) {
      const side = paintFront(sl, -1)
      bin.add(side.tc)
      bin.add(side.tg)
      const sideMat = lam({ map: side.tc, emissive: '#ffffff', emissiveMap: side.tg, emissiveIntensity: 0 })
      glow.push(sideMat)
      const turn = Math.atan2(cb2, ca2 - endA)
      const m = put(new THREE.BoxGeometry(sl, FRONT_H, 0.3), [white, white, white, white, sideMat, sideMat], (endA + ca2) / 2, cb2 / 2, FRONT_H / 2, -turn)
      m.receiveShadow = true
      put(new THREE.BoxGeometry(sl + 0.2, 0.28, 0.5), lam({ color: '#a8402c' }), (endA + ca2) / 2, cb2 / 2, FRONT_H + 0.1, -turn)
    }
  }
  // Tony Roma's, past the guitar: cream render over a dark wood and glass
  // ground floor, a black awning and its name.
  const ta0 = Math.min(p.startA, guitarA)
  const ta1 = Math.max(p.startA, guitarA)
  if (ta1 - ta0 > 1.5) {
    const tony = paintTony(ta1 - ta0, p.height)
    bin.add(tony.tc)
    bin.add(tony.tg)
    const tonyMat = lam({ map: tony.tc, emissive: '#ffffff', emissiveMap: tony.tg, emissiveIntensity: 0 })
    glow.push(tonyMat)
    const cream = lam({ color: '#d9cdb6' })
    put(new THREE.BoxGeometry(ta1 - ta0, p.height, 0.24), [cream, cream, cream, cream, cream, tonyMat], (ta0 + ta1) / 2, 0.0, p.height / 2).receiveShadow = true
    put(new THREE.BoxGeometry(ta1 - ta0 - 0.6, 0.12, 1.1), black, (ta0 + ta1) / 2, -0.6, 2.75).rotation.x = 0.18
  }
  // The red tile coping along the top, and down the guitar edge.
  const coping = lam({ color: '#a8402c' })
  put(new THREE.BoxGeometry(fw + 0.2, 0.28, 0.5), coping, (fa0 + fa1) / 2, -0.05, FRONT_H + 0.1)
  // The round logo up in the far corner of the front.
  const sign = paintSign()
  bin.add(sign.tc)
  bin.add(sign.tg)
  const signMat = lam({ map: sign.tc, transparent: true, alphaTest: 0.05, emissive: '#ffffff', emissiveMap: sign.tg, emissiveIntensity: 0, side: THREE.DoubleSide }, false)
  glow.push(signMat)
  const sa = endA - Math.sign(endA) * Math.min(3.2, fw * 0.25)
  put(new THREE.PlaneGeometry(4.0, 2.0), signMat, sa, -0.22, FRONT_H - 1.45, Math.PI)
  // The black canopy over the doors, the name in red neon on its front.
  const cw = 4.6
  const ca = Math.sign(endA) * 0.9
  const can = paintCanopy(cw)
  bin.add(can.tc)
  bin.add(can.tg)
  const canMat = lam({ map: can.tc, emissive: '#ffffff', emissiveMap: can.tg, emissiveIntensity: 0 }, false)
  glow.push(canMat)
  put(new THREE.BoxGeometry(cw, 1.25, 1.4), black, ca, -0.7, 3.25)
  put(new THREE.PlaneGeometry(cw, 1.25), canMat, ca, -1.41, 3.25, Math.PI)
  // Soft light down from the canopy onto the doors.
  const under = bin.add(new THREE.MeshBasicMaterial({ color: '#ffd6a0', toneMapped: false }))
  for (const k of [-1.6, 0, 1.6]) put(new THREE.CircleGeometry(0.08, 10), under, ca + k, -1.0, 2.61, 0).rotation.set(Math.PI / 2, 0, 0)
  // The doors, a little proud of the front.
  const doorTex = bin.add(paintDoor())
  const doorMat = lam({ map: doorTex, emissive: '#ffffff', emissiveMap: doorTex, emissiveIntensity: 0 }, false)
  glow.push(doorMat)
  put(new THREE.PlaneGeometry(1.7, 2.35), doorMat, 0, -0.17, 1.17, Math.PI)
  // The guitar, on a black plinth in front of the corner, turned a little
  // toward the doors.
  buildGuitar(group, bin, glow, neon, uniforms, toMap(guitarA, -1.25), z0, ry + Math.PI + Math.sign(endA) * 0.35)
  return { group, glow, neon, dispose: () => bin.dispose() }
}

function buildGuitar(group: THREE.Group, bin: Bin, glow: THREE.MeshLambertMaterial[], neon: THREE.MeshBasicMaterial[], uniforms: ReturnType<typeof seeThroughUniforms>, at: [number, number], z0: number, facing: number) {
  const g = new THREE.Group()
  g.position.set(at[0], z0, at[1])
  g.rotation.y = facing
  group.add(g)
  const add = (geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number) => {
    bin.add(geo)
    const mesh = new THREE.Mesh(geo, m)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    g.add(mesh)
    return mesh
  }
  const see = <M extends THREE.Material>(m: M) => seeThrough(bin.add(m), uniforms, z0)
  const W = 3.9
  const LIFT = 0.55
  const outline = bodyOutline(W)
  const body = paintBody(outline, W)
  bin.add(body.tc)
  bin.add(body.tg)
  // The body: the outline extruded for thickness, the painted face in
  // front (+z, toward the street).
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))
  const sideMat = see(new THREE.MeshLambertMaterial({ color: '#6e1a14' }))
  const ext = add(new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: false, curveSegments: 4 }), sideMat, 0, LIFT, -0.45)
  ext.receiveShadow = true
  const faceMat = see(new THREE.MeshLambertMaterial({ map: body.tc, emissive: '#ffffff', emissiveMap: body.tg, emissiveIntensity: 0, transparent: true, alphaTest: 0.1 }))
  glow.push(faceMat)
  const pw = W * 1.04
  const ph = body.top * 1.02
  add(new THREE.PlaneGeometry(pw, ph), faceMat, 0, LIFT + ph / 2, 0.01)
  // Red neon round the edge, and the spikes of red rods standing out from
  // it, as in the photos.
  const red = bin.add(new THREE.MeshBasicMaterial({ color: '#ff2a2a', toneMapped: false }))
  neon.push(red)
  const curve = new THREE.CatmullRomCurve3(
    outline.map(([x, y]) => new THREE.Vector3(x * 1.01, LIFT + y * 1.0 + (y - 0.6 * W) * 0.01, 0.05)),
    true,
  )
  add(new THREE.TubeGeometry(curve, 160, 0.045, 5, true), red, 0, 0, 0)
  const rod = new THREE.BoxGeometry(0.035, 0.32, 0.035)
  bin.add(rod)
  for (let i = 0; i < outline.length; i += 2) {
    const [x, y] = outline[i]
    const dx = x
    const dy = y - 0.6 * W
    const d = Math.hypot(dx, dy) || 1
    for (const zz of [-0.4, -0.05]) {
      const m = new THREE.Mesh(rod, red)
      m.position.set(x + (dx / d) * 0.16, LIFT + y + (dy / d) * 0.16, zz)
      m.rotation.z = Math.atan2(dy, dx) - Math.PI / 2
      g.add(m)
    }
  }
  // The neck up from the top of the body, past the roof, and the head.
  const neckTex = paintNeck()
  bin.add(neckTex.tc)
  bin.add(neckTex.tg)
  const neckMat = see(new THREE.MeshLambertMaterial({ map: neckTex.tc, emissive: '#ffffff', emissiveMap: neckTex.tg, emissiveIntensity: 0 }))
  glow.push(neckMat)
  const wood = see(new THREE.MeshLambertMaterial({ color: '#d2b07a' }))
  const neckBase = LIFT + body.top * 0.78
  const neckLen = 13.6 - neckBase
  const neck = add(new THREE.BoxGeometry(0.6, neckLen, 0.32), [wood, wood, wood, wood, neckMat, wood], -0.02 * W, neckBase + neckLen / 2, -0.2)
  neck.receiveShadow = true
  const head = add(new THREE.BoxGeometry(0.95, 1.5, 0.3), see(new THREE.MeshLambertMaterial({ color: '#141414' })), -0.02 * W, 13.6 + 0.72, -0.24)
  head.rotation.x = -0.18
  const gold = see(new THREE.MeshLambertMaterial({ color: '#c8a94e' }))
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++) add(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8), gold, -0.02 * W + s * 0.6, 13.6 + 0.3 + k * 0.42, -0.24).rotation.z = Math.PI / 2
  // A neon strip up the back of the neck too, so it reads at night.
  add(new THREE.BoxGeometry(0.06, neckLen, 0.06), red, -0.02 * W, neckBase + neckLen / 2, -0.38)
  // The plinth and the steel frame holding it up from behind.
  const steel = see(new THREE.MeshLambertMaterial({ color: '#2a2c30' }))
  add(new THREE.BoxGeometry(2.2, LIFT, 1.2), steel, 0, LIFT / 2, -0.25)
  add(new THREE.BoxGeometry(0.18, 12.8, 0.18), steel, -0.02 * W, 6.4, -0.62)
}

export function HardRock({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const found = useMemo(() => findCafe(map, tiles), [map, tiles])
  const plan = useMemo(() => (found ? cafePlan(map, found.tile, found.b, found.pin) : null), [map, found])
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
    for (const m of built?.glow ?? []) m.emissiveIntensity = 0.3 + night * 0.7
    // Neon is always on, brighter at night.
    for (const m of built?.neon ?? []) m.color.set(night > 0.5 ? '#ff3030' : '#d41c1c')
  }, [built, night])
  return built ? <primitive object={built.group} /> : null
}
