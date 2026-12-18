// Riding the Hibiya Line, from inside the car.
//
// A train standing at Roppongi's Hibiya Line platforms is drawn here (not
// as the plain boxes in Stations.tsx) with its inside: long benches, straps,
// poles, the screens over the doors, the people on board. Walk through an
// open door and you're on it (ride.ts). It pulls out for real until it's in
// the tunnel past the platform's end; from then on it stays put and the
// tunnel and the next stations go by outside the windows (the map only has
// Roppongi). Coming back, it's moved behind you onto Roppongi's other track
// just before it pulls in, so it stops at the real platform.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { crowdAttributes, crowdGeometry, crowdMaterial, packColor, randomLook, type Look } from './character'
import { cameraNudge } from './input'
import { HIBIYA, HIBIYA_COLOUR, NAKAMEGURO, ROPPONGI, isOpen, leg, metersBetween, passedBetween, terminus } from './hibiya'
import { arrival, arrived } from './travel'
import { sitDown } from './ride-seat'
import { lifeLive, streetLive, type LifePerson } from './life'
import { hashId, passerby, roomPerson } from './passersby'
import { trackFor, changeTrains, rideActions, useCarFolk, boardTrain, passengersAt, rideAt, rideLive, rideTalk, rushOf, seatsOf, SEAT_ACROSS, standingOf, useRide, fullness, type Passenger, type RideTrain } from './ride'
import { AISLE, carLocal, carPoint, inCar, platformFrames, type CarSpace, type Underground } from './station'
import { nameBoardTexture, FONT, type TrainClock } from './Stations'
import { Person, lookFor, FEMALE } from './Talkers'
import { departures, holidayLike, tokyoNow } from './trains'
import type { Focus } from './World'

const DAY = 86400
const JST = 9 * 3600
/** Game-clock ms for a Tokyo day and second. */
const msOf = (day: number, sec: number) => (day * DAY + sec - JST) * 1000

/** Riding in from Naka-meguro after loading Roppongi: when the train set
 *  off (game ms), till it has pulled in. */
let comingIn: { t0: number; seat?: number } | null = null

/** How far past the platform's end the train really drives before the
 *  tunnel takes over (its back clear of the platform). */
const PAST = 30


/** The Hibiya Line station on the map, and each track's platform side and
 *  which way its doors run (as Stations.tsx lays them out). */
function useHibiya(ug: Underground) {
  return useMemo(() => {
    // Roppongi only, for now: the ride's timetable starts there.
    const station = ug.stations.find((s) => s.id === HIBIYA[ROPPONGI].ref) ?? null
    if (!station) return null
    const frames = platformFrames(station)
    const home = (track: number) => {
      const f = frames.find((x) => x.i === track)
      const t = station.tracks[track]
      if (!f || !t) return { side: -1, along: 1 }
      return { along: Math.sign(f.ux * t.dx + f.uy * t.dy) || 1, side: Math.sign(f.nx * -t.dy + f.ny * t.dx) || 1 }
    }
    return { station, home }
  }, [ug])
}

/** The space a train takes up, for walking (station.ts), `s` meters along
 *  from where it stands at the platform. */
export function spaceOf(tr: RideTrain, s: number, open: number): CarSpace {
  const t = tr.station.tracks[tr.track]
  return {
    key: tr.id,
    mx: (t.ax + t.bx) / 2 + t.dx * s,
    my: (t.ay + t.by) / 2 + t.dy * s,
    dx: t.dx,
    dy: t.dy,
    z: t.z,
    half: tr.half,
    cars: tr.cars,
    carLen: tr.carLen,
    doors: tr.doors,
    open,
  }
}

/** Where the train really is along the track, from the platform: out of
 *  the station and back in, it moves; in between, the world does. */
function physical(tr: RideTrain, now: ReturnType<typeof rideAt>) {
  if (now.seg.kind !== 'run') return 0
  const reach = tr.half + PAST
  if (now.seg.from === ROPPONGI && now.s <= reach) return now.s
  if (now.seg.to === ROPPONGI && now.togo <= reach) return -now.togo
  return null
}

interface Props {
  ug: Underground
  focus: React.RefObject<Focus>
  clock: TrainClock
  under: boolean
}

/** Drives the ride and draws the trains you can get on. */
export function TrainRide({ ug, focus, clock, under }: Props) {
  const hib = useHibiya(ug)
  // The trains to draw: the one you're on (or just got off), and any
  // standing at a Roppongi platform. Re-rendered when the set changes.
  const [shown, setShown] = useState<RideTrain[]>([])
  const shownKey = useRef('')
  const standing = useRef(new Map<string, RideTrain>())
  const prevS = useRef<{ id: string; s: number } | null>(null)
  const stopKey = useRef('')

  // Getting off at another station and taking the next train back: a
  // fade, and you're on the train in the other direction, in the same spot
  // of the same car, doors still open.
  useEffect(() => {
    rideActions.back = () => {
      const tr = rideLive.train
      const now = rideLive.now
      if (!hib || !tr || !now || now.seg.kind !== 'dwell' || now.home || useRide.getState().fade > 0) return
      useRide.setState({ fade: 1 })
      window.setTimeout(() => {
        const cur = rideLive.train
        const f = focus.current
        const old = rideLive.space
        if (!cur || !old || !f) return useRide.setState({ fade: 0 })
        const seat = rideLive.seat
        const l = carLocal(old, f.x, f.y)
        const ms = Date.now() + clock.offset
        const { day, sec } = tokyoNow(ms)
        const fresh = changeTrains(cur, now.at, ms, rushOf(sec / 3600, holidayLike(clock.timetable, day)), hib.home)
        rideLive.train = fresh
        const space = spaceOf(fresh, 0, 0)
        rideLive.space = space
        // The same seat (the nearest one on this train: the other track's
        // platform may be a little shorter, so the seats differ).
        const was = seat != null ? seatsOf(cur, cur.car)[seat] : undefined
        const seats = seatsOf(fresh, fresh.car)
        let mine = -1
        if (was)
          seats.forEach((q, i) => {
            if (q.side === was.side && (mine < 0 || Math.abs(q.along - was.along) < Math.abs(seats[mine].along - was.along))) mine = i
          })
        rideLive.seat = mine >= 0 ? mine : null
        const [x, y] = mine >= 0 ? carPoint(space, seats[mine].along, seats[mine].side * SEAT_ACROSS) : carPoint(space, l.along, Math.max(-AISLE + 0.35, Math.min(AISLE - 0.35, l.across)))
        cameraNudge.x += x - f.x
        cameraNudge.y += y - f.y
        f.x = x
        f.y = y
        f.z = space.z
        prevS.current = { id: fresh.id, s: 0 }
        useCarFolk.setState({ key: '', list: [] })
        stopKey.current = ''
        window.setTimeout(() => useRide.setState({ fade: 0 }), 450)
      }, 650)
    }
    if (import.meta.env.DEV)
      Object.assign(((window as unknown as { japango: object }).japango ??= {}), {
        ride: {
          live: rideLive,
          /** Moves the ride on by `s` seconds (for test scripts). */
          skip: (s: number) => rideLive.train?.segs.forEach((g) => ((g.t0 -= s * 1000), (g.t1 -= s * 1000))),
          back: () => rideActions.back(),
        },
      })
    return () => {
      rideActions.back = () => {}
    }
  }, [hib, clock, focus])

  // Back from Naka-meguro on the Hibiya Line: you're on the train, sitting
  // down, a little under a minute out of Roppongi. It pulls in for real at
  // the platform for Kita-senju (the end of the line while the rest is
  // closed), and you step off.
  useEffect(() => {
    if (!hib) return
    if (arrival()?.how === 'hibiya') {
      arrived()
      const l = leg(metersBetween(NAKAMEGURO, ROPPONGI))
      comingIn = { t0: Date.now() + clock.offset - Math.max(0, l.seconds - 60) * 1000 }
    }
    // (Again when the station's rebuilt as the walk-in places load: the
    // same train, as far along as it's got.)
    if (!comingIn) return
    const f = focus.current
    const track = trackFor(hib.station, 1)
    if (!f || track < 0) return
    const ms = Date.now() + clock.offset
    const l = leg(metersBetween(NAKAMEGURO, ROPPONGI))
    const t0 = comingIn.t0
    if (ms > t0 + l.seconds * 1000 - 4000) return void (comingIn = null)
    const base = boardTrain(hib.station, track, ms, ms, 0, hib.home(track))
    const tr: RideTrain = {
      ...base,
      id: `${base.id}:from-nakameguro`,
      dir: 1,
      segs: [{ kind: 'run', from: NAKAMEGURO, to: ROPPONGI, leg: l, t0, t1: t0 + l.seconds * 1000 }],
      car: Math.floor(base.cars / 2),
    }
    const space = spaceOf(tr, 0, 0)
    // Rebuilt: the same seat as before.
    const wasSeat = comingIn.seat ?? null
    rideLive.train = tr
    rideLive.on = true
    rideLive.away = true
    rideLive.space = space
    // Sitting down, on the side away from the platform.
    const seats = seatsOf(tr, tr.car)
    const mine = wasSeat ?? Math.max(0, seats.findIndex((q) => !q.priority && q.side !== tr.homeSide))
    const was = { x: f.x, y: f.y }
    const [cx, cy] = carPoint(space, -tr.half + tr.car * tr.carLen + tr.carLen / 2, 0)
    f.x = cx
    f.y = cy
    f.z = space.z
    f.under = true
    rideLive.seat = null
    if (seats.length) sitDown(f, mine)
    comingIn.seat = mine
    cameraNudge.x += f.x - was.x
    cameraNudge.y += f.y - was.y
    prevS.current = { id: tr.id, s: 0 }
    if (wasSeat == null) {
      useRide.setState({ fade: 1 })
      window.setTimeout(() => useRide.setState({ fade: 0 }), 900)
    }
  }, [hib, clock, focus])

  // The underground is rebuilt whenever streamed-in tiles change the list
  // of walk-in doors, which happens as the train carries you out of the
  // station. That must not end the ride: only the old copy's cars go.
  useEffect(
    () => () => {
      ug.cars = []
    },
    [ug],
  )
  // Leaving the city (another area, the title screen): off the train.
  useEffect(
    () => () => {
      rideLive.train = null
      rideLive.on = false
      rideLive.away = false
      rideLive.space = null
      rideLive.seat = null
      useRide.setState({ on: false })
    },
    [],
  )

  useFrame((_, dt) => {
    if (!hib) return
    const { station, home } = hib
    const f = focus.current
    const ms = Date.now() + clock.offset
    const { day, sec } = tokyoNow(ms)
    const weekend = holidayLike(clock.timetable, day)
    const hour = sec / 3600
    const rush = rushOf(hour, weekend)
    const spaces: CarSpace[] = []
    const draw: RideTrain[] = []
    let tr = rideLive.train

    // The train you're on (or just stepped off).
    let trS = 0
    if (tr) {
      const now = rideAt(tr, ms, rush)
      rideLive.now = now
      const s = physical(tr, now)
      trS = s ?? 0
      rideLive.away = s == null || (now.seg.kind === 'dwell' && !now.home)
      // Gone: it left Roppongi without you, out of sight.
      if (!rideLive.on && (now.seg.kind !== 'run' || now.seg.from !== ROPPONGI || s == null) && !(now.seg.kind === 'dwell' && now.home)) {
        rideLive.train = tr = null
        rideLive.away = false
        rideLive.space = null
        rideLive.now = null
      } else {
        rideLive.odometer += now.v * dt
        const space = spaceOf(tr, trS, now.home && now.doors > 0.6 && now.seg.kind === 'dwell' ? now.side : 0)
        // Moving with it: you move as it does. A jump (the tunnel taking
        // over, or the train pulling into Roppongi) moves the camera too.
        const prev = prevS.current
        if (rideLive.on && prev && prev.id === tr.id) {
          const d = trS - prev.s
          if (d) {
            const t = station.tracks[tr.track]
            f.x += t.dx * d
            f.y += t.dy * d
            if (Math.abs(d) > 3) {
              cameraNudge.x += t.dx * d
              cameraNudge.y += t.dy * d
            }
          }
        }
        prevS.current = { id: tr.id, s: trS }
        // The doors shut while you stand in the doorway: step in.
        if (rideLive.on && !space.open) {
          const l = carLocal(space, f.x, f.y)
          if (Math.abs(l.across) > AISLE - 0.3) {
            const [x, y] = carPoint(space, l.along, Math.sign(l.across) * (AISLE - 0.32))
            f.x = x
            f.y = y
          }
        }
        rideLive.space = space
        spaces.push(space)
        draw.push(tr)
        // Who's in your car: everyone stays on between stops; at each stop
        // some get off and others get on.
        const at = now.seg.kind === 'dwell' ? now.at : now.seg.from
        const key = `${tr.id}:${tr.car}:${at}`
        if (key !== stopKey.current && (now.seg.kind === 'run' || now.doors > 0.8 || useCarFolk.getState().key === '')) {
          const before = useCarFolk.getState()
          const same = before.key.startsWith(`${tr.id}:${tr.car}:`)
          stopKey.current = key
          const keep = new Set<number>()
          if (rideLive.seat != null) keep.add(rideLive.seat)
          const list = passengersAt(tr, tr.car, at, same ? before.list : [], hour, weekend, keep)
          useCarFolk.setState({ key, list })
        }
      }
    }

    // Trains standing at Roppongi's platforms, for getting on.
    if (under)
      station.tracks.forEach((t, i) => {
        if (tr && tr.track === i) return
        const d = departures(clock.timetable, station, i, day).find((x) => x.arr <= sec && sec <= x.dep)
        if (!d) return
        const key = `${station.id}:${i}:${d.dep}`
        let st = standing.current.get(key)
        if (!st) {
          st = boardTrain(station, i, msOf(day, d.arr), msOf(day, d.dep), 0, home(i))
          standing.current.set(key, st)
          if (standing.current.size > 8) standing.current.delete(standing.current.keys().next().value!)
        }
        const open = Math.max(0, Math.min(1, Math.min(sec - d.arr - 1, d.dep - 3 - sec)))
        const space = spaceOf(st, 0, open > 0.6 ? st.homeSide : 0)
        spaces.push(space)
        draw.push(st)
        void t
        // Stepping in.
        if (!rideLive.on && f.under) {
          const l = inCar(space, f.x, f.y, f.z ?? 0)
          if (l) {
            rideLive.train = tr = { ...st, car: l.car }
            rideLive.space = space
            rideLive.on = true
            prevS.current = { id: tr.id, s: 0 }
          }
        }
      })
    ug.cars = spaces

    // Off: you walked out onto the platform.
    if (rideLive.on && tr && rideLive.seat == null) {
      const inside = rideLive.space && inCar(rideLive.space, f.x, f.y, f.z ?? 0)
      if (!inside && f.under && rideLive.space && Math.abs((f.z ?? 0) - rideLive.space.z) < 0.6 && !rideLive.away) {
        rideLive.on = false
        rideLive.seat = null
      }
    }

    rideLive.drawn = new Set(draw.map((d) => `${d.station.id}:${d.track}`))
    const key = draw.map((d) => `${d.id}:${d.car}:${d === rideLive.train}`).join('|')
    if (key !== shownKey.current) {
      shownKey.current = key
      setShown(draw)
    }
    const ui = useRide.getState()
    const now = rideLive.now
    const on = rideLive.on
    const at = now ? (now.seg.kind === 'dwell' ? now.at : now.seg.from) : ROPPONGI
    const next = now ? now.next : ROPPONGI
    const standingNow = !now || now.seg.kind === 'dwell'
    const homeNow = !!now?.home
    const dir = tr?.dir ?? 1
    if (ui.on !== on || ui.at !== at || ui.next !== next || ui.standing !== standingNow || ui.home !== homeNow || ui.dir !== dir || ui.seated !== (rideLive.seat != null))
      useRide.setState({ on, at, next, standing: standingNow, home: homeNow, dir, seated: rideLive.seat != null })
  })

  if (!hib) return null
  return (
    <>
      {shown.map((tr) => (
        <TrainView key={tr.id} tr={tr} focus={focus} clock={clock} ride={tr.id === rideLive.train?.id} />
      ))}
      <Outside />
    </>
  )
}

// --- Drawing a train, inside and out. ---

const BODY_HALF = 1.4
const INNER = 1.33
const FLOOR_Y = 0
const WIN_LO = 0.95
const WIN_HI = 1.78
const CEIL = 2.32
const ROOF = 2.62
const SKIRT = -0.95

interface Mats {
  steel: THREE.Material
  stripe: THREE.Material
  inner: THREE.Material
  floor: THREE.Material
  ceiling: THREE.Material
  light: THREE.Material
  glass: THREE.Material
  seat: THREE.Material
  priority: THREE.Material
  pole: THREE.Material
  strap: THREE.Material
  door: THREE.Material
  dark: THREE.Material
  rack: THREE.Material
  ad: THREE.Material[]
}

function useMats(): Mats {
  const m = useMemo<Mats>(() => {
    const L = (color: string, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...o })
    const ads = ['#f0c24a', '#e66f6f', '#6fb3e6', '#8fd18a', '#f2f2f2', '#c79bf0'].map((c) => L(c, { emissive: c, emissiveIntensity: 0.25 }))
    return {
      steel: L('#d9dde2'),
      stripe: L(HIBIYA_COLOUR),
      inner: L('#f4f3ee'),
      floor: L('#8b8f94'),
      ceiling: L('#fbfbf8', { emissive: '#ffffff', emissiveIntensity: 0.35 }),
      light: new THREE.MeshBasicMaterial({ color: '#fffdf5' }),
      glass: new THREE.MeshLambertMaterial({ color: '#9fb4c4', transparent: true, opacity: 0.16, depthWrite: false }),
      seat: L('#365783', { emissive: '#132642' }),
      priority: L('#bc526b', { emissive: '#351015' }),
      pole: new THREE.MeshStandardMaterial({ color: '#c8ced6', metalness: 0.2, roughness: 0.34, emissive: '#444957' }),
      strap: L('#f2f2ee'),
      door: L('#cfd5dc'),
      dark: L('#24282e'),
      rack: L('#9aa3ad'),
      ad: ads,
    }
  }, [])
  useEffect(() => () => Object.values(m).flat().forEach((x) => (x as THREE.Material).dispose()), [m])
  return m
}

/** Box from x0..x1 (along), y0..y1 (up), z0..z1 (across), in car terms. */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0))
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  return g
}

/** One car's fixed parts, merged by material: shell, linings, benches,
 *  poles, racks. `from`..`to` along the train; doors are openings. */
function carGeometry(tr: RideTrain, car: number) {
  const x0 = -tr.half + car * tr.carLen + 0.25
  const x1 = x0 + tr.carLen - 0.5
  const doors = tr.doors.filter((d) => d > x0 + 0.7 && d < x1 - 0.7)
  const parts: Record<string, THREE.BufferGeometry[]> = { steel: [], stripe: [], inner: [], floor: [], ceiling: [], light: [], glass: [], seat: [], priority: [], pole: [], dark: [], rack: [], door: [] }
  const P = (k: string, g: THREE.BufferGeometry) => parts[k].push(g)
  // Floor, roof, ceiling and the lights along it.
  P('floor', box(x0, x1, -0.12, FLOOR_Y, -INNER, INNER))
  P('steel', box(x0, x1, SKIRT, -0.12, -BODY_HALF + 0.15, BODY_HALF - 0.15))
  P('steel', box(x0, x1, CEIL + 0.02, ROOF, -BODY_HALF, BODY_HALF))
  P('ceiling', box(x0, x1, CEIL, CEIL + 0.02, -INNER, INNER))
  for (const z of [-0.62, 0.62]) P('light', box(x0 + 0.4, x1 - 0.4, CEIL - 0.03, CEIL, z - 0.07, z + 0.07))
  // Ends: a wall with the door to the next car (shut) and its window.
  for (const [x, dirn] of [
    [x0, 1],
    [x1, -1],
  ] as const) {
    P('steel', box(x - 0.03, x + 0.03, SKIRT, ROOF, -BODY_HALF, BODY_HALF))
    P('inner', box(x + dirn * 0.03, x + dirn * 0.06, FLOOR_Y, CEIL, -INNER, -0.45))
    P('inner', box(x + dirn * 0.03, x + dirn * 0.06, FLOOR_Y, CEIL, 0.45, INNER))
    P('inner', box(x + dirn * 0.03, x + dirn * 0.06, 1.95, CEIL, -0.45, 0.45))
    P('door', box(x + dirn * 0.03, x + dirn * 0.07, FLOOR_Y, 1.95, -0.45, 0.45))
  }
  // Sides: wall between the doorways, with a window band; benches along it.
  const gaps: [number, number][] = []
  let a = x0 + 0.06
  for (const d of doors) {
    gaps.push([a, d - 0.65])
    a = d + 0.65
  }
  gaps.push([a, x1 - 0.06])
  for (const side of [-1, 1]) {
    for (const [g0, g1] of gaps) {
      if (g1 - g0 < 0.1) continue
      const zo = side * BODY_HALF
      const zi = side * INNER
      // Outside skin and stripe, the lining inside.
      P('steel', box(g0, g1, SKIRT + 0.3, WIN_LO, zo - side * 0.03, zo))
      P('steel', box(g0, g1, WIN_HI, ROOF - 0.05, zo - side * 0.03, zo))
      P('stripe', box(g0, g1, WIN_HI + 0.05, WIN_HI + 0.25, zo, zo + side * 0.015))
      P('inner', box(g0, g1, FLOOR_Y, WIN_LO, zi, zo - side * 0.03))
      P('inner', box(g0, g1, WIN_HI, CEIL, zi, zo - side * 0.03))
      // Windows, with a post every couple of meters.
      P('glass', box(g0, g1, WIN_LO, WIN_HI, zo - side * 0.02, zo - side * 0.01))
      for (let x = g0; x <= g1 + 0.01; x += Math.max(0.6, (g1 - g0) / Math.max(1, Math.round((g1 - g0) / 1.6)))) P('inner', box(x - 0.05, x + 0.05, WIN_LO, WIN_HI, zi, zo - side * 0.03))
      // Luggage rack over the windows.
      P('rack', box(g0 + 0.1, g1 - 0.1, 1.74, 1.77, zi - side * 0.32, zi))
    }
    // Over each doorway: the lining down to the door head, and the
    // stripe outside.
    for (const d of doors) {
      const zo = side * BODY_HALF
      P('inner', box(d - 0.65, d + 0.65, 1.95, CEIL, side * INNER, zo - side * 0.03))
      P('steel', box(d - 0.65, d + 0.65, 1.95, ROOF - 0.05, zo - side * 0.03, zo))
      P('stripe', box(d - 0.65, d + 0.65, WIN_HI + 0.05, WIN_HI + 0.25, zo, zo + side * 0.015))
      P('steel', box(d - 0.65, d + 0.65, SKIRT + 0.3, FLOOR_Y, zo - side * 0.03, zo))
    }
  }
  // Benches: seat and back, priority seats in their own color; a pole at
  // each end of a bench, and a grab rail over the aisle edge.
  for (const s of seatsOf(tr, car)) {
    const k = s.priority ? 'priority' : 'seat'
    const zi = s.side * INNER
    const zs = s.side * (SEAT_ACROSS - 0.25)
    P(k, new RoundedBoxGeometry(0.455, 0.14, Math.abs(zi - zs), 1, 0.032).translate(s.along, 0.37, (zi + zs) / 2))
    P(k, new RoundedBoxGeometry(0.455, 0.51, 0.12, 1, 0.036).translate(s.along, 0.695, zi - s.side * 0.06))
    P('dark', box(s.along - 0.23, s.along + 0.23, 0, 0.3, zs + s.side * 0.12, zi))
  }
  const benchEnds = new Set<number>()
  for (const [g0, g1] of gaps) {
    benchEnds.add(Math.round(g0 * 100))
    benchEnds.add(Math.round(g1 * 100))
  }
  for (const e of benchEnds)
    for (const side of [-1, 1]) {
      const x = e / 100
      if (x < x0 + 0.2 || x > x1 - 0.2) continue
      P('pole', new THREE.CylinderGeometry(0.02, 0.02, CEIL, 8).translate(x, CEIL / 2, side * (SEAT_ACROSS - 0.38)))
    }
  for (const side of [-1, 1]) P('pole', new THREE.CylinderGeometry(0.016, 0.016, x1 - x0 - 0.6, 8).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, 1.9, side * 0.55))
  // Ads in frames over the windows (中吊り are gone from most cars).
  const out: { mat: keyof Mats; geo: THREE.BufferGeometry }[] = []
  for (const [k, list] of Object.entries(parts)) {
    if (!list.length) continue
    const g = mergeAll(list)
    out.push({ mat: k as keyof Mats, geo: g })
  }
  return { out, doors, x0, x1, gaps }
}

function mergeAll(list: THREE.BufferGeometry[]) {
  const nonIndexed = list.map((g) => (g.index ? g.toNonIndexed() : g))
  let n = 0
  for (const g of nonIndexed) n += g.getAttribute('position').count
  const pos = new Float32Array(n * 3)
  const nor = new Float32Array(n * 3)
  let o = 0
  for (const g of nonIndexed) {
    const p = g.getAttribute('position')
    const q = g.getAttribute('normal')
    pos.set(p.array as Float32Array, o * 3)
    nor.set(q.array as Float32Array, o * 3)
    o += p.count
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  list.forEach((g) => g.dispose())
  nonIndexed.forEach((g) => g.dispose())
  return out
}

/** The screens over the doors (トレインビジョン): the next station, in
 *  Japanese and English, and whether this side's doors open there. */
function useDoorScreens() {
  const make = () => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 160
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    return { c, tex, mat: new THREE.MeshBasicMaterial({ map: tex }), drawn: '' }
  }
  const screens = useMemo(() => ({ L: make(), R: make() }), [])
  useEffect(
    () => () => {
      for (const s of Object.values(screens)) {
        s.tex.dispose()
        s.mat.dispose()
      }
    },
    [screens],
  )
  return screens
}

function drawScreen(c: HTMLCanvasElement, here: number, next: number, running: boolean, opens: boolean, dir: 1 | -1, phase: number) {
  const g = c.getContext('2d')!
  const W = c.width
  const H = c.height
  g.fillStyle = '#0d1014'
  g.fillRect(0, 0, W, H)
  const n = HIBIYA[running ? next : here]
  const to = HIBIYA[terminus(dir)]
  // Top bar: the line and where the train goes.
  g.fillStyle = HIBIYA_COLOUR
  g.fillRect(0, 0, W, 30)
  g.fillStyle = '#111'
  g.font = `700 18px ${FONT}`
  g.textBaseline = 'middle'
  g.textAlign = 'left'
  g.fillText(phase ? `For ${to.en}` : `${to.ja} 行`, 12, 16)
  g.textAlign = 'right'
  g.fillText(phase ? 'Hibiya Line' : '日比谷線', W - 12, 16)
  // 次は / ただいま, then the name.
  g.textAlign = 'left'
  g.fillStyle = '#f2c230'
  g.font = `700 22px ${FONT}`
  const label = running ? (phase ? 'Next' : '次は') : phase ? 'Now at' : 'ただいま'
  g.fillText(label, 14, 64)
  // Station number in a ringed square.
  g.fillStyle = HIBIYA_COLOUR
  g.beginPath()
  g.roundRect(14, 82, 60, 60, 10)
  g.fill()
  g.fillStyle = '#fff'
  g.beginPath()
  g.roundRect(21, 89, 46, 46, 6)
  g.fill()
  g.fillStyle = '#111'
  g.textAlign = 'center'
  g.font = `700 16px ${FONT}`
  g.fillText(n.ref[0], 44, 102)
  g.font = `800 22px ${FONT}`
  g.fillText(n.ref.slice(1), 44, 124)
  g.fillStyle = '#fff'
  g.textAlign = 'left'
  if (phase) {
    g.font = `800 50px ${FONT}`
    g.fillText(n.en, 90, 112, W - 110)
  } else {
    g.font = `800 58px ${FONT}`
    g.fillText(n.ja, 90, 108, W - 110)
    g.font = `500 18px ${FONT}`
    g.fillStyle = '#c7ccd2'
    g.fillText(n.kana, 92, 142)
  }
  // This side's doors.
  if (running && opens) {
    g.fillStyle = '#e8483f'
    g.fillRect(W - 168, 46, 156, 30)
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.font = `700 17px ${FONT}`
    g.fillText(phase ? 'Doors open this side' : 'こちら側のドアが開きます', W - 90, 62, 150)
  }
}

/** One train: every car's shell and inside, doors that open, straps that
 *  swing, the screens over the doors, and the people on board (up close in
 *  your car, simple farther off). */
function TrainView({ tr, focus, clock, ride }: { tr: RideTrain; focus: React.RefObject<Focus>; clock: TrainClock; ride: boolean }) {
  const mats = useMats()
  const cars = useMemo(() => Array.from({ length: tr.cars }, (_, c) => carGeometry(tr, c)), [tr])
  useEffect(() => () => cars.forEach((c) => c.out.forEach((o) => o.geo.dispose())), [cars])
  const group = useRef<THREE.Group>(null)
  const t = tr.station.tracks[tr.track]
  // Door leaves: two per doorway per side.
  const allDoors = useMemo(() => cars.flatMap((c) => c.doors), [cars])
  const leafGeo = useMemo(() => {
    const g = box(-0.33, 0.33, FLOOR_Y, 1.95, -0.025, 0.025)
    return g
  }, [])
  const leafWin = useMemo(() => box(-0.25, 0.25, 0.95, 1.7, -0.03, 0.03), [])
  useEffect(
    () => () => {
      leafGeo.dispose()
      leafWin.dispose()
    },
    [leafGeo, leafWin],
  )
  const leaves = useRef<THREE.InstancedMesh>(null)
  const leafWins = useRef<THREE.InstancedMesh>(null)
  // Straps over the aisle edges.
  const strapAt = useMemo(() => {
    const out: [number, number][] = []
    for (const c of cars)
      for (let x = c.x0 + 0.5; x < c.x1 - 0.4; x += 0.32)
        for (const side of [-1, 1]) {
          if (c.doors.some((d) => Math.abs(d - x) < 0.55)) continue
          out.push([x, side * 0.55])
        }
    return out
  }, [cars])
  const strapGeo = useMemo(() => {
    const ring = new THREE.TorusGeometry(0.07, 0.012, 6, 14).translate(0, -0.3, 0)
    const band = new THREE.BoxGeometry(0.025, 0.24, 0.01).translate(0, -0.13, 0)
    const g = mergeAll([ring, band])
    return g
  }, [])
  useEffect(() => () => strapGeo.dispose(), [strapGeo])
  const straps = useRef<THREE.InstancedMesh>(null)
  const screens = useDoorScreens()
  const screenPlane = useMemo(() => new THREE.PlaneGeometry(0.92, 0.29), [])
  useEffect(() => () => screenPlane.dispose(), [screenPlane])
  const swing = useRef({ a: 0, v: 0 })
  const m4 = useMemo(() => new THREE.Matrix4(), [])
  const q = useMemo(() => new THREE.Quaternion(), [])
  const e = useMemo(() => new THREE.Euler(), [])
  const one = useMemo(() => new THREE.Vector3(1, 1, 1), [])
  const p = useMemo(() => new THREE.Vector3(), [])
  const lastDoor = useRef(-1)
  const screenTick = useRef(0)

  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    const ms = Date.now() + clock.offset
    const { day, sec } = tokyoNow(ms)
    const rush = rushOf(sec / 3600, holidayLike(clock.timetable, day))
    const now = rideAt(tr, ms, rush)
    const s = ride ? (physical(tr, now) ?? 0) : 0
    g.position.set((t.ax + t.bx) / 2 + t.dx * s, t.z, (t.ay + t.by) / 2 + t.dy * s)
    g.rotation.y = -Math.atan2(t.dy, t.dx)
    g.visible = (focus.current.under ?? false) && t.z <= (focus.current.z ?? 0) + 1.2
    // Doors: which side opens here (the platform at Roppongi; elsewhere
    // the side the announcements say).
    const open = now.seg.kind === 'dwell' ? now.doors : 0
    const side = now.seg.kind === 'dwell' ? now.side : 0
    const dk = Math.round(open * 50) + side * 1000
    if (dk !== lastDoor.current && leaves.current && leafWins.current) {
      lastDoor.current = dk
      let k = 0
      for (const d of allDoors)
        for (const sd of [-1, 1])
          for (const lr of [-1, 1]) {
            const o = sd === side ? open : 0
            p.set(d + lr * (0.33 + o * 0.62), 0, sd * (BODY_HALF - 0.04))
            m4.compose(p, q.identity(), one)
            leaves.current.setMatrixAt(k, m4)
            leafWins.current.setMatrixAt(k, m4)
            k++
          }
      leaves.current.instanceMatrix.needsUpdate = true
      leafWins.current.instanceMatrix.needsUpdate = true
    }
    // Straps swing back as it speeds up, forward as it brakes, and sway.
    const sw = swing.current
    const want = -(now.a ?? 0) * 0.16 + (now.v > 1 ? Math.sin(ms / 900) * 0.03 * Math.min(1, now.v / 15) : 0)
    sw.v += ((want - sw.a) * 18 - sw.v * 3.5) * dt
    sw.a += sw.v * dt
    if (straps.current) {
      strapAt.forEach(([x, z], i) => {
        p.set(x, 2.25, z)
        e.set(0, 0, sw.a + Math.sin(i * 1.7 + ms / 700) * 0.01 * Math.min(1, now.v / 10))
        q.setFromEuler(e)
        m4.compose(p, q, one)
        straps.current!.setMatrixAt(i, m4)
      })
      straps.current.instanceMatrix.needsUpdate = true
    }
    // Screens: Japanese and English in turn.
    screenTick.current -= dt
    if (screenTick.current <= 0) {
      screenTick.current = 0.5
      const phase = Math.floor(ms / 5000) % 2
      const running = now.seg.kind === 'run'
      const nextI = now.next
      const opensSide = HIBIYA[nextI]?.doors === 'L' ? -1 : 1
      for (const [k, sc] of Object.entries(screens)) {
        const sd = k === 'L' ? -1 : 1
        const opens = nextI === ROPPONGI ? sd === tr.homeSide : sd === opensSide
        const key = `${now.at}:${nextI}:${running}:${opens}:${phase}:${tr.dir}`
        if (key === sc.drawn) continue
        sc.drawn = key
        drawScreen(sc.c, now.at, nextI, running, opens, tr.dir, phase)
        sc.tex.needsUpdate = true
      }
    }
  })

  const doorCount = allDoors.length * 4
  return (
    <group ref={group} visible={false}>
      {cars.map((c, i) => (
        <group key={i}>
          {c.out.map((o) => (
            <mesh key={o.mat} geometry={o.geo} material={mats[o.mat] as THREE.Material} />
          ))}
          {c.doors.map((d) =>
            [-1, 1].map((sd) => (
              <mesh key={`${d}:${sd}`} geometry={screenPlane} material={(sd < 0 ? screens.L : screens.R).mat} position={[d, 2.12, sd * (INNER - 0.01)]} rotation-y={sd < 0 ? 0 : Math.PI} />
            )),
          )}
        </group>
      ))}
      <instancedMesh ref={leaves} args={[leafGeo, mats.door, doorCount]} frustumCulled={false} />
      <instancedMesh ref={leafWins} args={[leafWin, mats.glass, doorCount]} frustumCulled={false} />
      <instancedMesh ref={straps} args={[strapGeo, mats.strap, strapAt.length]} frustumCulled={false} />
      <Folk tr={tr} skip={ride ? tr.car : -1} clock={clock} />
      {ride && <CarPeople tr={tr} focus={focus} />}
    </group>
  )
}

/** The people in the other cars: the simple build, sitting and standing,
 *  as many as the hour brings. */
function Folk({ tr, skip, clock }: { tr: RideTrain; skip: number; clock: TrainClock }) {
  const mat = useMemo(() => crowdMaterial([]), [])
  const { geo, n, mtx } = useMemo(() => {
    const ms = Date.now() + clock.offset
    const { day, sec } = tokyoNow(ms)
    const full = fullness(sec / 3600, holidayLike(clock.timetable, day))
    const r = seq(tr.seed * 13 + 5)
    const mtx: THREE.Matrix4[] = []
    const looks: Look[] = []
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    for (let c = 0; c < tr.cars; c++) {
      if (c === skip) continue
      const seats = seatsOf(tr, c)
      for (const s of seats) {
        if (r() > full.seats) continue
        q.setFromAxisAngle(up, s.side > 0 ? Math.PI : 0)
        mtx.push(new THREE.Matrix4().compose(new THREE.Vector3(s.along, -0.25, s.side * SEAT_ACROSS), q.clone(), new THREE.Vector3(1, 1, 1).multiplyScalar(0.94 + r() * 0.1)))
        looks.push(randomLook(r))
      }
      const stands = standingOf(tr, c)
      for (let k = 0; k < Math.min(stands.length, full.standing); k++) {
        const sp = stands[k]
        q.setFromAxisAngle(up, sp.face)
        mtx.push(new THREE.Matrix4().compose(new THREE.Vector3(sp.along, 0.1, sp.across), q.clone(), new THREE.Vector3(1, 1, 1).multiplyScalar(0.94 + r() * 0.1)))
        looks.push(randomLook(r))
      }
    }
    const g = crowdGeometry(0.5)
    const a = crowdAttributes(Math.max(1, looks.length))
    looks.forEach((l, k) => {
      a.iColorsA.setXYZ(k, packColor(l.pants), packColor(l.shirt), packColor(l.skin))
      a.iColorsB.setXYZ(k, packColor(l.hair), packColor(l.bag), 0)
      a.iPose.setXYZW(k, 0, l.backpack ? 1 : 0, l.longHair ? 1 : 0, 0)
    })
    g.setAttribute('iColorsA', a.iColorsA)
    g.setAttribute('iColorsB', a.iColorsB)
    g.setAttribute('iPose', a.iPose)
    return { geo: g, n: looks.length, mtx }
  }, [tr, skip]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      geo.dispose()
    },
    [geo],
  )
  useEffect(() => () => mat.dispose(), [mat])
  const mesh = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = mesh.current
    if (!m) return
    mtx.forEach((x, i) => m.setMatrixAt(i, x))
    m.count = n
    m.instanceMatrix.needsUpdate = true
  }, [mtx, n])
  if (!n) return null
  return <instancedMesh ref={mesh} args={[geo, mat, n]} frustumCulled={false} />
}

function seq(seed: number) {
  let s = seed >>> 0 || 1
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
}

/** Where someone in your car is, in the car's terms. */
export function placeOf(tr: RideTrain, p: Passenger): { along: number; across: number; face: number; sit: boolean } | null {
  if (p.at) return p.at
  if (p.seat != null) {
    const s = seatsOf(tr, tr.car)[p.seat]
    if (!s) return null
    return { along: s.along, across: s.side * SEAT_ACROSS, face: s.side > 0 ? Math.PI : 0, sit: true }
  }
  if (p.stand != null) {
    const s = standingOf(tr, tr.car)[p.stand]
    if (!s) return null
    // face: from along toward across, as a model turn (it faces +z).
    return { along: s.along, across: s.across, face: Math.atan2(Math.cos(s.face), Math.sin(s.face)), sit: false }
  }
  return null
}

/** What a passenger is doing, for whoever talks to them. */
function jobOf(p: Passenger, tr: RideTrain) {
  const now = rideLive.now
  const at = now ? HIBIYA[now.seg.kind === 'dwell' ? now.at : now.seg.from] : HIBIYA[ROPPONGI]
  const next = now ? HIBIYA[now.next] : HIBIYA[ROPPONGI]
  const to = HIBIYA[terminus(tr.dir)]
  const off = HIBIYA[p.off]
  const where = now?.seg.kind === 'run' ? `between ${at.en} and ${next.en}` : `stopped at ${at.en}`
  return `riding the Tokyo Metro Hibiya Line toward ${to.en}, ${where}, getting off at ${off?.en ?? to.en}${p.seat != null ? ', sitting' : ', standing'}; people keep their voices down on Japanese trains`
}

/** Your car's people, up close: drawn like everyone else and each someone
 *  you can talk to. */
function CarPeople({ tr, focus }: { tr: RideTrain; focus: React.RefObject<Focus> }) {
  const list = useCarFolk((s) => s.list)
  const refs = useRef(new Map<string, THREE.Group>())
  useEffect(() => {
    const people = new Map<string, LifePerson>()
    streetLive.set('ride', () => {
      const space = rideLive.space
      if (!space || !rideLive.on) return []
      return list.flatMap((p) => {
        const at = placeOf(tr, p)
        if (!at) return []
        const [x, y] = carPoint(space, at.along, at.across)
        const id = `ride:${p.key}`
        return [
          {
            id,
            x,
            y,
            z: space.z,
            walking: false,
            group: p.pair ? `ride:${p.pair}` : undefined,
            person: () => {
              let who = people.get(id)
              if (!who) {
                who = p.voice ? passerby(id, hashId(p.voice), p.look, p.female, p.name) : roomPerson(id, hashId(id), p.look, 'passenger', p.female, undefined, jobOf(p, tr))
                if (p.voice) who = { ...who, voice: p.voice, occupation: `${who.occupation}, ${jobOf(p, tr)}` }
                people.set(id, who)
              }
              return who
            },
          },
        ]
      })
    })
    return () => {
      streetLive.delete('ride')
    }
  }, [list, tr])
  // Whoever you talk to turns to you (standing ones; seated ones stay).
  useFrame(() => {
    const space = rideLive.space
    if (!space) return
    const f = focus.current
    for (const p of list) {
      const g = refs.current.get(p.key)
      const at = placeOf(tr, p)
      if (!g || !at || at.sit) continue
      const talking = lifeLive.paused.has(`ride:${p.key}`)
      let want = at.face
      if (talking) {
        const l = carLocal(space, f.x, f.y)
        want = Math.atan2(l.along - at.along, l.across - at.across)
      }
      const d = want - g.rotation.y
      g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * 0.08
    }
  })
  return (
    <>
      {list.map((p) => {
        const at = placeOf(tr, p)
        if (!at) return null
        const id = `ride:${p.key}`
        return (
          <group key={p.key} position={[at.along, 0, at.across]} rotation-y={at.face} ref={(el) => void (el ? refs.current.set(p.key, el) : refs.current.delete(p.key))}>
            <Person look={p.look} phase={0} rain={false} id={id} female={p.female} sit={at.sit} state={() => stateOf(id, p)} />
            {p.tag === 'maternity' && <MaternityTag />}
          </group>
        )
      })}
    </>
  )
}

/** Talking with you, or in an overheard chat on the train. */
function stateOf(id: string, p: Passenger) {
  const you = lifeLive.speaking
  if (you?.outing === 'player' && lifeLive.paused.has(id)) return you.person === id ? ('speak' as const) : ('listen' as const)
  const t = rideTalk.speaking
  if (t && p.pair && t.pair === p.pair) return t.who === p.slot ? ('speak' as const) : ('listen' as const)
  if (rideTalk.moment === p.key) return 'speak' as const
  return null
}

/** The pink maternity badge, on her bag. */
function MaternityTag() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 64
    const g = c.getContext('2d')!
    g.fillStyle = '#f39bb1'
    g.beginPath()
    g.arc(32, 32, 30, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#fff'
    g.beginPath()
    g.arc(32, 30, 14, 0, Math.PI * 2)
    g.fill()
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <mesh position={[0.22, 0.95, 0.12]}>
      <circleGeometry args={[0.06, 16]} />
      <meshBasicMaterial map={tex} side={THREE.DoubleSide} />
    </mesh>
  )
}

// --- Outside the windows, once the tunnel has taken over. ---

/** The tunnel and the stations going by, around the train you're on. */
function Outside() {
  const root = useRef<THREE.Group>(null)
  const station = useRef<THREE.Group>(null)
  const pillars = useRef<THREE.InstancedMesh>(null)
  const lamps = useRef<THREE.InstancedMesh>(null)
  const wallL = useRef<THREE.InstancedMesh>(null)
  const wallR = useRef<THREE.InstancedMesh>(null)
  const passing = useRef<THREE.Group>(null)
  const shell = useRef<THREE.Group>(null)
  const [stop, setStop] = useState<{ at: number; side: number; dir: 1 | -1 } | null>(null)
  const mats = useMemo(
    () => ({
      wall: new THREE.MeshLambertMaterial({ color: '#4b4f55' }),
      wallDark: new THREE.MeshLambertMaterial({ color: '#2e3136' }),
      lamp: new THREE.MeshBasicMaterial({ color: '#fff4d6' }),
      pillar: new THREE.MeshLambertMaterial({ color: '#5c6168' }),
      bed: new THREE.MeshLambertMaterial({ color: '#3a3936' }),
      rail: new THREE.MeshLambertMaterial({ color: '#8d8d8d' }),
      body: new THREE.MeshLambertMaterial({ color: '#d9dde2', emissive: '#556070', emissiveIntensity: 0.3 }),
      win: new THREE.MeshBasicMaterial({ color: '#fff7df' }),
    }),
    [],
  )
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])
  const R = 140 // meters drawn each way
  const geos = useMemo(
    () => ({
      pillar: new THREE.BoxGeometry(0.45, 4.6, 0.45),
      lamp: new THREE.BoxGeometry(0.5, 0.12, 0.08),
      wall: new THREE.BoxGeometry(10.02, 4.8, 0.3),
      bed: new THREE.BoxGeometry(2 * R, 0.2, 9),
      rail: new THREE.BoxGeometry(2 * R, 0.12, 0.08),
      ceil: new THREE.BoxGeometry(2 * R, 0.3, 9),
      car: new THREE.BoxGeometry(19.4, 2.6, 2.8),
      carWin: new THREE.BoxGeometry(17, 0.7, 2.86),
    }),
    [],
  )
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos])
  const m4 = useMemo(() => new THREE.Matrix4(), [])
  const pass = useRef({ at: -1, x: 0 })
  useFrame((_, dt) => {
    const g = root.current
    const tr = rideLive.train
    const now = rideLive.now
    // Away: the whole tunnel. Pulling out of Roppongi or back in: just the
    // tunnel past the platform's ends (the station itself is real).
    const home = !rideLive.away
    const on = !!tr && !!now && rideLive.on && (rideLive.away || now.seg.kind === 'run')
    if (!g) return
    g.visible = on
    if (!on || !tr || !now) return
    if (shell.current) shell.current.visible = !home
    const t = tr.station.tracks[tr.track]
    g.position.set((t.ax + t.bx) / 2, t.z, (t.ay + t.by) / 2)
    g.rotation.y = -Math.atan2(t.dy, t.dx)
    // A station's platform: coming up ahead, beside you, or falling behind.
    let at = -1
    let x = 0
    if (now.seg.kind === 'dwell') at = now.at
    else {
      // The stations along this run: the one it left, the closed ones it
      // runs straight through, and the one it stops at. The nearest within
      // reach is drawn (not Roppongi's: that one is real).
      const run = now.seg
      const near = [run.from, ...passedBetween(run.from, run.to), run.to]
        .map((i) => ({ i, x: metersBetween(run.from, i) - now.s }))
        .filter((c) => c.i !== ROPPONGI && Math.abs(c.x) < 260)
        .sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0]
      if (near) {
        at = near.i
        x = near.x
      }
    }
    const side = at >= 0 ? (HIBIYA[at].doors === 'L' ? -1 : 1) : 0
    if (at !== (stop?.at ?? -1) || (stop && stop.dir !== tr.dir)) setStop(at >= 0 ? { at, side, dir: tr.dir } : null)
    if (station.current) station.current.position.x = x
    // The tunnel: walls in 10 m pieces and pillars every 3 m, sliding back
    // as you go. Not where the platform is.
    const odo = rideLive.odometer
    const plat = (px: number, sd: number) => (home ? Math.abs(px) < tr.half + 4 : at >= 0 && sd === side && Math.abs(px - x) < tr.half + 6)
    const slide = (mesh: THREE.InstancedMesh | null, step: number, z: number, sd: number, y = 0) => {
      if (!mesh) return
      const off = home ? 0 : -(odo % step)
      let k = 0
      for (let px = -R + off; px <= R; px += step) {
        if (plat(px, sd)) m4.makeScale(0, 0, 0)
        else m4.makeTranslation(px, y, z)
        mesh.setMatrixAt(k++, m4)
      }
      mesh.count = k
      mesh.instanceMatrix.needsUpdate = true
    }
    slide(wallL.current, 10, -2.15, -1, 1.4)
    slide(wallR.current, 10, 6.4, 1, 1.4)
    slide(pillars.current, 3, 2.1, 1, 1.3)
    slide(lamps.current, 8, -1.98, -1, 1.2)
    // Now and then, a train the other way on the other track.
    const pp = pass.current
    const seg = now.seg
    if (!home && seg.kind === 'run' && pp.at !== seg.t0 && now.t > 8 && now.togo > 300) {
      pp.at = seg.t0
      pp.x = R + 70
    }
    if (passing.current) {
      if (pp.x > -R - 160) pp.x -= (now.v + 18) * dt
      passing.current.visible = !home && pp.x > -R - 150 && pp.x < R + 150 && !(at >= 0 && side > 0)
      passing.current.position.x = pp.x
    }
  })
  const N = Math.ceil((2 * R) / 3) + 2
  return (
    <group ref={root} visible={false}>
      <group ref={shell}>
        <mesh geometry={geos.bed} material={mats.bed} position={[0, -1.1, 2]} />
        <mesh geometry={geos.ceil} material={mats.wallDark} position={[0, 4.4, 2]} />
        {[-0.75, 0.75, 3.25, 4.75].map((z) => (
          <mesh key={z} geometry={geos.rail} material={mats.rail} position={[0, -0.95, z]} />
        ))}
      </group>
      <instancedMesh ref={wallL} args={[geos.wall, mats.wall, Math.ceil((2 * R) / 10) + 2]} frustumCulled={false} />
      <instancedMesh ref={wallR} args={[geos.wall, mats.wall, Math.ceil((2 * R) / 10) + 2]} frustumCulled={false} />
      <instancedMesh ref={pillars} args={[geos.pillar, mats.pillar, N]} frustumCulled={false} />
      <instancedMesh ref={lamps} args={[geos.lamp, mats.lamp, Math.ceil((2 * R) / 8) + 2]} frustumCulled={false} />
      <group ref={passing} visible={false}>
        {Array.from({ length: 7 }, (_, i) => (
          <group key={i} position={[i * 20 - 60, 0.4, 4]}>
            <mesh geometry={geos.car} material={mats.body} />
            <mesh geometry={geos.carWin} material={mats.win} position={[0, 0.5, 0]} />
          </group>
        ))}
      </group>
      <group ref={station}>{stop && <FarPlatform key={stop.at} at={stop.at} side={stop.side} dir={stop.dir} />}</group>
    </group>
  )
}

/** Another station's platform (the map only has Roppongi): a long
 *  platform beside the train with its doors, tiled back wall, name boards,
 *  lights and people waiting. */
function FarPlatform({ at, side, dir }: { at: number; side: number; dir: 1 | -1 }) {
  const tr = rideLive.train!
  const half = tr.half
  const here = HIBIYA[at]
  // Closed for maintenance: nobody waiting, barriers and work lights.
  const closed = !isOpen(at)
  const notice = useMemo(() => (closed ? closedTexture() : null), [closed])
  useEffect(() => () => notice?.dispose(), [notice])
  const next = HIBIYA[at + dir] ?? null
  const prev = HIBIYA[at - dir] ?? null
  const board = useMemo(() => {
    // Facing the platform, the reader's right is the way trains go when the
    // platform's on the left of the train, and the other way on the right.
    const right = side < 0
    const nb = (s: (typeof HIBIYA)[number] | null) => (s ? { ref: s.ref, ja: s.ja, kana: s.kana, en: s.en } : null)
    return nameBoardTexture({ x: 0, y: 0, z: 0, r: 0, t: '', en: '', c: HIBIYA_COLOUR, k: 'name', name: { here: nb(here)!, next: nb(next), prev: nb(prev), right } })
  }, [here, next, prev, side])
  useEffect(() => () => board.dispose(), [board])
  const mats = useMemo(
    () => ({
      floor: new THREE.MeshLambertMaterial({ color: '#c9c4ba' }),
      edge: new THREE.MeshLambertMaterial({ color: '#f2c230' }),
      tile: new THREE.MeshLambertMaterial({ color: '#e9e6de' }),
      band: new THREE.MeshLambertMaterial({ color: HIBIYA_COLOUR }),
      ceiling: new THREE.MeshLambertMaterial({ color: '#f5f4ef', emissive: '#ffffff', emissiveIntensity: closed ? 0.05 : 0.25 }),
      stripe: new THREE.MeshLambertMaterial({ color: '#f2c230', emissive: '#3a2a00' }),
      black: new THREE.MeshLambertMaterial({ color: '#1d1d1d' }),
      sheet: new THREE.MeshLambertMaterial({ color: '#cfd3d6' }),
      work: new THREE.MeshBasicMaterial({ color: '#ffd9a0' }),
      notice: new THREE.MeshBasicMaterial({ map: notice ?? undefined }),
      light: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      screen: new THREE.MeshLambertMaterial({ color: '#cfd6de', transparent: true, opacity: 0.85 }),
      board: new THREE.MeshBasicMaterial({ map: board }),
    }),
    [board, closed, notice],
  )
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])
  const s = side
  const W = 6.5
  const z0 = s * 1.75
  const z1 = s * (1.75 + W)
  const mid = (z0 + z1) / 2
  // Platform doors between the train's doorways.
  const panels = useMemo(() => {
    const out: [number, number][] = []
    let a = -half
    for (const d of [...tr.doors].sort((x, y) => x - y)) {
      if (d - 0.7 > a) out.push([a, d - 0.7])
      a = d + 0.7
    }
    if (half > a) out.push([a, half])
    return out
  }, [tr, half])
  // People waiting: the simple build, in little queues at the doors.
  const folk = useMemo(() => {
    const r = seq(at * 7919 + tr.seed)
    const mtx: THREE.Matrix4[] = []
    const looks: Look[] = []
    for (const d of tr.doors) {
      if (closed || r() < 0.45) continue
      const n = 1 + Math.floor(r() * 3)
      for (let k = 0; k < n; k++) {
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s > 0 ? Math.PI : 0)
        mtx.push(new THREE.Matrix4().compose(new THREE.Vector3(d + (k % 2 ? 0.9 : -0.9), 0.1, s * (2.6 + Math.floor(k / 2) * 0.7)), q, new THREE.Vector3(1, 1, 1)))
        looks.push(randomLook(r))
      }
    }
    return { mtx, looks }
  }, [at, tr, s, closed])
  const crowd = useMemo(() => {
    const g = crowdGeometry(0.5)
    const a = crowdAttributes(Math.max(1, folk.looks.length))
    folk.looks.forEach((l, k) => {
      a.iColorsA.setXYZ(k, packColor(l.pants), packColor(l.shirt), packColor(l.skin))
      a.iColorsB.setXYZ(k, packColor(l.hair), packColor(l.bag), 0)
      a.iPose.setXYZW(k, 0, l.backpack ? 1 : 0, l.longHair ? 1 : 0, 0)
    })
    g.setAttribute('iColorsA', a.iColorsA)
    g.setAttribute('iColorsB', a.iColorsB)
    g.setAttribute('iPose', a.iPose)
    return { g, m: crowdMaterial([]) }
  }, [folk])
  useEffect(
    () => () => {
      crowd.g.dispose()
      crowd.m.dispose()
    },
    [crowd],
  )
  const folkMesh = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = folkMesh.current
    if (!m) return
    folk.mtx.forEach((x, i) => m.setMatrixAt(i, x))
    m.instanceMatrix.needsUpdate = true
  }, [folk])
  return (
    <group>
      <mesh material={mats.floor} position={[0, -0.1, mid]}>
        <boxGeometry args={[2 * half, 0.2, W]} />
      </mesh>
      <mesh material={mats.edge} position={[0, 0.005, s * 1.95]}>
        <boxGeometry args={[2 * half, 0.01, 0.3]} />
      </mesh>
      <mesh material={mats.tile} position={[0, 2.2, z1]}>
        <boxGeometry args={[2 * half + 2, 4.6, 0.2]} />
      </mesh>
      <mesh material={mats.band} position={[0, 2.95, z1 - s * 0.11]}>
        <boxGeometry args={[2 * half + 2, 0.25, 0.02]} />
      </mesh>
      <mesh material={mats.ceiling} position={[0, 3.6, mid]}>
        <boxGeometry args={[2 * half + 2, 0.1, W]} />
      </mesh>
      {Array.from({ length: Math.floor(half / 5) * 2 }, (_, i) => (
        <mesh key={i} material={mats.light} position={[-half + 5 + i * 5, 3.53, mid]}>
          <boxGeometry args={[1.2, 0.04, 0.16]} />
        </mesh>
      ))}
      {panels.map(([a, b], i) => (
        <mesh key={i} material={mats.screen} position={[(a + b) / 2, 0.68, s * 1.85]}>
          <boxGeometry args={[Math.max(0.1, b - a - 0.1), 1.35, 0.12]} />
        </mesh>
      ))}
      {[-0.55, 0.05, 0.6].map((k) => (
        <mesh key={k} material={mats.board} position={[half * k, 1.9, z1 - s * 0.12]} rotation-y={s > 0 ? Math.PI : 0}>
          <planeGeometry args={[2.4, 0.75]} />
        </mesh>
      ))}
      {folk.looks.length > 0 && <instancedMesh ref={folkMesh} args={[crowd.g, crowd.m, folk.looks.length]} frustumCulled={false} />}
      {closed && (
        <group>
          {/* Work sheeting over the back wall, a line of striped barriers
              behind the platform doors, work lamps, and the notice. */}
          <mesh material={mats.sheet} position={[0, 1.6, z1 - s * 0.2]}>
            <boxGeometry args={[2 * half, 3.2, 0.05]} />
          </mesh>
          {Array.from({ length: Math.floor(half / 2.5) * 2 }, (_, i) => {
            const bx = -half + 1.25 + i * 2.5
            return (
              <group key={i} position={[bx, 0, s * 3.1]}>
                <mesh material={i % 2 ? mats.stripe : mats.black} position={[0, 0.85, 0]}>
                  <boxGeometry args={[2.2, 0.18, 0.06]} />
                </mesh>
                <mesh material={i % 2 ? mats.black : mats.stripe} position={[0, 0.5, 0]}>
                  <boxGeometry args={[2.2, 0.14, 0.06]} />
                </mesh>
                <mesh material={mats.black} position={[-1.05, 0.5, 0]}>
                  <boxGeometry args={[0.08, 1, 0.3]} />
                </mesh>
              </group>
            )
          })}
          {Array.from({ length: Math.floor(half / 12) * 2 }, (_, i) => (
            <mesh key={i} material={mats.work} position={[-half + 12 + i * 12, 2.6, z1 - s * 0.35]}>
              <boxGeometry args={[0.5, 0.3, 0.1]} />
            </mesh>
          ))}
          {[-0.3, 0.32].map((k) => (
            <mesh key={k} material={mats.notice} position={[half * k, 1.55, s * 3.2]} rotation-y={s > 0 ? Math.PI : 0}>
              <planeGeometry args={[2.6, 1.3]} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  )
}

/** The notice at a closed station: 工事のため閉鎖中. */
function closedTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#fdfdf8'
  g.fillRect(0, 0, 512, 256)
  // Yellow and black edge.
  for (let i = -2; i < 40; i++) {
    g.fillStyle = i % 2 ? '#f2c230' : '#1d1d1d'
    g.beginPath()
    g.moveTo(i * 28, 0)
    g.lineTo(i * 28 + 28, 0)
    g.lineTo(i * 28 + 8, 22)
    g.lineTo(i * 28 - 20, 22)
    g.fill()
    g.beginPath()
    g.moveTo(i * 28, 234)
    g.lineTo(i * 28 + 28, 234)
    g.lineTo(i * 28 + 8, 256)
    g.lineTo(i * 28 - 20, 256)
    g.fill()
  }
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#c8102e'
  g.font = `900 64px ${FONT}`
  g.fillText('工事中', 256, 78)
  g.fillStyle = '#1d1d1d'
  g.font = `700 30px ${FONT}`
  g.fillText('この駅は工事のため閉鎖中です', 256, 140)
  g.font = `600 22px ${FONT}`
  g.fillText('Closed for maintenance', 256, 186)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export { FEMALE, lookFor }
