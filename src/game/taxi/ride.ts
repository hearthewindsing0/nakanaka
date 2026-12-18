// A taxi ride, from raising your hand at the curb to stepping out at the
// other end. The cab is a car in the traffic (traffic.ts) given a planned
// route (route.ts): first to where you stand, then to where you're going.
// This file keeps the ride's state (useTaxi, for the HUD) and the parts
// that change every frame (taxiLive: the car, the door, the meter), and the
// steps of a ride (hail, get in, go, stop, get out). TaxiCab.tsx draws the
// cab and runs tickTaxi each frame; TaxiPanel.tsx is what you see and say.
import { create } from 'zustand'
import type { Look } from '../character'
import type { LifePerson } from '../life'
import type { GameMap } from '../map'
import { passerby } from '../passersby'
import type { Car, Network, RouteLeg, Traffic, Way } from '../traffic'
import { autopilot, rideView, view } from '../input'
import type { Avatar } from '../avatar'
import { CRAWL, fareOf, FLAG_YEN, isNight } from './fare'
import { DESTS, DESTS_BY_AREA, DRIVER_BANK, DRIVERS, type Dest, type Driver } from './lines'
import { AREA_ID } from '../area'
import { travel, type TaxiCarry } from '../travel'
import { obstacleHit } from '../bodies'
import { halfWidth, nearestRoad, planRoute, routeLength, routeNetwork, type Prefer } from './route'

export type Phase =
  /** Nothing doing (or no taxi in sight). */
  | 'idle'
  /** A taxi is on its way to you. */
  | 'hailing'
  /** It's pulled up, door open, waiting for you to get in. */
  | 'waiting'
  /** Walking to the door. */
  | 'boarding'
  /** In the back seat: the HUD runs the ride's talk. */
  | 'aboard'
  /** Out on the pavement, the taxi pulling away. */
  | 'leaving'

export interface TaxiState {
  phase: Phase
  driver: Driver | null
  dest: Dest | null
  /** Yen on the meter. */
  fare: number
  /** The meter is running (賃走). */
  meterOn: boolean
  /** Stopped at the end of its route. */
  arrived: boolean
  /** Route length when set off (meters), for picking the ride's scenes. */
  meters: number
  /** Why a hail didn't work (no road here, nothing comes). */
  note: string | null
  /** Counts each raised hand (the player waves; Player.tsx). */
  wave: number
  /** Picked up again after the off-map middle of a ride from another
   *  area: the talk starts near the end. */
  resumed: boolean
  /** Driving off the map: the screen fades to the caption. */
  away: { ja: string; en: string } | null
}

export const useTaxi = create<TaxiState>(() => ({ phase: 'idle', driver: null, dest: null, fare: FLAG_YEN, meterOn: false, arrived: false, meters: 0, note: null, wave: 0, resumed: false, away: null }))

/** What changes every frame, outside React. */
export const taxiLive = {
  /** The traffic (Cars.tsx sets it) and the map. */
  sim: null as Traffic | null,
  map: null as GameMap | null,
  car: null as Car | null,
  /** The rear left door: 0 shut, 1 open (eased toward `doorTo`). */
  door: 0,
  doorTo: 0,
  /** Meter: meters driven and seconds at a crawl since the flag went down. */
  meters: 0,
  crawlS: 0,
  night: false,
  lastOdo: 0,
  /** The driver is talking (lips move). */
  talking: false,
  /** When the taxi pulled up for the player (performance.now). */
  waitingSince: 0,
  /** When the hailed cab set off (performance.now()). */
  hailedAt: 0,
  /** How long the hailed cab has sat just short of the pickup. */
  heldFor: 0,
}

/** A driver, as someone to talk to (live chat). */
export function driverPerson(d: Driver, dest: Dest | null): LifePerson {
  const look: Look = { shirt: '#f4f4f2', pants: '#1f2533', skin: d.look.skin, hair: d.look.hairColor, bag: '#1f2533', backpack: false, longHair: d.female, height: 1 }
  const p = passerby(`taxi:${d.id}`, d.age * 977, look, d.female)
  return {
    ...p,
    name: d.given,
    family: d.family,
    nameEn: d.nameEn,
    age: d.age,
    gender: d.female ? 'female' : 'male',
    occupation: d.occupation,
    personality: d.personality,
    mood: 'relaxed, on shift',
    voice: d.voice,
    style: { ...p.style!, register: 'polite', dialect: 'standard', slang: 0, endings: ['〜ねえ'], fillers: ['ええ', 'まあ'], self: '私', swears: false, toward: undefined },
    approach: {
      openness: d.chatty > 0.5 ? 'chatty' : 'polite-brief',
      register: 'polite',
      english: d.id === 'yamaguchi' ? 'little' : 'none',
      foreigners: 'welcoming',
      topics: d.topics,
      knows: ['every road in Minato ward', 'Roppongi, Akasaka and Azabu', `that you are riding in the back seat of the taxi they are driving${dest ? `, on the way to ${dest.en} (${dest.ja})` : ''}`, 'taxi fares (¥500 for the first km, ¥100 per 232 m, 20% more from 22:00 to 5:00)'],
      avoids: 'taking their eyes off the road',
      lines: DRIVER_BANK,
      at: 'ride',
    },
  }
}

/** How a driver looks (Person3D avatar): white shirt, navy uniform. */
export function driverAvatar(d: Driver): Avatar {
  return {
    v: 1,
    gender: d.female ? 'woman' : 'man',
    build: d.look.build,
    height: 'average',
    skin: d.look.skin,
    eyes: d.age > 55 ? 'smile' : 'round',
    blush: false,
    hair: d.look.hair as Avatar['hair'],
    hairColor: d.look.hairColor,
    outfit: 'jacket',
    top: '#26324f',
    bottom: '#1f2533',
    accent: '#26324f',
    glasses: d.look.glasses,
    hat: 'none',
    backpack: false,
    name: d.nameEn,
    kana: d.kana,
  }
}

const TAXI_PAINT = '#1f2b4d'

let seed = (Date.now() % 100000) + 7
const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)

/** Who's driving: chattier drivers by day, the night shift quieter. */
function pickDriver(hour: number): Driver {
  const w = DRIVERS.map((d) => (isNight(hour) ? (d.id === 'kobayashi' || d.id === 'tanaka' ? 2 : 1) : d.id === 'kobayashi' ? 0.7 : 1.2))
  let r = rand() * w.reduce((a, b) => a + b, 0)
  for (let i = 0; i < DRIVERS.length; i++) if ((r -= w[i]) <= 0) return DRIVERS[i]
  return DRIVERS[0]
}

/** Where the player can raise a hand for a taxi: standing within a couple
 *  of meters of a road (pavements here are wide). The road and which side of it they're on. */
export function curbNear(net: Network | null, x: number, y: number) {
  if (!net) return null
  const r = nearestRoad(net, x, y, 18)
  if (!r || r.way.total < 30) return null
  const edge = r.dist - halfWidth(r.way)
  if (edge > 5.5 || edge < -0.6) return null
  return r
}

/** Raise a hand: a taxi on its way to you, from a little way off. */
export async function hail(map: GameMap, x: number, y: number, hour: number) {
  const sim = taxiLive.sim
  if (!sim?.net || useTaxi.getState().phase !== 'idle') return
  const curb = curbNear(sim.net, x, y)
  if (!curb) {
    useTaxi.setState({ note: 'Stand at the edge of a road to hail a taxi.' })
    return
  }
  useTaxi.setState((s) => ({ wave: s.wave + 1 }))
  useTaxi.setState({ phase: 'hailing', note: null, driver: pickDriver(hour), dest: null, arrived: false, meterOn: false, fare: FLAG_YEN })
  const net = await routeNetwork(map, x - 160, y - 160, x + 160, y + 160, 0)
  const at = nearestRoad(net, x, y, 18)
  if (!at) return giveUp('No taxis come down this street.')
  // Pull up with you on its left (on a one-way street, either side).
  const left = at.side > 0
  const dir: 1 | -1 = at.way.oneway ? 1 : left ? 1 : -1
  const curbSide: 1 | -1 = at.way.oneway ? (left ? 1 : -1) : 1
  const d = pullInAt(at.way, Math.max(6, Math.min(at.way.total - 6, at.d)), dir, x, y)
  // A cab already cruising down the street sees you: it comes from 40-110 m
  // back along the road, best straight on with no lights in between, so
  // it's there in under ten seconds.
  const best = pickStart(net, sim, at.way, d, dir, x, y, 25, 110, 30, 120, true) ?? pickStart(net, sim, at.way, d, dir, x, y, 35, 200, 40, 360, false)
  if (useTaxi.getState().phase !== 'hailing') return
  if (best) {
    const car = sim.addRouted('taxi', TAXI_PAINT, best.plan, curbSide, map)
    if (!car) return giveUp('No taxi free right now.')
    taxiLive.car = car
    taxiLive.door = taxiLive.doorTo = 0
    taxiLive.hailedAt = performance.now()
    return
  }
  giveUp('No taxis come down this street. Try a bigger road.')
}

/** Where a hailed cab sets off from: a spot min-max m away whose route to
 *  the pickup is lo-hi m long, best straight with no lights; `clear`
 *  skips spots with a car on them. */
function pickStart(net: Network, sim: Traffic, way: Way, d: number, dir: 1 | -1, x: number, y: number, min: number, max: number, lo: number, hi: number, clear: boolean) {
  const starts: { way: Way; d: number }[] = []
  for (const w of net.ways) {
    if (w.cls === 'expressway' || w.z || w.cls === 'minor' || w.total < 20) continue
    for (let s = 3; s < w.total - 3; s += 10) {
      const pt = pointOn(w, s)
      const dist = Math.hypot(pt.x - x, pt.y - y)
      if (dist < min || dist > max) continue
      if (clear && sim.cars.some((c) => Math.hypot(c.x - pt.x, c.y - pt.y) < 6)) continue
      starts.push({ way: w, d: s })
    }
  }
  for (let k = starts.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1))
    ;[starts[k], starts[j]] = [starts[j], starts[k]]
  }
  let best: { plan: RouteLeg[]; score: number } | null = null
  for (const s of starts.slice(0, 60)) {
    for (const sd of s.way.oneway ? ([1] as const) : ([1, -1] as const)) {
      const plan = planRoute(net, { way: s.way, d: s.d, dir: sd }, { way, d }, 'usual', dir)
      if (!plan) continue
      const len = routeLength(plan)
      if (len < lo || len > hi) continue
      const turns = plan.filter((l) => l.turn > 0.5).length
      const score = 60 * turns + 30 * (plan.length - 1) + 45 * lightsOn(plan) + 50 * carsOn(plan, sim) + Math.abs(len - 70) * 0.5 + rand() * 15
      if (!best || score < best.score) best = { plan, score }
    }
  }
  return best
}

/** Cars already on a route, going its way (a queue it would sit in). */
function carsOn(plan: RouteLeg[], sim: Traffic) {
  const seen = new Set<Car>()
  for (const l of plan) {
    const n = Math.abs(l.to - l.from)
    for (let k = 0; k <= n; k += 5) {
      const s = l.from + l.dir * k
      const pt = pointOn(l.way, s)
      const q = pointOn(l.way, s + l.dir)
      const hx = q.x - pt.x
      const hy = q.y - pt.y
      for (const c of sim.cars) {
        if (c.ours || Math.abs(c.x - pt.x) > 6 || Math.abs(c.y - pt.y) > 6) continue
        if (Math.sin(c.heading) * hx + Math.cos(c.heading) * hy > 0.7) seen.add(c)
      }
    }
  }
  return seen.size
}

/** Traffic lights a route passes on its way. */
function lightsOn(plan: RouteLeg[]) {
  let n = 0
  for (const l of plan) for (const st of l.way.stops) if (st.dir === l.dir && (st.d - l.from) * l.dir > 0 && (l.to - st.d) * l.dir > 0) n++
  return n
}

/** Where along the road to pull in near `d` for someone at (x, y): not
 *  on a zebra crossing, with the rear door at a gap in the guard rail or
 *  hedge (so you can step straight onto the pavement) and not under a
 *  street tree or against a pole. Searches up to `reach` m either way;
 *  if nowhere is clean, the least bad spot. */
export function pullInAt(w: Way, d: number, dir: 1 | -1, x: number, y: number, reach = 30) {
  const hw = halfWidth(w)
  const c = pointOn(w, d)
  const a = pointOn(w, Math.max(0, d - 0.5))
  const b = pointOn(w, Math.min(w.total, d + 0.5))
  const tl = Math.hypot(b.x - a.x, b.y - a.y) || 1
  // Which side the person is on: the curb the cab pulls in to.
  const side = Math.sign(((x - c.x) * -(b.y - a.y) + (y - c.y) * (b.x - a.x)) / tl) || 1
  let best = d
  let bestScore = Infinity
  for (let k = -reach; k <= reach; k += 1) {
    const s = d + k
    if (s < 6 || s > w.total - 6) continue
    const p = pointOn(w, s)
    // Not in the junction at either end of the street (no stopping within
    // 5 m of a crossroads): ways start at the middle of the junction.
    const inJunction = w.total > 60 && (s < 16 || s > w.total - 16)
    const p0 = pointOn(w, Math.max(0, s - 0.5))
    const p1 = pointOn(w, Math.min(w.total, s + 0.5))
    const l = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1
    const tx = ((p1.x - p0.x) / l) * dir
    const ty = ((p1.y - p0.y) / l) * dir
    // Normal toward the curb.
    const nx = -(p1.y - p0.y) / l * side * 1
    const ny = ((p1.x - p0.x) / l) * side
    const doorX = p.x + nx * Math.max(0.9, hw - 0.7) - tx * 0.55
    const doorY = p.y + ny * Math.max(0.9, hw - 0.7) - ty * 0.55
    let score = Math.abs(k) * 0.6 + (inJunction ? 600 : 0)
    // The whole car off the zebra (4.3 m long, stripes ~4 m wide).
    if (w.zebras.some((z) => Math.abs(z - s) < 5)) score += 1000
    // A rail or hedge between the door and the pavement.
    for (let t = 0; t <= 2.4; t += 0.3) if (obstacleHit(doorX + nx * t, doorY + ny * t, 0.27)) { score += 200; break }
    // A trunk or pole right by the door; a tree canopy over the roof.
    if (obstacleHit(doorX + nx * 1.2, doorY + ny * 1.2, 0.8, false)) score += 120
    else if (obstacleHit(p.x + nx * (hw + 1), p.y + ny * (hw + 1), 2.6, false)) score += 25
    if (score < bestScore) {
      bestScore = score
      best = s
    }
  }
  return best
}

/** Where to step out to: the pavement beside a car's rear door, clear of
 *  the guard rail (or as far out as it goes). */
export function curbSpot(car: Car) {
  const side = car.curbSide ?? 1
  for (const out of [2.6, 3.2, 3.8, 2.0]) {
    const p = carToMap(car, side * out, -0.55)
    if (!obstacleHit(p.x, p.y, 0.3)) return p
  }
  return doorSpot(car)
}

/** A point along a way, `s` meters from its start. */
function pointOn(w: Way, s: number) {
  let i = 1
  while (i < w.len.length - 1 && w.len[i] < s) i++
  const f = (s - w.len[i - 1]) / Math.max(1e-6, w.len[i] - w.len[i - 1])
  return { x: w.p[(i - 1) * 2] + (w.p[i * 2] - w.p[(i - 1) * 2]) * f, y: w.p[(i - 1) * 2 + 1] + (w.p[i * 2 + 1] - w.p[(i - 1) * 2 + 1]) * f }
}

function giveUp(note: string) {
  useTaxi.setState({ phase: 'idle', note, driver: null })
}

/** Wave it off (or walk away): the taxi drives on. */
export function cancelHail() {
  const car = taxiLive.car
  if (car && taxiLive.sim) taxiLive.sim.setFree(car)
  taxiLive.car = null
  useTaxi.setState({ phase: 'idle', driver: null, dest: null, note: null })
}

/** Rotate a car-space point (x left, z forward) to the map. */
export function carToMap(car: Car, lx: number, lz: number) {
  const h = car.heading
  return { x: car.x + lx * Math.cos(h) + lz * Math.sin(h), y: car.y - lx * Math.sin(h) + lz * Math.cos(h) }
}

/** Where to stand to get in or out: beside the rear door, on the curb. */
export function doorSpot(car: Car) {
  const side = car.curbSide ?? 1
  return carToMap(car, side * 1.55, -0.55)
}

/** Walk to the door and get in. */
export function getIn() {
  const car = taxiLive.car
  if (!car || useTaxi.getState().phase !== 'waiting') return
  const s = doorSpot(car)
  const c = curbSpot(car)
  useTaxi.setState({ phase: 'boarding' })
  // Along the pavement to beside the door, then in (not through the rail).
  autopilot.path = [[c.x, c.y], [s.x, s.y]]
  autopilot.done = seatedInCab
}

/** In the back seat, the door closing behind you. */
function seatedInCab() {
  autopilot.done = undefined
  autopilot.path = []
  rideView.on = true
  rideView.base = view.yaw
  useTaxi.setState({ phase: 'aboard', arrived: false })
  window.setTimeout(() => (taxiLive.doorTo = 0), 1100)
}

/** Off to `dest`: plan from where the taxi stands, and the meter starts. */
export async function goTo(dest: Dest, prefer: Prefer = 'usual') {
  const car = taxiLive.car
  const map = taxiLive.map
  if (!car || !map) return false
  const original = car.plan
  const net = await routeNetwork(map, car.x, car.y, dest.at[0], dest.at[1])
  if (taxiLive.car !== car || car.plan !== original || useTaxi.getState().arrived) return false
  const from = nearestRoad(net, car.x, car.y, 12)
  const near = nearestRoad(net, dest.at[0], dest.at[1], 160)
  if (!from || !near) return false
  const to = { ...near, d: pullInAt(near.way, Math.max(6, Math.min(near.way.total - 6, near.d)), near.way.oneway || near.side > 0 ? 1 : -1, dest.at[0], dest.at[1], 25) }
  // Its own road at its spot, facing the way it faces.
  const fdir: 1 | -1 = from.way.sig === car.way.sig ? car.dir : 1
  // Pull up on the destination's side of the road.
  const left = to.side > 0
  const arrive: 1 | -1 | undefined = to.way.oneway ? undefined : left ? 1 : -1
  let plan = planRoute(net, { way: from.way, d: from.d, dir: fdir }, to, prefer, arrive)
  if (!plan && arrive) plan = planRoute(net, { way: from.way, d: from.d, dir: fdir }, to, prefer)
  if (!plan) return false
  const last = plan[plan.length - 1]
  car.curbSide = to.way.oneway ? (left ? 1 : -1) : 1
  if (last.way.oneway === false && arrive && last.dir !== arrive) car.curbSide = 1
  // The car keeps its own road object; the plan's become it once loaded.
  if (from.way.sig === car.way.sig) plan[0] = { ...plan[0], way: car.way }
  car.plan = plan
  car.leg = 0
  car.way = plan[0].way
  car.d = plan[0].from
  car.dir = plan[0].dir
  useTaxi.setState({ dest, meters: routeLength(plan) })
  return true
}

/** The meter goes down (賃走): it runs from here. */
export function startMeter(hour: number) {
  taxiLive.meters = 0
  taxiLive.crawlS = 0
  taxiLive.night = isNight(hour)
  taxiLive.lastOdo = taxiLive.car?.odo ?? 0
  useTaxi.setState({ meterOn: true, fare: FLAG_YEN })
}

/** "Here's fine": pull over just ahead. */
export function stopSoon() {
  const car = taxiLive.car
  if (!car?.plan) return
  const li = car.leg ?? 0
  const leg = car.plan[li]
  const ahead = car.v < 0.15 ? 0 : (car.v * car.v) / 7 + 2
  const want = car.d + ahead * car.dir
  const room = (leg.to - car.d) * car.dir
  car.plan = car.plan.slice(0, li + 1)
  car.plan[li] = { ...leg, to: room > ahead ? want : leg.to }
  car.curbSide = car.way.oneway ? (car.curbSide ?? 1) : 1
}

/** The meter's final fare and what the card is asked to pay. */
export function fareItem() {
  return `taxi:${Math.round(taxiLive.meters)}:${Math.round(taxiLive.crawlS)}:${taxiLive.night ? 'n' : 'd'}`
}

/** Out of the car: onto the pavement by the door, and the taxi goes. */
export function getOut(focus: { current: { x: number; y: number; z?: number; under?: boolean } }) {
  const car = taxiLive.car
  if (!car) return
  taxiLive.doorTo = 1
  useTaxi.setState({ meterOn: false })
  window.setTimeout(() => {
    const s = curbSpot(car)
    focus.current = { x: s.x, y: s.y }
    rideView.on = false
    // The view from above, looking the way the taxi was going.
    view.target = car.heading + Math.PI
    useTaxi.setState({ phase: 'leaving' })
    window.setTimeout(() => {
      taxiLive.doorTo = 0
      window.setTimeout(() => {
        taxiLive.sim?.setFree(car)
        if (taxiLive.car === car) taxiLive.car = null
        useTaxi.setState({ phase: 'idle', driver: null, dest: null, arrived: false, resumed: false })
      }, 1400)
    }, 1600)
  }, 900)
}

/** Every frame (TaxiCab): the door, the meter, the player riding along,
 *  and noticing when the taxi has pulled up. */
export function tickTaxi(dt: number, focus: { current: { x: number; y: number; z?: number; under?: boolean } }) {
  const car = taxiLive.car
  taxiLive.door += (taxiLive.doorTo - taxiLive.door) * (1 - Math.exp(-3.2 * dt))
  if (!car) return
  const st = useTaxi.getState()
  const plan = car.plan
  // Held up just short of you (a car ahead at the curb): it pulls in right
  // there instead of waiting its turn.
  if ((st.phase === 'hailing' || st.meterOn) && plan && car.leg === plan.length - 1) {
    const end = plan[plan.length - 1]
    const toEnd = (end.to - car.d) * car.dir
    taxiLive.heldFor = car.v < 0.15 && toEnd >= 1.2 && toEnd < (st.meterOn ? 18 : 28) ? taxiLive.heldFor + dt : 0
    if (taxiLive.heldFor > 1) end.to = car.d
  } else taxiLive.heldFor = 0
  const stopped = !!plan && car.leg === plan.length - 1 && Math.abs((plan[plan.length - 1].to - car.d) * car.dir) < 1.2 && car.v < 0.15
  // Hailed: if it's still on its way after a few seconds, the driver makes
  // a point of getting to you (through the next amber/red).
  if (st.phase === 'hailing') car.hurry = performance.now() - taxiLive.hailedAt > 5000
  if (st.phase === 'hailing' && stopped) {
    car.hurry = false
    taxiLive.doorTo = 1
    taxiLive.waitingSince = performance.now()
    useTaxi.setState({ phase: 'waiting' })
  }
  if (st.phase === 'waiting') {
    // Walked off: it doesn't wait for ever.
    const far = Math.hypot(focus.current.x - car.x, focus.current.y - car.y) > 40
    if (far || focus.current.under || performance.now() - taxiLive.waitingSince > 90000) cancelHail()
  }
  if (st.phase === 'aboard') {
    focus.current.x = car.x
    focus.current.y = car.y
    if (st.meterOn) {
      const moved = car.odo - taxiLive.lastOdo
      taxiLive.lastOdo = car.odo
      if (car.v > CRAWL) taxiLive.meters += moved
      else taxiLive.crawlS += dt
      const fare = fareOf(taxiLive.meters, taxiLive.crawlS, taxiLive.night)
      if (fare !== st.fare) useTaxi.setState({ fare })
    }
    if (st.meterOn && stopped && !st.arrived) useTaxi.setState({ arrived: true })
  }
}

/** The places drivers know on this map. */
export const areaDests = () => DESTS_BY_AREA[AREA_ID] ?? []

/** Destinations worth a ride from here (not just round the corner). */
export function destsFrom(x: number, y: number) {
  return areaDests().filter((d) => d.away || Math.hypot(d.at[0] - x, d.at[1] - y) > 180)
}

/** Off the edge of the map, on the way to another area: the meter goes
 *  on for the stretch in between, and the next map picks the ride up. */
export function driveAway(dest: Dest) {
  const st = useTaxi.getState()
  if (!dest.away || !st.driver) return
  const carry: TaxiCarry = {
    driver: st.driver.id,
    dest: dest.away.to,
    meters: Math.round(taxiLive.meters + dest.away.meters),
    crawlS: Math.round(taxiLive.crawlS + dest.away.crawl),
    night: taxiLive.night,
    minutes: dest.away.minutes,
  }
  useTaxi.setState({ away: { ja: `${dest.away.minutes}分後…`, en: `${dest.away.minutes} minutes later…` } })
  window.setTimeout(() => travel(dest.away!.area, { how: 'taxi', taxi: carry }), 1400)
}

/** In the back seat on arriving from another area: a cab a few hundred
 *  meters short of where you're going, the meter as it was, on its way. */
export async function resumeRide(map: GameMap, carry: TaxiCarry): Promise<boolean> {
  const sim = taxiLive.sim
  const dest = areaDests().find((d) => d.id === carry.dest)
  const driver = DRIVERS.find((d) => d.id === carry.driver) ?? DRIVERS[0]
  if (!sim || !dest) return false
  const [x, y] = dest.at
  const net = await routeNetwork(map, x - 420, y - 420, x + 420, y + 420, 0)
  const to = nearestRoad(net, x, y, 160)
  if (!to) return false
  const left = to.side > 0
  const dir: 1 | -1 = to.way.oneway ? 1 : left ? 1 : -1
  const curbSide: 1 | -1 = to.way.oneway ? (left ? 1 : -1) : 1
  const d = pullInAt(to.way, Math.max(6, Math.min(to.way.total - 6, to.d)), dir, x, y)
  const best = pickStart(net, sim, to.way, d, dir, x, y, 170, 340, 200, 480, false) ?? pickStart(net, sim, to.way, d, dir, x, y, 80, 420, 90, 700, false)
  if (!best) return false
  const car = sim.addRouted('taxi', TAXI_PAINT, best.plan, curbSide, map)
  if (!car) return false
  taxiLive.car = car
  taxiLive.door = taxiLive.doorTo = 0
  taxiLive.meters = carry.meters
  taxiLive.crawlS = carry.crawlS
  taxiLive.night = carry.night
  taxiLive.lastOdo = car.odo
  rideView.on = true
  rideView.base = view.yaw = view.target = car.heading + Math.PI
  useTaxi.setState({
    phase: 'aboard',
    driver,
    dest,
    meterOn: true,
    arrived: false,
    fare: fareOf(carry.meters, carry.crawlS, carry.night),
    meters: routeLength(best.plan),
    resumed: true,
    note: null,
    away: null,
  })
  return true
}

// For test scripts and the console while developing.
if (import.meta.env.DEV)
  Object.assign(((window as unknown as { japango: object }).japango ??= {}), {
    taxi: { live: taxiLive, state: useTaxi, pullInAt, hail, cancelHail, getIn, goTo, curbNear, nearestRoad, halfWidth, dests: DESTS, driveAway, resumeRide, seatedInCab },
  })
