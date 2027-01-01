import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { toMap } from '../interiors/antnbee'
import { chatView, sceneView } from '../input'
import { sceneOf, sceneReady, useScene } from './director'

// What every scene's set shares: the camera going from shot to shot, and
// lifting the black once the set is drawn. Local meters: [a, height, b].

export type V3 = [number, number, number]

export interface Shot {
  pos: V3
  look: V3
  /** Up and down, degrees; `wide` is the least it takes in side to side,
   *  for tall phone screens. */
  fov: number
  wide: number
  /** Where the camera has got to after `over` seconds. */
  to?: { pos: V3; look: V3; over: number }
  /** Which part of the set it's in; 'street' is out on the pavement. */
  at: string
  /** Keep their face clear of the chat boxes below. */
  face?: boolean
}

export const damp = THREE.MathUtils.damp
export const ease = (x: number) => {
  const k = Math.min(1, Math.max(0, x))
  return k * k * (3 - 2 * k)
}
export const toward = (from: V3, to: V3) => Math.atan2(to[0] - from[0], to[2] - from[2])

const NOBODY: ReadonlySet<string> = new Set()

/** Runs the camera. `floor`: the height heights count from in a part of the
 *  set, over Interior.z. `group`: who's in a street shot, so passers-by
 *  keep out of it. `built`: whether what's round a part is loaded. */
export function useCamera(it: Interior, shots: Record<string, Shot>, fallback: string, floor: (at: string) => number, group: (step: number) => V3[], built: (at: string) => boolean = () => true) {
  const camera = useThree((x) => x.camera) as THREE.PerspectiveCamera
  const v = useRef({ frames: 0, face: 0, on: '' })
  const id = useScene((s) => s.id)
  const shotOf = (i: number) => shots[sceneOf(id)?.steps[i]?.shot ?? fallback] ?? shots[fallback]

  useFrame((_, dt) => {
    const st = useScene.getState()
    const shot = shotOf(st.step)
    const t = (performance.now() - st.since) / 1000
    const k = shot.to ? (shot.to.over > 20 ? 1 - Math.exp((-3 * t) / shot.to.over) : ease(t / shot.to.over)) : 0
    const mix = (from: V3, to: V3 | undefined, i: number) => from[i] + ((to ?? from)[i] - from[i]) * k
    // A held camera, breathing a little.
    const sway = (f: number, p: number) => Math.sin(t * f + p) * 0.004
    const pos = [0, 1, 2].map((i) => mix(shot.pos, shot.to?.pos, i) + sway(0.5 + i * 0.13, i)) as V3
    const look = [0, 1, 2].map((i) => mix(shot.look, shot.to?.look, i)) as V3
    const tan = Math.tan
    const rad = Math.PI / 180
    const wide = (2 * Math.atan(tan((shot.wide * rad) / 2) / Math.max(0.3, camera.aspect))) / rad
    const fov = Math.min(78, Math.max(shot.fov, wide))
    // In a live part the chat boxes take the bottom of the screen: the face
    // goes to the middle of what's left above them.
    const top = shot.face && chatView.on ? Math.min(1, Math.max(0.35, chatView.uiTop)) : 1
    v.current.face = shot.face ? damp(v.current.face, 1 - top, 3, dt) : 0
    if (v.current.face > 0.001) {
      const d = Math.hypot(look[0] - pos[0], look[2] - pos[2])
      look[1] -= v.current.face * 0.85 * d * tan((fov * rad) / 2)
    }
    const up = it.z + floor(shot.at)
    const [x, y] = toMap(it.place, pos[0], pos[2])
    const [lx, ly] = toMap(it.place, look[0], look[2])
    Object.assign(sceneView, { x, y, z: up + pos[1], lookX: lx, lookY: ly, lookZ: up + look[1], fov })
    // Out on the street, passers-by keep out of the shot.
    sceneView.street =
      shot.at === 'street'
        ? {
            group: group(st.step).map((p) => {
              const [gx, gy] = toMap(it.place, p[0], p[2])
              return { x: gx, y: gy }
            }),
            ids: NOBODY,
            camera: { x, z: y },
          }
        : null
    // Drawn a few times with everyone in place: lift the black.
    const on = `${st.id}:${st.step}`
    if (v.current.on !== on) Object.assign(v.current, { on, frames: 0 })
    // (People in the room take half a second to get their full figures.)
    if (st.waiting && built(shot.at) && ++v.current.frames >= 12 && t > 1.2) sceneReady()
  })
  return shotOf
}
