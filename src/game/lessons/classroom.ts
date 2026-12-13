// Sitting in on a class at UJS: where you're sitting (for Player.tsx: you
// stay put, sit down, and the camera comes down to eye level facing the
// whiteboard), and who in the room is talking (for RoomPeople.tsx: their
// mouth and hands move). The lesson itself runs in ClassPanel.tsx.
import { create } from 'zustand'

export interface Seated {
  x: number
  y: number
  z: number
  /** Which way you face (radians, as Player's heading: atan2(x, y)). */
  heading: number
  /** Where you stand up to. */
  stand: { x: number; y: number }
  /** The class (lessons/ CLASSES id). */
  cls: string
}

interface ClassState {
  seated: Seated | null
  /** The lesson you're sitting through, by class (so the whiteboard shows
   *  what's being taught, "Next lesson" included). */
  playing: Record<string, string>
}

export const useClassroom = create<ClassState>(() => ({ seated: null, playing: {} }))

export const setPlaying = (cls: string, lesson: string | null) =>
  useClassroom.setState((s) => {
    const playing = { ...s.playing }
    if (lesson) playing[cls] = lesson
    else delete playing[cls]
    return { playing }
  })

/** Read every frame by Player.tsx (no re-render). */
export const classSeat: { now: Seated | null } = { now: null }
useClassroom.subscribe((s) => (classSeat.now = s.seated))

/** The player (App sets it), to move them out of their seat. */
let focus: { current: { x: number; y: number } } | null = null
export const setClassFocus = (f: typeof focus) => void (focus = f)

export const sitDown = (s: Seated) => useClassroom.setState({ seated: s })

/** Up out of the seat, into the aisle behind it. */
export function standUp() {
  const s = useClassroom.getState().seated
  if (!s) return
  useClassroom.setState({ seated: null })
  if (focus) {
    focus.current.x = s.stand.x
    focus.current.y = s.stand.y
  }
}

/** Who in the room is saying a lesson line (a RoomPeople id), if anyone. */
export const classLive: { speaker: string | null } = { speaker: null }
