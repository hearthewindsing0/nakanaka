import type { BondBrief } from '../bond'
import type { Expression } from '../people3d/expressions'

// A story scene: directed, voiced shots with one or two live conversations
// in the middle (story mode design doc). The recorded shots carry the plot;
// in the live parts the AI plays the character and is steered to what has
// to be said by then, with a recorded version of the same talk for when
// there's no live AI.

export interface Line {
  ja: string
  en: string
}

/** Something that has to come up in a live part. */
export interface Beat {
  key: string
  /** What she has to do, for the AI. */
  todo: string
  /** Her line has it in it: that's how the game knows it's done. */
  done: RegExp
  /** Without live AI: how she brings it up, and what you can answer. */
  say: Line
  replies: (Line & { react: Line })[]
}

/** A live part: at least `min` replies, never more than `max`. */
export interface LivePart {
  min: number
  max: number
  open: Line
  beats: Beat[]
  color: string[]
  /** Her last reply before the camera takes over. */
  wrap: string
}

export type PartId = 'before' | 'after'

export type Step =
  | { shot: string; wait: number; who?: 'tako' | 'chiemi'; line?: Line; face?: Expression; call?: boolean; live?: undefined }
  | { live: PartId; shot: string }

export interface SceneScript {
  id: string
  /** The walk-in place it's in (interior.ts id). */
  place: string
  /** Where and when, for the AI: the story keeps its own time. */
  where: string
  time: string
  bond: BondBrief
  goal: string
  parts: Record<PartId, LivePart>
  steps: Step[]
}

/** Where a live part has got to (kept on the chat, Approach.tsx). */
export interface SceneTalk {
  id: string
  part: PartId
  /** Her replies so far. */
  n: number
  done: string[]
  /** The recorded beat her current line is from, if it is one. */
  asked: string | null
  /** She's said her last line of the part: the camera takes over next. */
  over: boolean
}
