import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { InteriorPlace } from '../interior'
import { Pets } from '../interiors/Pets'
import { BAY_OUT, CASE_H, TIERS, wanPlan, type Case } from '../interiors/wan'
import { caseGeometry, petSpots } from '../interiors/wanGeometry'
import { groundAt, tileGroundAt, type GameMap, type MapTile } from '../map'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { Bin, buildingNear, canvas, findPoi, fitRoom, openWalls, ringOf, segDist, seeThrough, texture, type OpenWall } from './common'

// ペットスーパーWAN 六本木店 (Pet Super WAN Roppongi), R&B Building 1F,
// 4-12-7 Roppongi, on Gaien-Higashi-dori on the walk from the crossing to
// Tokyo Midtown. As it looked in the mid-2010s (Ekiten photo, February
// 2015; Yahoo! Maps; homemate): a big black-and-white photo sign of a
// beagle and two cats with PET SUPER WAN 六本木店 and the running-dog
// logo, wrapping round the corner; grey louvers under it; and the window
// all white-framed glass cases two high with the puppies in them, looking
// out at the street (Henry: "there was always little puppies in the glass
// walls"). The cases stand out a little from the wall here so the puppies
// can be seen from the pavement; the same animals are in them when you go
// in (interiors/wan.ts).

/** The shop's map point in Roppongi's map meters (scripts/geo.mjs
 *  latLonToFrame of 35.6642704, 139.7313904, OSM node 12215439045). */
const PIN: Record<string, [number, number]> = { roppongi: [1076.0, 813.8] }
const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'
const SANS = '"Helvetica Neue", Arial, sans-serif'
const SIGN_Y = 2.95
const SIGN_H = 1.5
const LOUVER_Y = 2.3
const OUT = 0.06

type Building = MapTile['buildings'][number]

interface ShopPlan {
  front: OpenWall
  /** The other open wall at the corner, if the building's on one. */
  corner: OpenWall | null
  door: InteriorPlace
}

function findShop(map: GameMap, tiles: MapTile[]) {
  const poi = findPoi(tiles, /^六本木WAN$|^ペットスーパー ?WAN/i)
  const pin: [number, number] | undefined = poi ? [poi.poi.x, poi.poi.y] : PIN[map.id]
  if (!pin) return null
  for (const tile of tiles) {
    if (pin[0] < tile.x0 - 20 || pin[1] < tile.y0 - 20 || pin[0] > tile.x1 + 20 || pin[1] > tile.y1 + 20) continue
    const b = buildingNear(tile, pin[0], pin[1], 6)
    if (b) return { tile, b, pin }
  }
  return null
}

const near = (p: [number, number], q: [number, number]) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.6

function shopPlan(map: GameMap, tile: MapTile, b: Building, pin: [number, number]): ShopPlan | null {
  const ring = ringOf(b.p)
  if (ring.length < 3) return null
  const walls = openWalls(map, tile, b, 3)
  if (!walls.length) return null
  const dist = (w: OpenWall) => segDist(pin[0], pin[1], w.l[0], w.l[1], w.r[0], w.r[1])
  const long = walls.filter((w) => w.len >= 6)
  // The window is the longest open wall near the pin (Gaien-Higashi-dori).
  const front = (long.length ? long : walls).reduce((a, w) => (dist(w) - w.len * 0.3 < dist(a) - a.len * 0.3 ? w : a))
  const corner = walls.find((w) => w !== front && (near(w.l, front.r) || near(w.r, front.l) || near(w.l, front.l) || near(w.r, front.r))) ?? null
  // The door: at the end of the window away from the corner, 1.1 m in.
  const atCornerRight = !!corner && (near(corner.l, front.r) || near(corner.r, front.r))
  const t = Math.min(0.5, 1.1 / front.len)
  const tt = atCornerRight ? t : 1 - t
  const at: [number, number] = [front.l[0] + (front.r[0] - front.l[0]) * tt, front.l[1] + (front.r[1] - front.l[1]) * tt]
  const room = fitRoom(ring, front, at, 12, 8)
  const z = tileGroundAt(tile, at[0] + front.n[0] * 1.2, at[1] + front.n[1] * 1.2)
  return { front, corner, door: { id: 'wan', x: at[0], y: at[1], z, ux: room.ux, uy: room.uy, front: front.len, room: { a0: room.a0, a1: room.a1, depth: room.depth } } }
}

/** The pet shop's front door, for walking in (see interior.ts). */
export function wanDoor(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null {
  if (!map) return null
  const f = findShop(map, tiles)
  return (f && shopPlan(map, f.tile, f.b, f.pin)?.door) ?? null
}

/** The running dog of WAN's logo: a little dog mid-leap, in one color. */
function drawDog(c: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  c.fillStyle = color
  c.beginPath()
  c.ellipse(0, 0, 30, 14, -0.2, 0, Math.PI * 2)
  c.fill()
  c.beginPath()
  c.arc(30, -14, 13, 0, Math.PI * 2)
  c.fill()
  c.beginPath()
  c.ellipse(26, -26, 5, 11, -0.6, 0, Math.PI * 2)
  c.fill()
  for (const [lx, ly, r] of [
    [18, 10, 0.9],
    [-20, 8, -0.9],
    [12, 12, 0.5],
    [-26, 4, -1.2],
  ])
    c.fillRect(lx - 3 + Math.sin(r) * 6, ly, 6, 18)
  c.beginPath()
  c.moveTo(-28, -4)
  c.quadraticCurveTo(-50, -26, -40, -36)
  c.lineWidth = 6
  c.strokeStyle = color
  c.stroke()
  c.restore()
}

/** A big grey photo face: a beagle (ears, white blaze, open mouth) or a
 *  tabby cat, painted soft like a black-and-white print. */
function drawFace(c: CanvasRenderingContext2D, x: number, y: number, r: number, kind: 'beagle' | 'cat') {
  c.save()
  c.translate(x, y)
  const shade = (k: number) => `rgb(${k},${k},${k})`
  const blur = (fn: () => void, col: string, b = 6) => {
    c.shadowColor = col
    c.shadowBlur = b
    c.fillStyle = col
    fn()
    c.shadowBlur = 0
  }
  if (kind === 'beagle') {
    // Long ears, darker.
    for (const s of [-1, 1])
      blur(() => {
        c.beginPath()
        c.ellipse(s * r * 0.82, r * 0.25, r * 0.32, r * 0.72, s * 0.15, 0, Math.PI * 2)
        c.fill()
      }, shade(70), 10)
    blur(() => {
      c.beginPath()
      c.ellipse(0, 0, r * 0.75, r * 0.82, 0, 0, Math.PI * 2)
      c.fill()
    }, shade(140), 10)
    // White blaze and muzzle.
    blur(() => {
      c.beginPath()
      c.moveTo(-r * 0.1, -r * 0.8)
      c.lineTo(r * 0.1, -r * 0.8)
      c.lineTo(r * 0.38, r * 0.5)
      c.lineTo(-r * 0.38, r * 0.5)
      c.fill()
      c.beginPath()
      c.ellipse(0, r * 0.48, r * 0.46, r * 0.34, 0, 0, Math.PI * 2)
      c.fill()
    }, shade(236), 8)
    // Open mouth, tongue.
    blur(() => {
      c.beginPath()
      c.ellipse(0, r * 0.7, r * 0.2, r * 0.16, 0, 0, Math.PI)
      c.fill()
    }, shade(60), 4)
    blur(() => {
      c.beginPath()
      c.ellipse(0, r * 0.82, r * 0.12, r * 0.14, 0, 0, Math.PI * 2)
      c.fill()
    }, shade(175), 4)
    blur(() => {
      c.beginPath()
      c.ellipse(0, r * 0.32, r * 0.14, r * 0.1, 0, 0, Math.PI * 2)
      c.fill()
    }, shade(25), 3)
  } else {
    for (const s of [-1, 1])
      blur(() => {
        c.beginPath()
        c.moveTo(s * r * 0.75, -r * 0.2)
        c.lineTo(s * r * 0.6, -r * 1.05)
        c.lineTo(s * r * 0.15, -r * 0.6)
        c.fill()
      }, shade(110), 6)
    blur(() => {
      c.beginPath()
      c.ellipse(0, 0, r * 0.82, r * 0.72, 0, 0, Math.PI * 2)
      c.fill()
    }, shade(165), 10)
    c.strokeStyle = shade(95)
    c.lineWidth = r * 0.05
    for (let k = -2; k <= 2; k++) {
      c.beginPath()
      c.moveTo(k * r * 0.12, -r * 0.7)
      c.lineTo(k * r * 0.08, -r * 0.35)
      c.stroke()
    }
    blur(() => {
      c.beginPath()
      c.ellipse(0, r * 0.3, r * 0.34, r * 0.24, 0, 0, Math.PI * 2)
      c.fill()
    }, shade(228), 8)
    blur(() => {
      c.beginPath()
      c.moveTo(-r * 0.07, r * 0.18)
      c.lineTo(r * 0.07, r * 0.18)
      c.lineTo(0, r * 0.27)
      c.fill()
    }, shade(70), 2)
  }
  // Eyes with a catch-light.
  for (const s of [-1, 1]) {
    blur(() => {
      c.beginPath()
      c.ellipse(s * r * 0.3, -r * 0.1, r * 0.11, kind === 'cat' ? r * 0.13 : r * 0.1, 0, 0, Math.PI * 2)
      c.fill()
    }, shade(kind === 'cat' ? 60 : 30), 3)
    c.fillStyle = '#fff'
    c.beginPath()
    c.arc(s * r * 0.3 + r * 0.03, -r * 0.14, r * 0.03, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}

/** The photo sign: grey animals on white, PET SUPER WAN 六本木店. */
function paintSign(width: number, main: boolean) {
  const PX = 80
  const w = Math.max(64, Math.round(width * PX))
  const h = Math.round(SIGN_H * PX)
  const [cv, c] = canvas(w, h)
  const g = c.createLinearGradient(0, 0, w, 0)
  g.addColorStop(0, '#e9e9e7')
  g.addColorStop(1, '#f6f6f4')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  if (main) {
    drawFace(c, h * 0.62, h * 0.52, h * 0.42, 'cat')
    drawFace(c, h * 1.55, h * 0.56, h * 0.48, 'beagle')
    if (w > h * 4.5) drawFace(c, w - h * 0.7, h * 0.52, h * 0.4, 'cat')
    const tx = h * 2.3
    drawDog(c, tx + h * 0.2, h * 0.62, h / 120, '#4a4f55')
    c.fillStyle = '#2b2e33'
    c.textBaseline = 'middle'
    c.font = `600 ${Math.round(h * 0.26)}px ${SANS}`
    c.fillText('PET SUPER WAN', tx + h * 0.55, h * 0.6)
    c.font = `700 ${Math.round(h * 0.17)}px ${GOTHIC}`
    c.fillText('六本木店', Math.min(w - h * 1.6, tx + h * 0.55 + h * 2.25), h * 0.62)
  } else {
    // The corner: a cat looking round it, and the logo.
    drawFace(c, w / 2, h * 0.52, h * 0.42, 'cat')
    if (w > h * 2) drawDog(c, w / 2 + h * 0.9, h * 0.7, h / 160, '#4a4f55')
  }
  return texture(cv)
}

/** Grey louvers under the sign. */
function paintLouvers() {
  const [cv, c] = canvas(64, 128)
  for (let i = 0; i < 16; i++) {
    c.fillStyle = '#8b8f93'
    c.fillRect(0, i * 8, 64, 5)
    c.fillStyle = '#51565b'
    c.fillRect(0, i * 8 + 5, 64, 3)
  }
  return texture(cv, true)
}

/** Behind the window, above the cases: the bright shop, ceiling lights. */
function paintInside(width: number) {
  const PX = 40
  const w = Math.max(32, Math.round(width * PX))
  const h = Math.round(LOUVER_Y * PX)
  const [cv, c] = canvas(w, h)
  c.fillStyle = '#efeee9'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#e1dfd8'
  c.fillRect(0, 0, w, h * 0.12)
  for (let x = 20; x < w; x += 70) {
    c.fillStyle = '#ffffff'
    c.beginPath()
    c.ellipse(x, h * 0.06, 12, 4, 0, 0, Math.PI * 2)
    c.fill()
  }
  return texture(cv)
}

/** The glass door: white frame, OPEN, the dog logo. */
function paintDoor() {
  const [cv, c] = canvas(128, 256)
  c.fillStyle = '#f2f2f0'
  c.fillRect(0, 0, 128, 256)
  c.fillStyle = 'rgba(205,222,228,0.95)'
  c.fillRect(9, 9, 110, 238)
  c.fillStyle = 'rgba(255,255,255,0.5)'
  c.fillRect(9, 9, 110, 90)
  drawDog(c, 60, 70, 0.55, '#6a6f75')
  c.fillStyle = '#9aa1a6'
  c.fillRect(100, 110, 6, 70)
  c.fillStyle = '#e5892b'
  c.fillRect(24, 150, 70, 22)
  c.fillStyle = '#fff'
  c.font = `800 15px ${SANS}`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('OPEN', 59, 161)
  c.fillStyle = '#333'
  c.font = `700 11px ${GOTHIC}`
  c.fillText('12:00〜20:00', 59, 190)
  return texture(cv)
}

/** The A-board on the pavement. */
function paintBoard() {
  const [cv, c] = canvas(128, 192)
  c.fillStyle = '#fbfaf5'
  c.fillRect(0, 0, 128, 192)
  c.fillStyle = '#e5892b'
  c.fillRect(0, 0, 128, 34)
  c.fillStyle = '#fff'
  c.font = `800 18px ${GOTHIC}`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('ワンちゃん', 64, 18)
  c.fillStyle = '#3a2a1e'
  c.font = `800 20px ${GOTHIC}`
  c.fillText('子犬・子猫', 64, 60)
  c.font = `700 15px ${GOTHIC}`
  c.fillText('たくさん', 64, 88)
  c.fillText('います！', 64, 108)
  c.font = `700 12px ${GOTHIC}`
  c.fillStyle = '#2e8b57'
  c.fillText('抱っこできます', 64, 140)
  drawDog(c, 64, 172, 0.4, '#e5892b')
  return texture(cv)
}

interface Built {
  group: THREE.Group
  glow: THREE.MeshLambertMaterial[]
  dispose(): void
}

function build(p: ShopPlan, uniforms: ReturnType<typeof seeThroughUniforms>, cases: Case[]): Built {
  const bin = new Bin()
  const group = new THREE.Group()
  group.name = 'wan'
  const glow: THREE.MeshLambertMaterial[] = []
  const { door, front, corner } = p
  const plan = wanPlan(door)
  const len = Math.hypot(door.ux, door.uy) || 1
  const ux = door.ux / len
  const uy = door.uy / len
  const toMap = (a: number, b: number): [number, number] => [door.x + a * ux - b * uy, door.y + a * uy + b * ux]
  const along = (q: [number, number]) => (q[0] - door.x) * ux + (q[1] - door.y) * uy
  const ends = [along(front.l), along(front.r)].sort((x, y) => x - y)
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
  const lit = (map: THREE.Texture, k = 0) => {
    const m = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: k, side: THREE.DoubleSide }), uniforms, door.z))
    glow.push(m)
    return m
  }
  const W = ends[1] - ends[0]
  const mid = (ends[0] + ends[1]) / 2
  // The photo sign along the whole front, a little proud of the wall.
  const sign = bin.add(paintSign(W + 0.3, true))
  put(new THREE.PlaneGeometry(W + 0.3, SIGN_H), lit(sign), mid, -OUT * 2, SIGN_Y + SIGN_H / 2, Math.PI)
  // Louvers under it, over the window.
  const lv = bin.add(paintLouvers())
  lv.repeat.set(W / 0.6, 1)
  put(new THREE.PlaneGeometry(W, SIGN_Y - LOUVER_Y), bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: lv, side: THREE.DoubleSide }), uniforms, door.z)), mid, -OUT * 1.5, (SIGN_Y + LOUVER_Y) / 2, Math.PI)
  // The bright shop behind the glass, on the wall.
  const inside = bin.add(paintInside(W))
  put(new THREE.PlaneGeometry(W, LOUVER_Y), lit(inside, 0.35), mid, -OUT, LOUVER_Y / 2, Math.PI)
  // The cases standing out from the wall, with their animals (drawn by
  // the component), white base below, glass over the front.
  const g = caseGeometry(cases, [], false)
  bin.add(g.solid)
  const vc = bin.add(seeThrough(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.12 }), uniforms, door.z))
  glow.push(vc)
  const solid = new THREE.Mesh(g.solid, vc)
  const [ox, oz] = toMap(0, 0)
  solid.position.set(ox, door.z, oz)
  solid.rotation.y = ry
  group.add(solid)
  const w0 = Math.min(...cases.map((c) => c.a - c.ha)) - 0.04
  const w1 = Math.max(...cases.map((c) => c.a + c.ha)) + 0.04
  if (cases.length) {
    const white = bin.add(seeThrough(new THREE.MeshLambertMaterial({ color: '#f4f3ef' }), uniforms, door.z))
    put(new THREE.BoxGeometry(w1 - w0, 0.4, BAY_OUT), white, (w0 + w1) / 2, -BAY_OUT / 2 - OUT, 0.2)
    put(new THREE.BoxGeometry(w1 - w0, 0.06, BAY_OUT + 0.02), white, (w0 + w1) / 2, -BAY_OUT / 2 - OUT, TIERS[1] + CASE_H + 0.06)
    const glass = bin.add(new THREE.MeshLambertMaterial({ color: '#cfe3ea', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }))
    const gm = put(new THREE.PlaneGeometry(w1 - w0, LOUVER_Y - 0.05), glass, (w0 + w1) / 2, -BAY_OUT - OUT - 0.01, (LOUVER_Y - 0.05) / 2, Math.PI)
    gm.castShadow = false
    gm.renderOrder = 2
    const steel = bin.add(new THREE.MeshLambertMaterial({ color: '#d9dcdc' }))
    for (let a = w0; a <= w1 + 0.01; a += (w1 - w0) / Math.max(1, Math.round((w1 - w0) / 1.8))) put(new THREE.BoxGeometry(0.05, LOUVER_Y, 0.05), steel, a, -BAY_OUT - OUT - 0.01, LOUVER_Y / 2)
  }
  // The door.
  const dt = bin.add(paintDoor())
  const dm = lit(dt, 0.15)
  put(new THREE.PlaneGeometry(plan.door.a1 - plan.door.a0, 2.2), dm, 0, -OUT * 2, 1.1, Math.PI)
  // The A-board out front, by the door.
  const bt = bin.add(paintBoard())
  const bm = bin.add(new THREE.MeshLambertMaterial({ map: bt }))
  const board = put(new THREE.BoxGeometry(0.5, 0.75, 0.04), bm, plan.side * -0.9, -1.0, 0.4, Math.PI)
  board.rotation.x = 0.12
  // Round the corner: the sign wraps on.
  if (corner) {
    const cl = corner.len
    const [cx, cz] = [(corner.l[0] + corner.r[0]) / 2 + corner.n[0] * OUT * 2, (corner.l[1] + corner.r[1]) / 2 + corner.n[1] * OUT * 2]
    const ct = bin.add(paintSign(cl, false))
    const m = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(cl, SIGN_H)), lit(ct))
    m.position.set(cx, door.z + SIGN_Y + SIGN_H / 2, cz)
    m.rotation.y = Math.atan2(corner.n[0], corner.n[1])
    group.add(m)
  }
  return { group, glow, dispose: () => bin.dispose() }
}

export function Wan({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const found = useMemo(() => findShop(map, tiles), [map, tiles])
  const plan = useMemo(() => (found ? shopPlan(map, found.tile, found.b, found.pin) : null), [map, found])
  const key = plan ? JSON.stringify(plan.door) : ''
  // The window cases, seen from the street: same as inside, but out in
  // front of the wall.
  const view = useMemo(() => {
    if (!plan) return null
    const wp = wanPlan(plan.door)
    const idx = wp.cases.map((c, i) => [c, i] as const).filter(([c]) => c.run === 'window')
    const cases = idx.map(([c]) => ({ ...c, b: -BAY_OUT / 2 - OUT - 0.01, hb: BAY_OUT / 2 - 0.02 }))
    const remap = new Map(idx.map(([, i], k) => [i, k]))
    const pets = wp.pets.filter((p) => remap.has(p.c)).map((p) => ({ ...p, c: remap.get(p.c)!, b: cases[remap.get(p.c)!].b }))
    return { cases, spots: petSpots(cases, pets).map((s) => ({ ...s, z: s.z - 0.05, front: 0.06 })) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const uniforms = useMemo(() => seeThroughUniforms(), [])
  const built = useMemo(
    () => (plan && view && typeof document !== 'undefined' ? build(plan, uniforms, view.cases) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, uniforms, view],
  )
  useEffect(() => () => built?.dispose(), [built])
  const camera = useThree((s) => s.camera)
  useFrame(() => {
    const { x, y } = focus.current
    uniforms.uPlayer.value.set(x, groundAt(map, x, y) + 1.0, y)
    uniforms.uCam.value.copy(camera.position)
  })
  useEffect(() => {
    for (const m of built?.glow ?? []) m.emissiveIntensity = 0.15 + night * 0.6
  }, [built, night])
  const door = plan?.door
  const player = useMemo(() => {
    if (!door) return () => null
    const len = Math.hypot(door.ux, door.uy) || 1
    const ux = door.ux / len
    const uy = door.uy / len
    return (): [number, number] | null => {
      const f = focus.current
      const dx = f.x - door.x
      const dy = f.y - door.y
      return [dx * ux + dy * uy, -dx * uy + dy * ux]
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, focus])
  const asleep = useMemo(() => () => night > 0.85, [night])
  if (!built || !door || !view) return null
  const len = Math.hypot(door.ux, door.uy) || 1
  return (
    <>
      <primitive object={built.group} />
      <group position={[door.x, door.z, door.y]} rotation-y={Math.atan2(-door.uy / len, door.ux / len)}>
        <Pets pets={view.spots} player={player} asleep={asleep} glow={Math.round(night * 10) / 10} />
      </group>
    </>
  )
}
