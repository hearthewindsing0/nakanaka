import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { InteriorPlace } from '../interior'
import { groundAt, tileGroundAt, type GameMap, type MapTile } from '../map'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { Bin, canvas, seeThrough, texture } from './common'
import { PUB, depthBehind, frontAt, laneFront } from './Feria'

// Shamrock by Abbot's Choice, 7-13-6 Roppongi, the pub next door to Feria
// (landmarks/Feria.tsx finds the shared lane front). From the shop
// fitter's photos and TripAdvisor's: a red Victorian pub front, gold
// letters on the fascia (Shamrock, World Beer & Whiskies), PUBLIC HOUSE
// down the pilasters, big windows of small panes lit warm, red double
// doors with brass handles, gooseneck lamps over the fascia, barrels by
// the door for standing drinkers, an A-board.

const SERIF = '"Hiragino Mincho ProN", "Yu Mincho", Georgia, "Times New Roman", serif'
const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'
const OUT = 0.09
const FRONT_H = 3.0
const FASCIA = 0.62
const DOOR_W = 1.5

/** The pub's door, for walking in (see interior.ts). */
export function shamrockDoor(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null {
  if (!map) return null
  const f = laneFront(map, tiles)
  if (!f) return null
  const s = (PUB.from + PUB.to) / 2
  const [x, y] = frontAt(f, s)
  const depth = Math.min(11, depthBehind(f, PUB.from, PUB.to))
  const z = tileGroundAt(f.tile, ...frontAt(f, s, -1.2))
  const half = (PUB.to - PUB.from) / 2
  return { id: 'shamrock', x, y, z, ux: f.ux, uy: f.uy, front: PUB.to - PUB.from, room: { a0: -half + 0.1, a1: half - 0.1, depth } }
}

/** The shopfront: pilasters, windows of small panes, the doors. */
function paintFront(w: number) {
  const PX = 64
  const H = FRONT_H - FASCIA
  const [cv, c] = canvas(Math.round(w * PX), Math.round(H * PX))
  const [gl, e] = canvas(cv.width, cv.height)
  const X = (a: number) => a * PX
  const Y = (y: number) => (H - y) * PX
  e.fillStyle = '#000'
  e.fillRect(0, 0, cv.width, cv.height)
  c.fillStyle = '#9b1b1b'
  c.fillRect(0, 0, cv.width, cv.height)
  const mid = w / 2
  const pil = 0.34
  // Windows each side of the door, over a panelled stallriser.
  const wins: [number, number][] = [
    [pil, mid - DOOR_W / 2 - 0.18],
    [mid + DOOR_W / 2 + 0.18, w - pil],
  ]
  for (const [x0, x1] of wins) {
    c.fillStyle = '#7e1414'
    c.fillRect(X(x0), Y(0.75), X(x1 - x0), X(0.65))
    c.strokeStyle = '#c9a24a'
    c.lineWidth = 3
    c.strokeRect(X(x0) + 8, Y(0.7) + 6, X(x1 - x0) - 16, X(0.5))
    const g = c.createLinearGradient(0, Y(H - 0.1), 0, Y(0.8))
    g.addColorStop(0, '#5a3418')
    g.addColorStop(1, '#a8682e')
    c.fillStyle = g
    c.fillRect(X(x0), Y(H - 0.12), X(x1 - x0), X(H - 0.92))
    e.fillStyle = 'rgba(255,190,110,0.8)'
    e.fillRect(X(x0), Y(H - 0.12), X(x1 - x0), X(H - 0.92))
    // Drinkers' heads and pint glasses inside, in silhouette.
    for (let k = 0; k < 4; k++) {
      const hx = X(x0) + ((k + 0.5) / 4) * X(x1 - x0)
      c.fillStyle = 'rgba(40,20,10,0.7)'
      c.beginPath()
      c.arc(hx, Y(1.35), 11, 0, Math.PI * 2)
      c.fill()
      c.fillRect(hx - 15, Y(1.2), 30, 30)
    }
    // Small panes: a transom row of little squares, big panes below.
    c.fillStyle = '#5c0f0f'
    e.fillStyle = '#000'
    const bars = Math.max(2, Math.round((x1 - x0) / 0.7))
    for (let k = 1; k < bars; k++) {
      const x = X(x0 + ((x1 - x0) * k) / bars)
      c.fillRect(x - 3, Y(H - 0.12), 6, X(H - 0.92))
      e.fillRect(x - 3, Y(H - 0.12), 6, X(H - 0.92))
    }
    c.fillRect(X(x0), Y(2.0), X(x1 - x0), 6)
    e.fillRect(X(x0), Y(2.0), X(x1 - x0), 6)
    for (let k = 1; k < bars * 2; k++) {
      const x = X(x0 + ((x1 - x0) * k) / (bars * 2))
      c.fillRect(x - 2, Y(H - 0.12), 4, X(H - 0.12 - 2.0))
      e.fillRect(x - 2, Y(H - 0.12), 4, X(H - 0.12 - 2.0))
    }
    // Gold lettering on the glass.
    c.fillStyle = '#e8c560'
    c.textAlign = 'center'
    c.font = `italic 700 ${Math.round(0.17 * PX)}px ${SERIF}`
    c.fillText(x0 < mid ? 'Fine Ales' : 'Whiskies', X((x0 + x1) / 2), Y(1.62))
  }
  // The doors: red, half glazed, brass handles.
  const d0 = mid - DOOR_W / 2
  c.fillStyle = '#6e1010'
  c.fillRect(X(d0) - 8, Y(2.3) - 8, X(DOOR_W) + 16, X(2.3) + 8)
  for (const k of [0, 1]) {
    const x0 = d0 + (k * DOOR_W) / 2 + 0.05
    const ww = DOOR_W / 2 - 0.1
    c.fillStyle = '#a51e1e'
    c.fillRect(X(x0), Y(2.2), X(ww), X(2.2))
    c.fillStyle = '#c47a3a'
    c.fillRect(X(x0 + 0.08), Y(2.05), X(ww - 0.16), X(0.95))
    e.fillStyle = 'rgba(255,190,110,0.7)'
    e.fillRect(X(x0 + 0.08), Y(2.05), X(ww - 0.16), X(0.95))
    c.strokeStyle = '#c9a24a'
    c.lineWidth = 3
    c.strokeRect(X(x0 + 0.08), Y(0.85), X(ww - 0.16), X(0.6))
    c.fillStyle = '#e0b850'
    c.fillRect(X(k ? x0 + 0.06 : x0 + ww - 0.1), Y(1.25), 5, X(0.35))
  }
  // Pilasters with PUBLIC HOUSE down them, capitals in gold.
  for (const x of [0, w - pil]) {
    c.fillStyle = '#7e1414'
    c.fillRect(X(x), 0, X(pil), cv.height)
    c.fillStyle = '#c9a24a'
    c.fillRect(X(x), 0, X(pil), 10)
    c.save()
    c.translate(X(x + pil / 2), Y(H / 2 + 0.1))
    c.rotate(-Math.PI / 2)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `700 ${Math.round(0.15 * PX)}px ${SERIF}`
    c.fillStyle = '#e8c560'
    c.fillText('PUBLIC  HOUSE', 0, 0)
    c.restore()
  }
  return { tc: texture(cv), tg: texture(gl) }
}

/** The fascia: Shamrock in gold, World Beer & Whiskies. */
function paintFascia(w: number) {
  const PX = 96
  const [cv, c] = canvas(Math.round(w * PX), Math.round(FASCIA * PX))
  const H = cv.height
  c.fillStyle = '#8e1818'
  c.fillRect(0, 0, cv.width, H)
  c.strokeStyle = '#c9a24a'
  c.lineWidth = 5
  c.strokeRect(6, 6, cv.width - 12, H - 12)
  c.fillStyle = '#f0cf68'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.shadowColor = 'rgba(0,0,0,0.5)'
  c.shadowOffsetY = 2
  c.font = `italic 700 ${Math.round(H * 0.62)}px ${SERIF}`
  c.fillText('Shamrock', cv.width / 2, H * 0.5, cv.width * 0.42)
  c.font = `700 ${Math.round(H * 0.2)}px ${SERIF}`
  c.fillText('WORLD BEER', cv.width * 0.17, H * 0.5)
  c.fillText('& WHISKIES', cv.width * 0.83, H * 0.5)
  c.fillText('☘', cv.width * 0.3, H * 0.5)
  c.fillText('☘', cv.width * 0.7, H * 0.5)
  return texture(cv)
}

/** The A-board on the pavement. */
function paintBoard() {
  const [cv, c] = canvas(160, 256)
  c.fillStyle = '#4a2a14'
  c.fillRect(0, 0, 160, 256)
  c.fillStyle = '#1c2220'
  c.fillRect(10, 10, 140, 236)
  c.fillStyle = '#f2efe6'
  c.textAlign = 'center'
  c.font = `700 22px ${GOTHIC}`
  c.fillText('HAPPY', 80, 50)
  c.fillText('HOUR', 80, 76)
  c.fillStyle = '#f2c94c'
  c.font = `700 30px ${GOTHIC}`
  c.fillText('15-19', 80, 116)
  c.fillStyle = '#f2efe6'
  c.font = `500 16px ${GOTHIC}`
  c.fillText('Guinness', 80, 160)
  c.fillText('Fish & Chips', 80, 184)
  c.fillText('Live Sports', 80, 208)
  c.fillStyle = '#7ccf7c'
  c.fillText('☘', 80, 234)
  return texture(cv)
}

interface Built {
  group: THREE.Group
  glow: THREE.MeshLambertMaterial[]
  lamps: THREE.MeshLambertMaterial
  dispose(): void
}

function build(door: InteriorPlace, uniforms: ReturnType<typeof seeThroughUniforms>): Built {
  const bin = new Bin()
  const group = new THREE.Group()
  group.name = 'shamrock'
  const glow: THREE.MeshLambertMaterial[] = []
  const W = door.front ?? PUB.to - PUB.from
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
  const red = mat(new THREE.MeshLambertMaterial({ color: '#8e1818' }))
  const brass = mat(new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.35, metalness: 0.75 }))
  const black = mat(new THREE.MeshLambertMaterial({ color: '#151515' }))
  const front = paintFront(W)
  bin.add(front.tc)
  bin.add(front.tg)
  const frontMat = mat(new THREE.MeshLambertMaterial({ map: front.tc, emissive: '#ffffff', emissiveMap: front.tg, emissiveIntensity: 0 }))
  glow.push(frontMat)
  const H = FRONT_H - FASCIA
  put(new THREE.PlaneGeometry(W, H), frontMat, 0, -OUT, H / 2, Math.PI)
  // The fascia sticks out over the front, a cornice on top.
  const fascia = bin.add(paintFascia(W))
  const fasciaMat = mat(new THREE.MeshLambertMaterial({ map: fascia, emissive: '#ffffff', emissiveMap: fascia, emissiveIntensity: 0 }))
  glow.push(fasciaMat)
  put(new THREE.BoxGeometry(W + 0.1, FASCIA, 0.2), red, 0, -OUT - 0.1, H + FASCIA / 2)
  put(new THREE.PlaneGeometry(W, FASCIA), fasciaMat, 0, -OUT - 0.205, H + FASCIA / 2, Math.PI)
  put(new THREE.BoxGeometry(W + 0.3, 0.1, 0.36), red, 0, -OUT - 0.15, FRONT_H + 0.05)
  put(new THREE.BoxGeometry(W + 0.34, 0.04, 0.4), brass, 0, -OUT - 0.15, FRONT_H + 0.12)
  // Pilaster faces standing proud, with brackets under the fascia.
  for (const s of [-1, 1]) {
    put(new THREE.BoxGeometry(0.34, H, 0.1), red, s * (W / 2 - 0.17), -OUT - 0.05, H / 2)
    put(new THREE.BoxGeometry(0.3, 0.3, 0.22), brass, s * (W / 2 - 0.17), -OUT - 0.11, H - 0.15)
  }
  // Gooseneck lamps over the fascia.
  const lamps = bin.add(new THREE.MeshLambertMaterial({ color: '#fff2c8', emissive: '#ffe6a0', emissiveIntensity: 0 }))
  for (const a of [-W * 0.33, 0, W * 0.33]) {
    put(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6), black, a, -OUT - 0.35, FRONT_H + 0.35, 0).rotation.x = 0
    const arm = put(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6), black, a, -OUT - 0.55, FRONT_H + 0.55)
    arm.rotation.set(Math.PI / 2, ry, 0, 'YXZ')
    const shade = put(new THREE.ConeGeometry(0.14, 0.16, 12, 1, true), black, a, -OUT - 0.78, FRONT_H + 0.48)
    shade.material = black
    put(new THREE.SphereGeometry(0.06, 10, 8), lamps, a, -OUT - 0.78, FRONT_H + 0.42)
  }
  // Barrels by the door for standing drinkers, the A-board.
  const barrel = mat(new THREE.MeshLambertMaterial({ color: '#6a3e1e' }))
  for (const a of [-W / 2 + 0.7, W / 2 - 0.7]) {
    put(new THREE.CylinderGeometry(0.3, 0.33, 0.95, 14), barrel, a, -OUT - 0.55, 0.475)
    for (const y of [0.15, 0.8]) {
      const hoop = put(new THREE.TorusGeometry(0.32, 0.015, 4, 18), black, a, -OUT - 0.55, y)
      hoop.rotation.set(Math.PI / 2, 0, 0)
    }
  }
  const board = bin.add(paintBoard())
  const boardMat = mat(new THREE.MeshLambertMaterial({ map: board }))
  const ab = put(new THREE.BoxGeometry(0.5, 0.82, 0.03), boardMat, DOOR_W / 2 + 0.55, -OUT - 0.95, 0.42, Math.PI)
  ab.rotation.x = -0.12
  return { group, glow, lamps, dispose: () => bin.dispose() }
}

export function Shamrock({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const door = useMemo(() => shamrockDoor(map, tiles), [map, tiles])
  const key = door ? JSON.stringify(door) : ''
  const uniforms = useMemo(() => seeThroughUniforms(), [])
  const built = useMemo(
    () => (door && typeof document !== 'undefined' ? build(door, uniforms) : null),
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
    for (const m of built?.glow ?? []) m.emissiveIntensity = 0.15 + night * 0.75
    if (built) built.lamps.emissiveIntensity = night
  }, [built, night])
  return built ? <primitive object={built.group} /> : null
}
