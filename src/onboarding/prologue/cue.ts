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
}

export const newCue = (): Cue => ({ look: 'out', talking: false, expression: 'happy', t: 0, ending: false })

export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))
