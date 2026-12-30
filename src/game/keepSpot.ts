import { useEffect, type RefObject } from 'react'
import { useChat } from '../state/chat'
import { keepSpot } from '../state/spot'
import { AREA_ID } from './area'
import { liftBusy } from './elevator'
import { autopilot, sceneView, view } from './input'
import { useClassroom } from './lessons/classroom'
import { useRide } from './ride'
import { useTaxi } from './taxi/ride'
import type { Focus } from './World'

const EVERY_MS = 4000

/** Somewhere Continue can put you back: not in a taxi, on a train, in an
 *  elevator, in a conversation, in a class seat or walking up out of the
 *  station on your own. Otherwise the last calm spot stays. */
function calm() {
  return !sceneView.on && !useRide.getState().on && useTaxi.getState().phase === 'idle' && !useChat.getState().chat && !useClassroom.getState().seated && !liftBusy() && !autopilot.path.length
}

/** While `on` (playing), keep where you are for Continue (state/spot.ts):
 *  every few seconds, and as the page is hidden or goes away. */
export function useKeepSpot(focus: RefObject<Focus>, on: boolean) {
  useEffect(() => {
    if (!on) return
    const keep = () => {
      const f = focus.current
      if (!calm() || !Number.isFinite(f.x) || !Number.isFinite(f.y)) return
      keepSpot({ area: AREA_ID, x: f.x, y: f.y, z: f.under ? f.z : undefined, under: !!f.under, yaw: view.target })
    }
    const hidden = () => document.visibilityState === 'hidden' && keep()
    const id = window.setInterval(keep, EVERY_MS)
    window.addEventListener('pagehide', keep)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      keep()
      window.clearInterval(id)
      window.removeEventListener('pagehide', keep)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [focus, on])
}
