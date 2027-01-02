import type { BondBrief } from '../bond'
import type { Expression } from '../people3d/expressions'
import type { CastId, Speaker } from './cast'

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

/** A live part: at least `min` replies and every beat, then on for as long
 *  as you like: it's over at the first natural pause (Henry, 2026-12-30:
 *  no limit on replies). */
export interface LivePart {
  /** Who you're talking to (Chiemi, unless it says). */
  who?: CastId
  /** Their own brief and place, where the scene has more than one. */
  goal?: string
  where?: string
  min: number
  open: Line
  beats: Beat[]
  color: string[]
  /** Said if the live AI drops out with everything already said. */
  fill?: Line
}

export type PartId = string

/** `call`: her phone rings. `bill`: you pay on your card before it goes on.
 *  `later`: some time has passed, or it's somewhere else (through black).
 *  `go`: that somewhere else is inside the place, or out on the pavement.
 *  `leave`: she walks off to the station.
 *  With neither a line nor a call it's just picture, for `wait` seconds.
 *  `you`: what you think, not said out loud. */
export type Step =
  | { shot: string; wait: number; who?: Speaker; line?: Line; face?: Expression; call?: boolean; bill?: boolean; later?: boolean; go?: 'in' | 'out'; leave?: boolean; live?: undefined }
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
  /** The bill, as things to pay for (shop.ts). */
  bill?: string[]
  /** The step from which walking out leaves the bill unpaid. */
  owes?: number
  /** The scene it runs straight on into. */
  next?: string
  /** Or the scene you walk to next: a star marks the way there (trip.ts). */
  walkTo?: { scene: string; hint: Line; name?: Line }
  /** Nothing comes after it yet: what it says once you're back outside. */
  end?: Line
}

/** Where a live part has got to (kept on the chat, Approach.tsx). */
export interface SceneTalk {
  id: string
  part: PartId
  /** Her replies so far. */
  n: number
  /** Her replies since something last came up. */
  since: number
  done: string[]
  /** The recorded beat her current line is from, if it is one. */
  asked: string | null
  /** She's said her last line of the part: the camera takes over next. */
  over: boolean
}
