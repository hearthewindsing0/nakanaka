// Who is in each place you can walk into: the staff at their posts and a
// few customers, laid out on the same plans as the rooms (so they stand
// behind the counter, in the queue, by the shelves). Everyone is someone
// you can talk to (RoomPeople.tsx). Looks are seeded, so it's the same
// people each visit.
import { randomLook, type Look } from '../character'
import type { Interior } from '../interior'
import { hashId } from '../passersby'
import { donkiPlan } from './donki'
import { axes } from './nact'
import { placeFrame, standable, type Figure } from './people'
import { starbucksPlan } from './starbucks'
import { schoolTime, ujsPlan } from './ujs'
import type { Role } from '../passersby'

function seeded(seed: number) {
  let s = seed >>> 0 || 1
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
}

/** A customer's own clothes. */
function guestLook(id: string, female: boolean): Look {
  const look = randomLook(seeded(hashId(id)))
  look.longHair = female
  look.height = female ? 0.93 + (hashId(id) % 6) / 100 : 1 + (hashId(id) % 6) / 100
  return look
}

/** Staff in uniform: shirt (or apron) and dark trousers. */
function uniform(id: string, shirt: string, female: boolean, bag = shirt): Look {
  const look = guestLook(id, female)
  return { ...look, shirt, pants: '#1b1f27', bag, backpack: false }
}

type Spot = { key: string; at: [number, number]; to: [number, number]; role: Role; female: boolean; group?: string; look?: (id: string, female: boolean) => Look; who?: Figure['who'] }

/** Turn local spots into figures, dropping any that wouldn't fit (rooms
 *  are fitted to each building, so a spot can land in a wall). */
function place(it: Interior, spots: Spot[], toMap: (a: number, b: number) => [number, number]): Figure[] {
  const out: Figure[] = []
  for (const s of spots) {
    const [x, y] = toMap(...s.at)
    const [tx, ty] = toMap(...s.to)
    if (!standable(it, x, y, 0.15)) continue
    const id = `${it.id}:${s.key}`
    out.push({ key: s.key, x, y, z: it.z, fx: tx - x, fy: ty - y, look: (s.look ?? guestLook)(id, s.female), role: s.role, female: s.female, group: s.group, ...(s.who ? { who: s.who } : {}) })
  }
  return out
}

const apron = (shirt: string) => (id: string, female: boolean) => uniform(id, shirt, female)

/** Starbucks: baristas at the register and the espresso bar, a short queue,
 *  someone waiting at pick-up, and two friends by a table. */
function starbucks(it: Interior): Figure[] {
  const plan = starbucksPlan(it.place)
  const counter = plan.boxes.find((b) => b.kind === 'counter')!
  const pastry = plan.boxes.find((b) => b.kind === 'case')!
  const table = plan.boxes.find((b) => b.kind === 'table')
  const cb = counter.b
  const pick = counter.a + Math.sign(counter.a - pastry.a) * (counter.ha - 0.4)
  const green = apron('#00704a')
  const spots: Spot[] = [
    { key: 'barista-register', at: [counter.a, cb + 0.75], to: [counter.a, 0], role: 'barista', female: true, look: green },
    { key: 'barista-bar', at: [pastry.a, cb + 0.8], to: [pastry.a, plan.room.b1], role: 'barista', female: false, look: green },
    { key: 'queue-1', at: [counter.a, cb - 1.0], to: [counter.a, cb], role: 'cafeGuest', female: false },
    { key: 'queue-2', at: [counter.a + 0.15, cb - 1.85], to: [counter.a, cb], role: 'cafeGuest', female: true },
    { key: 'pickup', at: [pick, cb - 0.95], to: [pick, cb], role: 'cafeGuest', female: true },
  ]
  if (table) {
    const side = table.a > 0 ? -1 : 1
    spots.push({ key: 'friend-1', at: [table.a + side * 0.85, table.b], to: [table.a, table.b], role: 'cafeGuest', female: true, group: 'friends' })
    spots.push({ key: 'friend-2', at: [table.a + side * 0.85, table.b + 0.95], to: [table.a, table.b], role: 'cafeGuest', female: true, group: 'friends' })
  }
  return place(it, spots, placeFrame(it.place))
}

/** Don Quijote: two clerks at the registers, one stocking shelves, a
 *  couple at the snack wagon, someone in the checkout line and someone
 *  browsing an aisle. */
function donki(it: Interior): Figure[] {
  const plan = donkiPlan(it.place)
  const reg = plan.boxes.find((b) => b.kind === 'counter')!
  const shelves = plan.boxes.filter((b) => b.kind === 'shelf' && Math.abs(b.a) < 6).sort((a, b) => Math.abs(a.a) - Math.abs(b.a))
  const wagon = plan.boxes.find((b) => b.kind === 'wagon')
  const blue = (id: string, female: boolean) => uniform(id, '#1e3799', female, '#ffd400')
  const behind = reg.b + 0.65
  const spots: Spot[] = [
    { key: 'clerk-register-1', at: [reg.a - reg.ha / 2, behind], to: [reg.a - reg.ha / 2, 0], role: 'clerk', female: true, look: blue },
    { key: 'clerk-register-2', at: [reg.a + reg.ha / 2, behind], to: [reg.a + reg.ha / 2, 0], role: 'clerk', female: false, look: blue },
    { key: 'checkout', at: [reg.a - reg.ha / 2, reg.b - 1.0], to: [reg.a - reg.ha / 2, reg.b], role: 'shopper', female: false },
  ]
  const s = shelves[0]
  if (s) {
    const side = s.a > 0 ? -1 : 1
    spots.push({ key: 'clerk-stocking', at: [s.a + side * 0.95, s.b - s.hb / 2], to: [s.a, s.b - s.hb / 2], role: 'clerk', female: false, look: blue })
    spots.push({ key: 'browsing', at: [s.a - side * 0.95, s.b + s.hb / 3], to: [s.a, s.b + s.hb / 3], role: 'shopper', female: true })
  }
  if (wagon) {
    spots.push({ key: 'couple-1', at: [wagon.a - 0.35, wagon.b + 0.85], to: [wagon.a, wagon.b], role: 'shopper', female: true, group: 'couple' })
    spots.push({ key: 'couple-2', at: [wagon.a + 0.4, wagon.b + 0.9], to: [wagon.a, wagon.b], role: 'shopper', female: false, group: 'couple' })
  }
  return place(it, spots, placeFrame(it.place))
}

/** The National Art Center: staff at the ticket and information counters,
 *  a guard by the door, and visitors under the cones and at the café. */
function nact(it: Interior): Figure[] {
  const p = it.place
  const { u, v } = axes(p)
  // Local here: (du along the glass, dv in from it) from a named spot.
  const spot = (k: string) => p.spots?.[k]
  const at = (k: string) => {
    const s = spot(k)
    return s ? (du: number, dv: number): [number, number] => [s[0] + u[0] * du + v[0] * dv, s[1] + u[1] * du + v[1] * dv] : null
  }
  const grey = (id: string, female: boolean) => uniform(id, '#2f3542', female, '#e9e4d8')
  const navy = (id: string, female: boolean) => uniform(id, '#273c75', female, '#273c75')
  const out: Figure[] = []
  const add = (k: string, list: Spot[]) => {
    const f = at(k)
    if (f) out.push(...place(it, list, f))
  }
  add('ticket', [
    { key: 'ticket-1', at: [-0.9, 0.9], to: [-0.9, -3], role: 'museumStaff', female: true, look: grey },
    { key: 'ticket-2', at: [0.9, 0.9], to: [0.9, -3], role: 'museumStaff', female: false, look: grey },
    { key: 'ticket-queue', at: [-0.9, -1.2], to: [-0.9, 0], role: 'visitor', female: false },
  ])
  add('info', [{ key: 'info', at: [0, 1.0], to: [0, -3], role: 'museumStaff', female: true, look: grey }])
  add('door', [{ key: 'guard', at: [2.6, 1.6], to: [0, 1.6], role: 'guard', female: false, look: navy }])
  add('coneBig', [
    { key: 'photo-1', at: [3.2, 1.6], to: [0, 0], role: 'visitor', female: true, group: 'pair' },
    { key: 'photo-2', at: [3.8, 0.8], to: [0, 0], role: 'visitor', female: false, group: 'pair' },
  ])
  add('cafe', [{ key: 'cafe', at: [1.0, 1.2], to: [0, 1.2], role: 'visitor', female: true }])
  add('lockers', [{ key: 'lockers', at: [0.5, -1.1], to: [0.5, 0], role: 'visitor', female: false }])
  return out
}

/** UJS's students (as of 2024 nearly all from China, plus an American).
 *  They're learners, so they speak simple textbook Japanese. */
const LEARNER = 'not a native speaker of Japanese: you speak simple textbook です/ます Japanese at about JLPT N3 level, a little slowly, with the odd small learner’s mistake, and now and then you ask the player for a word or switch to English when stuck'
const STUDENTS: { key: string; female: boolean; who: NonNullable<Figure['who']> }[] = [
  { key: 'wang', female: true, who: { family: '王', name: '芳', nameEn: 'Wang Fang', age: 21, occupation: `student at UJS Language Institute (a Japanese language school in Roppongi), from Shanghai, China, in Japan for eight months and aiming for a Japanese university; ${LEARNER}` } },
  { key: 'chen', female: false, who: { family: '陳', name: '浩', nameEn: 'Chen Hao', age: 23, occupation: `student at UJS Language Institute (a Japanese language school in Roppongi), from Chengdu, China, studying for the JLPT N2 and working part-time at a konbini; ${LEARNER}` } },
  { key: 'li', female: true, who: { family: '李', name: '雪', nameEn: 'Li Xue', age: 20, occupation: `student at UJS Language Institute (a Japanese language school in Roppongi), from Dalian, China, who loves anime and wants to study design at a Japanese vocational school; ${LEARNER}` } },
  { key: 'emily', female: true, who: { family: '', name: 'エミリー・カーター', nameEn: 'Emily Carter', age: 26, occupation: `student at UJS Language Institute (a Japanese language school in Roppongi), from Portland, Oregon, USA, who quit her job to study in Tokyo for a year and is the only American in the class; ${LEARNER}` } },
  { key: 'zhang', female: false, who: { family: '張', name: '偉', nameEn: 'Zhang Wei', age: 24, occupation: `student at UJS Language Institute (a Japanese language school in Roppongi), from Beijing, China, who wants to work at a Japanese IT company; ${LEARNER}` } },
  { key: 'liu', female: true, who: { family: '劉', name: '佳', nameEn: 'Liu Jia', age: 22, occupation: `student at UJS Language Institute (a Japanese language school in Roppongi), from Guangzhou, China, who came for the food and stayed for the language; ${LEARNER}` } },
]

/** UJS Language Institute: the office at the reception window, and in
 *  class time the teacher at the whiteboard with students practising in
 *  pairs (standing, facing their partner, as in ペア練習). Between classes a
 *  few students hang about; after school, only the office; at night and at
 *  weekends nobody. */
function ujs(it: Interior, now: Date): Figure[] {
  const plan = ujsPlan(it.place)
  const when = schoolTime(now)
  if (when === 'closed') return []
  const far = plan.side > 0 ? plan.room.a1 : plan.room.a0
  const counter = plan.boxes.find((b) => b.kind === 'counter')!
  const teacher = plan.boxes.find((b) => b.kind === 'teacher')!
  const navy = (id: string, female: boolean) => uniform(id, '#1d4e89', female, '#1d4e89')
  const smart = (id: string, female: boolean) => ({ ...guestLook(id, female), shirt: female ? '#c9b7d9' : '#e8eef5', pants: '#2d3440', backpack: false })
  const spots: Spot[] = [{ key: 'office', at: [far - plan.side * 0.75, counter.b - counter.hb * 0.35], to: [0, counter.b], role: 'schoolStaff', female: true, look: navy }]
  const student = (i: number, at: [number, number], to: [number, number], group?: string): Spot => ({ key: STUDENTS[i].key, at, to, role: 'student', female: STUDENTS[i].female, who: STUDENTS[i].who, group })
  if (when === 'class') {
    spots.push({ key: 'teacher', at: [teacher.a + 0.9, teacher.b + 0.6], to: [0, 0], role: 'teacher', female: true, look: smart })
    plan.desks.slice(0, 3).forEach(([a, b], k) => {
      const y = b - 0.95
      spots.push(student(k * 2, [a - 0.38, y], [a + 0.38, y], `pair-${k}`))
      spots.push(student(k * 2 + 1, [a + 0.38, y], [a - 0.38, y], `pair-${k}`))
    })
  } else if (when === 'break') {
    spots.push({ key: 'teacher', at: [teacher.a, teacher.b + 0.6], to: [0, 0], role: 'teacher', female: true, look: smart })
    const d = plan.desks[0]
    if (d) {
      spots.push(student(0, [d[0] - 0.3, d[1] - 0.9], [d[0] + 0.6, d[1] - 0.6], 'break'))
      spots.push(student(3, [d[0] + 0.5, d[1] - 1.0], [d[0] - 0.3, d[1] - 0.8], 'break'))
    }
    // Someone reading the notice board in the lobby.
    const nt = plan.signs.find(([k]) => k === 'notices')
    const near = plan.side > 0 ? plan.room.a0 : plan.room.a1
    if (nt) spots.push(student(1, [near + plan.side * 0.9, nt[2]], [near, nt[2]]))
  } else {
    const d = plan.desks[plan.desks.length - 1]
    if (d) spots.push(student(4, [d[0], d[1] - 0.9], [d[0], d[1]]))
  }
  return place(it, spots, placeFrame(it.place))
}

/** The people in a place, by its id. */
export function castOf(it: Interior, now = new Date()): Figure[] {
  if (it.id === 'ujs') return ujs(it, now)
  if (it.id === 'starbucks') return starbucks(it)
  if (it.id === 'donki') return donki(it)
  if (it.id === 'nact') return nact(it)
  return []
}
