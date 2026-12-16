// El Café Latino (エル・カフェ・ラティーノ), WIN Roppongi, 3-15-24 Roppongi,
// on the lane behind Gaien-Higashi-dori a few minutes south of the
// crossing (OSM point "El Cafe Latino"). Roppongi's best-known salsa bar
// through the 2010s: salsa and bachata lessons early in the evening, then
// social dancing, about ¥1,500 at the door with a drink, Fridays and
// Saturdays until 5 am. From photos and listings (Salsa Vida, Tripadvisor
// reviews 2015 to 2026, Tokyo Club Map): red script neon "El Café Latino"
// over planters out front; at street level a bar under a band of Aztec
// pattern, blue-lit fridges, a multicolored neon sign on bare brick; and
// "downstairs has the larger dance floor" (a 2016 review): black ceiling
// with ducts, strings of colored party lights, a disco ball, the DJ at the
// back, benches along the wall.
//
// The ground floor is fitted to the building's outline; the basement runs
// a little past it, as basements do. `a` along the front (+a on your left
// as you face the building), `b` in, `y` up from the pavement.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace } from '../interior'
import data from './latino.json'
import { castFrom, findHost, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Rect, type Seat, type Spot } from './kit'
import type { Figure } from '../interiors/people'
import type { Hold } from '../people3d/hold'

export const LATINO = data

/** The dance floor's level below the street, and the rooms' heights. */
export const DEPTH = 3.4
export const ROOM_H = 2.8
export const CLUB_H = 3.1

const WHERE = { poi: /^El Cafe Latino$/, pin: { roppongi: [1298.3, 1165.4] as [number, number] }, r: 10 }

export function latinoFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'latino', at: 'pin', maxHalf: 6, maxDepth: 12, minLen: 5 }) : null
}

export const latinoDoor = (map: GameMap | null, tiles: MapTile[]) => latinoFront(map, tiles)?.door ?? null

export interface LatinoPlan extends Plan {
  /** The ground floor and the club below. */
  club: Rect
  /** The stairs down along the right (-a) wall. */
  stair: { a: number; b0: number; b1: number; w: number }
  /** The dance floor, the DJ booth, both bars' counters. */
  dance: Rect
  dj: { a: number; b: number }
  bar1: { a0: number; a1: number; b: number }
  bar2: { a: number; b0: number; b1: number }
}

export function latinoPlan(p: InteriorPlace): LatinoPlan {
  const r = p.room ?? { a0: -3.5, a1: 3.5, depth: 9 }
  // At least 6.5 m wide and 8 deep upstairs (the stairs need the run).
  const half = Math.max(0, 6.5 - (r.a1 - r.a0)) / 2
  const room = { a0: Math.min(r.a0 - half, -1.6), a1: Math.max(r.a1 + half, 2.6), b0: 0, b1: Math.min(12, Math.max(r.depth, 8)) }
  const D = room.b1
  const y = -DEPTH
  const door = { a0: -0.65, a1: 0.65 }
  const boxes: Box[] = []
  const seats: Seat[] = []
  const signs: Plan['signs'] = []
  // Stairs down along the right wall, from just inside the door.
  const stair = { a: room.a0 + 0.7, b0: 1.7, b1: 1.7 + 4.6, w: 1.2 }
  const well = { a0: room.a0, a1: room.a0 + 1.35 }
  // Downstairs: wider and deeper than the shop above.
  const club = { a0: room.a0, a1: Math.max(room.a1, room.a0 + 9.6), b0: 0.2, b1: Math.max(D + 3, 12.5) }
  const CD = club.b1
  const floors: Plan['floors'] = [
    // Ground floor, round the stairwell.
    { a0: well.a1, a1: room.a1, b0: 0.05, b1: D, y: 0 },
    { a0: room.a0, a1: well.a1, b0: 0.05, b1: stair.b0 + 0.05, y: 0 },
    { a0: room.a0, a1: well.a1, b0: stair.b1, b1: D, y: 0 },
    // The club: all but the space under the stairs.
    { a0: well.a1, a1: club.a1, b0: club.b0, b1: CD, y },
    { a0: club.a0, a1: well.a1, b0: stair.b1 - 0.05, b1: CD, y },
  ]
  const stairs: Plan['stairs'] = [{ a: stair.a, b0: stair.b0, b1: stair.b1, w: stair.w - 0.1, y0: 0, y1: y }]
  // Upstairs: the rail round the stairwell.
  boxes.push({ kind: 'rail', a: well.a1 + 0.04, b: (stair.b0 + 0.6 + stair.b1) / 2, ha: 0.04, hb: (stair.b1 - stair.b0 - 0.6) / 2, h: 1.0 })
  boxes.push({ kind: 'rail', a: (well.a0 + well.a1) / 2, b: stair.b1 + 0.04, ha: (well.a1 - well.a0) / 2, hb: 0.04, h: 1.0 })
  signs.push({ key: 'downstairs', a: stair.a, b: stair.b0 + 0.2 })
  // The door desk on the left inside the door: pay the entry here.
  boxes.push({ kind: 'desk', a: room.a1 - 1.15, b: 1.4, ha: 0.3, hb: 0.45, h: 1.05, face: -1 })
  signs.push({ key: 'entry', a: room.a1 - 1.6, b: 2.3 })
  // The bar across the back: back shelves and fridges on the wall, the
  // lane, the counter, stools.
  const bar1 = { a0: well.a1 + 0.6, a1: room.a1, b: D - 1.65 }
  boxes.push({ kind: 'backbar', a: (bar1.a0 + bar1.a1) / 2, b: D - 0.25, ha: (bar1.a1 - bar1.a0) / 2, hb: 0.25, h: 2.4 })
  boxes.push({ kind: 'counter', a: (bar1.a0 + bar1.a1 - 0.0) / 2 + 0.3, b: bar1.b, ha: (bar1.a1 - bar1.a0) / 2 - 0.3, hb: 0.3, h: 1.05 })
  boxes.push({ kind: 'cabinet', a: bar1.a0 + 0.3, b: (bar1.b + D - 0.5) / 2, ha: 0.3, hb: (D - 0.5 - bar1.b + 0.6) / 2, h: 1.05 })
  signs.push({ key: 'bar', a: (bar1.a0 + bar1.a1) / 2, b: bar1.b - 0.9 })
  for (let a = bar1.a0 + 0.9; a < bar1.a1 - 0.3; a += 0.75) {
    boxes.push({ kind: 'stool', a, b: bar1.b - 0.62, ha: 0.18, hb: 0.18, h: 0.75, solid: false })
    seats.push({ at: [a, bar1.b - 0.62], to: [a, bar1.b], where: 'bar1', g: `s${a.toFixed(1)}` })
  }
  // High tables in the middle.
  const mid = (well.a1 + room.a1) / 2
  for (const b of [3.4, D - 3.6].filter((b, i, l) => i === 0 || b - l[0] > 1.8)) boxes.push({ kind: 'hightable', a: mid + 0.4, b, ha: 0.3, hb: 0.3, h: 1.05 })
  // Downstairs. Storage under the stairs.
  boxes.push({ kind: 'under', a: (well.a0 + well.a1) / 2, b: (club.b0 + stair.b1 - 1.6) / 2, ha: (well.a1 - well.a0) / 2, hb: (stair.b1 - 1.6 - club.b0) / 2, h: 1.6, y })
  // The second bar along the left wall, near the front.
  const bar2 = { a: club.a1 - 1.35, b0: club.b0 + 0.8, b1: Math.min(club.b0 + 5.2, CD - 5) }
  boxes.push({ kind: 'backbar', a: club.a1 - 0.25, b: (bar2.b0 + bar2.b1) / 2, ha: 0.25, hb: (bar2.b1 - bar2.b0) / 2 + 0.3, h: 2.2, y })
  boxes.push({ kind: 'counter2', a: bar2.a, b: (bar2.b0 + bar2.b1) / 2, ha: 0.3, hb: (bar2.b1 - bar2.b0) / 2, h: 1.05, y })
  boxes.push({ kind: 'cabinet', a: (bar2.a + club.a1) / 2, b: bar2.b1 + 0.25, ha: (club.a1 - bar2.a) / 2, hb: 0.25, h: 1.05, y })
  // The DJ booth at the back, the dance floor before it, benches along the
  // right wall past the stairs.
  const dj = { a: (well.a1 + club.a1) / 2 + 0.6, b: CD - 1.45 }
  boxes.push({ kind: 'dj', a: dj.a, b: dj.b, ha: 0.9, hb: 0.4, h: 1.1, y })
  signs.push({ key: 'dj', a: dj.a, b: dj.b - 1.2, y })
  const dance = { a0: well.a1 + 0.9, a1: bar2.a - 0.9, b0: club.b0 + 1.2, b1: CD - 2.4 }
  boxes.push({ kind: 'dancefloor', a: (dance.a0 + dance.a1) / 2, b: (dance.b0 + dance.b1) / 2, ha: (dance.a1 - dance.a0) / 2, hb: (dance.b1 - dance.b0) / 2, h: 0.02, y, solid: false })
  signs.push({ key: 'floor', a: (dance.a0 + dance.a1) / 2, b: dance.b0 + 1.2, y })
  signs.push({ key: 'lesson', a: (dance.a0 + dance.a1) / 2, b: dance.b1 - 1.0, y })
  const benchA = club.a0 + 0.3
  boxes.push({ kind: 'bench', a: benchA, b: (stair.b1 + 0.4 + CD - 1.4) / 2, ha: 0.28, hb: (CD - 1.4 - stair.b1 - 0.4) / 2, h: 0.45, y, solid: false })
  for (let b = stair.b1 + 0.8; b < CD - 1.6; b += 0.7) seats.push({ at: [benchA, b], to: [benchA + 2, b], y, where: 'bench', g: `bench${Math.floor((b - stair.b1) / 1.4)}` })
  // Restrooms in the back right corner, past the bench.
  boxes.push({ kind: 'wc', a: club.a0 + 0.8, b: CD - 0.55, ha: 0.8, hb: 0.55, h: 2.3, y })
  signs.push({ key: 'toilet', a: club.a0 + 0.8, b: CD - 1.5, y })
  return { room, floors, stairs, boxes, signs, seats, door, club, stair, dance, dj, bar1, bar2 }
}

export function latinoLayout(p: InteriorPlace) {
  return layoutOf(p, latinoPlan(p), data.signs, '#e0306a')
}

/** Shut, the early happy hour, the lesson, social dancing, and at the
 *  weekend the peak and the late hours. */
export type LatinoTime = 'closed' | 'happy' | 'lesson' | 'social' | 'peak' | 'late'

export function latinoTime(date: Date): LatinoTime {
  const { wd, m } = tokyoTime(date)
  // After midnight it's the night before's.
  const night = m < 6 * 60 ? (wd + 6) % 7 : wd
  const weekend = night === 5 || night === 6
  if (m < 6 * 60) return weekend && m < 5 * 60 ? (m < 2 * 60 ? 'peak' : 'late') : 'closed'
  if (m < 18 * 60) return 'closed'
  if (m < 19 * 60 + 30) return 'happy'
  if (m < 21 * 60) return 'lesson'
  return weekend && m >= 22 * 60 ? 'peak' : 'social'
}

/** Whether the band is on (the music's playing) at this time. */
export const latinoOpen = (now: Date) => latinoTime(now) !== 'closed'

/** A drink between songs: mojitos, beer, a Cuba libre on the rocks. */
const latinoHold = (h: number): Hold => (h < 0.45 ? 'cocktail' : h < 0.8 ? 'beer' : 'rocks')

/** The bar staff, the door, the DJ; at the lesson a teacher before lines of
 *  students doing the basic step; later couples dancing all over the floor
 *  and waiting on the bench, a crowd at both bars. */
export function latinoCast(it: Interior, now: Date): Figure[] {
  const plan = latinoPlan(it.place)
  const when = latinoTime(now)
  const { bar1, bar2, dance, dj, room } = plan
  const CD = plan.club.b1
  const y = -DEPTH
  const D = room.b1
  const tee = uniform('#111114', '#111114')
  const spots: Spot[] = []
  const lane1 = (bar1.b + D - 0.5) / 2 + 0.1
  spots.push({ key: 'bartender-1', at: [(bar1.a0 + bar1.a1) / 2 + 0.3, lane1], to: [(bar1.a0 + bar1.a1) / 2 + 0.3, bar1.b - 1], role: 'latinoStaff', female: false, look: tee, who: { name: 'ディエゴ', nameEn: 'Diego', age: 31, occupation: 'bartender at El Café Latino', spanish: 'native', english: 'conversational' }, job: `Diego (ディエゴ), the bartender at El Café Latino, the salsa bar in Roppongi${when === 'closed' ? ', setting up before opening at 6 pm' : ''}. You are from Lima, Peru, have lived in Tokyo for eight years and speak easy, cheerful Japanese; Spanish is your own language and you love a chance to use it` })
  if (when === 'closed') return castFrom(it, spots)
  spots.push({ key: 'door', at: [room.a1 - 0.45, 1.4], to: [0, 1.4], role: 'latinoStaff', female: true, look: tee, job: 'on the door at El Café Latino in Roppongi, taking the ¥1,500 entry (one drink included, ¥2,000 with the lesson) and handing out drink tickets, and happy to tell people what is on tonight' })
  spots.push({ key: 'dj', at: [dj.a, CD - 0.55], to: [dj.a, dance.b0], y, role: 'latinoStaff', female: false, dance: 3, look: uniform('#2a1f3a', '#16161a'), who: { name: 'ルイス', nameEn: 'Luis', age: 38, occupation: 'DJ at El Café Latino', spanish: 'native', english: 'little' }, job: 'Luis (ルイス), the DJ at El Café Latino in Roppongi, playing salsa, bachata and merengue for the dancers from the booth at the back of the basement floor. You are from Caracas, Venezuela, married a Japanese woman and have lived in Tokyo for fifteen years; your Japanese is fluent but casual, and you shout over the music' })
  if (when !== 'happy') spots.push({ key: 'bartender-2', at: [bar2.a + 0.6, (bar2.b0 + bar2.b1) / 2], to: [bar2.a - 1, (bar2.b0 + bar2.b1) / 2], y, role: 'latinoStaff', female: true, look: tee })
  const rnd = (i: number) => Math.abs(Math.sin(i * 12.9898 + 78.233) * 43758.5) % 1
  // Upstairs at the bar.
  const upShare = when === 'happy' ? 0.45 : when === 'peak' ? 0.9 : 0.6
  plan.seats
    .filter((s) => s.where === 'bar1')
    .forEach((s, i) => {
      if (rnd(i + 3) < upShare) spots.push({ key: `bar1-${i}`, at: s.at, to: s.to, role: 'latinoGuest', female: i % 2 === 1, sit: true, lift: 0.3, group: `u${Math.floor(i / 2)}`, hold: latinoHold(rnd(i + 7)) })
    })
  const W = dance.a1 - dance.a0
  const H = dance.b1 - dance.b0
  const ma = (dance.a0 + dance.a1) / 2
  if (when === 'lesson') {
    // The teacher at the front by the DJ, facing two lines of students.
    spots.push({ key: 'teacher', at: [ma, dance.b1 - 0.3], to: [ma, dance.b0], y, role: 'latinoStaff', female: true, dance: 6, look: uniform('#c2185b', '#141414'), who: { name: 'ダニエラ', nameEn: 'Daniela', age: 36, occupation: 'salsa teacher at El Café Latino', spanish: 'native', english: 'conversational' }, job: 'Daniela (ダニエラ), the salsa teacher at El Café Latino in Roppongi, leading the beginners’ lesson on the basement dance floor: the basic step (quick, quick, slow), the cross-body lead and a right turn, counting “one, two, three… five, six, seven” in Spanish, English and Japanese. You came to Japan from Colombia years ago and teach in friendly Japanese mixed with a little English and Spanish' })
    let n = 0
    for (let row = 0; row < 2; row++)
      for (let a = dance.a0 + 0.6; a < dance.a1 - 0.5; a += 1.1) {
        n++
        spots.push({ key: `student-${n}`, at: [a, dance.b1 - 2.0 - row * 1.3], to: [a, dance.b1], y, role: 'latinoGuest', female: n % 2 === 0, dance: 6, group: `lesson` })
      }
  } else {
    // Couples on the floor.
    const pairs = Math.round((when === 'happy' ? 0.06 : when === 'social' ? 0.18 : when === 'peak' ? 0.3 : 0.16) * W * H)
    const taken: [number, number][] = []
    for (let i = 0, tries = 0; i < pairs && tries < 200; tries++) {
      const a = dance.a0 + 0.5 + rnd(tries * 2 + 11) * (W - 1)
      const b = dance.b0 + 0.6 + rnd(tries * 2 + 12) * (H - 1.2)
      if (taken.some(([x, z]) => Math.hypot(x - a, z - b) < 1.35)) continue
      taken.push([a, b])
      i++
      const along = rnd(tries + 99) < 0.4
      const [da, db] = along ? [0.3, 0] : [0, 0.3]
      const leadF = rnd(tries + 7) < 0.12
      spots.push({ key: `lead-${i}`, at: [a - da, b - db], to: [a + da, b + db], y, role: 'latinoGuest', female: leadF, dance: 4, group: `pair${i}` })
      spots.push({ key: `follow-${i}`, at: [a + da, b + db], to: [a - da, b - db], y, role: 'latinoGuest', female: !leadF, dance: 5, group: `pair${i}` })
    }
  }
  // Sitting out on the bench, standing at the bar downstairs.
  const benchShare = when === 'happy' ? 0.15 : when === 'lesson' ? 0.2 : when === 'peak' ? 0.6 : 0.4
  plan.seats
    .filter((s) => s.where === 'bench')
    .forEach((s, i) => {
      if (rnd(i + 51) < benchShare) spots.push({ key: `bench-${i}`, at: s.at, to: s.to, y, role: 'latinoGuest', female: rnd(i + 61) < 0.55, sit: true, group: s.g, hold: latinoHold(rnd(i + 67)) })
    })
  if (when !== 'happy')
    for (let k = 0, b = bar2.b0 + 0.4; b < bar2.b1 - 0.2; b += 0.9, k++)
      if (rnd(k + 81) < (when === 'peak' ? 0.85 : 0.5)) spots.push({ key: `bar2-${k}`, at: [bar2.a - 0.65, b], to: [bar2.a, b], y, role: 'latinoGuest', female: k % 2 === 0, group: `d${Math.floor(k / 2)}`, hold: latinoHold(rnd(k + 87)) })
  return castFrom(it, spots)
}
