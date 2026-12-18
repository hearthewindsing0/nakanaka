import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { json, keptIn } from './local'

// Where the player last stood, so つづける Continue on the title puts them
// back there: the map area, the spot (map meters), the height and whether
// they were off the street (a station, a walk-in place, a floor up), and
// which way the camera faced. Kept every few seconds while playing, and as
// the page goes away (game/keepSpot.ts); only at calm moments, never in a
// taxi, on a train, in an elevator or mid-conversation, so the last spot
// kept is always one you can stand on. A new character starts afresh.

export interface Spot {
  /** The map area (game/area.ts). */
  area: string
  x: number
  y: number
  /** Height, off the street. */
  z?: number
  /** In a station, a walk-in place or up a building (Focus.under). */
  under?: boolean
  /** Camera turn (radians, 0 = north-up). */
  yaw: number
}

interface SpotState {
  spot: Spot | null
}

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const check = (v: unknown): Spot | undefined => {
  const s = v as Spot
  if (!s || typeof s.area !== 'string' || !/^[a-z0-9-]+$/.test(s.area) || !num(s.x) || !num(s.y)) return undefined
  const under = s.under === true && num(s.z)
  return { area: s.area, x: s.x, y: s.y, ...(under ? { z: s.z, under } : {}), yaw: num(s.yaw) ? s.yaw : 0 }
}

export const useSpot = create<SpotState>()(persist(() => ({ spot: null }), keptIn<SpotState>({ spot: json('nakanaka.spot', check) })))

const r2 = (v: number) => Math.round(v * 100) / 100

export function keepSpot(s: Spot) {
  useSpot.setState({ spot: check({ ...s, x: r2(s.x), y: r2(s.y), z: s.z == null ? undefined : r2(s.z), yaw: r2(s.yaw) }) ?? null })
}

/** A new game: nowhere to go back to. */
export const forgetSpot = () => useSpot.setState({ spot: null })

/** The kept spot as a ?at= value: x,y on the street, x,y,z off it. */
export const spotAt = (s: Spot) => (s.under && s.z != null ? `${s.x},${s.y},${s.z}` : `${s.x},${s.y}`)
