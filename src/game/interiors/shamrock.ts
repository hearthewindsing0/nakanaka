// Shamrock by Abbot's Choice (シャムロック), 7-13-6 Roppongi, ground floor of
// the Kondo Building, next door to Feria: a gastropub opened June 2012,
// fitted out by Victorian Craft (about 100 m²). From their photos and
// TripAdvisor's: a red Victorian pub front; inside, white walls over dark
// wood panelling under a red ceiling, a long tufted green leather
// banquette with a shelf of bottled beers along its back and an etched
// SHAMROCK mirror over it, globe wall lamps, beer posters; a dark wood bar
// with turned posts holding up shelves of whisky, Guinness taps, a
// chalkboard of beers, a glass rack and a drinks fridge; TVs for the
// football.
//
// Local meters from the front door (landmarks/Shamrock.tsx): `a` along
// the front (+a toward Feria), `b` into the building.
import type { InteriorLayout, InteriorPlace } from '../interior'
import { toMap } from './antnbee'
import data from './shamrock.json'

export const SHAMROCK = data

export type SignKey = keyof typeof data.signs

export interface Box {
  kind: 'bar' | 'backbar' | 'stool' | 'banquette' | 'table' | 'high' | 'tv' | 'barrel' | 'board'
  a: number
  b: number
  ha: number
  hb: number
  h: number
  face?: number
}

export interface ShamrockPlan {
  room: { a0: number; a1: number; b0: number; b1: number }
  door: { a0: number; a1: number }
  ramp: { b0: number; b1: number; w: number }
  boxes: Box[]
  seats: { at: [number, number]; to: [number, number]; zone: 'banquette' | 'stool' }[]
  signs: [SignKey, number, number][]
  /** The bar's customer side (a) and its run along b. */
  bar: { a: number; b0: number; b1: number; staff: number }
  /** The banquette wall's a. */
  bench: number
}

export function shamrockPlan(p: InteriorPlace): ShamrockPlan {
  const r = p.room ?? { a0: -3, a1: 3, depth: 9 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const boxes: Box[] = []
  const seats: ShamrockPlan['seats'] = []
  const signs: ShamrockPlan['signs'] = []
  // The bar down the north wall (a0), from a little in from the door to
  // near the back; the bartenders between it and the whisky shelves.
  const b0 = 1.9
  const b1 = Math.max(b0 + 3, D - 1.6)
  const wall = room.a0
  const counterA = wall + 1.55
  boxes.push({ kind: 'backbar', a: wall + 0.28, b: (b0 + b1) / 2, ha: 0.28, hb: (b1 - b0) / 2 + 0.2, h: 1.0 })
  boxes.push({ kind: 'bar', a: counterA, b: (b0 + b1) / 2, ha: 0.33, hb: (b1 - b0) / 2, h: 1.06 })
  for (let b = b0 + 0.5; b < b1 - 0.2; b += 0.72) {
    boxes.push({ kind: 'stool', a: counterA + 0.72, b, ha: 0.17, hb: 0.17, h: 0.76 })
    seats.push({ at: [counterA + 0.72, b], to: [counterA, b], zone: 'stool' })
  }
  signs.push(['bar', counterA + 0.9, b0 + 0.4], ['taps', counterA, b0 + 1.4], ['whisky', wall + 0.3, (b0 + b1) / 2])
  // The green banquette down the other wall, small tables and stools out
  // from it.
  const bench = room.a1
  boxes.push({ kind: 'banquette', a: bench - 0.33, b: (1.4 + D - 0.3) / 2, ha: 0.33, hb: (D - 1.7) / 2, h: 0.46, face: -1 })
  for (let b = 2.0; b < D - 0.9; b += 1.5) {
    boxes.push({ kind: 'table', a: bench - 1.05, b, ha: 0.3, hb: 0.36, h: 0.72 })
    boxes.push({ kind: 'stool', a: bench - 1.75, b, ha: 0.18, hb: 0.18, h: 0.46 })
    for (const d of [-0.32, 0.32]) seats.push({ at: [bench - 0.4, b + d], to: [bench - 1.05, b + d], zone: 'banquette' })
  }
  // A barrel table by the window, and a high table at the back.
  boxes.push({ kind: 'barrel', a: bench - 0.9, b: 0.75, ha: 0.32, hb: 0.32, h: 1.0 })
  boxes.push({ kind: 'high', a: (counterA + bench) / 2 + 0.2, b: D - 0.9, ha: 0.32, hb: 0.32, h: 1.05 })
  // The TVs: over the bar's far end and on the back wall.
  boxes.push({ kind: 'tv', a: (room.a0 + room.a1) / 2, b: D - 0.08, ha: 0.55, hb: 0.04, h: 0.65 })
  // The chalkboard of beers by the door.
  boxes.push({ kind: 'board', a: wall + 0.06, b: b0 - 0.55, ha: 0.04, hb: 0.42, h: 1.3 })
  signs.push(['happy', 0, 1.1], ['food', bench - 1.2, 3.0], ['sports', (room.a0 + room.a1) / 2, D - 1.2], ['toilet', bench - 0.6, D - 0.5], ['exit', 0, 0.5])
  return {
    room,
    door: { a0: -0.75, a1: 0.75 },
    ramp: { b0: -0.7, b1: 1.0, w: 1.5 },
    boxes,
    seats,
    signs,
    bar: { a: counterA + 0.35, b0, b1, staff: wall + 0.9 },
    bench,
  }
}

/** How busy: shut 6:00 to 11:30 (weekends to 15:00); lunch on weekdays;
 *  happy hour from 15:00; full in the evening; a late crowd after the
 *  clubs; quiet toward dawn. */
export type PubTime = 'closed' | 'lunch' | 'quiet' | 'happy' | 'busy' | 'late'

export function shamrockTime(date: Date): PubTime {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? ''
  const wd = get('weekday')
  const m = Number(get('hour')) * 60 + Number(get('minute'))
  const weekend = wd === 'Sat' || wd === 'Sun'
  if (m < 3 * 60) return 'late'
  if (m < 6 * 60) return 'quiet'
  if (m < (weekend ? 15 * 60 : 11 * 60 + 30)) return 'closed'
  if (m < 14 * 60) return 'lunch'
  if (m < 15 * 60) return 'quiet'
  if (m < 19 * 60) return 'happy'
  return 'busy'
}

/** The walkable layout, in map meters. */
export function shamrockLayout(p: InteriorPlace): InteriorLayout {
  const plan = shamrockPlan(p)
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const z = p.z
  const { room, ramp } = plan
  const rect = (a0: number, b0: number, a1: number, b1: number) => [toMap(p, a0, b0), toMap(p, a1, b0), toMap(p, a1, b1), toMap(p, a0, b1)].flat()
  const [ax, ay] = toMap(p, 0, ramp.b0)
  const [bx, by] = toMap(p, 0, ramp.b1)
  const block = (s: { a: number; b: number; ha: number; hb: number }) => {
    const [x, y] = toMap(p, s.a, s.b)
    return { x, y, ax: ux, ay: uy, hl: s.ha, hd: s.hb, z }
  }
  return {
    z,
    floors: [{ kind: 'concourse', z, p: rect(room.a0 + 0.05, room.b0 + 0.05, room.a1 - 0.05, room.b1 - 0.05) }],
    ramps: [{ kind: 'stairs', exit: 1, ax, ay, bx, by, w: ramp.w, za: z, zb: z }],
    blocks: plan.boxes
      // Stools aren't blocks: people sit on them (and you can squeeze by).
      .filter((s) => s.kind !== 'banquette' && s.kind !== 'tv' && s.kind !== 'board' && s.kind !== 'stool')
      .map((s) => block(s))
      .concat(plan.boxes.filter((s) => s.kind === 'banquette').map((s) => block({ a: s.a - (s.face ?? 1) * (s.ha - 0.08), b: s.b, ha: 0.08, hb: s.hb }))),
    signs: plan.signs.map(([key, a, b]) => {
      const [x, y] = toMap(p, a, b)
      const s = data.signs[key]
      return { x, y, z, r: 0, t: s.t, en: s.en, c: '#1f6b34', k: 'info' as const, n: s.n }
    }),
  }
}
