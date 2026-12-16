// Where people stand in a place: shared by the casts (casts.ts), the
// station staff and RoomPeople.tsx, which draws them.
import type { Look } from '../character'
import type { Avatar } from '../avatar'
import type { Hold } from '../people3d/hold'
import type { Interior } from '../interior'
import type { Bank, Role } from '../passersby'
import type { Spanish } from '../npc-prompt'
import { inPoly } from '../station'

/** Someone in a place, in map meters. */
export interface Figure {
  /** Unique within the place. */
  key: string
  x: number
  y: number
  z: number
  /** Which way they face (map x, y) when nobody's talking to them. */
  fx: number
  fy: number
  look: Look
  role: Role
  female: boolean
  /** Those with the same group are out together. */
  group?: string
  /** Their job, where it isn't the role's usual one. */
  job?: string
  /** Who they are, where it's set (the language school's students). */
  who?: { name: string; family?: string; nameEn: string; age: number; occupation: string; voice?: string; slow?: boolean; english?: 'none' | 'little' | 'conversational' | 'fluent'; spanish?: Spanish; chatty?: boolean; lines?: Bank }
  /** Sitting down (on a chair at their desk). */
  sit?: boolean
  /** Busy (a class in session): no walking up to them for a chat. */
  quiet?: boolean
  /** How much higher the seat is than a chair's (a high stool), in m. */
  lift?: number
  /** Dressed for work, over the look's own clothes (a club's hostesses). */
  dress?: Partial<Avatar>
  /** Dressed up for a night's work: lipstick, heels, jewelry. */
  glam?: boolean
  /** Flirting with whoever she's with (a hostess at work). */
  flirt?: boolean
  /** Dancing (a club's floor): bobs to the beat and sways; a number picks
   *  the moves (Person3D Dance style: 3 is the DJ). */
  dance?: boolean | number
  /** A cigar or a drink in hand (people3d/hold.ts). */
  hold?: Hold
}

/** Turn local (a, b) meters from a place's door into map meters. */
export function placeFrame(p: { x: number; y: number; ux: number; uy: number }) {
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  return (a: number, b: number): [number, number] => [p.x + a * ux - b * uy, p.y + a * uy + b * ux]
}

/** Standing room: on the floor and clear of the counters and shelves. */
export function standable(it: Interior, x: number, y: number, r = 0.3, z?: number) {
  if (!it.floors.some((f) => (z === undefined || Math.abs(f.z - z) < 0.3) && inPoly(f.p, x, y))) return false
  return !it.blocks.some((b) => {
    if (z !== undefined && Math.abs(b.z - z) > 1.5) return false
    const dx = x - b.x
    const dy = y - b.y
    return Math.abs(dx * b.ax + dy * b.ay) <= b.hl + r && Math.abs(-dx * b.ay + dy * b.ax) <= b.hd + r
  })
}

