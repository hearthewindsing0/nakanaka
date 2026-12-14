// 恵比寿横丁 (Ebisu Yokocho), 1-7-4 Ebisu, two minutes from the east exit:
// about 20 tiny eateries and bars in the old Yamashita Shopping Center
// market (1950s), opened as a yokocho in 2008. From photos (Time Out,
// gltjp, Japan Travel): one long covered alley under strings of lanterns
// and bare bulbs, Showa-era enamel signs and film posters, little open
// kitchens with counters on both sides, and the alley itself full of
// people on beer crates at tables made of fish crates. Packed every night
// until the early morning.
//
// Fitted to the market building's outline: the door is in the middle of
// the long front; the alley runs along it (along `a`), shops either side.
import type { GameMap, MapTile } from '../map'
import type { Interior, InteriorPlace } from '../interior'
import data from './yokocho.json'
import { castFrom, findHost, frontOf, layoutOf, tokyoTime, uniform, type Box, type Plan, type Spot } from './kit'
import type { Figure } from '../interiors/people'

export const YOKOCHO = data
export const YOKO_H = 2.9

/** "Ebisu-yokochō" in OSM, Ebisu's frame. */
const WHERE = { poi: /^Ebisu-yokoch|^恵比寿横丁/, pin: { ebisu: [1505.2, 1509.6] as [number, number] }, r: 8 }

export function yokochoFront(map: GameMap | null, tiles: MapTile[]) {
  if (!map) return null
  const host = findHost(map, tiles, WHERE)
  return host ? frontOf(map, host, { id: 'yokocho', at: 'pin', maxHalf: 15, maxDepth: 12, minLen: 12 }) : null
}

export const yokochoDoor = (map: GameMap | null, tiles: MapTile[]) => yokochoFront(map, tiles)?.door ?? null

export interface Stall {
  /** Which shop (index in yokocho.json), and which side of the alley. */
  shop: number
  a0: number
  a1: number
  /** +1: on the far side (b past the alley), -1: the street side. */
  side: number
  /** The counter's alley edge. */
  edge: number
}

export interface YokochoPlan extends Plan {
  alley: { b0: number; b1: number }
  stalls: Stall[]
  tables: { a: number; b: number }[]
}

export function yokochoPlan(p: InteriorPlace): YokochoPlan {
  const r = p.room ?? { a0: -12, a1: 12, depth: 11 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const door = { a0: -0.9, a1: 0.9 }
  // The alley: 3 m wide, a little past the middle; the street-side shops
  // are shallower.
  const ab0 = Math.max(2.0, Math.min(3.6, D * 0.3))
  const ab1 = ab0 + Math.max(2.2, Math.min(3.0, D - ab0 - 2.0))
  const alley = { b0: ab0, b1: ab1 }
  const boxes: Box[] = []
  const signs: Plan['signs'] = []
  const seats: Plan['seats'] = []
  const stalls: Stall[] = []
  const tables: YokochoPlan['tables'] = []
  const shops = data.shops.length
  let n = 0
  for (const side of [-1, 1]) {
    // Street side: split by the entry passage at the door.
    const spans: [number, number][] = side < 0 ? [[room.a0, door.a0 - 0.3], [door.a1 + 0.3, room.a1]] : [[room.a0, room.a1]]
    for (const [s0, s1] of spans) {
      const w = s1 - s0
      if (w < 1.8) continue
      const k = Math.max(1, Math.round(w / 3.2))
      const sw = w / k
      for (let i = 0; i < k; i++) {
        const a0 = s0 + i * sw
        const a1 = a0 + sw
        const edge = side < 0 ? ab0 : ab1
        stalls.push({ shop: n % shops, a0, a1, side, edge })
        const am = (a0 + a1) / 2
        // Counter along the alley edge, kitchen against the outer wall.
        boxes.push({ kind: 'counter', a: am, b: edge + side * 0.25, ha: sw / 2 - 0.15, hb: 0.25, h: 1.0, v: n % shops, face: side })
        const outer = side < 0 ? 0.2 : D - 0.2
        const inner = edge + side * 1.3
        boxes.push({ kind: 'kitchen', a: am, b: (outer + inner) / 2, ha: sw / 2 - 0.2, hb: Math.abs(outer - inner) / 2, h: 0.95, v: n % shops })
        // Partition between stalls.
        if (i > 0 || (side < 0 && s0 > 0)) boxes.push({ kind: 'partition', a: a0, b: (outer + edge) / 2, ha: 0.05, hb: Math.abs(outer - edge) / 2, h: YOKO_H - 0.4 })
        // Beer-crate stools at the counter, in the alley.
        for (let s = a0 + 0.5; s < a1 - 0.3; s += 0.7) {
          boxes.push({ kind: 'crate', a: s, b: edge - side * 0.4, ha: 0.2, hb: 0.16, h: 0.42, solid: false, v: (s * 7) | 0 })
          seats.push({ at: [s, edge - side * 0.42], to: [s, edge], where: 'counter', g: `s${n}` })
        }
        n++
      }
    }
  }
  // Fish-crate tables down the middle of the alley, between the doors'
  // passage, with crates round them.
  const midB = (ab0 + ab1) / 2
  for (let a = room.a0 + 1.4; a < room.a1 - 1.2; a += 2.6) {
    if (Math.abs(a) < 1.6) continue
    tables.push({ a, b: midB })
    boxes.push({ kind: 'table', a, b: midB, ha: 0.32, hb: 0.25, h: 0.62 })
    for (const s of [-1, 1]) {
      boxes.push({ kind: 'crate', a: a + s * 0.55, b: midB, ha: 0.16, hb: 0.2, h: 0.42, solid: false, v: 3 })
      seats.push({ at: [a + s * 0.55, midB], to: [a, midB], where: 'table', g: `t${a.toFixed(1)}` })
    }
  }
  signs.push({ key: 'alley', a: 0, b: midB })
  signs.push({ key: 'toast', a: room.a0 + 3.5, b: midB })
  signs.push({ key: 'crates', a: room.a1 - 3.5, b: midB })
  signs.push({ key: 'showa', a: room.a0 + 8, b: midB })
  signs.push({ key: 'toilet', a: room.a1 - 0.6, b: midB })
  return {
    room,
    // Walkable: the entry passage and the alley. The stalls are behind
    // their counters.
    floors: [
      { a0: door.a0 - 0.3, a1: door.a1 + 0.3, b0: 0.05, b1: ab0 + 0.1, y: 0 },
      { a0: room.a0, a1: room.a1, b0: ab0 - 0.1, b1: ab1 + 0.1, y: 0 },
      // Behind the counters, for the masters.
      ...stalls.map((s) => ({ a0: s.a0 + 0.1, a1: s.a1 - 0.1, b0: s.side < 0 ? 0.2 : s.edge, b1: s.side < 0 ? s.edge : D - 0.2, y: 0 })),
    ],
    stairs: [],
    boxes,
    signs,
    seats,
    door,
    alley,
    stalls,
    tables,
  }
}

export function yokochoLayout(p: InteriorPlace) {
  return layoutOf(p, yokochoPlan(p), data.signs, '#b5261e')
}

/** Shut by day (the shops open from 17:00, some from noon at the
 *  weekend), filling up in the evening, packed late, thinning out toward
 *  5 am. */
export type YokochoTime = 'closed' | 'early' | 'packed' | 'late'

export function yokochoTime(date: Date): YokochoTime {
  const { m, wd } = tokyoTime(date)
  const weekend = wd === 0 || wd === 6
  if (m >= 300 && m < (weekend ? 720 : 1020)) return 'closed'
  if (m >= 300 && m < 1140) return 'early'
  if (m >= 1140 || m < 120) return 'packed'
  return 'late'
}

/** A master behind each counter (headbands, T-shirts, aprons), and the
 *  alley full of drinkers: salarymen after work, young couples, groups of
 *  friends, a few tourists. */
export function yokochoCast(it: Interior, now: Date): Figure[] {
  const plan = yokochoPlan(it.place)
  const when = yokochoTime(now)
  const spots: Spot[] = []
  const tees = ['#1d2433', '#f2efe6', '#3b3b3b', '#7a1d1d']
  plan.stalls.forEach((s, i) => {
    const am = (s.a0 + s.a1) / 2 + (i % 2 ? 0.4 : -0.4)
    const shop = data.shops[s.shop]
    spots.push({
      key: `master-${i}`,
      at: [am, s.edge + s.side * 0.85],
      to: [am, s.edge - s.side],
      role: 'yokochoMaster',
      female: i % 4 === 3,
      look: uniform(tees[i % tees.length], '#1b1f27'),
      job: `the master of ${shop.ja} (${shop.en}), one of the tiny counters in Ebisu Yokocho, serving ${shop.foodEn} and drinks, talking to everyone like a regular`,
    })
  })
  if (when === 'closed') return castFrom(it, spots.filter((_, i) => i % 3 === 0))
  const share = when === 'packed' ? 0.95 : when === 'late' ? 0.55 : 0.4
  plan.seats.forEach((s, i) => {
    const h = Math.abs(Math.sin(i * 5.71 + 0.7) * 43758.5) % 1
    if (h < share) spots.push({ key: `g-${i}`, at: s.at, to: s.to, role: 'yokochoGuest', female: (i * 7) % 3 === 0, group: s.g, sit: true })
  })
  // People standing in the alley with glasses, at the busiest times.
  if (when === 'packed') {
    const midB = (plan.alley.b0 + plan.alley.b1) / 2
    for (const a of [-2.2, 3.0, 7.4, -6.6]) spots.push({ key: `stand${a}`, at: [a, midB + (a > 0 ? 0.55 : -0.55)], to: [a + 0.6, midB], role: 'yokochoGuest', female: a < 0, group: `stand${Math.sign(a)}` })
  }
  return castFrom(it, spots)
}
