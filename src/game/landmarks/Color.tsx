import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { InteriorPlace } from '../interior'
import { colorPlan } from '../interiors/color'
import { groundAt, tileGroundAt, type GameMap, type MapTile } from '../map'
import { TERRACE } from '../restored'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { Bin, canvas, seeThrough, texture } from './common'

// The Terrace, 5-10-25 Roppongi, as it stood in the mid-2010s, and the club
// on its ground floor, ColoR. TOKYO NIGHT CAFE (2012-2016). Its outline is
// put back into the map by restored.ts (the building is gone; it's a car
// park in today's map). Matched to the venue's own night photo of the
// front: a black ground floor with the big white ColoR. letters glowing on
// it and the café's window (zebra ceiling, antler chandeliers) to their
// left, a planter of shrubs under them, the door to their right; the
// floor above a band of gold-lit glass in a fine grid; on the corner end a
// third storey of the same glass, topped by a white lightbox naming the
// building and its upstairs tenants. The terrace out front sits under a
// black canopy, with marble-topped tables and rattan bistro chairs, and a
// white standing sign with Color's yellow crescent by the pavement. You can
// walk in (interiors/color.ts).

const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'
const ROUND = '"Varela Round", "Nunito", "Arial Rounded MT Bold", "M PLUS 1 Variable", sans-serif'
const OUT = 0.06
const G1 = 4.0 // ground floor height
const G2 = 7.4 // top of the gold band on the second floor
const H = 8 // the restored building's height (restored.ts)
const TOP = 11 // the corner block's roof
const SIGN = 1.5 // lightbox on top
/** Where the door is along the street edge (meters from the corner). */
const DOOR_S = 12

interface FrontPlan {
  door: InteriorPlace
  /** Building ends, along the front, from the door. */
  A0: number
  A1: number
  depth: number
}

/** The club's front door, from the restored building (restored.ts), once
 *  the tile under it has loaded. */
function frontPlan(map: GameMap, tiles: MapTile[]): FrontPlan | null {
  if (map.id !== 'roppongi') return null
  const { at, N, U, s0, s1, b0, b1 } = TERRACE
  const [x, y] = at(DOOR_S, b0)
  const tile = tiles.find((t) => x >= t.x0 && y >= t.y0 && x < t.x1 && y < t.y1)
  if (!tile || !tile.buildings.some((b) => b.lm)) return null
  const z = tileGroundAt(tile, x - N[0] * 1.2, y - N[1] * 1.2)
  const A0 = s0 - DOOR_S
  const A1 = s1 - DOOR_S
  const depth = b1 - b0
  return {
    door: { id: 'color', x, y, z, ux: U[0], uy: U[1], front: s1 - s0, room: { a0: A0 + 0.2, a1: A1 - 0.2, depth: depth - 0.2 } },
    A0,
    A1,
    depth,
  }
}

export function colorDoor(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null {
  return (map && frontPlan(map, tiles)?.door) ?? null
}

const PX = 48

/** A canvas for a stretch of wall (w m by h m) and its glow layer. */
function wallCanvas(wm: number, hm: number) {
  const w = Math.max(64, Math.round(wm * PX))
  const h = Math.round(hm * PX)
  const [cv, c] = canvas(w, h)
  const [gv, e] = canvas(w, h)
  e.fillStyle = '#000'
  e.fillRect(0, 0, w, h)
  return { w, h, cv, c, gv, e }
}

/** The gold glass: a fine grid of panes, each lit a slightly different
 *  amber, between black floor slabs. */
function paintGold(c: CanvasRenderingContext2D, e: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, seed: number) {
  let s = seed
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
  c.fillStyle = '#5a4520'
  c.fillRect(x0, y0, w, h)
  const pw = 0.45 * PX
  const ph = 0.3 * PX
  for (let y = y0; y < y0 + h; y += ph)
    for (let x = x0; x < x0 + w; x += pw) {
      const k = 0.65 + rnd() * 0.35
      c.fillStyle = `rgb(${Math.round(196 * k)},${Math.round(150 * k)},${Math.round(70 * k)})`
      c.fillRect(x + 1, y + 1, pw - 2, ph - 2)
      e.fillStyle = `rgba(255,${Math.round(190 + 40 * k)},${Math.round(110 * k)},${0.55 + 0.4 * k})`
      e.fillRect(x + 1, y + 1, pw - 2, ph - 2)
    }
  // Mullions every 1.8 m.
  c.fillStyle = '#15130f'
  e.fillStyle = '#000'
  for (let x = x0; x <= x0 + w; x += 1.8 * PX) {
    c.fillRect(x - 3, y0, 6, h)
    e.fillRect(x - 3, y0, 6, h)
  }
}

/** The front, ground floor and second floor, as one texture: the café
 *  window on the left (+a), the ColoR. letters on black, the door. */
function paintFront(A0: number, A1: number, win: { a0: number; a1: number }, door: { a0: number; a1: number }) {
  const width = A1 - A0
  const { w, h, cv, c, gv, e } = wallCanvas(width, H)
  // Canvas x runs from A1 (left, seen from the street) to A0.
  const X = (a: number) => (A1 - a) * PX
  const Y = (y: number) => h - y * PX
  // Black walls everywhere first.
  c.fillStyle = '#18171a'
  c.fillRect(0, 0, w, h)
  // Floor slabs: a thicker black band between the floors.
  paintGold(c, e, 0, Y(G2), w, (G2 - G1 - 0.6) * PX, 7)
  // The café window: warm light, the zebra ceiling, antler chandeliers,
  // white sofas, rattan chairs on the terrace in front.
  const wx = X(win.a1)
  const ww = X(win.a0) - wx
  const wy = Y(G1 - 0.35)
  const wh = Y(0.15) - wy
  const g = c.createLinearGradient(0, wy, 0, wy + wh)
  g.addColorStop(0, '#d9c7a8')
  g.addColorStop(1, '#8c7a62')
  c.fillStyle = g
  c.fillRect(wx, wy, ww, wh)
  e.fillStyle = 'rgba(255,225,180,0.75)'
  e.fillRect(wx, wy, ww, wh)
  // Zebra stripes along the top of the window.
  c.fillStyle = '#1a1a1a'
  for (let x = wx; x < wx + ww; x += 22) {
    c.beginPath()
    c.moveTo(x, wy)
    c.quadraticCurveTo(x + 14, wy + 18, x + 4, wy + 34)
    c.lineTo(x + 12, wy + 34)
    c.quadraticCurveTo(x + 22, wy + 16, x + 10, wy)
    c.fill()
  }
  for (let x = wx + 40; x < wx + ww - 20; x += 150) {
    c.fillStyle = '#c99a45'
    e.fillStyle = 'rgba(255,215,140,1)'
    for (const [dx, dy, r] of [
      [0, 52, 10],
      [-14, 46, 4],
      [14, 46, 4],
    ]) {
      c.beginPath()
      c.arc(x + dx, wy + dy, r, 0, 7)
      c.fill()
      e.beginPath()
      e.arc(x + dx, wy + dy, r + 3, 0, 7)
      e.fill()
    }
  }
  c.fillStyle = 'rgba(245,245,240,0.9)'
  for (let x = wx + 20; x < wx + ww - 60; x += 110) c.fillRect(x, wy + wh - 40, 70, 24)
  c.fillStyle = 'rgba(255,255,255,0.12)'
  for (let x = wx; x < wx + ww; x += 200) {
    c.beginPath()
    c.moveTo(x, wy + wh)
    c.lineTo(x + 90, wy)
    c.lineTo(x + 120, wy)
    c.lineTo(x + 30, wy + wh)
    c.fill()
  }
  c.fillStyle = '#0d0d0f'
  e.fillStyle = '#000'
  for (let a = win.a0; a <= win.a1 + 0.01; a += 2.2) {
    c.fillRect(X(a) - 3, wy, 6, wh)
    e.fillRect(X(a) - 3, wy, 6, wh)
  }
  // The letters: white, glowing, on the black between window and door.
  const la = (win.a0 + door.a1) / 2 + 0.3
  const lw = Math.min(win.a0 - door.a1 - 1.2, 7.5)
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  const size = Math.round(Math.min(1.5 * PX, (lw * PX) / 3.4))
  c.font = `500 ${size}px ${ROUND}`
  c.fillStyle = '#f4f4f6'
  c.fillText('ColoR.', X(la), Y(0.7))
  e.font = c.font
  e.textAlign = 'center'
  e.textBaseline = 'alphabetic'
  e.shadowColor = 'rgba(255,255,255,0.9)'
  e.shadowBlur = 18
  e.fillStyle = '#ffffff'
  e.fillText('ColoR.', X(la), Y(0.7))
  e.shadowBlur = 0
  // The door: dark glass with a small lit ENTRANCE plate over it.
  c.fillStyle = '#26262b'
  c.fillRect(X(door.a1), Y(2.4), (door.a1 - door.a0) * PX, 2.4 * PX)
  c.fillStyle = 'rgba(120,130,150,0.35)'
  c.fillRect(X(door.a1) + 4, Y(2.3), (door.a1 - door.a0) * PX - 8, 2.2 * PX)
  c.fillStyle = '#ddd'
  c.font = `700 ${Math.round(0.16 * PX)}px ${GOTHIC}`
  c.fillText('ENTRANCE', X(0), Y(2.6))
  e.fillStyle = '#fff'
  e.font = c.font
  e.fillText('ENTRANCE', X(0), Y(2.6))
  // A thin lit frame round the door.
  c.strokeStyle = '#9a9aa2'
  c.lineWidth = 4
  c.strokeRect(X(door.a1) - 2, Y(2.45), (door.a1 - door.a0) * PX + 4, 2.45 * PX)
  e.strokeStyle = 'rgba(255,255,255,0.7)'
  e.lineWidth = 4
  e.strokeRect(X(door.a1) - 2, Y(2.45), (door.a1 - door.a0) * PX + 4, 2.45 * PX)
  return { tc: texture(cv), tg: texture(gv) }
}

/** A side or upper wall: black with the gold band from y0 to y1. */
function paintBand(wm: number, hm: number, bands: [number, number][], seed: number) {
  const { w, h, cv, c, gv, e } = wallCanvas(wm, hm)
  c.fillStyle = '#18171a'
  c.fillRect(0, 0, w, h)
  for (const [y0, y1] of bands) paintGold(c, e, 0, h - y1 * PX, w, (y1 - y0) * PX, seed++)
  return { tc: texture(cv), tg: texture(gv) }
}

/** The white lightbox on the roof: the building's name and its tenants. */
function paintLightbox(wm: number) {
  const w = Math.round(wm * 64)
  const h = Math.round(SIGN * 64)
  const [cv, c] = canvas(w, h)
  const g = c.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(1, '#e6e6ea')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#3a3a40'
  c.textBaseline = 'middle'
  c.textAlign = 'left'
  c.font = `600 ${Math.round(h * 0.34)}px Georgia, "Times New Roman", serif`
  c.fillText('The Terrace', w * 0.04, h * 0.42)
  c.font = `600 ${Math.round(h * 0.16)}px ${GOTHIC}`
  c.fillText('ROPPONGI   1F ColoR.   2F CROSS', w * 0.04, h * 0.78)
  c.textAlign = 'right'
  c.font = `600 ${Math.round(h * 0.34)}px Georgia, "Times New Roman", serif`
  c.fillText('The Terrace', w * 0.96, h * 0.42)
  return texture(cv)
}

/** The standing sign: white, Color's yellow crescent, ColoR under it. */
function paintStand() {
  const [cv, c] = canvas(192, 192)
  c.fillStyle = '#f7f7f5'
  c.fillRect(0, 0, 192, 192)
  c.fillStyle = '#f2c230'
  c.beginPath()
  c.arc(96, 74, 40, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#f7f7f5'
  c.beginPath()
  c.arc(114, 62, 36, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#2a2a2e'
  c.textAlign = 'center'
  c.font = `500 40px ${ROUND}`
  c.fillText('ColoR', 96, 160)
  return texture(cv)
}

interface Built {
  group: THREE.Group
  glow: THREE.MeshLambertMaterial[]
  lit: THREE.MeshLambertMaterial[]
  dispose(): void
}

function build(p: FrontPlan, uniforms: ReturnType<typeof seeThroughUniforms>, base: number): Built {
  const bin = new Bin()
  const group = new THREE.Group()
  group.name = 'color'
  const { door, A0, A1, depth } = p
  const plan = colorPlan(door)
  const len = Math.hypot(door.ux, door.uy) || 1
  group.position.set(door.x, door.z, door.y)
  group.rotation.y = Math.atan2(-door.uy / len, door.ux / len)
  const glow: THREE.MeshLambertMaterial[] = []
  const lit: THREE.MeshLambertMaterial[] = []
  // Faces sit on the building's own base (it stands on its lowest ground).
  const dz = base - door.z
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, a: number, y: number, b: number, ry = 0) => {
    bin.add(geo)
    const mesh = new THREE.Mesh(geo, m)
    mesh.position.set(a, y, b)
    mesh.rotation.y = ry
    mesh.castShadow = true
    group.add(mesh)
    return mesh
  }
  const facade = (t: { tc: THREE.Texture; tg: THREE.Texture }) => {
    bin.add(t.tc)
    bin.add(t.tg)
    const m = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: t.tc, emissive: '#ffffff', emissiveMap: t.tg, emissiveIntensity: 0 }), uniforms, base))
    glow.push(m)
    return m
  }
  // The front, from the ground to the roof of the long block.
  const front = facade(paintFront(A0, A1, plan.window, plan.door))
  add(new THREE.PlaneGeometry(A1 - A0, H), front, (A0 + A1) / 2, dz + H / 2, -OUT, Math.PI)
  // The corner end (toward the junction): black, gold band.
  const side = facade(paintBand(depth, H, [[G1 + 0.6, G2]], 11))
  add(new THREE.PlaneGeometry(depth, H), side, A0 - OUT, dz + H / 2, depth / 2, -Math.PI / 2)
  // The third storey on the corner end, set over the long block.
  const cw = Math.min(17, A1 - A0)
  const cd = Math.min(13, depth)
  const dark = bin.add(seeThrough(new THREE.MeshLambertMaterial({ color: '#1a191c' }), uniforms, base))
  add(new THREE.BoxGeometry(cw, TOP - H, cd), dark, A0 + cw / 2, dz + H + (TOP - H) / 2, cd / 2)
  const upFront = facade(paintBand(cw, TOP - H, [[0.3, TOP - H - 0.3]], 21))
  add(new THREE.PlaneGeometry(cw, TOP - H), upFront, A0 + cw / 2, dz + H + (TOP - H) / 2, -OUT, Math.PI)
  const upSide = facade(paintBand(cd, TOP - H, [[0.3, TOP - H - 0.3]], 31))
  add(new THREE.PlaneGeometry(cd, TOP - H), upSide, A0 - OUT, dz + H + (TOP - H) / 2, cd / 2, -Math.PI / 2)
  // The lightbox on top, wrapping the corner.
  const boxTex = bin.add(paintLightbox(cw))
  const boxMat = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: boxTex, emissive: '#ffffff', emissiveMap: boxTex, emissiveIntensity: 0 }), uniforms, base))
  lit.push(boxMat)
  const white = bin.add(seeThrough(new THREE.MeshLambertMaterial({ color: '#efeff2', emissive: '#ffffff', emissiveIntensity: 0 }), uniforms, base))
  lit.push(white)
  // Box faces: +x, -x, +y, -y, +z, -z; the front faces -z (the street).
  add(new THREE.BoxGeometry(cw, SIGN, cd * 0.55), [white, white, white, white, white, boxMat] as unknown as THREE.Material, A0 + cw / 2, dz + TOP + SIGN / 2, cd * 0.275)
  // The canopy over the terrace, in front of the café window.
  const black = bin.add(seeThrough(new THREE.MeshLambertMaterial({ color: '#141416' }), uniforms, base))
  const ca0 = plan.window.a0 - 0.5
  const ca1 = A1
  add(new THREE.BoxGeometry(ca1 - ca0, 0.22, 3.3), black, (ca0 + ca1) / 2, G1 - 0.45, -1.65)
  // Downlights under the canopy.
  const bulb = bin.add(new THREE.MeshLambertMaterial({ color: '#fff4dd', emissive: '#ffd9a0', emissiveIntensity: 0 }))
  lit.push(bulb)
  for (let a = ca0 + 1; a < ca1 - 0.5; a += 2.2) add(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10), bulb, a, G1 - 0.57, -1.9)
  // Terrace tables: white marble tops on black stems, rattan chairs.
  const marble = bin.add(new THREE.MeshLambertMaterial({ color: '#f1efea' }))
  const stem = bin.add(new THREE.MeshLambertMaterial({ color: '#202022' }))
  const rattan = bin.add(new THREE.MeshLambertMaterial({ color: '#c9a46c' }))
  for (let a = plan.window.a0 + 0.8; a < A1 - 0.8; a += 2.4)
    for (const b of [-1.2, -2.6]) {
      add(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 18), marble, a, 0.74, b)
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6), stem, a, 0.36, b)
      for (const k of [-1, 1]) {
        add(new THREE.BoxGeometry(0.42, 0.06, 0.42), rattan, a + k * 0.6, 0.46, b)
        add(new THREE.BoxGeometry(0.06, 0.45, 0.42), rattan, a + k * 0.82, 0.7, b)
        for (const d of [-0.17, 0.17]) add(new THREE.BoxGeometry(0.03, 0.45, 0.03), rattan, a + k * 0.6 + d, 0.22, b + d)
      }
    }
  // The planter under the letters: a low black box of shrubs.
  const green = bin.add(new THREE.MeshLambertMaterial({ color: '#3d6b35' }))
  const pa0 = plan.door.a1 + 0.8
  const pa1 = plan.window.a0 - 0.4
  if (pa1 - pa0 > 1) {
    add(new THREE.BoxGeometry(pa1 - pa0, 0.45, 0.8), black, (pa0 + pa1) / 2, 0.22, -0.5)
    add(new THREE.BoxGeometry(pa1 - pa0 - 0.1, 0.35, 0.7), green, (pa0 + pa1) / 2, 0.6, -0.5)
  }
  // The standing sign by the pavement, past the café end.
  const standTex = bin.add(paintStand())
  const standMat = bin.add(new THREE.MeshLambertMaterial({ map: standTex, emissive: '#ffffff', emissiveMap: standTex, emissiveIntensity: 0 }))
  lit.push(standMat)
  add(new THREE.BoxGeometry(1.0, 1.0, 0.18), [white, white, white, white, standMat, standMat] as unknown as THREE.Material, A1 + 1.2, 0.75, -1.0)
  add(new THREE.BoxGeometry(0.9, 0.25, 0.3), black, A1 + 1.2, 0.12, -1.0)
  return { group, glow, lit, dispose: () => bin.dispose() }
}

export function Color({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const plan = useMemo(() => frontPlan(map, tiles), [map, tiles])
  const key = plan ? JSON.stringify(plan.door) : ''
  const uniforms = useMemo(() => seeThroughUniforms(), [])
  const built = useMemo(
    () => {
      if (!plan || typeof document === 'undefined') return null
      // The building stands on the lowest ground under its outline.
      const { at, s0, s1, b0, b1 } = TERRACE
      const base = Math.min(...[at(s0, b0), at(s1, b0), at(s1, b1), at(s0, b1)].map(([x, y]) => groundAt(map, x, y)))
      return build(plan, uniforms, base)
    },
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
    for (const m of built?.glow ?? []) m.emissiveIntensity = 0.15 + night * 0.85
    for (const m of built?.lit ?? []) m.emissiveIntensity = 0.1 + night * 0.9
  }, [built, night])
  return built ? <primitive object={built.group} /> : null
}
