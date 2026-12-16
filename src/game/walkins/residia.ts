// レジディア六本木檜町公園 (Residia Roppongi Hinokichokoen), 6-19-50 Akasaka:
// an eight-storey rental block of 1999 (RC, beige tile with brown bands,
// white balcony panels) a short walk up from Hinokicho Park. The place you
// can rent an apartment in.
//
// As in the listing photos (e-housing.jp, 2026): you go in off the street
// down a corridor of granite pillars on terracotta tiles under wall lamps,
// through a glass automatic door into the windbreak (風除室) with the
// autolock panel and the mailboxes, and through dark wood double doors
// that only a resident's key (or someone letting you in) opens. Then the
// lobby: the manager's window (日勤管理人), the delivery lockers, a sofa,
// the notice board, and the elevator. On 2F, an inside corridor and unit
// 212: the vacant 1LDK of 31.15 m² facing north-east (rent ¥174,000 +
// ¥20,000 management fee, deposit one month, no key money). Its layout
// follows the listing's floor plan: the entrance with the shoe cupboard, a
// hall past the 3.5-mat bedroom (sliding door, closet and a little
// counter), the bath and the washroom with the toilet on one side, the
// corridor kitchen (two burners) on the other, then the 9-mat living room
// and the balcony.
//
// Local meters from the street door: `a` along the front (+a to your left
// as you face the building), `b` into it. The unit is on the side of the
// lobby with more building (`side`); everything there is written as
// side * (distance from the middle).
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorLayout, InteriorLock, InteriorPlace } from '../interior'
import type { Lift } from '../elevator'
import type { Figure } from '../interiors/people'
import data from './residia.json'
import { castFrom, findHost, frameOf, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Rect, type Spot } from './kit'
import { useHome } from '../../state/home'

export const RESIDIA = data

/** Floor to floor, and the walls' height (cut low, for the camera). */
export const FLOOR_H = 3.0
export const RESIDIA_H = 2.7

/** The building: the e-housing listing's map pin (35.6680836,
 *  139.7333624). Its street front (the long wall along the road) faces
 *  about map west. */
const WHERE = { pin: { roppongi: [1444.6, 542.3] as [number, number] }, r: 14 }

export function residiaFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'residia', at: 0.78, minLen: 12, maxHalf: 9, maxDepth: 20, facing: [-1, 0.2] }) : null
}

export const residiaDoor = (map: GameMap | null, tiles: MapTile[]) => residiaFront(map, tiles)?.door ?? null

export interface ResidiaPlan extends Plan {
  side: number
  /** Ground floor. */
  colonnade: Rect
  windbreak: Rect
  lobby: Rect
  office: Rect
  car: Rect
  shaft: Rect
  /** The autolock doors (b), and the glass automatic door before them. */
  lockB: number
  glassB: number
  /** 2F: the elevator hall and the corridor, unit 212, its balcony. */
  hall: Rect
  corridor: Rect
  unit: Rect
  balcony: Rect
  /** Unit 212's front door (a, its half width) on the corridor wall. */
  unitDoor: { a: number; half: number }
  /** Rooms in the unit. */
  rooms: { genkan: Rect; bedroom: Rect; bath: Rect; wash: Rect; kitchen: Rect; ldk: Rect }
  /** Wall pieces: thin boxes, on their floor (y). */
  walls: Box[]
  /** Where people stand. */
  spots: Record<'agentLobby' | 'agentUnit' | 'manager' | 'mail' | 'sofa' | 'lift' | 'lobbyTalk', [number, number]>
  /** The viewing's stops in unit 212: where Mori-san stands to show each
   *  room, and where you stand to look at it with her. */
  stops: Record<TourStop, { agent: [number, number]; you: [number, number] }>
  /** The unit's hall (a), between the genkan (b1) and the living room (b0):
   *  the way between the stops. */
  hallWay: { a: number; b0: number; b1: number }
}

export type TourStop = 'genkan' | 'ldk' | 'kitchen' | 'bath' | 'bedroom' | 'window'

const R = (a0: number, a1: number, b0: number, b1: number): Rect => ({ a0: Math.min(a0, a1), a1: Math.max(a0, a1), b0, b1 })

export function residiaPlan(p: InteriorPlace): ResidiaPlan {
  const r = p.room ?? { a0: -6, a1: 9, depth: 18 }
  const side = r.a1 >= -r.a0 ? 1 : -1
  const S = (x: number) => side * x
  // How much room the lobby has toward the far side (the manager's office).
  const farRoom = Math.max(3.2, Math.min(4.6, side > 0 ? -r.a0 - 0.2 : r.a1 - 0.2))
  const colonnade = R(-1.4, 1.4, 0, 5.5)
  const glassB = 5.5
  const windbreak = R(-1.6, 1.6, 5.5, 8.0)
  const lockB = 8.0
  const lobby = R(S(-farRoom), S(4.6), 8.0, 15.0)
  const office = R(S(-farRoom), S(-farRoom + 1.7), 8.0, 11.2)
  const car = R(-0.75, 0.75, 15.0, 16.5)
  const shaft = R(-0.9, 0.9, 15.0, 16.7)
  const Y = FLOOR_H
  const hall = R(-1.5, 1.5, 13.0, 15.0)
  const corridor = R(S(-1.5), S(7.6), 13.0, 14.6)
  const unit = R(S(2.2), S(6.0), 3.4, 13.0)
  const balcony = R(S(2.2), S(6.0), 2.3, 3.4)
  const unitDoor = { a: S(5.2), half: 0.45 }
  const rooms = {
    genkan: R(S(4.6), S(6.0), 12.0, 13.0),
    bedroom: R(S(2.2), S(4.4), 10.2, 13.0),
    bath: R(S(2.2), S(3.9), 8.5, 10.2),
    wash: R(S(2.2), S(3.9), 7.0, 8.5),
    kitchen: R(S(5.3), S(6.0), 7.2, 9.8),
    ldk: R(S(2.2), S(6.0), 3.4, 7.0),
  }
  const walls: Box[] = []
  // A wall from (x0, b0) to (x1, b1) in side-distance, axis-aligned.
  const wallX = (x0: number, x1: number, b: number, y = 0, h = RESIDIA_H) => {
    const [a0, a1] = [S(x0), S(x1)].sort((m, n) => m - n)
    walls.push({ kind: 'wall', a: (a0 + a1) / 2, b, ha: (a1 - a0) / 2, hb: 0.06, h, y })
  }
  const wallB = (x: number, b0: number, b1: number, y = 0, h = RESIDIA_H) => walls.push({ kind: 'wall', a: S(x), b: (b0 + b1) / 2, ha: 0.06, hb: (b1 - b0) / 2, h, y })
  const wallA0 = (a0: number, a1: number, b: number, y = 0) => walls.push({ kind: 'wall', a: (a0 + a1) / 2, b, ha: (a1 - a0) / 2, hb: 0.06, h: RESIDIA_H, y })
  const wallBa = (a: number, b0: number, b1: number, y = 0) => walls.push({ kind: 'wall', a, b: (b0 + b1) / 2, ha: 0.06, hb: (b1 - b0) / 2, h: RESIDIA_H, y })
  // Ground floor. The colonnade's sides; the windbreak's sides; the
  // glass door's frame; the wood doors' frame (either side of the door).
  wallBa(colonnade.a0 - 0.1, 0.3, glassB)
  wallBa(colonnade.a1 + 0.1, 0.3, glassB)
  wallA0(colonnade.a0 - 0.1, -0.9, glassB)
  wallA0(0.9, colonnade.a1 + 0.1, glassB)
  wallA0(windbreak.a0, -0.85, lockB)
  wallA0(0.85, windbreak.a1, lockB)
  // The lobby's front wall either side of the windbreak.
  wallA0(lobby.a0, windbreak.a0, lockB)
  wallA0(windbreak.a1, lobby.a1, lockB)
  // The manager's office: its lobby-side wall (the window counter is in
  // it) and its back.
  wallB(-farRoom + 1.7, 8.0, 11.2)
  wallX(-farRoom, -farRoom + 1.7, 11.2)
  // The shaft round the car, on both floors (open in front).
  for (const y of [0, Y]) {
    wallBa(shaft.a0, shaft.b0, shaft.b1, y)
    wallBa(shaft.a1, shaft.b0, shaft.b1, y)
    wallA0(shaft.a0, shaft.a1, shaft.b1, y)
  }
  // 2F. The corridor's front wall (unit 212's door in it); the hall's
  // other side.
  wallX(2.2, 5.2 - 0.45, 13.0, Y)
  wallX(5.2 + 0.45, 7.6, 13.0, Y)
  wallX(-1.5, -0.9, 15.0, Y)
  wallX(1.5, 7.6, 14.6, Y)
  wallB(1.5, 14.6, 15.0, Y)
  // Unit 212: its sides; inside, round the bedroom (sliding door on the
  // hall), the bath and washroom (door on the hall), the kitchen's end.
  wallB(2.2, 3.4, 13.0, Y)
  wallB(6.0, 3.4, 13.0, Y)
  wallB(4.4, 10.2, 10.9, Y)
  wallB(4.4, 11.8, 13.0, Y)
  wallX(2.2, 4.4, 10.2, Y)
  wallB(3.9, 7.0, 7.4, Y)
  wallB(3.9, 8.2, 10.2, Y)
  wallX(2.2, 3.9, 8.5, Y, 2.2)
  wallX(2.2, 3.9, 7.0, Y)
  // The living room's window wall, with the glass door to the balcony.
  wallX(2.2, 3.6, 3.4, Y, 0.9)
  wallX(4.4, 6.0, 3.4, Y, 0.9)
  const box = (kind: string, x: number, b: number, ha: number, hb: number, h: number, y = 0, more: Partial<Box> = {}): Box => ({ kind, a: S(x), b, ha, hb, h, y, ...more })
  const boxes: Box[] = [
    ...walls,
    // Ground floor.
    { kind: 'panel', a: -1.45, b: 6.6, ha: 0.14, hb: 0.32, h: 1.35 },
    { kind: 'mailboxes', a: 1.42, b: 7.2, ha: 0.18, hb: 0.75, h: 1.75 },
    box('counter', -farRoom + 1.7, 9.6, 0.25, 0.9, 1.05),
    box('lockers', 4.35, 10.2, 0.25, 1.2, 1.9),
    box('sofa', 2.9, 12.8, 0.9, 0.38, 0.75),
    box('table', 2.9, 12.0, 0.55, 0.3, 0.4),
    box('plant', -farRoom + 0.45, 14.5, 0.3, 0.3, 1.4),
    box('board', -farRoom + 0.12, 12.6, 0.08, 0.7, 1.9),
    box('desk', -farRoom + 0.45, 9.2, 0.35, 0.8, 0.75),
    // 2F: unit 212.
    box('shoebox', 5.85, 12.4, 0.15, 0.55, 1.0, Y),
    box('closet', 2.5, 11.6, 0.3, 1.2, 2.3, Y),
    box('bedcounter', 3.3, 12.75, 0.9, 0.2, 0.75, Y),
    box('tub', 3.05, 9.4, 0.8, 0.45, 0.55, Y),
    box('sink', 2.5, 7.75, 0.27, 0.35, 0.85, Y),
    box('toilet', 3.45, 7.75, 0.22, 0.32, 0.45, Y),
    box('washer', 2.5, 7.25, 0.27, 0.22, 0.2, Y, { solid: false }),
    box('kitchen', 5.7, 8.5, 0.3, 1.25, 0.88, Y),
    box('fridge', 5.7, 7.4, 0.3, 0.3, 1.6, Y, { solid: false }),
    box('aircon', 4.1, 3.6, 0.4, 0.12, 0.3, Y + 2.15, { solid: false }),
  ]
  const signs: Plan['signs'] = [
    { key: 'entrance', a: 0, b: 1.2 },
    { key: 'autolock', a: -1.0, b: 6.8 },
    { key: 'mailboxes', a: 0.9, b: 7.2 },
    { key: 'manager', a: S(-farRoom + 2.4), b: 9.6 },
    { key: 'lockers', a: S(3.6), b: 10.2 },
    { key: 'board', a: S(-farRoom + 0.8), b: 12.6 },
    { key: 'elevator', a: 0, b: 14.3 },
    { key: 'unit', a: S(5.2), b: 13.8, y: Y },
    { key: 'genkan', a: S(5.3), b: 12.5, y: Y },
    { key: 'bedroom', a: S(3.3), b: 11.4, y: Y },
    { key: 'bath', a: S(3.05), b: 9.4, y: Y },
    { key: 'toilet', a: S(3.0), b: 7.75, y: Y },
    { key: 'kitchen', a: S(5.0), b: 8.5, y: Y },
    { key: 'ldk', a: S(4.1), b: 5.2, y: Y },
    { key: 'balcony', a: S(4.1), b: 2.8, y: Y },
  ]
  const floors = [
    { ...colonnade, b0: 0.05, y: 0 },
    { ...windbreak, y: 0 },
    { ...lobby, y: 0 },
    { ...car, b0: car.b0 - 0.1, y: 0 },
    { ...hall, y: Y },
    { ...corridor, y: Y },
    { ...unit, y: Y },
    { ...balcony, y: Y },
    { ...car, b0: car.b0 - 0.1, y: Y },
  ]
  return {
    room: R(lobby.a0, lobby.a1, 0, shaft.b1),
    floors,
    stairs: [],
    boxes,
    signs,
    seats: [],
    door: { a0: -1.3, a1: 1.3 },
    side,
    colonnade,
    windbreak,
    lobby,
    office,
    car,
    shaft,
    lockB,
    glassB,
    hall,
    corridor,
    unit,
    balcony,
    unitDoor,
    rooms,
    walls,
    spots: {
      agentLobby: [0.55, 6.1],
      agentUnit: [S(2.8), 5.6],
      manager: [S(-farRoom + 1.15), 10.5],
      mail: [0.75, 7.2],
      sofa: [S(2.9), 13.3],
      lift: [S(-1.2), 14.2],
      lobbyTalk: [S(1.9), 11.0],
    },
    stops: {
      genkan: { agent: [S(5.35), 12.4], you: [S(4.95), 11.2] },
      ldk: { agent: [S(3.1), 4.5], you: [S(4.9), 6.2] },
      kitchen: { agent: [S(4.6), 6.6], you: [S(4.2), 5.0] },
      bath: { agent: [S(4.75), 8.1], you: [S(4.6), 6.3] },
      bedroom: { agent: [S(3.4), 11.3], you: [S(4.95), 11.35] },
      window: { agent: [S(4.0), 4.1], you: [S(4.4), 5.7] },
    },
    hallWay: { a: S(4.95), b0: 6.8, b1: 12.3 },
  }
}

export function residiaLayout(p: InteriorPlace): InteriorLayout {
  const plan = residiaPlan(p)
  const base = layoutOf(p, plan, data.signs, '#8a5a3c')
  const toMap = frameOf(p)
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const { car } = plan
  const lift: Lift = { id: 'residia', x: p.x, y: p.y, ux: p.ux, uy: p.uy, a0: car.a0 + 0.15, a1: car.a1 - 0.15, b0: car.b0 + 0.2, b1: car.b1, stops: [p.z, p.z + FLOOR_H] }
  // The two locked doors: the autolock (into the lobby is +b) and unit
  // 212's (into the flat is -b). Lanes run along a.
  const lock = (id: string, a: number, b: number, w: number, z: number, paid: number): InteriorLock => {
    const [x, y] = toMap(a, b)
    return { id, x, y, ax: ux, ay: uy, w, z, paid }
  }
  return {
    ...base,
    lifts: [lift],
    locks: [lock('residia:autolock', 0, plan.lockB, 1.7, p.z, 1), lock('residia:212', plan.unitDoor.a, plan.unit.b1, plan.unitDoor.half * 2, p.z + FLOOR_H, -1)],
  }
}

/** Where you are in the building: on the street side of the autolock,
 *  in the lobby, on 2F, or in unit 212. */
export function residiaWhere(it: Interior, x: number, y: number, z: number): 'out' | 'entry' | 'lobby' | 'upstairs' | 'unit' {
  const plan = residiaPlan(it.place)
  const len = Math.hypot(it.place.ux, it.place.uy) || 1
  const ux = it.place.ux / len
  const uy = it.place.uy / len
  const dx = x - it.place.x
  const dy = y - it.place.y
  const a = dx * ux + dy * uy
  const b = -dx * uy + dy * ux
  const rel = z - it.z
  if (rel > FLOOR_H - 0.6) {
    const u = plan.unit
    return a >= u.a0 && a <= u.a1 && b >= plan.balcony.b0 && b <= u.b1 - 0.05 ? 'unit' : 'upstairs'
  }
  if (b < 0) return 'out'
  return b < plan.lockB ? 'entry' : 'lobby'
}

/** Tokyo time, for who's in: the letting agent is there for viewings
 *  10:00–19:00 except Wednesdays (estate agents' day off); the day-shift
 *  manager (日勤) 9:00–17:00 weekdays, to 12:00 on Saturdays; residents
 *  going out in the morning and coming home in the evening. */
export type ResidiaTime = { agent: boolean; manager: boolean; when: 'morning' | 'day' | 'evening' | 'night' }

export function residiaHours(date: Date): ResidiaTime {
  const { wd, m } = tokyoTime(date)
  const agent = wd !== 3 && m >= 600 && m < 1140
  const manager = (wd >= 1 && wd <= 5 && m >= 540 && m < 1020) || (wd === 6 && m >= 540 && m < 720)
  const when = m >= 420 && m < 570 ? 'morning' : m >= 570 && m < 1080 ? 'day' : m >= 1080 && m < 1380 ? 'evening' : 'night'
  return { agent, manager, when }
}

export function residiaTime(date: Date) {
  const h = residiaHours(date)
  const home = useHome.getState()
  return `${h.agent ? 'a' : ''}${h.manager ? 'm' : ''}${h.when}:${home.viewing ? 'v' : ''}${home.rented ? 'r' : ''}${home.stop ?? ''}`
}

/** The letting agent: always the same person. */
export const AGENT: NonNullable<Figure['who']> = {
  name: '森 美咲',
  family: '森',
  nameEn: 'Misaki Mori',
  age: 29,
  occupation: 'letting agent at ひのき不動産 (Hinoki Real Estate), an estate agency in Akasaka',
  voice: '九州そら',
  english: 'little',
  chatty: true,
}
export const AGENT_JOB =
  'Misaki Mori (森美咲), 29, a letting agent at ひのき不動産 (Hinoki Real Estate, a small agency in Akasaka), showing the vacant unit 212 at Residia Roppongi Hinokichokoen (レジディア六本木檜町公園, 6-19-50 Akasaka): a 1LDK of 31.15 m² on 2F facing north-east, rent ¥174,000 plus ¥20,000 management fee. You are warm, organized and patient with foreigners, speak clear polite Japanese (です/ます, some keigo) and a little English when someone is really stuck. You love explaining how renting in Japan works'

/** The day-shift building manager. */
export const MANAGER: NonNullable<Figure['who']> = {
  name: '山田 正雄',
  family: '山田',
  nameEn: 'Masao Yamada',
  age: 67,
  occupation: 'day-shift building manager (日勤管理人) at Residia Roppongi Hinokichokoen',
  voice: '麒ヶ島宗麟',
  english: 'none',
}
export const MANAGER_JOB =
  'Masao Yamada (山田正雄), 67, the day-shift building manager (日勤管理人) at Residia Roppongi Hinokichokoen, an apartment building in Akasaka. Retired from a trading company, you sit at the window by the lobby, keep the place spotless, and are strict but kind about the rubbish rules. You speak polite, slightly old-fashioned Japanese and no English'

/** Who's in: the agent (in the lobby, or up in unit 212 during a viewing),
 *  the manager at his window, and residents. */
export function residiaCast(it: Interior, now: Date): Figure[] {
  const plan = residiaPlan(it.place)
  const h = residiaHours(now)
  const home = useHome.getState()
  const { spots: P } = plan
  const suit = uniform('#2b3445', '#232833')
  const grey = uniform('#6d7378', '#3c4045')
  const S = plan.side
  const out: Figure[] = []
  const spots: Spot[] = []
  if (h.manager) spots.push({ key: 'manager', at: P.manager, to: [P.manager[0] + S * 2, P.manager[1]], role: 'buildingManager', female: false, look: grey, job: MANAGER_JOB })
  if (h.when === 'morning') spots.push({ key: 'resident-out', at: P.lift, to: [0, 6], role: 'resident', female: true, job: 'on the way out to work from Residia Roppongi Hinokichokoen, the apartment building you live in in Akasaka' })
  if (h.when === 'evening') {
    spots.push({ key: 'resident-mail', at: P.mail, to: [1.42, 7.2], role: 'resident', female: false, job: 'just home from work, checking the mailbox at Residia Roppongi Hinokichokoen, the apartment building you live in in Akasaka' })
    spots.push({ key: 'resident-lift', at: P.lift, to: [0, 15], role: 'resident', female: true, job: 'coming home with shopping to Residia Roppongi Hinokichokoen, the apartment building you live in in Akasaka' })
  }
  if (h.when === 'day') spots.push({ key: 'resident-sofa', at: P.sofa, to: [P.sofa[0], 12.0], role: 'resident', female: true, sit: false, job: 'waiting in the lobby of Residia Roppongi Hinokichokoen (where you live) for a parcel delivery' })
  const figs = castFrom(it, spots)
  for (const f of figs) {
    if (f.key === 'manager') out.push({ ...f, who: MANAGER })
    else out.push(f)
  }
  if (h.agent || home.viewing) {
    const stop = home.viewing && home.stop ? plan.stops[home.stop as TourStop] : null
    const at = stop ? stop.agent : home.viewing ? P.agentUnit : P.agentLobby
    const to: [number, number] = stop ? stop.you : home.viewing ? [P.agentUnit[0] + 1.8 * S, 9] : [0, 6]
    const [agent] = castFrom(it, [{ key: 'agent', at, to, y: home.viewing ? FLOOR_H : 0, role: 'estateAgent', female: true, look: suit, job: AGENT_JOB }])
    if (agent) out.push({ ...agent, who: AGENT })
  }
  return out
}

/** The walk to a stop of the viewing, in map meters: into the hall, along
 *  it, and on to where you stand there. Also where she is, to face. */
export function tourWalk(it: Interior, x: number, y: number, stop: TourStop) {
  const plan = residiaPlan(it.place)
  const toMap = frameOf(it.place)
  const [a, b] = toLocalOf(it, x, y)
  const { you, agent } = plan.stops[stop]
  const w = plan.hallWay
  const clamp = (v: number) => Math.min(w.b1, Math.max(w.b0, v))
  const path: [number, number][] = []
  // Already beside it (in the same room): straight there.
  if (Math.hypot(a - you[0], b - you[1]) > 1.2) {
    path.push(toMap(w.a, clamp(b)))
    path.push(toMap(w.a, clamp(you[1])))
  }
  path.push(toMap(you[0], you[1]))
  return { path, agent: toMap(agent[0], agent[1]) }
}

/** Map meters to the place's own frame (a along the front, b in). */
function toLocalOf(it: Interior, x: number, y: number): [number, number] {
  const p = it.place
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const dx = x - p.x
  const dy = y - p.y
  return [dx * ux + dy * uy, -dx * uy + dy * ux]
}

/** Unit 212's spots in map meters (for tests and the panel). */
export function unitCenter(it: Interior) {
  const plan = residiaPlan(it.place)
  const [x, y] = frameOf(it.place)((plan.unit.a0 + plan.unit.a1) / 2, 6)
  return { x, y, z: it.z + FLOOR_H }
}
