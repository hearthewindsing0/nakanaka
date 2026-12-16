import { SoftBox } from '../SoftBox'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

// Small shared pieces for the rooms of walk-in places (Feria, Shamrock,
// R2): canvas textures, boxes and walls in a room's local (a, b) meters
// (x = a, z = b, y up), and the hanging info plaques.

export const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", sans-serif'
export const SERIF = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", Georgia, "Times New Roman", serif'

export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat = false) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d')!)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

export const noise = (i: number) => Math.abs(Math.sin(i * 91.7 + 13.1) * 43758.5) % 1

/** A box standing on y0, centered on (a, b). */
export function Bx({ a, b, ha, hb, h, y0 = 0, mat, cast = true }: { a: number; b: number; ha: number; hb: number; h: number; y0?: number; mat: THREE.Material | THREE.Material[]; cast?: boolean }) {
  return (
    <mesh position={[a, y0 + h / 2, b]} material={mat} castShadow={cast} receiveShadow>
      <SoftBox args={[ha * 2, h, hb * 2]} />
    </mesh>
  )
}

/** A wall from (a0, b0) to (a1, b1), `h` tall, from y0. */
export function Wall({ a0, b0, a1, b1, h, y0 = 0, mat, thick = 0.14 }: { a0: number; b0: number; a1: number; b1: number; h: number; y0?: number; mat: THREE.Material; thick?: number }) {
  const len = Math.hypot(a1 - a0, b1 - b0)
  if (len < 0.02) return null
  return (
    <mesh position={[(a0 + a1) / 2, y0 + h / 2, (b0 + b1) / 2]} rotation-y={-Math.atan2(b1 - b0, a1 - a0)} material={mat} receiveShadow>
      <boxGeometry args={[len + thick, h, thick]} />
    </mesh>
  )
}

/** A flat panel facing +b (rot 0), -b (π), +a (π/2) or -a (-π/2). */
export function Panel({ a, b, y, w, h, rot = 0, mat }: { a: number; b: number; y: number; w: number; h: number; rot?: number; mat: THREE.Material }) {
  return (
    <mesh position={[a, y, b]} rotation-y={rot} material={mat}>
      <planeGeometry args={[w, h]} />
    </mesh>
  )
}

/** A wall texture repeated to a wall's size. */
export function useRepeat(tex: THREE.Texture, w: number, h: number, tw: number, th: number) {
  const map = useMemo(() => {
    const m = tex.clone()
    m.repeat.set(w / tw, h / th)
    m.needsUpdate = true
    return m
  }, [tex, w, h, tw, th])
  useEffect(() => () => map.dispose(), [map])
  return map
}

/** The hanging info plaque: the sign's Japanese over its English. */
export function plaqueTex(t: string, en: string, edge: string, ink = '#ffffff', ground = '#15161a') {
  return canvasTexture(512, 160, (c) => {
    c.fillStyle = ground
    c.fillRect(0, 0, 512, 160)
    c.strokeStyle = edge
    c.lineWidth = 6
    c.strokeRect(8, 8, 496, 144)
    c.fillStyle = ink
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 ${t.length > 8 ? 36 : 54}px ${GOTHIC}`
    c.fillText(t, 256, 64, 470)
    c.globalAlpha = 0.8
    c.font = `700 26px ${GOTHIC}`
    c.fillText(en.toUpperCase(), 256, 124, 470)
  })
}

/** Dispose every material (and its map) in a record of materials. */
export function disposeAll(mats: Record<string, THREE.Material | THREE.Material[]>) {
  for (const m of Object.values(mats))
    for (const x of Array.isArray(m) ? m : [m]) {
      const mm = x as THREE.MeshBasicMaterial
      mm.map?.dispose()
      mm.dispose()
    }
}

/** A flight of stairs from (a0, b) at y0 to (a1, b) at y1, `w` wide
 *  along b: solid treads, and a rail on the open side. */
export function Flight({ a0, a1, b, w, y0, y1, mat, rail, open }: { a0: number; a1: number; b: number; w: number; y0: number; y1: number; mat: THREE.Material; rail: THREE.Material; open?: number }) {
  const n = Math.max(4, Math.round(Math.abs(y1 - y0) / 0.18))
  const run = (a1 - a0) / n
  const rise = (y1 - y0) / n
  return (
    <group>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} position={[a0 + run * (i + 0.5), y0 + rise * (i + 1) - 0.09, b]} material={mat} castShadow>
          <boxGeometry args={[Math.abs(run) + 0.01, 0.18, w]} />
        </mesh>
      ))}
      {open !== undefined && (
        <mesh position={[(a0 + a1) / 2, (y0 + y1) / 2 + 0.9, open]} rotation-z={Math.atan2(y1 - y0, a1 - a0)} material={rail}>
          <boxGeometry args={[Math.hypot(a1 - a0, y1 - y0), 0.05, 0.05]} />
        </mesh>
      )}
    </group>
  )
}
