import * as THREE from 'three'
import type { Expression } from '../../game/people3d/expressions'

/** What the conversation tells the 3D scene, read every frame. */
export interface Cue {
  /** Where you're looking: out of the window / at the road, or at the person. */
  look: 'out' | 'them'
  /** The person's lips move. */
  talking: boolean
  expression: Expression
  /** Seconds since the scene began (set by the scene). */
  t: number
  /** Set when the last line is done: the scene plays its ending. */
  ending: boolean
  /** Free look: where the player has dragged the view (radians, added on
   *  top of where the story points the camera), the pointer's resting spot
   *  for a little hover parallax (-1..1), and when they last touched it. */
  drag: { yaw: number; pitch: number }
  hover: { x: number; y: number }
  touched: number
  /** The smoothed offset the camera actually uses (set by applyLook). */
  view: { yaw: number; pitch: number }
}

export const newCue = (): Cue => ({
  look: 'out',
  talking: false,
  expression: 'happy',
  t: 0,
  ending: false,
  drag: { yaw: 0, pitch: 0 },
  hover: { x: 0, y: 0 },
  touched: -99,
  view: { yaw: 0, pitch: 0 },
})

/** How far the player may turn their head, per scene. */
export interface LookLimits {
  yaw: number
  up: number
  down: number
}

export const LOOK: Record<'plane' | 'taxi', LookLimits> = {
  plane: { yaw: 1.35, up: 0.55, down: 0.6 },
  taxi: { yaw: 1.75, up: 0.45, down: 0.55 },
}

/** Drag the view by a pointer delta in pixels (on a `height`-tall screen). */
export function dragLook(c: Cue, dx: number, dy: number, height: number, lim: LookLimits) {
  const k = 2.2 / Math.max(height, 1)
  c.drag.yaw = Math.max(-lim.yaw, Math.min(lim.yaw, c.drag.yaw + dx * k))
  c.drag.pitch = Math.max(-lim.down, Math.min(lim.up, c.drag.pitch + dy * k))
  c.touched = c.t
}

const UP = new THREE.Vector3(0, 1, 0)

/** Turn the camera (already aimed by the story with lookAt) by the free
 *  look. Five seconds after the last drag the view drifts back to where
 *  the story wants it, so a line is never spoken to the back of your head. */
export function applyLook(camera: THREE.Camera, c: Cue, dt: number, lim: LookLimits) {
  if (c.t - c.touched > 5) {
    c.drag.yaw = damp(c.drag.yaw, 0, 0.8, dt)
    c.drag.pitch = damp(c.drag.pitch, 0, 0.8, dt)
  }
  const yaw = Math.max(-lim.yaw, Math.min(lim.yaw, c.drag.yaw - c.hover.x * 0.12))
  const pitch = Math.max(-lim.down, Math.min(lim.up, c.drag.pitch - c.hover.y * 0.07))
  c.view.yaw = damp(c.view.yaw, yaw, 6, dt)
  c.view.pitch = damp(c.view.pitch, pitch, 6, dt)
  camera.rotateOnWorldAxis(UP, c.view.yaw)
  camera.rotateX(c.view.pitch)
}

export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))

/** A frame's time step, capped so a hitch doesn't jump the scene. (Test
 *  scripts in slow software rendering can raise the cap with __bigStep.) */
export const stepOf = (dt: number) => Math.min(dt, import.meta.env.DEV && (window as unknown as { __bigStep?: boolean }).__bigStep ? 0.5 : 0.05)

/** Swing a look direction toward a target point, by direction rather than
 *  by point, so turning from the window to a person never swings the view
 *  down past your own lap. */
export function turnToward(dir: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, k: number) {
  const want = target.clone().sub(eye).normalize()
  dir.lerp(want, k).normalize()
  return dir
}
