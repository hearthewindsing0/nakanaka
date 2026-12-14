// ペットスーパーWAN 六本木店 (Pet Super WAN Roppongi), R&B Building 1F,
// 4-12-7 Roppongi, on Gaien-Higashi-dori between the crossing and Tokyo
// Midtown: the WAN GROUP's Tokyo flagship. Laid out from the shop's own
// photos and the street photos (Yahoo! Maps, Ekiten 2015, homemate):
// white-framed glass cases two high all along the window, so the puppies
// look out at the street; more cases round the walls inside (kittens at
// the far end), a low island of cases in the middle with a dark bench in
// front, light wood floor, white plank ceiling; a table where you can sit
// with a puppy on your lap, the register at the far end, and the stairs up
// to the animal clinic and the cat room. See wan.json for the breeds and
// sources.
//
// The room is fitted to the building outline in the game (see
// landmarks/Wan.tsx): `a` runs along the front, `b` into the building, in
// meters from the door. The door is at one end of the window; `side` is
// the way the shop runs from it.
import type { InteriorLayout, InteriorPlace } from '../interior'
import { toMap } from './antnbee'
import data from './wan.json'

export const WAN = data

export type SignKey = keyof typeof data.signs
export type Breed = (typeof data.breeds)[number]

/** A glass case for one animal (or two litter-mates): center (a, b), half
 *  sizes, the height of its floor and of the box, and which way its glass
 *  faces (+1: +b, -1: -b; `along`: +a or -a). */
export interface Case {
  a: number
  b: number
  ha: number
  hb: number
  y: number
  h: number
  face: number
  along?: boolean
  /** Which run of cases it's in. */
  run: 'window' | 'back' | 'island' | 'cats'
}

/** Furniture you bump into. */
export interface Box {
  a: number
  b: number
  ha: number
  hb: number
  h: number
  kind: 'cabinet' | 'island' | 'bench' | 'counter' | 'table' | 'stool' | 'shelf'
}

/** An animal in a case. */
export interface Pet {
  key: string
  breed: Breed
  /** Which case, and where in it (a, b) and how high its floor is. */
  c: number
  a: number
  b: number
  y: number
  male: boolean
  /** Born, in the mid-2010s, as shown on the card. */
  born: string
  /** What it's mostly doing. */
  mood: 'sleep' | 'sit' | 'play' | 'loaf'
  seed: number
}

export interface WanPlan {
  room: { a0: number; a1: number; b0: number; b1: number }
  door: { a0: number; a1: number }
  ramp: { b0: number; b1: number; w: number }
  /** The way the shop runs from the door along the front (+1: +a). */
  side: number
  /** The far end wall's a. */
  far: number
  cases: Case[]
  boxes: Box[]
  pets: Pet[]
  signs: [SignKey, number, number][]
  /** The meeting table, the register counter's front a and its b span. */
  table: { a: number; b: number } | null
  counter: { a: number; b0: number; b1: number }
  /** The puppy on the meeting table, if there's room for one. */
  lap: Pet | null
}

/** Window cases: how far out from the wall they reach on the street side
 *  (landmarks/Wan.tsx draws these), and the case sizes. */
export const CASE_W = 0.88
export const CASE_H = 0.62
export const CASE_D = 0.62
export const TIERS = [0.42, 1.12]
export const BAY_OUT = 0.42

const noise = (i: number) => Math.abs(Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1

/** The cases along the window, as seen from the street: same a and tiers as
 *  inside, so the animals line up (Wan.tsx). */
export function windowCases(p: InteriorPlace) {
  return wanPlan(p).cases.filter((c) => c.run === 'window')
}

export function wanPlan(p: InteriorPlace): WanPlan {
  const r = p.room ?? { a0: -0.8, a1: 10, depth: 6 }
  const room = { a0: r.a0, a1: r.a1, b0: 0, b1: r.depth }
  const D = room.b1
  const door = { a0: -0.7, a1: 0.7 }
  const side = room.a1 > -room.a0 ? 1 : -1
  const far = side > 0 ? room.a1 : room.a0
  const near = side > 0 ? room.a0 : room.a1
  const L = Math.abs(far)
  const at = (u: number) => side * u
  const cases: Case[] = []
  const boxes: Box[] = []
  const signs: WanPlan['signs'] = []
  // A run of cases, two high, along b = bb from u0 to u1, glass facing f.
  const run = (u0: number, u1: number, bb: number, f: number, kind: Case['run'], tiers = TIERS) => {
    const n = Math.floor((u1 - u0) / CASE_W)
    if (n < 1) return
    const w = (u1 - u0) / n
    for (let k = 0; k < n; k++) for (const y of tiers) cases.push({ a: at(u0 + w * (k + 0.5)), b: bb, ha: w / 2 - 0.02, hb: CASE_D / 2, y, h: CASE_H, face: f, run: kind })
    boxes.push({ kind: 'cabinet', a: at((u0 + u1) / 2), b: bb, ha: (u1 - u0) / 2, hb: CASE_D / 2 + 0.04, h: tiers[tiers.length - 1] + CASE_H + 0.08 })
  }
  // The register at the far end, across the shop, staff behind it.
  const cA = at(L - 0.95)
  const cb0 = Math.min(1.25, D * 0.25)
  const cb1 = Math.max(cb0 + 1.4, D - 1.35)
  boxes.push({ kind: 'counter', a: cA, b: (cb0 + cb1) / 2, ha: 0.32, hb: (cb1 - cb0) / 2, h: 0.98 })
  // The window: cases from just past the door to the far wall, glass to the
  // street (and to the shop: they're see-through both ways).
  run(1.0, L - 0.15, CASE_D / 2 + 0.06, -1, 'window')
  // The back wall: puppies, then kittens at the far end.
  const catU = Math.max(2.4, L - 3.4)
  run(1.3, catU, D - CASE_D / 2 - 0.06, -1, 'back')
  run(catU, L - 0.15, D - CASE_D / 2 - 0.06, -1, 'cats')
  // The island: low cases back to back in the middle, a dark bench in front.
  const iu0 = 2.7
  const iu1 = Math.min(L - 3.9, iu0 + CASE_W * 4)
  let table: WanPlan['table'] = null
  if (D >= 4.6 && iu1 - iu0 >= CASE_W * 2) {
    const ib = D / 2
    run(iu0, iu1, ib - CASE_D / 2, -1, 'island', [0.36])
    run(iu0, iu1, ib + CASE_D / 2, 1, 'island', [0.36])
    boxes.push({ kind: 'bench', a: at(iu0 - 0.85), b: ib, ha: 0.24, hb: 0.5, h: 0.42 })
    signs.push(['card', at(iu0 + CASE_W / 2), ib - CASE_D - 0.25])
  }
  // The meeting table between the island and the register.
  const tu = L - 2.55
  if (tu > iu1 + 0.9 || D < 4.6) {
    const tb = D < 4.6 ? D / 2 : D / 2 + 0.1
    table = { a: at(tu), b: tb }
    boxes.push({ kind: 'table', a: table.a, b: tb, ha: 0.42, hb: 0.42, h: 0.72 })
    for (const d of [-0.32, 0.32]) boxes.push({ kind: 'stool', a: at(tu - 0.72), b: tb + d, ha: 0.16, hb: 0.16, h: 0.46 })
    signs.push(['table', table.a, tb])
    signs.push(['hold', at(tu), D - 1.0])
  }
  // Pet supplies on the end wall by the door.
  const nu = Math.abs(near)
  boxes.push({ kind: 'shelf', a: at(-nu + 0.25), b: (1.3 + D - 0.35) / 2 + 0.2, ha: 0.22, hb: Math.max(0.4, (D - 1.65) / 2 - 0.2), h: 1.5 })
  signs.push(['goods', at(-nu + 0.8), D / 2])
  signs.push(['puppies', at(2.0), 1.3])
  signs.push(['kittens', at((catU + L) / 2), D - 1.25])
  signs.push(['glass', at(L / 2), 1.3])
  signs.push(['register', cA, (cb0 + cb1) / 2])
  signs.push(['vet', at(L - 0.6), cb0 - 0.3])
  signs.push(['exit', 0, 0.9])
  // Who's in which case: most have someone, a few are empty (just gone to
  // a new home) or have two litter-mates. Seeded, so the same animals are
  // there each visit.
  const dogs = data.breeds.filter((x) => x.kind === 'dog')
  const cats = data.breeds.filter((x) => x.kind === 'cat')
  const pets: Pet[] = []
  const months = ['3', '4', '5', '6', '7', '8']
  cases.forEach((c, i) => {
    const n = noise(i + 1)
    if (n < 0.12) return
    const list = c.run === 'cats' ? cats : dogs
    const breed = list[Math.floor(noise(i * 7 + 3) * list.length)]
    const two = n > 0.9 && c.run !== 'cats'
    const moods: Pet['mood'][] = breed.kind === 'cat' ? ['sleep', 'loaf', 'sit', 'play'] : ['sleep', 'sit', 'play', 'play', 'sit']
    for (let k = 0; k < (two ? 2 : 1); k++) {
      const s = noise(i * 13 + k * 5 + 9)
      const off = two ? (k ? 0.18 : -0.18) : (noise(i * 3 + 1) - 0.5) * 0.2
      const alongA = c.along ? 0 : off
      pets.push({
        key: `p${i}-${k}`,
        breed,
        c: i,
        a: c.a + alongA,
        b: c.b + (c.along ? off : 0),
        y: c.y,
        male: noise(i * 5 + k) > 0.5,
        born: `2015年${months[Math.floor(noise(i * 11 + k) * months.length)]}月${1 + Math.floor(noise(i * 17 + k) * 28)}日`,
        mood: moods[Math.floor(s * moods.length)],
        seed: i * 31 + k,
      })
    }
  })
  // The puppy someone's meeting at the table.
  const lap: Pet | null = table ? { key: 'lap', breed: dogs[0], c: -1, a: table.a, b: table.b, y: 0.73, male: false, born: '2015年5月12日', mood: 'sit', seed: 777 } : null
  return { room, door, ramp: { b0: -0.7, b1: 1.2, w: door.a1 - door.a0 }, side, far, cases, boxes, pets, signs, table, counter: { a: cA, b0: cb0, b1: cb1 }, lap }
}

/** What's going on: closed outside noon to 8 pm; busier at the weekend and
 *  after work. */
export type ShopTime = 'closed' | 'quiet' | 'busy'

export function shopTime(date: Date): ShopTime {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? ''
  const wd = get('weekday')
  const m = Number(get('hour')) * 60 + Number(get('minute'))
  if (m < 12 * 60 || m >= 20 * 60) return 'closed'
  if (wd === 'Sat' || wd === 'Sun') return 'busy'
  return m >= 17 * 60 ? 'busy' : 'quiet'
}

/** The price card text for a pet: breed, color, sex, birthday, price. */
export function cardOf(p: Pet) {
  const price = Math.round((p.breed.yen + ((p.seed * 7919) % 5) * 10000) / 1000) * 1000
  return { breed: p.breed.ja, color: p.breed.color, sex: p.male ? '♂ オス' : '♀ メス', born: p.born, price: `¥${price.toLocaleString('en-US')}`, en: `${p.breed.en}, ${p.breed.colorEn}, ${p.male ? 'boy' : 'girl'}` }
}

/** The walkable layout, in map meters. */
export function wanLayout(p: InteriorPlace): InteriorLayout {
  const plan = wanPlan(p)
  const len = Math.hypot(p.ux, p.uy) || 1
  const ux = p.ux / len
  const uy = p.uy / len
  const z = p.z
  const { room, ramp } = plan
  const rect = (a0: number, b0: number, a1: number, b1: number) => [toMap(p, a0, b0), toMap(p, a1, b0), toMap(p, a1, b1), toMap(p, a0, b1)].flat()
  const [ax, ay] = toMap(p, 0, ramp.b0)
  const [bx, by] = toMap(p, 0, ramp.b1)
  return {
    z,
    floors: [{ kind: 'concourse', z, p: rect(room.a0, room.b0 + 0.05, room.a1, room.b1) }],
    ramps: [{ kind: 'stairs', exit: 1, ax, ay, bx, by, w: ramp.w, za: z, zb: z }],
    // Stools and the bench stay walkable (people sit on them).
    blocks: plan.boxes
      .filter((s) => s.kind !== 'stool' && s.kind !== 'bench')
      .map((s) => {
        const [x, y] = toMap(p, s.a, s.b)
        return { x, y, ax: ux, ay: uy, hl: s.ha, hd: s.hb, z }
      }),
    signs: plan.signs.map(([key, a, b]) => {
      const [x, y] = toMap(p, a, b)
      const s = data.signs[key]
      return { x, y, z, r: 0, t: s.t, en: s.en, c: '#e5892b', k: 'info' as const, n: s.n }
    }),
  }
}
