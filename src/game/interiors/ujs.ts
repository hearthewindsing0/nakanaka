// UJS日本語学校 (UJS Language Institute), 3-3-29 Roppongi: a Japanese
// language school that has taught here since 1986. Full-time students from
// abroad study Monday to Friday, mornings (9:00–12:30) or afternoons
// (13:20–16:50), up to 20 to a class, in bright rooms with whiteboards and
// projectors (the school's own site). No floor plan could be checked, so the
// building is laid out the way small Tokyo language schools in narrow
// buildings usually are: a lobby on the ground floor with the reception
// desk and the classroom guide (教室案内), stairs up one side, and a
// classroom on each floor above, rows of two-person desks facing the
// whiteboard and the teacher's desk (教卓). One class per floor, one per
// level (see lessons/). See ujs.json for sources.
//
// The room is fitted to the building outline in the game (see
// landmarks/Ujs.tsx): `a` runs along the front, `b` into the building,
// in meters from the door.
import type { InteriorLayout, InteriorPlace } from '../interior'
import { toLocal, toMap } from './antnbee'
import { CLASSES, type SchoolClass } from '../lessons'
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
  kind: 'counter' | 'desk' | 'teacher' | 'shelf' | 'guide'
}

/** A sign: its key in ujs.json (or its own text), where it is (a, b), and
 *  its floor (0 = 1F). */
export interface PlanSign {
  key: SignKey | 'room' | 'stairs'
  a: number
  b: number
  level: number
  t?: string
  en?: string
  n?: string
}

/** A seat at a desk: where you sit (a, b), facing the whiteboard (+b). */
export type Seat = [number, number]

/** One floor of the school: the lobby (1F) or a classroom. */
export interface UjsLevel {
  level: number
  /** Height over the street. */
  z: number
  cls: SchoolClass | null
  boxes: Box[]
  desks: [number, number][]
  seats: Seat[]
}

export interface UjsPlan {
  room: { a0: number; a1: number; b0: number; b1: number }
  /** The rooms (everything but the stairs), along a, and their middle. */
  main: { a0: number; a1: number; mid: number }
  /** A classroom (2F up): wider and deeper than the lobby, out past the
   *  side away from the stairs and the back (`re`: its outer side wall,
   *  `b1`: its back wall). Inside you don't see the building from outside,
   *  and a class needs the room. */
  cr: { a0: number; a1: number; mid: number; re: number; b1: number }
  /** The stairs: two 1.2 m lanes up the side with more room (`stair`: +1 =
   *  toward a1), the outer one first, the flights running between b0
   *  and b1 (landings in front and behind). */
  stair: 1 | -1
  lanes: [number, number][]
  flight: { b0: number; b1: number }
  /** Reception and the other walls are on this side (+1 = toward a1). */
  side: 1 | -1
  levels: UjsLevel[]
  signs: PlanSign[]
  door: { a0: number; a1: number }
  /** The whiteboard on each classroom's back wall: center a, width. */
  whiteboard: { a: number; w: number }
  ramp: { b0: number; b1: number; w: number }
}

/** Floor to floor, meters. */
export const FLOOR_H = 2.8
export const LEVELS = 5
const DESK_HA = 0.6
const DESK_HB = 0.25
const ROW = 1.6
/** How much bigger a classroom is than the lobby: wider (away from the
 *  stairs) and deeper. */
const CLASS_WIDER = 3.2
const CLASS_DEEPER = 3.0

/** The seat left free in each class for the player (front row). */
export const FREE_SEAT = 1

export const levelOfClass = (c: SchoolClass) => c.floor - 1

export function ujsPlan(p: InteriorPlace): UjsPlan {
  const r = p.room ?? { a0: -4, a1: 4, depth: 7 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const door = { a0: -0.7, a1: 0.7 }
  // The stairs up the side with more room, clear of the door; the rooms
  // take the rest.
  const stair: 1 | -1 = room.a1 >= -room.a0 ? 1 : -1
  const side = -stair as 1 | -1
  const se = stair > 0 ? room.a1 : room.a0
  const sw = Math.max(0.8, Math.min(1.2, (Math.abs(se) - 0.85) / 2))
  const lanes: [number, number][] = [
    [se - stair * sw, se],
    [se - stair * 2 * sw, se - stair * sw],
  ].map(([x, y]) => [Math.min(x, y), Math.max(x, y)] as [number, number])
  const inner = se - stair * 2 * sw
  const re = side > 0 ? room.a1 : room.a0
  const main = { a0: Math.min(inner, re), a1: Math.max(inner, re), mid: (inner + re) / 2 }
  const flight = { b0: 1.3, b1: Math.max(3.5, D - 1.1) }
  const signs: PlanSign[] = []
  const mw = main.a1 - main.a0
  // 1F, the lobby: the reception desk across the back facing the door, the
  // classroom guide (教室案内) on the side wall, a bookcase of textbooks by
  // the window, and the notices and timetable.
  const lobby: Box[] = []
  const deskW = Math.min(2.4, mw - 1.4)
  lobby.push({ kind: 'counter', a: main.mid, b: D - 1.0, ha: deskW / 2, hb: 0.3, h: 1.05 })
  signs.push({ key: 'office', a: main.mid, b: D - 1.6, level: 0 })
  lobby.push({ kind: 'guide', a: re - side * 0.1, b: D * 0.5, ha: 0.08, hb: 0.7, h: 1.9 })
  signs.push({ key: 'guide', a: re - side * 0.5, b: D * 0.5, level: 0 })
  lobby.push({ kind: 'shelf', a: re - side * 0.25, b: 0.9, ha: 0.2, hb: 0.5, h: 1.5 })
  signs.push({ key: 'notices', a: re - side * 0.4, b: Math.min(D - 1.9, D * 0.5 + 1.4), level: 0 })
  signs.push({ key: 'timetable', a: re - side * 0.4, b: Math.max(1.8, D * 0.5 - 1.3), level: 0 })
  signs.push({ key: 'exit', a: side * 0.9, b: 0.7, level: 0 })
  const laneMid = (lanes[0][0] + lanes[0][1]) / 2
  signs.push({ key: 'stairs', a: (lanes[0][0] + lanes[1][1]) / 2, b: 0.8, level: 0 })
  const levels: UjsLevel[] = [{ level: 0, z: 0, cls: null, boxes: lobby, desks: [], seats: [] }]
  // 2F to 5F, one class each: the whiteboard on the back wall, the
  // teacher's desk in front of it, two-person desks in rows facing it.
  const cre = re + side * CLASS_WIDER
  const cr = { a0: Math.min(inner, cre), a1: Math.max(inner, cre), mid: (inner + cre) / 2, re: cre, b1: D + CLASS_DEEPER }
  const cw = cr.a1 - cr.a0
  const wbW = Math.min(4.4, cw - 1.6)
  // As many columns of desks as fit, 2.2 m apart (an aisle between).
  const nCols = Math.max(1, Math.min(4, Math.floor((cw - 0.6) / 2.2)))
  const cols = Array.from({ length: nCols }, (_, i) => cr.mid + (i - (nCols - 1) / 2) * 2.2)
  const teacherB = cr.b1 - 1.3
  for (const cls of CLASSES) {
    const level = levelOfClass(cls)
    const boxes: Box[] = [{ kind: 'teacher', a: cr.mid, b: teacherB, ha: 0.6, hb: 0.3, h: 0.9 }]
    const desks: [number, number][] = []
    for (let b = teacherB - 1.3; b - DESK_HB - 0.9 >= 0.3; b -= ROW) for (const a of cols) desks.push([a, b])
    for (const [a, b] of desks) boxes.push({ kind: 'desk', a, b, ha: DESK_HA, hb: DESK_HB, h: 0.72 })
    const seats: Seat[] = desks.flatMap(([a, b]) => [[a - 0.3, b - 0.5] as Seat, [a + 0.3, b - 0.5] as Seat])
    levels.push({ level, z: level * FLOOR_H, cls, boxes, desks, seats })
    signs.push({ key: 'room', a: laneMid - stair * sw, b: flight.b0 + 0.2, level, t: `${cls.room}　${cls.level}（${cls.jlpt}）`, en: `Room ${cls.room}: ${cls.en} (JLPT ${cls.jlpt})`, n: roomNote(cls) })
    signs.push({ key: 'board', a: cr.mid, b: teacherB - 0.8, level })
  }
  return { room, main, cr, stair, lanes, flight, side, levels, signs, door, whiteboard: { a: cr.mid, w: wbW }, ramp: { b0: -0.7, b1: 0.3, w: door.a1 - door.a0 } }
}

function roomNote(c: SchoolClass) {
  return `${c.room}教室 (きょうしつ), ${c.floor}階 (かい): the ${c.en.toLowerCase()} class, ${c.level} (JLPT ${c.jlpt}), with ${c.teacher.family}先生 (せんせい). Take the empty seat to join the lesson.`
}

/** The classroom guide's text, for the board and its card. */
export function guideText() {
  const rows = [...CLASSES].reverse().map((c) => `${c.floor}F　${c.room}　${c.level}（${c.jlpt}）　${c.teacher.family}先生`)
  const en = [...CLASSES].reverse().map((c) => `${c.floor}F room ${c.room}: ${c.en} (JLPT ${c.jlpt}), ${c.teacher.nameEn}`)
  return { rows: [...rows, '1F　受付・事務室'], en: [...en, '1F: reception and office'] }
}

/** The walkable layout, in map meters. */
export function ujsLayout(p: InteriorPlace): InteriorLayout {
  const plan = ujsPlan(p)
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const z = p.z
  const { room, ramp, main, cr, lanes, flight } = plan
  const rect = (a0: number, b0: number, a1: number, b1: number) => [toMap(p, a0, b0), toMap(p, a1, b0), toMap(p, a1, b1), toMap(p, a0, b1)].flat()
  const [ax, ay] = toMap(p, 0, ramp.b0)
  const [bx, by] = toMap(p, 0, ramp.b1)
  const sa0 = Math.min(lanes[0][0], lanes[1][0])
  const sa1 = Math.max(lanes[0][1], lanes[1][1])
  const floors: InteriorLayout['floors'] = []
  const ramps: InteriorLayout['ramps'] = [{ kind: 'stairs', exit: 1, ax, ay, bx, by, w: ramp.w, za: z, zb: z }]
  for (let k = 0; k < LEVELS; k++) {
    const zk = z + k * FLOOR_H
    // The rooms, and the landings at either end of the stairs (the
    // stairwell between them is open).
    const m = k ? cr : { ...main, b1: room.b1 }
    floors.push({ kind: 'concourse', z: zk, p: rect(m.a0 - 0.05, room.b0 + 0.05, m.a1 + 0.05, m.b1) })
    floors.push({ kind: 'corridor', z: zk, p: rect(sa0, room.b0 + 0.05, sa1, flight.b0 + 0.02) })
    floors.push({ kind: 'corridor', z: zk, p: rect(sa0, flight.b1 - 0.02, sa1, room.b1) })
    if (k === LEVELS - 1) continue
    // Up to the next floor: back and forth, the outer lane going back, the
    // inner one coming forward.
    const lane = lanes[k % 2]
    const am = (lane[0] + lane[1]) / 2
    const [b0, b1] = k % 2 ? [flight.b1, flight.b0] : [flight.b0, flight.b1]
    const [fx, fy] = toMap(p, am, b0)
    const [tx, ty] = toMap(p, am, b1)
    ramps.push({ kind: 'stairs', ax: fx, ay: fy, bx: tx, by: ty, w: lane[1] - lane[0], za: zk, zb: zk + FLOOR_H })
  }
  const signText = (s: PlanSign) => {
    if (s.key === 'room' || s.key === 'stairs') return { t: s.t ?? data.signs.stairs.t, en: s.en ?? data.signs.stairs.en, n: s.n ?? data.signs.stairs.n }
    if (s.key === 'guide') {
      const g = guideText()
      return { ...data.signs.guide, en: `${data.signs.guide.en}: ${g.en.join(' · ')}` }
    }
    return data.signs[s.key]
  }
  return {
    z,
    floors,
    ramps,
    blocks: plan.levels.flatMap((lv) =>
      lv.boxes.map((s) => {
        const [x, y] = toMap(p, s.a, s.b)
        return { x, y, ax: ux, ay: uy, hl: s.ha, hd: s.hb, z: z + lv.z }
      }),
    ),
    signs: plan.signs.map((s) => {
      const [x, y] = toMap(p, s.a, s.b)
      const tx = signText(s)
      return { x, y, z: z + s.level * FLOOR_H, r: 0, t: tx.t, en: tx.en, c: '#1d4e89', k: 'info' as const, n: tx.n }
    }),
  }
}

/** Which classroom you're in (or null: the lobby, the stairs, outside). */
export function classAt(it: { place: InteriorPlace; z: number }, x: number, y: number, z: number): { level: UjsLevel; plan: UjsPlan } | null {
  const plan = ujsPlan(it.place)
  const k = Math.round((z - it.z) / FLOOR_H)
  if (Math.abs(z - it.z - k * FLOOR_H) > 0.3) return null
  const lv = plan.levels.find((l) => l.level === k)
  if (!lv?.cls) return null
  const [a, b] = toLocal(it.place, x, y)
  if (a < plan.cr.a0 - 0.1 || a > plan.cr.a1 + 0.1 || b < 0 || b > plan.cr.b1) return null
  return { level: lv, plan }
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
