import { SoftBox } from '../SoftBox'
// Drawing parts shared by the walk-in places in this folder: painted
// canvas textures, the room's walls and info plaques, and the front put on
// the real building (with the see-through hole the map's buildings have).
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { groundAt, type GameMap, type MapTile } from '../map'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { Bin, seeThrough } from '../landmarks/common'
import type { Front, Plan, Rect } from './kit'

export const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", sans-serif'
export const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif'

export const noise = (i: number) => Math.abs(Math.sin(i * 91.7 + 13.1) * 43758.5) % 1

export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, repeat = false) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** Staggered boards with a fine bevel and shallow lines of grain. */
export function planks(c: CanvasRenderingContext2D, w: number, h: number, base: [number, number, number], n = 8, vertical = false) {
  const step = (vertical ? w : h) / n
  for (let i = 0; i < n; i++) {
    const k = noise(i + base[0])
    c.fillStyle = `rgb(${base[0] + k * 24},${base[1] + k * 18},${base[2] + k * 12})`
    if (vertical) c.fillRect(i * step, 0, step, h)
    else c.fillRect(0, i * step, w, step)
    c.save()
    if (vertical) c.transform(0, 1, 1, 0, 0, 0)
    c.translate(0, i * step)
    const length = vertical ? h : w
    c.fillStyle = 'rgba(34,14,5,.34)'
    c.fillRect(0, 0, length, 1.5)
    c.fillRect(length * (0.1 + 0.8 * noise(i + 12)), 0, 1.5, step)
    c.fillStyle = 'rgba(255,225,168,.24)'
    c.fillRect(0, 1.5, length, 1)
    for (let j = 0; j < 6; j++) {
      const y = (0.15 + 0.7 * noise(i * 17 + j)) * step
      c.strokeStyle = j % 2 ? 'rgba(64,28,9,.09)' : 'rgba(255,216,149,.09)'
      c.beginPath()
      c.moveTo(0, y)
      c.bezierCurveTo(length * 0.3, y - step * 0.16, length * 0.7, y + step * 0.16, length, y)
      c.stroke()
    }
    c.restore()
  }
}

/** A sign plaque: big Japanese, small English. */
export function plaqueTex(t: string, en: string, bg = '#16191d', fg = '#ffffff', accent = '#9fdcff') {
  return paint(512, 160, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 512, 160)
    c.strokeStyle = accent
    c.lineWidth = 6
    c.strokeRect(8, 8, 496, 144)
    c.fillStyle = fg
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 ${t.length > 8 ? 36 : 54}px ${GOTHIC}`
    c.fillText(t, 256, 64, 464)
    c.fillStyle = accent
    c.font = `700 26px ${GOTHIC}`
    c.fillText(en.toUpperCase(), 256, 124, 464)
  })
}

/** Textures made once per room and disposed with it. */
export function useTextures<T extends Record<string, THREE.Texture | THREE.Texture[]>>(make: () => T, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t = useMemo(make, deps)
  useEffect(() => () => Object.values(t).forEach((x) => (Array.isArray(x) ? x : [x]).forEach((y) => y.dispose())), [t])
  return t
}

/** Materials made once per room and disposed with it. */
export function useMats<T extends Record<string, THREE.Material>>(make: () => T, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const m = useMemo(make, deps)
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), [m])
  return m
}

/** A repeated texture on one surface, sized to it. */
export function Tiled({ tex, w, h, per = 2, emissive }: { tex: THREE.Texture; w: number; h: number; per?: number; emissive?: number }) {
  const map = useMemo(() => {
    const m = tex.clone()
    m.repeat.set(w / per, h / per)
    m.needsUpdate = true
    return m
  }, [tex, w, h, per])
  useEffect(() => () => map.dispose(), [map])
  return emissive ? <meshLambertMaterial map={map} emissive="#ffffff" emissiveMap={map} emissiveIntensity={emissive} /> : <meshLambertMaterial map={map} />
}

/** A box sitting on the floor (or at y), centered at (a, b). */
export function Blk({ a, b, ha, hb, h, y = 0, mat, color, cast = true }: { a: number; b: number; ha: number; hb: number; h: number; y?: number; mat?: THREE.Material; color?: string; cast?: boolean }) {
  return (
    <mesh position={[a, y + h / 2, b]} material={mat} castShadow={cast} receiveShadow>
      <SoftBox args={[ha * 2, h, hb * 2]} />
      {!mat && <meshLambertMaterial color={color ?? '#888'} />}
    </mesh>
  )
}

/** A flat floor. */
export function Floor({ r, y = 0, tex, per = 2.4, color }: { r: Rect; y?: number; tex?: THREE.Texture; per?: number; color?: string }) {
  const w = r.a1 - r.a0
  const d = r.b1 - r.b0
  return (
    <mesh rotation-x={-Math.PI / 2} position={[(r.a0 + r.a1) / 2, y + 0.01, (r.b0 + r.b1) / 2]} receiveShadow>
      <planeGeometry args={[w, d]} />
      {tex ? <Tiled tex={tex} w={w} h={d} per={per} /> : <meshLambertMaterial color={color ?? '#777'} />}
    </mesh>
  )
}

/** One wall from (a0, b0) to (a1, b1), h high from y. */
export function Wall({ a0, b0, a1, b1, h, y = 0, tex, per = 2.2, color, glass, t = 0.2 }: { a0: number; b0: number; a1: number; b1: number; h: number; y?: number; tex?: THREE.Texture; per?: number; color?: string; glass?: boolean; t?: number }) {
  const len = Math.hypot(a1 - a0, b1 - b0) + (glass ? 0 : t)
  return (
    <mesh position={[(a0 + a1) / 2, y + h / 2, (b0 + b1) / 2]} rotation-y={-Math.atan2(b1 - b0, a1 - a0)} castShadow={!glass} receiveShadow={!glass}>
      <boxGeometry args={[len, h, glass ? 0.05 : t]} />
      {glass ? <meshLambertMaterial color="#a8c4cc" transparent opacity={0.2} depthWrite={false} side={THREE.DoubleSide} /> : tex ? <Tiled tex={tex} w={len} h={h} per={per} /> : <meshLambertMaterial color={color ?? '#ddd'} />}
    </mesh>
  )
}

/** Walls round a room, with a gap for the door in the front (b = r.b0). */
export function RoomWalls({ r, h, door, tex, front, per, y = 0, color }: { r: Rect; h: number; door: { a0: number; a1: number }; tex?: THREE.Texture; front?: 'glass' | 'wall'; per?: number; y?: number; color?: string }) {
  const glass = front === 'glass'
  return (
    <group>
      <Wall a0={r.a0} b0={r.b0} a1={door.a0} b1={r.b0} h={h} y={y} tex={glass ? undefined : tex} glass={glass} per={per} color={color} />
      <Wall a0={door.a1} b0={r.b0} a1={r.a1} b1={r.b0} h={h} y={y} tex={glass ? undefined : tex} glass={glass} per={per} color={color} />
      {!glass && <Wall a0={door.a0} b0={r.b0} a1={door.a1} b1={r.b0} h={h - 2.3} y={y + 2.3} tex={tex} per={per} color={color} />}
      <Wall a0={r.a0} b0={r.b1} a1={r.a1} b1={r.b1} h={h} y={y} tex={tex} per={per} color={color} />
      <Wall a0={r.a0} b0={r.b0} a1={r.a0} b1={r.b1} h={h} y={y} tex={tex} per={per} color={color} />
      <Wall a0={r.a1} b0={r.b0} a1={r.a1} b1={r.b1} h={h} y={y} tex={tex} per={per} color={color} />
    </group>
  )
}

/** The info plaques of a plan, hung over their spots (tilted down to the
 *  camera). */
export function Plaques({ plan, data, h, skip = [], colors }: { plan: Plan; data: Record<string, { t: string; en: string }>; h: number; skip?: string[]; colors?: [string, string, string] }) {
  const list = useMemo(() => plan.signs.filter((s) => s.b >= 0 && !skip.includes(s.key) && data[s.key]), [plan, data, skip])
  const tex = useMemo(() => list.map((s) => plaqueTex(data[s.key].t, data[s.key].en, ...(colors ?? []))), [list, data, colors])
  useEffect(() => () => tex.forEach((t) => t.dispose()), [tex])
  return (
    <group>
      {list.map((s, i) => (
        <mesh key={i} position={[s.a, (s.y ?? 0) + h + 0.25, s.b]} rotation={[1.05, Math.PI, 0]}>
          <planeGeometry args={[1.2, 0.375]} />
          <meshBasicMaterial map={tex[i]} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  )
}

/** Text on a flat board facing -b (toward the street) or +b. */
export function Board({ tex, a, b, y, w, h, face = 1, glow = 0, rot = 0 }: { tex: THREE.Texture; a: number; b: number; y: number; w: number; h: number; face?: number; glow?: number; rot?: number }) {
  return (
    <mesh position={[a, y, b]} rotation-y={(face > 0 ? Math.PI : 0) + rot}>
      <planeGeometry args={[w, h]} />
      {glow ? <meshLambertMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={glow} transparent side={THREE.DoubleSide} /> : <meshLambertMaterial map={tex} transparent side={THREE.DoubleSide} />}
    </mesh>
  )
}

/** What a front's draw function gets: a way to put meshes in the door's
 *  frame (a, b, y), the bin, and a list of materials that glow at night. */
export interface FrontKit {
  put(geo: THREE.BufferGeometry, m: THREE.Material, a: number, b: number, y: number, rot?: number): THREE.Mesh
  bin: Bin
  glow: THREE.MeshLambertMaterial[]
  /** Material with the see-through hole, for big surfaces on the building. */
  see<M extends THREE.Material>(m: M): M
  group: THREE.Group
}

/** A place's outside, built on its real building and lit up at night. */
export function useFront(map: GameMap, tiles: MapTile[], focus: React.RefObject<Focus>, night: number, find: (map: GameMap, tiles: MapTile[]) => Front | null, draw: (f: Front, k: FrontKit) => void) {
  const front = useMemo(() => find(map, tiles), [map, tiles, find])
  const key = front ? JSON.stringify(front.door) : ''
  const uniforms = useMemo(() => seeThroughUniforms(), [])
  const built = useMemo(() => {
    if (!front || typeof document === 'undefined') return null
    const bin = new Bin()
    const group = new THREE.Group()
    const glow: THREE.MeshLambertMaterial[] = []
    const { door } = front
    const len = Math.hypot(door.ux, door.uy) || 1
    const ux = door.ux / len
    const uy = door.uy / len
    const ry = Math.atan2(-uy, ux)
    const put = (geo: THREE.BufferGeometry, m: THREE.Material, a: number, b: number, y: number, rot = 0) => {
      bin.add(geo)
      const mesh = new THREE.Mesh(geo, m)
      mesh.position.set(door.x + a * ux - b * uy, door.z + y, door.y + a * uy + b * ux)
      mesh.rotation.y = ry + rot
      mesh.castShadow = true
      group.add(mesh)
      return mesh
    }
    draw(front, { put, bin, glow, group, see: (m) => seeThrough(m, uniforms, door.z) })
    return { group, glow, dispose: () => bin.dispose() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, uniforms])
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
  return built?.group ?? null
}

/** A paper lantern (chōchin): red or white, with characters down it. */
export function lanternTex(text: string, red = true) {
  return paint(128, 256, (c) => {
    const paper = c.createLinearGradient(0, 0, 128, 0)
    paper.addColorStop(0, red ? '#942021' : '#c7996d')
    paper.addColorStop(0.43, red ? '#ff6442' : '#fff6d2')
    paper.addColorStop(1, red ? '#a51d26' : '#c39469')
    c.fillStyle = paper
    c.fillRect(0, 0, 128, 256)
    c.fillStyle = 'rgba(0,0,0,0.18)'
    for (let y = 12; y < 256; y += 14) c.fillRect(0, y, 128, 2)
    c.fillStyle = '#1a1410'
    c.fillRect(0, 0, 128, 16)
    c.fillRect(0, 240, 128, 16)
    c.fillStyle = red ? '#fff7ea' : '#1a1410'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const chars = [...text]
    const size = Math.min(70, 200 / chars.length)
    c.font = `900 ${size}px ${MINCHO}`
    chars.forEach((ch, i) => c.fillText(ch, 64, 128 + (i - (chars.length - 1) / 2) * size * 1.05))
  })
}

/** A noren: cloth hung over a door in panels, with the name across it. */
export function norenTex(text: string, bg = '#1c2433', fg = '#f6f1e6', panels = 3) {
  return paint(384, 256, (c) => {
    c.clearRect(0, 0, 384, 256)
    const pw = 384 / panels
    for (let i = 0; i < panels; i++) {
      c.fillStyle = bg
      c.fillRect(i * pw + 2, 0, pw - 4, 256)
    }
    c.fillStyle = fg
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const chars = [...text]
    const size = Math.min(120, 340 / chars.length)
    c.font = `900 ${size}px ${MINCHO}`
    chars.forEach((ch, i) => c.fillText(ch, 192 + (i - (chars.length - 1) / 2) * size * 1.05, 120))
  })
}
