// KAMASUTRA, a club for foreign customers on the 4th floor of a narrow
// building on Gaien-Higashi-dori, past Gas Panic toward Tokyo Tower (closed
// since; placed from Henry's memory). No photo or listing of it survives
// online, so the room follows Henry's description (2026-12-13): a dark
// room with a stage and a pole, round booths with black leather couches, a
// bar, private rooms and a small restroom at the back. You get there the
// way you get to most Roppongi bars: through a small hall off the street
// and up in the elevator (elevator.ts).
//
// Local meters from the street door (see landmarks/Kamasutra.tsx): `a`
// along the front, `b` into the building. The elevator is by the door;
// the club spreads out to one side of it (`side`, +1 = toward +a), so in
// the plan below every a is written as side * (distance from the
// elevator's middle).
import type { InteriorLayout, InteriorPlace } from '../interior'
import type { Lift } from '../elevator'
import { toMap } from './antnbee'
import data from './kamasutra.json'

export const KAMASUTRA = data

export type SignKey = keyof typeof data.signs

/** Floor to floor (meters), and the club's floor (0 = street level). */
export const FLOOR_H = 3.0
export const CLUB_LEVEL = 3
/** The club room: along a (from the elevator's middle) and b. */
export const CLUB_W = 9.4
export const CLUB_D = 9.6
/** The street hall and the car (half width, from the door's middle). */
const HALL_HALF = 0.8
const CAR = { a: 0.7, b0: 3.1, b1: 4.6 }
/** The shaft round the car. */
const SHAFT = { a: 0.85, b0: 3.02, b1: 4.75 }
const NEAR = -0.95

export interface Box {
  kind: 'stage' | 'booth' | 'counter' | 'host' | 'wall' | 'vipSofa' | 'toilet' | 'sink'
  a: number
  b: number
  /** Half sizes along a and b. */
  ha: number
  hb: number
  h: number
  /** For a booth: which way its open side faces (radians in the a-b plane, 0 = +b). */
  open?: number
}

export interface PlanSign {
  key: SignKey
  a: number
  b: number
  level: number
}

export interface KamasutraPlan {
  side: 1 | -1
  /** The club's walls (true a). */
  room: { a0: number; a1: number; b0: number; b1: number }
  hall: { a0: number; a1: number; b1: number }
  car: { a0: number; a1: number; b0: number; b1: number }
  shaft: { a0: number; a1: number; b0: number; b1: number }
  stage: { a: number; b: number; r: number; h: number }
  booths: { a: number; b: number; open: number }[]
  counter: Box
  host: Box
  /** The restroom and the two private rooms: their walls' insides. */
  toilet: { a0: number; a1: number; b0: number; b1: number; door: [number, number] }
  vips: { a0: number; a1: number; b0: number; b1: number; door: [number, number] }[]
  /** Walls you bump into (thin boxes), on the club floor. */
  walls: Box[]
  boxes: Box[]
  signs: PlanSign[]
  door: { a0: number; a1: number }
  ramp: { b0: number; b1: number; w: number }
}

/** Which way the club spreads from the elevator: toward the longer end of
 *  the building's front. */
export function clubSide(p: InteriorPlace): 1 | -1 {
  const r = p.room
  if (!r) return 1
  return r.a1 >= -r.a0 ? 1 : -1
}

export function kamasutraPlan(p: InteriorPlace): KamasutraPlan {
  const s = clubSide(p)
  const A = (x: number) => s * x
  const span = (x0: number, x1: number): [number, number] => [Math.min(A(x0), A(x1)), Math.max(A(x0), A(x1))]
  const rect = (x0: number, x1: number, b0: number, b1: number) => {
    const [a0, a1] = span(x0, x1)
    return { a0, a1, b0, b1 }
  }
  const W = CLUB_W
  const D = CLUB_D
  const far = W + NEAR
  const room = rect(NEAR, far, 0, D)
  const box = (kind: Box['kind'], x: number, b: number, ha: number, hb: number, h: number, extra: Partial<Box> = {}): Box => ({ kind, a: A(x), b, ha, hb, h, ...extra })
  // The stage, a round one in the middle with the pole, the booths round
  // it, open toward it.
  const stage = { a: A(3.7), b: 4.6, r: 1.25, h: 0.35 }
  const boothAt = (x: number, b: number) => ({ a: A(x), b, open: Math.atan2(stage.a - A(x), stage.b - b) })
  const booths = [boothAt(3.3, 1.25), boothAt(6.2, 1.25), boothAt(7.3, 4.5)]
  // Along the back: the restroom in the corner behind the elevator, the
  // bar, then the two private rooms.
  const toiletR = rect(NEAR, 0.75, D - 2.0, D)
  const toilet = { ...toiletR, door: span(-0.55, 0.3) }
  const counter = box('counter', 2.5, D - 1.35, 1.25, 0.28, 1.05)
  const vipW = (far - 4.6) / 2
  const vips = [0, 1].map((i) => {
    const x0 = 4.6 + i * vipW
    const r = rect(x0, x0 + vipW, D - 2.4, D)
    return { ...r, door: span(x0 + 0.35, x0 + 1.25) }
  })
  const host = box('host', 1.55, 0.75, 0.35, 0.25, 1.05)
  // The walls inside the club: round the restroom and the private rooms
  // (gaps for their doors), and the elevator shaft's sides and back.
  const walls: Box[] = []
  const wallA = (x0: number, x1: number, b: number) => {
    const [a0, a1] = span(x0, x1)
    walls.push({ kind: 'wall', a: (a0 + a1) / 2, b, ha: (a1 - a0) / 2, hb: 0.05, h: 2.6 })
  }
  const wallB = (x: number, b0: number, b1: number) => walls.push({ kind: 'wall', a: A(x), b: (b0 + b1) / 2, ha: 0.05, hb: (b1 - b0) / 2, h: 2.6 })
  // Restroom: front wall with its door, side wall.
  wallA(NEAR, -0.55, D - 2.0)
  wallA(0.3, 0.75, D - 2.0)
  wallB(0.75, D - 2.0, D)
  // Private rooms: the side wall by the bar, the wall between them, and
  // their fronts with the curtained doors.
  wallB(4.6, D - 2.4, D)
  wallB(4.6 + vipW, D - 2.4, D)
  for (let i = 0; i < 2; i++) {
    const x0 = 4.6 + i * vipW
    wallA(x0, x0 + 0.35, D - 2.4)
    wallA(x0 + 1.25, x0 + vipW, D - 2.4)
  }
  const shaft = rect(-SHAFT.a, SHAFT.a, SHAFT.b0, SHAFT.b1)
  const car = rect(-CAR.a, CAR.a, CAR.b0, CAR.b1)
  const boxes: Box[] = [
    { kind: 'stage', a: stage.a, b: stage.b, ha: stage.r, hb: stage.r, h: stage.h },
    ...booths.map((bt) => ({ kind: 'booth' as const, a: bt.a, b: bt.b, ha: 1.05, hb: 1.05, h: 0.85, open: bt.open })),
    counter,
    host,
    box('toilet', -0.45, D - 0.45, 0.22, 0.32, 0.45),
    box('sink', 0.45, D - 0.3, 0.2, 0.2, 0.85),
    ...vips.map((v) => ({ kind: 'vipSofa' as const, a: (v.a0 + v.a1) / 2, b: v.b1 - 0.45, ha: (v.a1 - v.a0) / 2 - 0.2, hb: 0.35, h: 0.8 })),
  ]
  const at = (key: SignKey, x: number, b: number, level = CLUB_LEVEL): PlanSign => ({ key, a: A(x), b, level })
  const signs: PlanSign[] = [
    { key: 'tenants', a: -HALL_HALF + 0.15, b: 1.6, level: 0 },
    at('lift', 0, CAR.b0 - 0.3, 0),
    at('register', 1.55, 0.5),
    at('system', 1.0, 2.2),
    at('stage', 3.7, 4.6),
    at('bar', 2.5, D - 1.7),
    at('vip', 4.6 + vipW, D - 2.6),
    at('toilet', -0.1, D - 2.2),
  ]
  return {
    side: s,
    room,
    hall: { ...rect(-HALL_HALF, HALL_HALF, 0, 0), b1: CAR.b0 + 0.05 },
    car,
    shaft,
    stage,
    booths,
    counter,
    host,
    toilet,
    vips,
    walls,
    boxes,
    signs,
    door: { a0: -0.65, a1: 0.65 },
    ramp: { b0: -0.7, b1: 0.3, w: 1.3 },
  }
}

/** The walkable layout, in map meters. */
export function kamasutraLayout(p: InteriorPlace): InteriorLayout {
  const plan = kamasutraPlan(p)
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const z = p.z
  const top = z + CLUB_LEVEL * FLOOR_H
  const { room, hall, car, shaft, ramp } = plan
  const rect = (a0: number, b0: number, a1: number, b1: number) => [toMap(p, a0, b0), toMap(p, a1, b0), toMap(p, a1, b1), toMap(p, a0, b1)].flat()
  const [ax, ay] = toMap(p, 0, ramp.b0)
  const [bx, by] = toMap(p, 0, ramp.b1)
  const floors: InteriorLayout['floors'] = [
    // Street level: the hall, and the car.
    { kind: 'corridor', z, p: rect(hall.a0, 0.05, hall.a1, hall.b1) },
    { kind: 'corridor', z, p: rect(car.a0, car.b0 - 0.1, car.a1, car.b1) },
    // The club: all of it but the shaft (in front, to the side, behind),
    // and the car.
    { kind: 'concourse', z: top, p: rect(room.a0, 0.05, room.a1, shaft.b0) },
    { kind: 'concourse', z: top, p: rect(plan.side > 0 ? shaft.a1 : room.a0, 0.05, plan.side > 0 ? room.a1 : shaft.a0, room.b1) },
    { kind: 'concourse', z: top, p: rect(room.a0, shaft.b1, room.a1, room.b1) },
    { kind: 'corridor', z: top, p: rect(car.a0, car.b0 - 0.1, car.a1, car.b1) },
  ]
  const ramps: InteriorLayout['ramps'] = [{ kind: 'stairs', exit: 1, ax, ay, bx, by, w: ramp.w, za: z, zb: z }]
  const block = (s: { a: number; b: number; ha: number; hb: number }, zz: number) => {
    const [x, y] = toMap(p, s.a, s.b)
    return { x, y, ax: ux, ay: uy, hl: s.ha, hd: s.hb, z: zz }
  }
  // The shaft's sides and back, on both floors (the car is open in front).
  const shaftWalls = [
    { a: shaft.a0, b: (shaft.b0 + shaft.b1) / 2, ha: 0.05, hb: (shaft.b1 - shaft.b0) / 2 },
    { a: shaft.a1, b: (shaft.b0 + shaft.b1) / 2, ha: 0.05, hb: (shaft.b1 - shaft.b0) / 2 },
    { a: (shaft.a0 + shaft.a1) / 2, b: shaft.b1, ha: (shaft.a1 - shaft.a0) / 2, hb: 0.05 },
  ]
  const blocks = [
    ...shaftWalls.flatMap((w) => [block(w, z), block(w, top)]),
    ...plan.walls.map((w) => block(w, top)),
    ...plan.boxes.map((b) => block(b, top)),
  ]
  const data = KAMASUTRA.signs
  const lift: Lift = { id: 'kamasutra', x: p.x, y: p.y, ux: p.ux, uy: p.uy, a0: car.a0 + 0.15, a1: car.a1 - 0.15, b0: car.b0 + 0.2, b1: car.b1, stops: [z, top] }
  return {
    z,
    floors,
    ramps,
    blocks,
    lifts: [lift],
    signs: plan.signs.map((s) => {
      const [x, y] = toMap(p, s.a, s.b)
      const t = data[s.key]
      return { x, y, z: z + s.level * FLOOR_H, r: 0, t: t.t, en: t.en, c: '#b0126b', k: 'info' as const, n: t.n }
    }),
  }
}

/** What's on at the club (Tokyo time): open 8 pm to 5 am; the staff in
 *  from 7 pm; shut the rest of the day. */
export type ClubTime = 'open' | 'setup' | 'closed'

export function clubTime(date: Date): ClubTime {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const h = Number(parts.find((x) => x.type === 'hour')?.value ?? 0)
  if (h >= 20 || h < 5) return 'open'
  if (h >= 19) return 'setup'
  return 'closed'
}

/** When the room was first drawn (performance.now(); 0: it isn't up). The
 *  story's scene in there waits for it (scenes/KamasutraSet.tsx). */
export const clubUp = { at: 0 }
