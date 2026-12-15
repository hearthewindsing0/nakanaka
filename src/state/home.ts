import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { json, keptIn } from './local'

// The player's home: the flat they rent at Residia Roppongi Hinokichokoen
// (walkins/residia.ts), kept in this browser. While a viewing is on (not
// kept), the agent has let you through the autolock and into unit 212.
// The locked doors ask passLock as you walk through them.

export interface Lease {
  /** Unit number. */
  unit: string
  /** When the keys were handed over (ISO). */
  since: string
  /** What was written on the application. */
  job: string
}

interface HomeState {
  rented: Lease | null
  /** The agent is showing you round (until you're done or leave). */
  viewing: boolean
  /** The last time a locked door stopped you (ms), for the hint. */
  locked: number
}

const check = (v: unknown): Lease | undefined => {
  const l = v as Lease
  return l && typeof l.unit === 'string' && typeof l.since === 'string' ? { unit: l.unit, since: l.since, job: typeof l.job === 'string' ? l.job : '' } : undefined
}

export const useHome = create<HomeState>()(persist(() => ({ rented: null, viewing: false, locked: 0 }), keptIn<HomeState>({ rented: json('nakanaka.home', check) })))

export const setViewing = (viewing: boolean) => useHome.setState({ viewing })
export const signLease = (lease: Lease) => useHome.setState({ rented: lease, viewing: false })
export const moveOut = () => useHome.setState({ rented: null, viewing: false })

/** May the player walk through this locked door (inward: into the lobby,
 *  or into the flat)? Out is always open: the doors open from inside. */
export function passLock(id: string, inward: boolean): boolean {
  if (!inward) return true
  const s = useHome.getState()
  if (s.rented || s.viewing) return true
  void id
  const now = performance.now()
  if (now - s.locked > 1500) useHome.setState({ locked: now })
  return false
}
