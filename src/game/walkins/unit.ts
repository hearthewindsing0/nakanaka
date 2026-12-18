// 代官山UNIT (UNIT Daikanyama), The House building, 1-34-17 Ebisu-Nishi,
// two minutes from Daikanyama Station: a live house and club for about
// 600 people on three floors underground (B1 the café UNICE, B2 this
// hall, B3 the bar SALOON). From the venue's own photos and gig shots:
// black walls and ceiling, a light oak floor, a wide low stage across the
// end with a black curtain behind it, line-array speakers hung either
// side, lighting trusses overhead, a drink counter along one wall, coin
// lockers and the door desk by the way in.
//
// The game drops you straight into the B2 hall at street level (no
// stairs). Fitted to the building's outline: `a` along the front, `b` in.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace } from '../interior'
import data from './unit.json'
import { castFrom, findHost, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Spot } from './kit'
import type { Figure } from '../interiors/people'

export const UNIT = data
export const UNIT_H = 3.2
export const STAGE_H = 0.8

/** "UNIT" in OSM (GSI geocode of the address agrees within 4 m). */
const WHERE = { poi: /^UNIT$/, pin: { ebisu: [854.4, 1105.2] as [number, number] }, r: 12 }

export function unitFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'unit', mainStreet: true, at: 0.5, maxHalf: 9, maxDepth: 20, minLen: 8 }) : null
}

export const unitDoor = (map: GameMap | null, tiles: MapTile[]) => unitFront(map, tiles)?.door ?? null

export interface UnitPlan extends Plan {
  stage: { a0: number; a1: number; b0: number; b1: number }
  bar: { a: number; b0: number; b1: number }
  side: number
}

export function unitPlan(p: InteriorPlace): UnitPlan {
  const r = p.room ?? { a0: -8, a1: 8, depth: 18 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const door = { a0: -1.0, a1: 1.0 }
  const side = room.a1 > -room.a0 ? 1 : -1
  const wallS = side > 0 ? room.a1 : room.a0
  const wallO = side > 0 ? room.a0 : room.a1
  const inS = (d: number) => wallS - side * d
  const inO = (d: number) => wallO + side * d
  const boxes: Box[] = []
  const signs: Plan['signs'] = []
  const seats: Plan['seats'] = []
  // The stage across the far end, speakers either side of it.
  const sd = Math.min(4.2, D * 0.25)
  const stage = { a0: room.a0 + 0.8, a1: room.a1 - 0.8, b0: D - sd, b1: D }
  boxes.push({ kind: 'stage', a: (stage.a0 + stage.a1) / 2, b: (stage.b0 + stage.b1) / 2, ha: (stage.a1 - stage.a0) / 2, hb: sd / 2, h: STAGE_H, solid: false })
  boxes.push({ kind: 'edge', a: (stage.a0 + stage.a1) / 2, b: stage.b0 + 0.05, ha: (stage.a1 - stage.a0) / 2, hb: 0.05, h: STAGE_H })
  for (const s of [-1, 1]) boxes.push({ kind: 'speaker', a: s > 0 ? room.a1 - 0.45 : room.a0 + 0.45, b: stage.b0 + 0.2, ha: 0.4, hb: 0.5, h: 2.0 })
  boxes.push({ kind: 'monitor', a: (stage.a0 + stage.a1) / 2, b: stage.b0 + 0.4, ha: 1.6, hb: 0.25, h: 0.35, y: STAGE_H, solid: false })
  signs.push({ key: 'stage', a: (stage.a0 + stage.a1) / 2, b: stage.b0 - 0.8 })
  // The drink counter along the side wall, from the lockers to halfway.
  const bar = { a: inS(1.3), b0: 3.6, b1: Math.min(D * 0.55, stage.b0 - 3) }
  boxes.push({ kind: 'bar', a: bar.a, b: (bar.b0 + bar.b1) / 2, ha: 0.35, hb: (bar.b1 - bar.b0) / 2, h: 1.05 })
  boxes.push({ kind: 'backbar', a: inS(0.25), b: (bar.b0 + bar.b1) / 2, ha: 0.25, hb: (bar.b1 - bar.b0) / 2, h: 1.9 })
  signs.push({ key: 'bar', a: bar.a - side * 0.9, b: (bar.b0 + bar.b1) / 2 })
  // The door desk just inside, the lockers on the other side.
  boxes.push({ kind: 'desk', a: inS(1.6), b: 1.5, ha: 0.9, hb: 0.35, h: 1.0 })
  signs.push({ key: 'door', a: inS(1.6), b: 0.6 })
  boxes.push({ kind: 'lockers', a: inO(0.3), b: 2.4, ha: 0.3, hb: 1.6, h: 1.9 })
  signs.push({ key: 'lockers', a: inO(1.2), b: 2.4 })
  signs.push({ key: 'floors', a: 0, b: 1.2 })
  // The sound desk, back of the floor on the lockers side.
  boxes.push({ kind: 'pa', a: inO(2.0), b: Math.min(6.5, D * 0.4), ha: 1.0, hb: 0.6, h: 1.1 })
  // A rail of high stools along the lockers wall for those who sit out.
  for (let b = 5.0; b < stage.b0 - 2.5; b += 0.9) seats.push({ at: [inO(0.45), b], to: [inO(2), b], where: 'wall', g: 'wall' })
  return {
    room,
    floors: [
      { ...room, b0: 0.05, b1: stage.b0, y: 0 },
      { a0: room.a0, a1: stage.a0, b0: stage.b0, b1: D, y: 0 },
      { a0: stage.a1, a1: room.a1, b0: stage.b0, b1: D, y: 0 },
      { ...stage, y: STAGE_H },
    ],
    stairs: [],
    boxes,
    signs,
    seats,
    door,
    stage,
    bar,
    side,
  }
}

export function unitLayout(p: InteriorPlace) {
  return layoutOf(p, unitPlan(p), data.signs, '#e0e0e0')
}

/** Shut and dark by day (the crew setting up from the afternoon), a band
 *  in the evening, and at the weekend a club night till first train. */
export type UnitTime = 'dark' | 'setup' | 'live' | 'club'

export function unitTime(date: Date): UnitTime {
  const { m, wd } = tokyoTime(date)
  const fri = wd === 5 || wd === 6
  const lateNight = wd === 6 || wd === 0 // Saturday or Sunday morning
  if (m < 300 && lateNight) return 'club'
  if (m >= 1380 && fri) return 'club'
  if (m >= 1080 && m < 1320) return 'live'
  if (m >= 840 && m < 1080) return 'setup'
  return 'dark'
}

/** The door staff, a bar crew in black T-shirts, the PA, a four-piece on
 *  stage (or a DJ at the weekend), and the floor packed toward the
 *  front. */
export function unitCast(it: Interior, now: Date): Figure[] {
  const plan = unitPlan(it.place)
  const when = unitTime(now)
  const { stage, bar, side, room } = plan
  const black = uniform('#151517', '#1b1b1e')
  const wallS = side > 0 ? room.a1 : room.a0
  const wallO = side > 0 ? room.a0 : room.a1
  const sm = (stage.a0 + stage.a1) / 2
  const spots: Spot[] = []
  const behind = (bar.a + wallS) / 2
  if (when === 'dark') return castFrom(it, [{ key: 'crew', at: [sm + 1.5, stage.b0 - 1.2], to: [sm, stage.b0], role: 'unitStaff', female: false, look: black, job: 'a stagehand at UNIT, checking cables on an empty stage in the afternoon before tonight’s show' }])
  spots.push({ key: 'door', at: [wallS - side * 1.6, 2.05], to: [wallS - side * 1.6, 0.5], role: 'unitStaff', female: true, look: black, job: 'door staff at UNIT, checking tickets, taking the ¥600 drink charge, handing out drink tickets and stamping hands for re-entry' })
  spots.push({ key: 'pa', at: [wallO + side * 2.0, Math.min(6.5, room.b1 * 0.4) - 0.9], to: [sm, stage.b0], role: 'unitStaff', female: false, look: black, job: 'the sound engineer at UNIT’s mixing desk, at the back of the floor' })
  for (const k of [0.3, 0.7]) spots.push({ key: `bar${k}`, at: [behind, bar.b0 + (bar.b1 - bar.b0) * k], to: [bar.a, bar.b0 + (bar.b1 - bar.b0) * k], role: 'unitStaff', female: k < 0.5, look: black })
  if (when === 'setup') {
    spots.push({ key: 'band-check', at: [sm - 2, stage.b0 + 1.5], to: [sm - 2, stage.b0], y: STAGE_H, role: 'unitPlayer', female: false, job: 'a guitarist in tonight’s indie band, doing the soundcheck at UNIT' })
    return castFrom(it, spots)
  }
  // On stage.
  const players = when === 'club' ? [{ a: sm, job: 'the DJ at tonight’s club night at UNIT, between records, happy to chat about the music', f: false }] : [
    { a: sm, job: 'the singer and guitarist of a Japanese indie rock band playing UNIT tonight, chatting between the soundcheck and the set', f: true },
    { a: sm - 2.6, job: 'the guitarist of a Japanese indie rock band playing UNIT tonight', f: false },
    { a: sm + 2.6, job: 'the bassist of a Japanese indie rock band playing UNIT tonight', f: false },
    { a: sm + 0.2, job: 'the drummer of a Japanese indie rock band playing UNIT tonight', f: false, back: true },
  ]
  players.forEach((pl, i) => spots.push({ key: `p${i}`, at: [pl.a, stage.b0 + ('back' in pl ? 2.8 : 1.2)], to: [pl.a, stage.b0 - 3], y: STAGE_H, role: 'unitPlayer', female: pl.f, job: pl.job }))
  // The crowd: packed toward the stage and thinning out behind, scattered
  // (no rows), most looking at the stage, friends turned to each other.
  const depth = when === 'club' ? 6 : 7
  const rnd = (k: number) => Math.abs(Math.sin(k * 12.9898 + 78.233) * 43758.5453) % 1
  const front = stage.b0 - 1.0
  const back = Math.max(4.5, front - (depth - 1) * 0.95)
  const placed: [number, number][] = []
  for (let k = 0, tries = 0; tries < 900 && placed.length < 70; tries++) {
    const at: [number, number] = [stage.a0 + 0.5 + rnd(tries * 1.31) * (stage.a1 - stage.a0 - 1), back + rnd(tries * 2.17 + 0.5) * (front - back)]
    // Thick at the front, thinning toward the back.
    const t = (front - at[1]) / Math.max(0.1, front - back)
    if (rnd(tries * 3.7 + 1) > 0.95 - t * 0.6) continue
    if (Math.abs(at[0] - (bar.a - side * 0.6)) < 0.8) continue
    if (placed.some(([a, b]) => Math.hypot(a - at[0], b - at[1]) < 0.62)) continue
    placed.push(at)
    k++
    // Where they look: the stage, a step either side of the middle; one
    // in seven turned to the person beside them.
    const chat = rnd(k * 4.1) < 0.14
    const to: [number, number] = chat ? [at[0] + (rnd(k * 6.7) < 0.5 ? -1 : 1), at[1] + (rnd(k * 8.3) - 0.5) * 0.8] : [sm + (at[0] - sm) * 0.35 + (rnd(k * 9.1) - 0.5) * 2.4, stage.b1]
    spots.push({ key: `c${k}`, at, to, role: 'unitGuest', female: k % 2 === 0, group: chat || k % 5 === 0 ? `c${Math.round(at[0] / 2)}-${Math.round(at[1] / 2)}` : undefined })
  }
  // A few at the bar and on the stools by the wall.
  for (const k of [0.2, 0.55, 0.85]) spots.push({ key: `atbar${k}`, at: [bar.a - side * 0.75, bar.b0 + (bar.b1 - bar.b0) * k], to: [bar.a, bar.b0 + (bar.b1 - bar.b0) * k], role: 'unitGuest', female: k > 0.5, group: k > 0.5 ? 'bar' : undefined })
  plan.seats.forEach((s, i) => {
    if (i % 3 === 0) spots.push({ key: `w${i}`, at: s.at, to: s.to, role: 'unitGuest', female: i % 2 === 0 })
  })
  return castFrom(it, spots)
}
