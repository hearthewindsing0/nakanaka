// Helpers the arcs (linh.ts, takosan.ts) use, kept apart from engine.ts so
// the arcs don't import the engine that imports them: with that cycle,
// whichever module the bundle reached first decided whether ARCS held the
// arcs or undefined.
import { usePhone } from '../../state/phone'
import type { ArcState } from './types'

const H = 3600_000
/** Midnight Tokyo time on the day of `now` (ms). */
export const tokyoMidnight = (now: number) => Math.floor((now + 9 * H) / (24 * H)) * 24 * H - 9 * H

/** Is the arc's meet-up open now (set, and inside its window)? */
export function planOpen(s: ArcState, now: number) {
  const p = s.plan ? usePhone.getState().plans[s.plan] : undefined
  return !!p && p.status === 'set' && p.from <= now && p.to > now
}
