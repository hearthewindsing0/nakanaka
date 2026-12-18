// Riding the Hibiya Line: the train you stepped onto at Roppongi, where it
// is now (standing at a station or running between two), who's in your car,
// and where you are in it.
//
// The train you ride never really leaves the map's Roppongi station: it
// stays on the track you boarded it from, and the world outside the windows
// moves instead (a tunnel, the next stations' platforms; TrainRide.tsx).
// Coming back to Roppongi, it's moved to the other track (you changed
// trains at the far station, behind a fade), so its doors open onto the
// real platform and you can step off.
import { create } from 'zustand'
import type { Look } from './character'
import { randomLook } from './character'
import { HIBIYA, ROPPONGI, along, arriving, dwell, leg, metersBetween, nextStop, stopAfter, terminus, type Announcement, type Dir, type Leg } from './hibiya'
import type { CarSpace, Station } from './station'
import { carCount, carPoint, doorOpenings } from './station'
import { LOW_POWER } from './quality'

/** Part of the train's day: standing at a station, or running to the next. */
export type Seg = { kind: 'dwell'; at: number; t0: number; t1: number } | { kind: 'run'; from: number; to: number; leg: Leg; t0: number; t1: number }

export interface RideTrain {
  /** Ids the drawing keys on: a new one after changing trains. */
  id: string
  station: Station
  /** The Roppongi track it stands on (and the platform index). */
  track: number
  dir: Dir
  /** Its timetable, in game-clock ms, laid down as it goes. */
  segs: Seg[]
  seed: number
  cars: number
  carLen: number
  half: number
  /** Doorways along the train (from its middle, along the way it goes). */
  doors: number[]
  /** Which side faces the platform at Roppongi (+1 right, -1 left). */
  homeSide: number
  /** The car you got on (the cars aren't joined). */
  car: number
  /** Changed trains: the fade's middle (ms, performance.now). */
  fadeAt?: number
}

/** Where the train is now. */
export interface RideNow {
  seg: Seg
  /** Seconds into the segment. */
  t: number
  /** At a station: which. Running: between from and to. */
  at: number
  next: number
  /** Meters run since the last station (0 standing), and to go. */
  s: number
  togo: number
  v: number
  a: number
  /** Doors: 0 shut, 1 open, and on which side (+1 right, -1 left). */
  doors: number
  side: number
  /** Standing at Roppongi, the map's own station. */
  home: boolean
}

/** Shared with the frame loops (Stations, Player, the HUD). */
export const rideLive = {
  train: null as RideTrain | null,
  /** You're in it. */
  on: false,
  /** It's somewhere other than Roppongi: the station's hidden. */
  away: false,
  now: null as RideNow | null,
  /** Seated: which seat (index into seatsOf). */
  seat: null as number | null,
  /** The space the walking code uses (station.ts CarSpace). */
  space: null as CarSpace | null,
  /** Total meters run, for the tunnel going by. */
  odometer: 0,
  /** Roppongi tracks the ride draws its own trains on (station:track), so
   *  Stations.tsx leaves them out. */
  drawn: new Set<string>(),
}

/** What the HUD shows. */
export interface RideUi {
  on: boolean
  /** The station it's at or coming to, the one after, and which way it's
   *  going (for the screens over the doors and the buttons). */
  at: number
  next: number
  dir: Dir
  standing: boolean
  home: boolean
  seated: boolean
  /** A free seat within reach. */
  seatNear: boolean
  /** The announcement being made, if any. */
  say: Announcement | null
  /** Changing trains: 0..1 black. */
  fade: number
}
export const useRide = create<RideUi>(() => ({ on: false, at: ROPPONGI, next: ROPPONGI, dir: 1, standing: true, home: true, seated: false, seatNear: false, say: null, fade: 0 }))

/** The Roppongi track whose trains go in direction dir. */
export function trackFor(station: Station, dir: Dir) {
  const next = HIBIYA[ROPPONGI + dir].ja
  return station.platforms.findIndex((p) => p.next === next)
}
/** Which way a Roppongi track's trains go. */
export function dirOf(station: Station, track: number): Dir {
  return station.platforms[track]?.next === HIBIYA[ROPPONGI + 1].ja ? 1 : -1
}

/** Is it rush hour (weekday mornings and evenings), by Tokyo hour. */
export const rushOf = (hour: number, weekend: boolean) => !weekend && ((hour >= 7.25 && hour < 9.75) || (hour >= 17.5 && hour < 20))

/** The train you board at Roppongi: standing there from arr to dep (game
 *  ms). */
export function boardTrain(station: Station, track: number, arrMs: number, depMs: number, car: number, home: { side: number; along: number }): RideTrain {
  const t = station.tracks[track]
  const cars = carCount(station, t.half)
  return {
    id: `${station.id}:${track}:${depMs}`,
    station,
    track,
    dir: dirOf(station, track),
    segs: [{ kind: 'dwell', at: ROPPONGI, t0: arrMs, t1: depMs }],
    seed: (depMs / 1000) | 0,
    cars,
    carLen: (t.half * 2) / cars,
    half: t.half,
    doors: doorOpenings(t.half).map((a) => a * home.along),
    homeSide: home.side,
    car,
  }
}

/** Lays the timetable down past `ms`. */
function extend(tr: RideTrain, ms: number, rush: boolean) {
  for (let guard = 0; guard < 64; guard++) {
    const last = tr.segs[tr.segs.length - 1]
    if (last.t1 > ms + 1000) return
    if (last.kind === 'dwell') {
      // The end of the line. At Roppongi (trains from Naka-meguro go no
      // further while the rest is closed), it empties and pulls out of
      // service (回送) toward the closed stations.
      const outOfService = last.at === terminus(tr.dir) && last.at === ROPPONGI
      if (last.at === terminus(tr.dir) && !outOfService) return
      // Not with you still on board: it waits, doors open, till you're off.
      if (outOfService && rideLive.on && rideLive.train?.id === tr.id) {
        last.t1 = Math.max(last.t1, ms + 6000)
        return
      }
      // Straight through the closed stations to the next open one.
      const to = outOfService ? last.at + tr.dir : stopAfter(last.at, tr.dir)
      if (to < 0 || to >= HIBIYA.length) return
      const l = leg(metersBetween(last.at, to))
      tr.segs.push({ kind: 'run', from: last.at, to, leg: l, t0: last.t1, t1: last.t1 + l.seconds * 1000 })
    } else if (last.from === terminus(tr.dir)) return
    else {
      // Everyone off at the end of the line at Roppongi: a while longer.
      const wait = last.to === terminus(tr.dir) && last.to === ROPPONGI ? 50 : dwell(last.to, rush)
      tr.segs.push({ kind: 'dwell', at: last.to, t0: last.t1, t1: last.t1 + wait * 1000 })
    }
    if (tr.segs.length > 12) tr.segs.shift()
  }
}

/** Where the train is at game time ms. */
export function rideAt(tr: RideTrain, ms: number, rush: boolean): RideNow {
  extend(tr, ms, rush)
  const seg = tr.segs.find((s) => ms < s.t1) ?? tr.segs[tr.segs.length - 1]
  const t = Math.max(0, (ms - seg.t0) / 1000)
  if (seg.kind === 'dwell') {
    const at = seg.at
    const home = at === ROPPONGI
    // Doors open a second after it stops, shut 3 s before it goes (as at
    // the platform, Stations.tsx). At the end of the line they stay open.
    // (Ending at Roppongi, the train leaves again empty, so the doors shut.)
    const end = at === terminus(tr.dir) && !home
    const open = end ? Math.min(1, t - 1) : Math.max(0, Math.min(1, Math.min(t - 1, (seg.t1 - ms) / 1000 - 3)))
    const side = home ? tr.homeSide : HIBIYA[at].doors === 'L' ? -1 : 1
    return { seg, t, at, next: end || stopAfter(at, tr.dir) < 0 ? at : stopAfter(at, tr.dir), s: 0, togo: 0, v: 0, a: 0, doors: Math.max(0, open), side, home }
  }
  const p = along(seg.leg, t)
  return { seg, t, at: seg.from, next: seg.to, s: p.s, togo: seg.leg.meters - p.s, v: p.v, a: p.a, doors: 0, side: 0, home: false }
}

/** Changing trains at a station (or at the end of the line): the next one
 *  back toward Roppongi, which comes in on Roppongi's other track. */
export function changeTrains(tr: RideTrain, at: number, ms: number, rush: boolean, home: (track: number) => { side: number; along: number }): RideTrain {
  const dir: Dir = at > ROPPONGI ? -1 : 1
  const found = trackFor(tr.station, dir)
  const track = found < 0 ? tr.track : found
  const fresh = boardTrain(tr.station, track, ms - 1500, ms + Math.min(20, dwell(at, rush)) * 1000, tr.car, home(track))
  return {
    ...fresh,
    dir,
    // It's in, doors open, for a short while.
    segs: [{ kind: 'dwell', at, t0: ms - 1500, t1: ms + Math.min(20, dwell(at, rush)) * 1000 }],
    seed: tr.seed + 7919,
    car: Math.min(tr.car, fresh.cars - 1),
  }
}

/** The announcements due now: as it sets off, and as it nears the next
 *  station. Keyed so each plays once. */
export function announcementFor(now: RideNow, dir: Dir): { key: string; a: Announcement[] } | null {
  if (now.seg.kind !== 'run') return null
  if (now.t > 3 && now.t < 6) return { key: `${now.seg.t0}:next`, a: nextStop(now.seg.from, dir) }
  // About 300 m out, or halfway on a short run.
  const at = Math.min(300, now.seg.leg.meters * 0.45)
  if (now.togo < at && now.togo > at - 60) return { key: `${now.seg.t0}:arrive`, a: [arriving(now.seg.to, dir)] }
  return null
}

// --- The car you're in: seats, standing room, and who's there. ---

export interface Seat {
  along: number
  /** +1 right side bench, -1 left. */
  side: number
  priority: boolean
}

/** Bench across from... each car's seats: long benches between the
 *  doorways, priority seats (優先席) at the car ends. */
export function seatsOf(tr: RideTrain, car: number): Seat[] {
  const x0 = -tr.half + car * tr.carLen + 0.5
  const x1 = x0 + tr.carLen - 1
  const inside = tr.doors.filter((d) => d > x0 + 0.4 && d < x1 - 0.4)
  const edges = [x0, ...inside.flatMap((d) => [d - 0.75, d + 0.75]), x1]
  const out: Seat[] = []
  for (let k = 0; k + 1 < edges.length; k += 2) {
    const a = edges[k]
    const b = edges[k + 1]
    const n = Math.floor((b - a - 0.1) / 0.46)
    if (n < 1) continue
    const end = k === 0 || k + 2 >= edges.length
    for (let i = 0; i < n; i++) {
      const x = a + (b - a - n * 0.46) / 2 + 0.23 + i * 0.46
      for (const side of [-1, 1]) out.push({ along: x, side, priority: end && (k === 0 ? side < 0 : side > 0) })
    }
  }
  return out
}
/** Where seated people sit (across the car) and standing room. */
export const SEAT_ACROSS = 1.03

export interface Spot {
  along: number
  across: number
  /** Facing, in the car's terms (radians from along, toward across). */
  face: number
}

/** Standing room: by the doors first, then down the aisle. */
export function standingOf(tr: RideTrain, car: number): Spot[] {
  const x0 = -tr.half + car * tr.carLen + 0.9
  const x1 = x0 + tr.carLen - 1.8
  const out: Spot[] = []
  for (const d of tr.doors) {
    if (d < x0 || d > x1) continue
    for (const side of [-1, 1]) {
      out.push({ along: d - 0.48, across: side * 0.95, face: side > 0 ? Math.PI * 0.75 : -Math.PI * 0.75 })
      out.push({ along: d + 0.48, across: side * 0.95, face: side > 0 ? Math.PI * 0.25 : -Math.PI * 0.25 })
    }
  }
  for (let x = x0; x <= x1; x += 0.62)
    for (const across of [-0.42, 0.42]) {
      if (tr.doors.some((d) => Math.abs(d - x) < 0.5)) continue
      // Facing the bench (holding a strap), with their back to the aisle.
      out.push({ along: x, across, face: across > 0 ? Math.PI / 2 : -Math.PI / 2 })
    }
  for (let x = x0 + 0.3; x <= x1; x += 0.62) if (tr.doors.some((d) => Math.abs(d - x) < 0.5)) out.push({ along: x, across: 0, face: 0 })
  return out
}

export interface Passenger {
  key: string
  look: Look
  female: boolean
  age: number
  /** A seat (index into seatsOf) or a standing spot (standingOf). */
  seat?: number
  stand?: number
  /** Gets off here (station index). */
  off: number
  /** Out together (the overheard pairs). */
  pair?: string
  /** Shown wearing a maternity badge, walking with a cane... */
  tag?: 'elder' | 'maternity'
  /** Someone with a voice and name of their own (the overheard pairs,
   *  the people in moments), and which of a pair they are. */
  voice?: string
  name?: string
  slot?: number
  /** Put somewhere in particular (in front of you, beside you), in the
   *  car's terms, instead of a seat or a standing spot. */
  at?: { along: number; across: number; face: number; sit: boolean }
}

/** What the HUD can ask the ride to do (set by TrainRide.tsx). */
export const rideActions = {
  /** Get off here and take the next train back to Roppongi. */
  back: () => {},
}

function seeded(seed: number) {
  let s = seed >>> 0 || 1
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
}

/** How full a car is, by hour: the share of seats taken and how many
 *  stand. From Tokyo Metro's published crowding (the Hibiya Line's worst,
 *  Minowa to Iriya at 7:50-8:50, about 150% in 2023) and how it eases. */
export function fullness(hour: number, weekend: boolean): { seats: number; standing: number } {
  if (rushOf(hour, weekend)) return hour < 12 ? { seats: 1, standing: 30 } : { seats: 1, standing: 16 }
  if (hour >= 23 || hour < 5.5) return { seats: 0.65, standing: 3 }
  if (hour < 7) return { seats: 0.4, standing: 0 }
  if (weekend) return hour >= 11 && hour < 19 ? { seats: 0.85, standing: 5 } : { seats: 0.55, standing: 1 }
  if (hour >= 20) return { seats: 0.85, standing: 4 }
  return { seats: 0.6, standing: 2 }
}

/** The most people drawn in your car: they're all close, so all modeled. */
const MAX_PEOPLE = LOW_POWER ? 20 : 44

/** Who's in your car as it leaves station `at`: those who stay on, plus new
 *  people who got on here. */
export function passengersAt(tr: RideTrain, car: number, at: number, before: Passenger[], hour: number, weekend: boolean, keepFree: Set<number>): Passenger[] {
  const r = seeded(tr.seed * 31 + at * 977 + car)
  const seats = seatsOf(tr, car)
  const stands = standingOf(tr, car)
  const want = fullness(hour, weekend)
  const stay = before.filter((p) => p.off !== at)
  const takenSeats = new Set(stay.map((p) => p.seat).filter((x) => x != null) as number[])
  const takenStand = new Set(stay.map((p) => p.stand).filter((x) => x != null) as number[])
  const out = [...stay]
  const end = terminus(tr.dir)
  // The open stations still to come: where people can get off.
  const ahead: number[] = []
  for (let k = stopAfter(at, tr.dir); k >= 0; k = k === end ? -1 : stopAfter(k, tr.dir)) ahead.push(k)
  if (!ahead.length) ahead.push(end)
  const room = () => MAX_PEOPLE - out.length
  const add = (seat?: number, stand?: number) => {
    const female = r() < 0.48
    const look = randomLook(r)
    look.longHair = female ? r() < 0.75 : r() < 0.05
    const age = Math.round(16 + r() * r() * 70)
    if (age > 62) look.hair = female ? '#5b4a40' : '#9a958e'
    const off = ahead[Math.min(ahead.length - 1, Math.floor(r() * r() * ahead.length))]
    out.push({ key: `${tr.seed}:${at}:${out.length}:${(r() * 1e6) | 0}`, look, female, age, seat, stand, off })
  }
  // Seats first (people sit when they can), leaving yours alone.
  const order = seats.map((_, i) => i).sort(() => r() - 0.5)
  let seated = takenSeats.size
  // Packed: keep room in the drawing for people standing too.
  const seatCap = Math.min(Math.round(seats.length * want.seats), MAX_PEOPLE - Math.min(want.standing, Math.round(MAX_PEOPLE * 0.45)))
  for (const i of order) {
    if (room() <= 0 || seated >= seatCap) break
    if (takenSeats.has(i) || keepFree.has(i)) continue
    takenSeats.add(i)
    seated++
    add(i)
  }
  let standing = takenStand.size
  // Mostly by the doors, but some along the aisle, holding a strap.
  const nDoor = stands.filter((q) => Math.abs(q.across) > 0.9).length
  const sOrder = stands
    .map((_, i) => ({ i, k: (i < nDoor ? 0 : 0.6) + r() }))
    .sort((a, b) => a.k - b.k)
    .map((q) => q.i)
  for (const i of sOrder) {
    if (room() <= 0 || standing >= want.standing) break
    if (takenStand.has(i)) continue
    takenStand.add(i)
    standing++
    add(undefined, i)
  }
  return out
}

/** A seat's place on the map, and the way someone sitting there faces. */
export function seatPoint(space: CarSpace, tr: RideTrain, s: Seat) {
  const [x, y] = carPoint(space, s.along, s.side * SEAT_ACROSS)
  // Facing across the car, toward the aisle.
  const [fx, fy] = [space.dy * s.side, -space.dx * s.side]
  void tr
  return { x, y, fx, fy }
}
export function spotPoint(space: CarSpace, s: Spot) {
  const [x, y] = carPoint(space, s.along, s.across)
  const c = Math.cos(s.face)
  const n = Math.sin(s.face)
  // face: from along (dx, dy) toward across (-dy, dx).
  return { x, y, fx: space.dx * c - space.dy * n, fy: space.dy * c + space.dx * n }
}

/** Who's in your car (the one drawn up close): the train and car the list
 *  is for and the stop it was last changed at, and the people. */
export const useCarFolk = create<{ key: string; list: Passenger[] }>(() => ({ key: '', list: [] }))

/** Who's talking in the car (the overheard pair, or someone speaking to
 *  you in a moment), for their gestures. Set by the ride's director
 *  (RideHud.tsx). */
export const rideTalk = { speaking: null as { pair: string; who: number } | null, moment: '' }
