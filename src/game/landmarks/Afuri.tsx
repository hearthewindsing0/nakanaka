import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { InteriorPlace } from '../interior'
import { afuriPlan, RISE, STEPS } from '../interiors/afuri'
import { groundAt, tileGroundAt, type GameMap, type MapTile, type Poi } from '../map'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { Bin, buildingNear, canvas, inside, openWalls, ringOf, segDist, seeThrough, texture, type OpenWall, type Ring } from './common'

// AFURI 六本木交差点 (AFURI Roppongi Crossing), UF Building 4 1F, 4-9-4
// Roppongi: a narrow building on the north side of Roppongi-dori just
// east of the crossing. From a 2017 street photo and the designer's 2014
// photos: the shop sits a short flight of steps up from the pavement; over
// the steps a curved mint-green sign with AFURI's mountain and the name in
// black; a glowing wood-framed light box (らーめん 阿夫利) at the foot of
// the steps; and a black-framed glass front through which you see the
// counter, the steel kitchen and the bare bulbs. The building is the one at
// AFURI's OpenStreetMap point nearest PIN (there are other AFURIs on the
// map: Roppongi Hills, Azabu-Juban); the front is its open wall nearest the
// point. You can walk in (interiors/afuri.ts).

/** The shop's map point in Roppongi's map meters (OSM "AFURI", open 24/7
 *  in OSM, by Daily Yamazaki, east of the crossing). */
const PIN: Record<string, [number, number]> = { roppongi: [1136.8, 930.2] }
export const AFURI_MINT = '#7fd1b9'
const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'
const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif'
const OUT = 0.06
/** The glass front's height above the pavement, and the sign band's. */
const FRONT_H = 3.1
const BAND = { y: 3.2, h: 0.7 }

type Building = MapTile['buildings'][number]

interface ShopPlan {
  front: OpenWall
  door: InteriorPlace
  /** The stretch of the front (a, from the door) that's open to the
   *  street: where the steps are. The building can stick out in front of
   *  the rest of it. */
  span: [number, number]
  /** Walls parallel to the front that stand out in front of it (the part
   *  of the building that sticks out): the shop's windows, as [a0, a1, b]
   *  from the door. */
  bays: [number, number, number][]
}

function nearestPoi(tiles: MapTile[], pin: [number, number]) {
  let best: Poi | null = null
  let bd = 40
  for (const tile of tiles)
    for (const p of tile.pois) {
      if (!/^AFURI/i.test(p.name)) continue
      const d = Math.hypot(p.x - pin[0], p.y - pin[1])
      if (d < bd) [bd, best] = [d, p]
    }
  return best
}

function findShop(map: GameMap, tiles: MapTile[]) {
  const home = PIN[map.id]
  if (!home) return null
  const poi = nearestPoi(tiles, home)
  const pin: [number, number] = poi ? [poi.x, poi.y] : home
  let best: { tile: MapTile; b: Building; d: number } | null = null
  for (const tile of tiles) {
    if (pin[0] < tile.x0 - 30 || pin[1] < tile.y0 - 30 || pin[0] > tile.x1 + 30 || pin[1] > tile.y1 + 30) continue
    const b = buildingNear(tile, pin[0], pin[1], 8)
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

/** The biggest rectangle behind the front that fits in the outline: a
 *  range along the front (at most 5 m) and the depth (at most 13 m),
 *  measured from the front line. */
export function shopRoom(ring: Ring, front: OpenWall) {
  const ux = -front.n[1]
  const uy = front.n[0]
  // Origin: the front's middle; b = 0 on the front line.
  const ox = (front.l[0] + front.r[0]) / 2
  const oy = (front.l[1] + front.r[1]) / 2
  const toMap = (a: number, b: number): [number, number] => [ox + a * ux - b * uy, oy + a * uy + b * ux]
  const step = 0.1
  const as: number[] = []
  for (let a = -8; a <= 8 + 1e-6; a += step) as.push(+a.toFixed(2))
  // How deep each slice goes, from just inside the front.
  const deep = as.map((a) => {
    if (!inside(ring, ...toMap(a, 0.3))) return 0
    let d = 0.3
    while (d < 13 && inside(ring, ...toMap(a, d + 0.25))) d += 0.25
    return d
  })
  let best = { i0: 0, i1: 0, depth: 0, area: 0 }
  for (let i0 = 0; i0 < as.length; i0++) {
    let depth = Infinity
    for (let i1 = i0; i1 < as.length && (i1 - i0) * step <= 5; i1++) {
      depth = Math.min(depth, deep[i1])
      if (depth < 4) break
      const w = (i1 - i0) * step
      const area = w * Math.min(depth, 12)
      if (w >= 3 && area > best.area) best = { i0, i1, depth, area }
    }
  }
  if (!best.area) return null
  // Keep a little off the side walls.
  return { a0: as[best.i0] + 0.12, a1: as[best.i1] - 0.12, depth: Math.min(best.depth, 12) - 0.15, toMap, ux, uy }
}

function shopPlan(map: GameMap, tile: MapTile, b: Building, pin: [number, number]): ShopPlan | null {
  const ring = ringOf(b.p)
  if (ring.length < 3) return null
  const walls = openWalls(map, tile, b, 1.0)
  if (!walls.length) return null
  const dist = (w: OpenWall) => segDist(pin[0], pin[1], w.l[0], w.l[1], w.r[0], w.r[1])
  const front = walls.reduce((a, w) => (dist(w) - Math.min(w.len, 4) * 0.3 < dist(a) - Math.min(a.len, 4) * 0.3 ? w : a))
  const fit = shopRoom(ring, front)
  if (!fit) return null
  // The door (and the steps) at the aisle end: 0.7 m in from the a0 side.
  const doorA = fit.a0 + 0.7
  const [x, y] = fit.toMap(doorA, 0)
  const z = tileGroundAt(tile, x + front.n[0] * 1.2, y + front.n[1] * 1.2)
  const at = (a: number, b: number) => fit.toMap(doorA + a, b)
  const out = (a: number) => !inside(ring, ...at(a, -0.3))
  let s0 = 0
  let s1 = 0
  while (s0 > fit.a0 - doorA - 0.3 && out(s0 - 0.1)) s0 -= 0.1
  while (s1 < fit.a1 - doorA + 0.3 && out(s1 + 0.1)) s1 += 0.1
  // Front-facing walls standing out in front of the front line.
  const bays: [number, number, number][] = []
  const ax = (q: [number, number]) => {
    const dx = q[0] - x
    const dy = q[1] - y
    return [dx * fit.ux + dy * fit.uy, -dx * fit.uy + dy * fit.ux] as const
  }
  for (const w of walls) {
    if (w === front || w.n[0] * front.n[0] + w.n[1] * front.n[1] < 0.95) continue
    const [la, lb] = ax(w.l)
    const [ra, rb] = ax(w.r)
    const b = (lb + rb) / 2
    if (b > -0.5 || b < -4) continue
    const lo = Math.max(Math.min(la, ra), fit.a0 - doorA - 0.5)
    const hi = Math.min(Math.max(la, ra), fit.a1 - doorA + 0.5)
    if (hi - lo > 0.8) bays.push([+lo.toFixed(2), +hi.toFixed(2), +b.toFixed(2)])
  }
  return {
    front,
    door: { id: 'afuri', x, y, z, ux: fit.ux, uy: fit.uy, front: fit.a1 - fit.a0, room: { a0: fit.a0 - doorA, a1: fit.a1 - doorA, depth: fit.depth } },
    span: [+s0.toFixed(2), +s1.toFixed(2)],
    bays,
  }
}

/** The shop's front door, for walking in (see interior.ts). */
export function afuriDoor(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null {
  if (!map) return null
  const f = findShop(map, tiles)
  return (f && shopPlan(map, f.tile, f.b, f.pin)?.door) ?? null
}

/** AFURI's mark: a mountain (Ōyama) with a snowy cap, in dark green. */
export function drawMountain(c: CanvasRenderingContext2D, cx: number, cy: number, w: number, fill = '#1d5a45') {
  const h = w * 0.42
  c.save()
  c.translate(cx, cy)
  c.fillStyle = fill
  c.beginPath()
  c.moveTo(-w / 2, h / 2)
  c.lineTo(-w * 0.12, -h / 2)
  c.lineTo(0, -h * 0.2)
  c.lineTo(w * 0.12, -h * 0.45)
  c.lineTo(w / 2, h / 2)
  c.closePath()
  c.fill()
  c.restore()
}

/** The glass front: black frames, the shop raised RISE above the street
 *  (black tile below), warm bulbs and the steel kitchen through the glass,
 *  and the steps going up at the door end. `doorAt` is the door's
 *  distance from the texture's left edge as seen from the street. */
function paintFront(width: number, doorAt: number) {
  const PX = 64
  const w = Math.max(64, Math.round(width * PX))
  const h = Math.round(FRONT_H * PX)
  const [color, c] = canvas(w, h)
  const [glow, e] = canvas(w, h)
  e.fillStyle = '#000'
  e.fillRect(0, 0, w, h)
  const floorY = h - RISE * PX
  // Inside: black ceiling, pale wall, the steel kitchen's glint.
  const g = c.createLinearGradient(0, 0, 0, floorY)
  g.addColorStop(0, '#141414')
  g.addColorStop(0.3, '#2a2622')
  g.addColorStop(0.6, '#d9cdb6')
  g.addColorStop(1, '#8a7a66')
  c.fillStyle = g
  c.fillRect(0, 0, w, floorY)
  e.fillStyle = 'rgba(255,200,140,0.45)'
  e.fillRect(0, 0.3 * floorY, w, floorY * 0.7)
  // Steel hoods and boilers in the back.
  c.fillStyle = '#b9bec3'
  for (let x = 20; x < w - 20; x += 90) c.fillRect(x, floorY * 0.42, 60, floorY * 0.18)
  // The counter's wooden edge and the people at it (backs to the glass).
  c.fillStyle = '#9a5a2a'
  c.fillRect(0, floorY - 0.55 * PX, w, 0.08 * PX)
  c.fillStyle = '#2a1a10'
  c.fillRect(0, floorY - 0.47 * PX, w, 0.47 * PX)
  for (let x = 24; x < (doorAt < 0 ? w - 20 : (doorAt - 1.3) * PX); x += 0.6 * PX) {
    c.fillStyle = '#151515'
    c.beginPath()
    c.ellipse(x, floorY - 0.6 * PX, 12, 20, 0, 0, Math.PI * 2)
    c.fill()
  }
  // Bulbs.
  for (let x = 24; x < w; x += 52) {
    const y = 0.18 * floorY + ((x * 13) % 17)
    c.strokeStyle = '#111'
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x, y)
    c.stroke()
    c.fillStyle = '#ffd48a'
    c.beginPath()
    c.arc(x, y + 5, 5, 0, Math.PI * 2)
    c.fill()
    e.fillStyle = 'rgba(255,220,150,1)'
    e.beginPath()
    e.arc(x, y + 5, 8, 0, Math.PI * 2)
    e.fill()
  }
  // Black tile below the shop floor.
  c.fillStyle = '#1a1a1c'
  c.fillRect(0, floorY, w, h - floorY)
  c.strokeStyle = '#2b2b2e'
  for (let y = floorY + 16; y < h; y += 16) {
    c.beginPath()
    c.moveTo(0, y)
    c.lineTo(w, y)
    c.stroke()
  }
  // The steps up at the door: a lit opening, treads going up and in.
  const dx0 = (doorAt - 0.55) * PX
  const dx1 = (doorAt + 0.55) * PX
  c.fillStyle = '#d8d2c6'
  c.fillRect(dx0, h * 0.2, dx1 - dx0, h * 0.8)
  e.fillStyle = 'rgba(255,240,215,0.7)'
  e.fillRect(dx0, h * 0.2, dx1 - dx0, h * 0.8)
  for (let k = 0; k < STEPS; k++) {
    const y = h - (k + 1) * ((RISE * PX) / STEPS)
    c.fillStyle = k % 2 ? '#8d8679' : '#a39b8d'
    c.fillRect(dx0, y, dx1 - dx0, (RISE * PX) / STEPS)
    c.fillStyle = '#5b554c'
    c.fillRect(dx0, y, dx1 - dx0, 2)
  }
  // The glass door at the top of the steps.
  c.strokeStyle = '#0d0d0f'
  c.lineWidth = 5
  c.strokeRect(dx0 + 6, h * 0.24, dx1 - dx0 - 12, floorY - h * 0.24)
  // Mullions and the frame.
  c.fillStyle = '#0d0d0f'
  e.fillStyle = '#000'
  for (const x of [0, w, dx0, dx1]) {
    c.fillRect(x - 4, 0, 8, h)
    e.fillRect(x - 4, 0, 8, h)
  }
  for (let x = doorAt < 0 ? w - 1.2 * PX : dx0 - 1.6 * PX; x > 20; x -= 1.6 * PX) {
    c.fillRect(x - 3, 0, 6, floorY)
    e.fillRect(x - 3, 0, 6, floorY)
  }
  c.fillRect(0, 0, w, 8)
  c.fillRect(0, floorY - 4, w, 8)
  return { tc: texture(color), tg: texture(glow) }
}

/** The curved mint sign band: the mountain and AFURI in black. */
function paintBand(width: number) {
  const PX = 96
  const w = Math.max(96, Math.round(width * PX))
  const h = Math.round(BAND.h * PX)
  const [cv, c] = canvas(w, h)
  const g = c.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#a6e3d1')
  g.addColorStop(0.5, AFURI_MINT)
  g.addColorStop(1, '#5fb69d')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  const cx = w / 2
  drawMountain(c, cx, h * 0.33, h * 0.75, '#1f5a46')
  c.fillStyle = '#121212'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `500 ${Math.round(h * 0.3)}px ${GOTHIC}`
  c.fillText([...'AFURI'].join(' '), cx, h * 0.76)
  return texture(cv)
}

/** AFURI in spaced white capitals on black, over the window. */
function paintLetters() {
  const [cv, c] = canvas(512, 128)
  c.fillStyle = '#0d0d0f'
  c.fillRect(0, 0, 512, 128)
  c.fillStyle = '#ffffff'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `500 88px ${GOTHIC}`
  c.fillText([...'AFURI'].join(' '), 256, 68)
  return texture(cv)
}

/** The light box at the foot of the steps: らーめん 阿夫利 in brush on
 *  warm paper, a dark wood frame. */
function paintLightbox() {
  const [cv, c] = canvas(128, 320)
  c.fillStyle = '#3a2516'
  c.fillRect(0, 0, 128, 320)
  c.fillStyle = '#f7ead0'
  c.fillRect(10, 10, 108, 300)
  c.fillStyle = '#141414'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `500 15px ${MINCHO}`
  ;[...'らーめん'].forEach((ch, i) => c.fillText(ch, 30, 40 + i * 18))
  c.font = `700 62px ${MINCHO}`
  ;[...'阿夫利'].forEach((ch, i) => c.fillText(ch, 72, 70 + i * 82))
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
  group.name = 'afuri'
  const glow: THREE.MeshLambertMaterial[] = []
  const { door } = p
  const plan = afuriPlan(door)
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
  // The open stretch of the front (the alcove with the steps), or the
  // whole front if nothing stands out in front of it.
  const [s0, s1] = p.bays.length ? p.span : [a0 - 0.1, a1 + 0.1]
  const fa0 = Math.max(a0 - 0.1, s0)
  const fa1 = Math.min(a1 + 0.1, s1)
  const fw = fa1 - fa0
  // The front, turned to face the street; from there +a is on the left,
  // the texture's left edge.
  const front = paintFront(fw, fa1)
  bin.add(front.tc)
  bin.add(front.tg)
  const frontMat = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: front.tc, emissive: '#ffffff', emissiveMap: front.tg, emissiveIntensity: 0, side: THREE.DoubleSide }), uniforms, door.z))
  glow.push(frontMat)
  put(new THREE.PlaneGeometry(fw, FRONT_H), frontMat, (fa0 + fa1) / 2, -OUT, FRONT_H / 2, Math.PI)
  // The part of the building that stands out in front: the shop's big
  // window (the counter seats behind it), and AFURI in white over it.
  const lettersTex = bin.add(paintLetters())
  const lettersMat = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: lettersTex, emissive: '#ffffff', emissiveMap: lettersTex, emissiveIntensity: 0, side: THREE.DoubleSide }), uniforms, door.z))
  glow.push(lettersMat)
  for (const [w0, w1, b] of p.bays) {
    const ww = w1 - w0
    const win = paintFront(ww, -10)
    bin.add(win.tc)
    bin.add(win.tg)
    const winMat = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: win.tc, emissive: '#ffffff', emissiveMap: win.tg, emissiveIntensity: 0, side: THREE.DoubleSide }), uniforms, door.z))
    glow.push(winMat)
    put(new THREE.PlaneGeometry(ww, FRONT_H), winMat, (w0 + w1) / 2, b - OUT, FRONT_H / 2, Math.PI)
    const lw = Math.min(ww - 0.1, 2.2)
    put(new THREE.PlaneGeometry(lw, lw * 0.25), lettersMat, (w0 + w1) / 2, b - OUT * 1.5, FRONT_H + 0.05 + lw * 0.125, Math.PI)
  }
  // The mint band over the steps, bowed out over the pavement: a slice of
  // a cylinder.
  const bandTex = bin.add(paintBand(fw))
  const bandMat = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: bandTex, emissive: '#ffffff', emissiveMap: bandTex, emissiveIntensity: 0, side: THREE.DoubleSide }), uniforms, door.z))
  glow.push(bandMat)
  const bow = Math.min(0.35, fw * 0.12)
  const R = (fw * fw) / (8 * bow) + bow / 2
  const th = 2 * Math.asin(Math.min(1, fw / 2 / R))
  const band = put(new THREE.CylinderGeometry(R, R, BAND.h, 32, 1, true, Math.PI - th / 2, th), bandMat, (fa0 + fa1) / 2, R - bow - OUT * 2, BAND.y + BAND.h / 2, 0)
  band.castShadow = false
  // Its underside and top, in white.
  const white = bin.add(new THREE.MeshLambertMaterial({ color: '#eef1ee' }))
  put(new THREE.BoxGeometry(fw, 0.06, bow + 0.1), white, (fa0 + fa1) / 2, -bow / 2 - 0.05, BAND.y)
  put(new THREE.BoxGeometry(fw, 0.06, bow + 0.1), white, (fa0 + fa1) / 2, -bow / 2 - 0.05, BAND.y + BAND.h)
  // A down-light under the band over the steps.
  const lamp = bin.add(new THREE.MeshBasicMaterial({ color: '#fff3d6', toneMapped: false }))
  put(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), lamp, 0, -0.25, BAND.y - 0.02)
  // The light box at the foot of the steps, beside them, standing on the
  // pavement.
  const boxTex = bin.add(paintLightbox())
  const boxMat = bin.add(new THREE.MeshLambertMaterial({ map: boxTex, emissive: '#ffffff', emissiveMap: boxTex, emissiveIntensity: 0 }))
  glow.push(boxMat)
  const wood = bin.add(new THREE.MeshLambertMaterial({ color: '#3a2516' }))
  const la = fa1 - plan.door.a1 > 0.6 ? plan.door.a1 + 0.3 : plan.door.a0 - 0.3
  const lb = -0.35
  put(new THREE.BoxGeometry(0.42, 1.12, 0.3), wood, la, lb, 0.62)
  for (const k of [-1, 1]) put(new THREE.PlaneGeometry(0.4, 1.0), boxMat, la, lb + k * 0.152, 0.64, k > 0 ? 0 : Math.PI)
  put(new THREE.PlaneGeometry(0.28, 1.0), boxMat, la + 0.212, lb, 0.64, Math.PI / 2)
  put(new THREE.PlaneGeometry(0.28, 1.0), boxMat, la - 0.212, lb, 0.64, -Math.PI / 2)
  return { group, glow, dispose: () => bin.dispose() }
}

export function Afuri({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const found = useMemo(() => findShop(map, tiles), [map, tiles])
  const plan = useMemo(() => (found ? shopPlan(map, found.tile, found.b, found.pin) : null), [map, found])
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
  }, [built, night])
  return built ? <primitive object={built.group} /> : null
}
