// UJS日本語学校 (UJS Language Institute), 3-3-29 Roppongi: a Japanese
// language school that has taught here since 1986. Full-time students from
// abroad study Monday to Friday, mornings (9:00–12:30) or afternoons
// (13:20–16:50), up to 20 to a class, in bright rooms with whiteboards and
// projectors (the school's own site). No floor plan could be checked, so the
// ground floor is laid out the way small Tokyo language schools usually are:
// a lobby with the reception window and notice board, and a classroom
// behind it with rows of two-person desks facing the whiteboard and the
// teacher's desk (教卓) in front of it. See ujs.json for sources.
//
// The room is fitted to the building outline in the game (see
// landmarks/Ujs.tsx): `a` runs along the front, `b` into the building,
// in meters from the door.
import type { InteriorLayout, InteriorPlace } from '../interior'
import { toMap } from './antnbee'
import data from './ujs.json'

export const UJS = data

export type SignKey = keyof typeof data.signs

/** A box in the room: center (a, b), half sizes along a and b, height. */
export interface Box {
  a: number
  b: number
  ha: number
  hb: number
  h: number
  kind: 'counter' | 'desk' | 'teacher' | 'partition' | 'shelf'
}

export interface UjsPlan {
  room: { a0: number; a1: number; b0: number; b1: number }
  boxes: Box[]
  /** Signs: [key, a, b]. */
  signs: [SignKey, number, number][]
  /** The lobby runs from the door to the partition at `lobby` (or the
   *  whole room when it's too shallow for one). */
  lobby: number
  partition: boolean
  /** The doorway in the partition, and the front door. */
  gap: { a0: number; a1: number }
  door: { a0: number; a1: number }
  /** Reception is on this side (+1 = toward a1). */
  side: 1 | -1
  /** The whiteboard on the back wall: center a, width. */
  whiteboard: { a: number; w: number }
  /** Two-person desks, front row first: center (a, b). */
  desks: [number, number][]
  ramp: { b0: number; b1: number; w: number }
}

const DESK_HA = 0.6
const DESK_HB = 0.25
const ROW = 1.6
const COL = 1.9

export function ujsPlan(p: InteriorPlace): UjsPlan {
  const r = p.room ?? { a0: -6, a1: 6, depth: 11 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const boxes: Box[] = []
  const signs: UjsPlan['signs'] = []
  const door = { a0: -0.7, a1: 0.7 }
  const gap = { a0: -0.65, a1: 0.65 }
  // Reception on whichever side of the door has more room.
  const side: 1 | -1 = room.a1 >= -room.a0 ? 1 : -1
  const far = side > 0 ? room.a1 : room.a0
  const near = side > 0 ? room.a0 : room.a1
  const partition = D >= 7
  const lobby = partition ? Math.min(3.4, Math.max(2.6, D * 0.28)) : D
  // The reception window: a counter along the side wall with the office
  // behind it.
  // (In a shallow room with no partition, a short counter by the door, so
  // the desks fit behind it.)
  const counterB = partition ? Math.min(lobby - 0.6, 1.9) : 1.2
  const counterHb = partition ? Math.max(0.5, Math.min(1.0, counterB - 0.6)) : 0.5
  boxes.push({ kind: 'counter', a: far - side * 1.35, b: counterB, ha: 0.3, hb: counterHb, h: 1.05 })
  signs.push(['office', far - side * 2.15, counterB - 0.5])
  // A bookcase of textbooks and the notice board on the other side.
  const shelfB = partition ? Math.min(lobby - 0.7, 1.9) : 1.2
  boxes.push({ kind: 'shelf', a: near + side * 0.25, b: shelfB, ha: 0.2, hb: partition ? 0.6 : 0.45, h: 1.6 })
  signs.push(['notices', near + side * 0.4, partition ? Math.max(0.9, shelfB - 1.0) : 0.5])
  signs.push(['timetable', near + side * 0.4, partition ? Math.min(lobby - 0.4, 2.7) : 2.0])
  signs.push(['exit', -side * 0.9, 0.7])
  if (partition) {
    // The wall between the lobby and the classroom, with a doorway in line
    // with the front door.
    const pw = (a0: number, a1: number) => boxes.push({ kind: 'partition', a: (a0 + a1) / 2, b: lobby, ha: (a1 - a0) / 2, hb: 0.08, h: 2.4 })
    if (gap.a0 - room.a0 > 0.2) pw(room.a0, gap.a0)
    if (room.a1 - gap.a1 > 0.2) pw(gap.a1, room.a1)
    signs.push(['classroom', 0, lobby - 0.3])
    signs.push(['quiet', -side * 1.4, lobby - 0.3])
  }
  // The classroom: the whiteboard on the back wall, the teacher's desk in
  // front of it, and rows of two-person desks facing it, with an aisle up
  // the middle.
  const c0 = partition ? lobby + 0.1 : 1.0
  const wbW = Math.min(4.8, room.a1 - room.a0 - 1.6)
  const whiteboard = { a: 0, w: wbW }
  const teacherB = D - 1.3
  boxes.push({ kind: 'teacher', a: 0, b: teacherB, ha: 0.6, hb: 0.3, h: 0.9 })
  signs.push(['board', 0, teacherB - 0.8])
  const cols: number[] = []
  for (let a = COL / 2; a + DESK_HA <= room.a1 - 0.3; a += COL) cols.push(a)
  for (let a = -COL / 2; a - DESK_HA >= room.a0 + 0.3; a -= COL) cols.push(a)
  cols.sort((x, y) => Math.abs(x) - Math.abs(y) || x - y)
  const desks: [number, number][] = []
  // Front row first: from just behind the teacher's desk toward the door.
  for (let b = teacherB - 1.3; b - DESK_HB - 0.9 >= c0; b -= ROW) for (const a of cols) desks.push([a, b])
  for (const [a, b] of desks) boxes.push({ kind: 'desk', a, b, ha: DESK_HA, hb: DESK_HB, h: 0.72 })
  return {
    room,
    boxes,
    signs,
    lobby,
    partition,
    gap,
    door,
    side,
    whiteboard,
    desks,
    ramp: { b0: -0.7, b1: 1.2, w: door.a1 - door.a0 },
  }
}

/** The walkable layout, in map meters. */
export function ujsLayout(p: InteriorPlace): InteriorLayout {
  const plan = ujsPlan(p)
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const z = p.z
  const { room, ramp } = plan
  const rect = (a0: number, b0: number, a1: number, b1: number) => [toMap(p, a0, b0), toMap(p, a1, b0), toMap(p, a1, b1), toMap(p, a0, b1)].flat()
  const [ax, ay] = toMap(p, 0, ramp.b0)
  const [bx, by] = toMap(p, 0, ramp.b1)
  return {
    z,
    floors: [{ kind: 'concourse', z, p: rect(room.a0, room.b0 + 0.05, room.a1, room.b1) }],
    ramps: [{ kind: 'stairs', exit: 1, ax, ay, bx, by, w: ramp.w, za: z, zb: z }],
    blocks: plan.boxes.map((s) => {
      const [x, y] = toMap(p, s.a, s.b)
      return { x, y, ax: ux, ay: uy, hl: s.ha, hd: s.hb, z }
    }),
    signs: plan.signs.map(([key, a, b]) => {
      const [x, y] = toMap(p, a, b)
      const s = data.signs[key]
      return { x, y, z, r: 0, t: s.t, en: s.en, c: '#1d4e89', k: 'info' as const, n: s.n }
    }),
  }
}

/** What's on at the school at a moment (Tokyo time): a class in session,
 *  students hanging about between classes, the office open with nobody in
 *  class, or closed. */
export type SchoolTime = 'class' | 'break' | 'office' | 'closed'

export function schoolTime(date: Date): SchoolTime {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? ''
  const wd = get('weekday')
  const m = Number(get('hour')) * 60 + Number(get('minute'))
  if (wd === 'Sat' || wd === 'Sun') return 'closed'
  const t = (h: number, mm: number) => h * 60 + mm
  if ((m >= t(9, 0) && m < t(12, 30)) || (m >= t(13, 20) && m < t(16, 50))) return 'class'
  if ((m >= t(8, 40) && m < t(9, 0)) || (m >= t(12, 30) && m < t(13, 20)) || (m >= t(16, 50) && m < t(17, 20))) return 'break'
  if (m >= t(8, 30) && m < t(18, 0)) return 'office'
  return 'closed'
}
