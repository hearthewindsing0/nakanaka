import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { InteriorPlace } from '../interior'
import { r2Plan } from '../interiors/r2'
import { groundAt, tileGroundAt, type GameMap, type MapTile } from '../map'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { Bin, buildingNear, canvas, inside, openWalls, ringOf, segDist, seeThrough, texture } from './common'

// R2 Supperclub, on the corner of Round Cross Roppongi (7-14-23), across
// the lane from Feria and Shamrock. From photos of the mid-2010s: glass
// all along the ground floor on both streets in thin black frames, the
// dim room glowing amber behind, a black band over the glass with R2 in
// gold letters at the corner. You can walk in (interiors/r2.ts).

/** OSM's point for R2 SUPPER CLUB (the northwest corner of the block). */
const PIN: Record<string, [number, number]> = { roppongi: [991.6, 835.4] }
const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'
const OUT = 0.08
const GLASS_H = 3.3
const BAND = 0.7
/** The room along the street from the corner, the door's distance from
 *  the corner, and how deep at most. */
const LONG = 15
const DOOR_AT = 7
const DEEP = 12

export function r2Door(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null {
  if (!map) return null
  const place = map.places?.find((p) => p.id === 'r2')
  const pin: [number, number] | undefined = place ? [place.x, place.y] : PIN[map.id]
  if (!pin) return null
  for (const tile of tiles) {
    if (pin[0] < tile.x0 || pin[1] < tile.y0 || pin[0] >= tile.x1 || pin[1] >= tile.y1) continue
    const b = buildingNear(tile, pin[0], pin[1], 8)
    if (!b) continue
    const ring = ringOf(b.p)
    const walls = openWalls(map, tile, b, 3).filter((w) => w.len >= LONG + 0.5)
    if (!walls.length) continue
    const dist = (w: (typeof walls)[number]) => segDist(pin[0], pin[1], w.l[0], w.l[1], w.r[0], w.r[1])
    const wall = walls.reduce((p, w) => (dist(w) < dist(p) ? w : p))
    const ux = -wall.n[1]
    const uy = wall.n[0]
    const near = (q: [number, number]) => Math.hypot(q[0] - pin[0], q[1] - pin[1])
    const corner = near(wall.l) < near(wall.r) ? wall.l : wall.r
    // Which way from the corner along the wall: +u or -u.
    const other = corner === wall.l ? wall.r : wall.l
    const dir = Math.sign((other[0] - corner[0]) * ux + (other[1] - corner[1]) * uy) || 1
    const at = (a: number, bb: number): [number, number] => [corner[0] + a * dir * ux - bb * uy, corner[1] + a * dir * uy + bb * ux]
    let depth = 4
    for (let d = 4.5; d <= DEEP; d += 0.5) {
      let ok = true
      for (let a = 0.4; a <= LONG; a += 0.7) if (!inside(ring, ...at(a, d + 0.3))) ok = false
      if (!ok) break
      depth = d
    }
    const [x, y] = at(DOOR_AT, 0)
    const z = tileGroundAt(tile, ...at(DOOR_AT, -1.2))
    // From the door, the corner is at a = -dir * DOOR_AT.
    const near0 = 0.3 - DOOR_AT
    const far = LONG - DOOR_AT
    const room = dir > 0 ? { a0: near0, a1: far, depth } : { a0: -far, a1: -near0, depth }
    return { id: 'r2', x, y, z, ux, uy, front: LONG, room, spots: { corner: [corner[0], corner[1]] } }
  }
  return null
}

/** The glass, the dim room behind it: amber lamps, the bar's glow. */
function paintGlass(w: number, seed: number) {
  const PX = 48
  const [cv, c] = canvas(Math.round(w * PX), Math.round(GLASS_H * PX))
  const [gl, e] = canvas(cv.width, cv.height)
  const H = cv.height
  const g = c.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#1a120c')
  g.addColorStop(0.6, '#3a2616')
  g.addColorStop(1, '#5a3a20')
  c.fillStyle = g
  c.fillRect(0, 0, cv.width, H)
  // (Emissive maps use the color, not the alpha: start from black.)
  e.fillStyle = '#000'
  e.fillRect(0, 0, cv.width, H)
  e.fillStyle = 'rgba(255,160,80,0.5)'
  e.fillRect(0, 0, cv.width, H)
  let s = seed
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let x = 20; x < cv.width; x += 40 + r() * 30) {
    const y = H * (0.12 + r() * 0.06)
    c.fillStyle = '#ffd690'
    e.fillStyle = '#ffe2b0'
    for (const ctx of [c, e]) {
      ctx.beginPath()
      ctx.arc(x, y, 3, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  // Table candles and people in silhouette.
  for (let x = 30; x < cv.width; x += 60 + r() * 50) {
    c.fillStyle = 'rgba(20,12,8,0.8)'
    c.beginPath()
    c.arc(x, H * 0.55, 9, 0, Math.PI * 2)
    c.fill()
    c.fillRect(x - 12, H * 0.58, 24, H * 0.2)
    e.fillStyle = '#ffb060'
    e.fillRect(x + 16, H * 0.72, 3, 4)
  }
  // Thin black frames.
  c.fillStyle = '#111'
  e.fillStyle = '#000'
  for (let x = 0; x <= cv.width; x += 2.2 * PX) {
    c.fillRect(x - 2, 0, 4, H)
    e.fillRect(x - 2, 0, 4, H)
  }
  c.fillRect(0, H - 6, cv.width, 6)
  return { tc: texture(cv), tg: texture(gl) }
}

function paintBand(w: number, at: number[]) {
  const PX = 96
  const [cv, c] = canvas(Math.round(w * PX), Math.round(BAND * PX))
  c.fillStyle = '#121212'
  c.fillRect(0, 0, cv.width, cv.height)
  c.fillStyle = '#d9b45a'
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  for (const a of at) {
    c.font = `800 ${Math.round(BAND * PX * 0.72)}px ${GOTHIC}`
    c.fillText('R2', a * PX, cv.height * 0.45)
    c.font = `600 ${Math.round(BAND * PX * 0.16)}px ${GOTHIC}`
    c.fillText('S U P P E R C L U B', a * PX, cv.height * 0.88)
  }
  return texture(cv)
}

interface Built {
  group: THREE.Group
  glow: THREE.MeshLambertMaterial[]
  dispose(): void
}

function build(door: InteriorPlace, uniforms: ReturnType<typeof seeThroughUniforms>): Built {
  const bin = new Bin()
  const group = new THREE.Group()
  group.name = 'r2'
  const glow: THREE.MeshLambertMaterial[] = []
  const plan = r2Plan(door)
  const { a0, a1, b1: D } = plan.room
  const A0 = a0 - 0.3 * (plan.side < 0 ? 1 : 0)
  const A1 = a1 + 0.3 * (plan.side > 0 ? 1 : 0)
  const W = A1 - A0
  const win = plan.side < 0 ? A0 : A1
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
    group.add(mesh)
    return mesh
  }
  const black = mat(new THREE.MeshLambertMaterial({ color: '#121212' }))
  // The front along the street.
  const front = paintGlass(W, 11)
  bin.add(front.tc)
  bin.add(front.tg)
  const frontMat = mat(new THREE.MeshLambertMaterial({ map: front.tc, emissive: '#ffffff', emissiveMap: front.tg, emissiveIntensity: 0 }))
  glow.push(frontMat)
  put(new THREE.PlaneGeometry(W, GLASS_H), frontMat, (A0 + A1) / 2, -OUT, GLASS_H / 2, Math.PI)
  // The side round the corner (outward is toward the corner's end).
  const sideMat0 = paintGlass(D, 23)
  bin.add(sideMat0.tc)
  bin.add(sideMat0.tg)
  const sideMat = mat(new THREE.MeshLambertMaterial({ map: sideMat0.tc, emissive: '#ffffff', emissiveMap: sideMat0.tg, emissiveIntensity: 0 }))
  glow.push(sideMat)
  put(new THREE.PlaneGeometry(D, GLASS_H), sideMat, win + plan.side * OUT, D / 2, GLASS_H / 2, (plan.side * Math.PI) / 2)
  // The black band over the glass on both faces, R2 in gold near the
  // corner and over the door, and the door's frame. (A texture on a face
  // runs from the face's right end as seen from inside: t = A1 - a on the
  // front; on the side, from the street end when the corner is at a0.)
  const cornerOff = 1.4
  const bandF = bin.add(paintBand(W, [plan.side < 0 ? W - cornerOff : cornerOff, A1]))
  const bandFM = mat(new THREE.MeshLambertMaterial({ map: bandF, emissive: '#ffffff', emissiveMap: bandF, emissiveIntensity: 0 }))
  glow.push(bandFM)
  put(new THREE.BoxGeometry(W + 0.2, BAND, 0.18), black, (A0 + A1) / 2, -OUT - 0.05, GLASS_H + BAND / 2)
  put(new THREE.PlaneGeometry(W, BAND), bandFM, (A0 + A1) / 2, -OUT - 0.145, GLASS_H + BAND / 2, Math.PI)
  const bandS = bin.add(paintBand(D, [plan.side < 0 ? cornerOff : D - cornerOff]))
  const bandSM = mat(new THREE.MeshLambertMaterial({ map: bandS, emissive: '#ffffff', emissiveMap: bandS, emissiveIntensity: 0 }))
  glow.push(bandSM)
  put(new THREE.BoxGeometry(D + 0.2, BAND, 0.18), black, win + plan.side * (OUT + 0.05), D / 2, GLASS_H + BAND / 2, Math.PI / 2)
  put(new THREE.PlaneGeometry(D, BAND), bandSM, win + plan.side * (OUT + 0.145), D / 2, GLASS_H + BAND / 2, (plan.side * Math.PI) / 2)
  // The door: a black frame, the glass leaf, a brass bar.
  for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.08, 2.4, 0.1), black, s * 0.8, -OUT - 0.04, 1.2)
  put(new THREE.BoxGeometry(1.68, 0.1, 0.1), black, 0, -OUT - 0.04, 2.4)
  put(new THREE.BoxGeometry(0.04, 0.9, 0.04), mat(new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.8, roughness: 0.3 })), 0.6, -OUT - 0.12, 1.1)
  return { group, glow, dispose: () => bin.dispose() }
}

export function R2({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const door = useMemo(() => r2Door(map, tiles), [map, tiles])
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
    for (const m of built?.glow ?? []) m.emissiveIntensity = 0.1 + night * 0.7
  }, [built, night])
  return built ? <primitive object={built.group} /> : null
}
