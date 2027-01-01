// Who is in each place you can walk into: the staff at their posts and a
// few customers, laid out on the same plans as the rooms (so they stand
// behind the counter, in the queue, by the shelves). Everyone is someone
// you can talk to (RoomPeople.tsx). Looks are seeded, so it's the same
// people each visit.
import { randomLook, type Look } from '../character'
import type { Interior } from '../interior'
import { CLAIRE as CLAIRE_LINES, hashId } from '../passersby'
import { donkiPlan } from './donki'
import { UP, shopTime, tsitePlan } from './tsite'
import { brewdogPlan, pubTime } from './brewdog'
import { freysPlan, pizzaTime } from './freys'
import { afuriPlan, ramenTime } from './afuri'
import { UP as HRC_UP, cafeTime, hardrockPlan, type Seat as HrcSeat } from './hardrock'
import { CASE_D, shopTime as petShopTime, wanPlan } from './wan'
import { axes } from './nact'
import { placeFrame, standable, type Figure } from './people'
import { starbucksPlan } from './starbucks'
import { frijolesOpen, frijolesPlan, frijolesRush } from './frijoles'
import { colorCrowd, colorMode, colorPlan } from './color'
import { feriaCrowd, feriaPlan, feriaTime, levelY } from './feria'
import { shamrockPlan, shamrockTime } from './shamrock'
import { r2Dj, r2Plan, r2Time } from './r2'
import { FLOOR_H, FREE_SEAT, schoolTime, ujsPlan } from './ujs'
import { CLUB_LEVEL, FLOOR_H as CLUB_FLOOR_H, clubTime, kamasutraPlan } from './kamasutra'
import { lessonOf, slowFor, studentOf, type SchoolClass, type SchoolPerson } from '../lessons'
import { CAMILA_LOOK, KUROFUKU_LOOK } from '../people3d/faces'
import type { Role } from '../passersby'

function seeded(seed: number) {
  let s = seed >>> 0 || 1
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
}

/** A customer's own clothes. */
function guestLook(id: string, female: boolean): Look {
  const look = randomLook(seeded(hashId(id)))
  look.longHair = female
  look.height = female ? 0.93 + (hashId(id) % 6) / 100 : 1 + (hashId(id) % 6) / 100
  return look
}

/** Staff in uniform: shirt (or apron) and dark trousers. */
function uniform(id: string, shirt: string, female: boolean, bag = shirt): Look {
  const look = guestLook(id, female)
  return { ...look, shirt, pants: '#1b1f27', bag, backpack: false }
}

type Spot = { key: string; at: [number, number]; to: [number, number]; role: Role; female: boolean; group?: string; look?: (id: string, female: boolean) => Look; who?: Figure['who']; job?: string }

/** Turn local spots into figures, dropping any that wouldn't fit (rooms
 *  are fitted to each building, so a spot can land in a wall). */
function place(it: Interior, spots: Spot[], toMap: (a: number, b: number) => [number, number], z = it.z): Figure[] {
  const out: Figure[] = []
  for (const s of spots) {
    const [x, y] = toMap(...s.at)
    const [tx, ty] = toMap(...s.to)
    if (!standable(it, x, y, 0.15, z)) continue
    const id = `${it.id}:${s.key}`
    out.push({ key: s.key, x, y, z, fx: tx - x, fy: ty - y, look: (s.look ?? guestLook)(id, s.female), role: s.role, female: s.female, group: s.group, ...(s.who ? { who: s.who } : {}), ...(s.job ? { job: s.job } : {}) })
  }
  return out
}

const apron = (shirt: string) => (id: string, female: boolean) => uniform(id, shirt, female)

/** Starbucks: baristas at the register and the espresso bar, a short queue,
 *  someone waiting at pick-up, and two friends by a table. */
function starbucks(it: Interior): Figure[] {
  const plan = starbucksPlan(it.place)
  const counter = plan.boxes.find((b) => b.kind === 'counter')!
  const pastry = plan.boxes.find((b) => b.kind === 'case')!
  const table = plan.boxes.find((b) => b.kind === 'table')
  const cb = counter.b
  const pick = counter.a + Math.sign(counter.a - pastry.a) * (counter.ha - 0.4)
  const green = apron('#00704a')
  const spots: Spot[] = [
    { key: 'barista-register', at: [counter.a, cb + 0.75], to: [counter.a, 0], role: 'barista', female: true, look: green },
    { key: 'barista-bar', at: [pastry.a, cb + 0.8], to: [pastry.a, plan.room.b1], role: 'barista', female: false, look: green },
    { key: 'queue-1', at: [counter.a, cb - 1.0], to: [counter.a, cb], role: 'cafeGuest', female: false },
    { key: 'queue-2', at: [counter.a + 0.15, cb - 1.85], to: [counter.a, cb], role: 'cafeGuest', female: true },
    { key: 'pickup', at: [pick, cb - 0.95], to: [pick, cb], role: 'cafeGuest', female: true },
  ]
  if (table) {
    const side = table.a > 0 ? -1 : 1
    spots.push({ key: 'friend-1', at: [table.a + side * 0.85, table.b], to: [table.a, table.b], role: 'cafeGuest', female: true, group: 'friends' })
    spots.push({ key: 'friend-2', at: [table.a + side * 0.85, table.b + 0.95], to: [table.a, table.b], role: 'cafeGuest', female: true, group: 'friends' })
  }
  return place(it, spots, placeFrame(it.place))
}

/** Frijoles: three on the counter (one starting orders at the tortillas by
 *  the side wall, one on the toppings round the curve, one on the register
 *  at the end of the leg), people moving along the line (more at lunch),
 *  someone eating at the window, one at the counter past the register and
 *  two friends at a table. Closed (nobody) outside 11:00 to 21:00. */
const CLAIRE: NonNullable<Figure['who']> = {
  name: 'クレア',
  nameEn: 'Claire',
  age: 20,
  occupation: 'student at Sophia University (上智大学) working part-time on the counter at Frijoles',
  english: 'fluent',
  chatty: true,
  lines: CLAIRE_LINES,
}
const CLAIRE_JOB =
  'Claire (クレア), on the register at Frijoles (フリホーレス), the burrito and taco place on the ground floor of the Piramide building in Roppongi, next to Roppongi Hills. You are 20, a student at Sophia University (上智大学, in Yotsuya) working here part-time (バイト). You grew up in the US and speak English like a native, with no accent at all, and you speak Japanese too. You are really friendly. The first time you meet someone you tell them they seem really cool (かっこいい!), and you mean it: you remember regulars, chat with everyone while you ring them up, and you are happy to help foreigners. With customers you start in Japanese, but switch to easy, natural American English whenever someone is struggling, then nudge them back to a little Japanese. It is the mid-2010s'

function frijoles(it: Interior, now: Date): Figure[] {
  if (!frijolesOpen(now)) return []
  const plan = frijolesPlan(it.place)
  const { start, end, b: cb } = plan.line
  const { a: legA, top, end: legEnd, reg } = plan.leg
  const dir = plan.dir
  const at = (f: number) => start + (end - start) * f
  const behind = cb + 0.85
  const legMid = (top + legEnd) / 2
  // Black tops (and black caps, which the figures can't wear yet), as in
  // the photos.
  const tee = (id: string, female: boolean) => uniform(id, '#26282b', female, '#7a1f1f')
  const spots: (Spot & { sit?: boolean })[] = [
    { key: 'staff-start', at: [at(0.15), behind], to: [at(0.15), 0], role: 'burritoStaff', female: false, look: tee },
    { key: 'staff-toppings', at: [legA - dir * 0.85, legMid], to: [legA + dir * 2, legMid], role: 'burritoStaff', female: true, look: tee },
    // Claire (Henry remembers her): on the register, really friendly, grew
    // up in the US and speaks English without an accent.
    { key: 'claire', at: [legA - dir * 0.8, reg], to: [legA + dir * 2, reg], role: 'burritoStaff', female: true, look: tee, who: CLAIRE, job: CLAIRE_JOB },
    { key: 'line-1', at: [at(0.15), cb - 0.95], to: [at(0.15), cb], role: 'diner', female: true },
    { key: 'pay', at: [legA + dir * 0.95, reg], to: [legA, reg], role: 'diner', female: false },
  ]
  if (frijolesRush(now)) {
    spots.push({ key: 'line-2', at: [at(0.7), cb - 0.95], to: [at(0.7), cb], role: 'diner', female: false })
    spots.push({ key: 'line-3', at: [legA + dir * 0.95, legMid], to: [legA, legMid], role: 'diner', female: true })
  }
  // Seated: one at the window, one at the counter past the register, two
  // friends at a table.
  const win = plan.seats.filter((s) => s.kind === 'window')
  if (win.length) {
    const s = win[Math.floor(win.length / 2)]
    spots.push({ key: 'window', at: s.at, to: s.to, role: 'diner', female: false, sit: true })
  }
  const bar = plan.seats.find((s) => s.kind === 'bar')
  if (bar) spots.push({ key: 'bar', at: bar.at, to: bar.to, role: 'diner', female: true, sit: true })
  const table = plan.seats.filter((s) => s.kind === 'table')
  if (table.length >= 2) {
    spots.push({ key: 'friend-1', at: table[0].at, to: table[0].to, role: 'diner', female: true, group: 'friends', sit: true })
    spots.push({ key: 'friend-2', at: table[1].at, to: table[1].to, role: 'diner', female: true, group: 'friends', sit: true })
  }
  return place(it, spots, placeFrame(it.place)).map((f) => (spots.find((s) => s.key === f.key)?.sit ? { ...f, sit: true } : f))
}

/** ColoR.: by day the café (a host at the door, a waiter, the café
 *  bartender, people on the sofas); from 22:00 the club: the doorman
 *  checking ID inside the door, reception taking the cover, bartenders down
 *  the long bar, the DJ up on the riser, and a crowd that grows through the
 *  night (colorCrowd): packed on the floor in front of the booth and up on
 *  the platforms, two deep at the bar at peak, round the high tables, in
 *  the VIP booths and the ladies' seats (watched by security), at the
 *  restroom mirrors and in the line for the women's, and feeding the
 *  lockers. Closed (nobody) 5:00 to 12:00. */
function color(it: Interior, now: Date): Figure[] {
  const mode = colorMode(now)
  if (mode === 'closed') return []
  const plan = colorPlan(it.place)
  const { room, lobby, split, dance, wc, riser } = plan
  const D = room.b1
  const toMap = placeFrame(it.place)
  const black = (id: string, female: boolean) => uniform(id, '#17171b', female)
  const J = (what: string) => `${what} at ColoR. TOKYO NIGHT CAFE (カラー), a café and Italian dining room by day and a club from 22:00 to 5:00, on the ground floor of The Terrace in Roppongi (it's the mid-2010s)`
  const cafeStaff = (id: string, female: boolean) => uniform(id, '#f1f1ee', female, '#1b1b1f')
  const bar = plan.boxes.find((b) => b.kind === 'bar')!
  const cafebar = plan.boxes.find((b) => b.kind === 'cafebar')!
  const sofas = plan.seats.filter((s) => s.zone === 'cafe')
  const spots: ColorSpot[] = []
  if (mode === 'cafe') {
    spots.push(
      { key: 'host', at: [1.4, 1.8], to: [0, 0], role: 'colorStaff', female: true, look: black, job: J('the host who seats café guests') },
      { key: 'waiter', at: [(lobby.a1 + room.a1) / 2, split - 0.7], to: [(lobby.a1 + room.a1) / 2, 0], role: 'colorStaff', female: false, look: cafeStaff, job: J('a waiter in the café (Italian food and cocktails)') },
      { key: 'cafe-bartender', at: [cafebar.a + 0.75, cafebar.b], to: [cafebar.a, cafebar.b], role: 'colorStaff', female: false, look: cafeStaff, job: J('the bartender at the café’s small bar') },
      { key: 'cafe-bar-guest', at: [cafebar.a - 0.85, cafebar.b + 0.6], to: [cafebar.a, cafebar.b + 0.6], role: 'loungeGuest', female: true },
    )
    sofas.slice(0, 6).forEach((s, i) => spots.push({ key: `sofa-${i}`, at: s.at, to: s.to, role: 'loungeGuest', female: i % 3 !== 1, group: `table-${Math.floor(i / 2)}`, sit: true }))
    return finish(it, spots, toMap)
  }
  const c = colorCrowd(now)
  const rnd = seeded(hashId(`color:${Math.round(c * 4)}`))
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5
  // Dressed to go out: no backpacks, no grey hair, club colors; dresses and
  // skirts, shirts and jackets, no caps; some of the women made up.
  const CLUB = ['#0d0d10', '#0d0d10', '#f4f4f6', '#b0124f', '#e8b04a', '#1d4ed8', '#7e22ce', '#dc2626', '#111827', '#c0c4cc']
  const clubLook = (id: string, female: boolean): Look => {
    const l = guestLook(id, female)
    const h = hashId(`${id}:club`)
    return { ...l, backpack: false, shirt: CLUB[h % CLUB.length], pants: female && h % 3 === 0 ? CLUB[(h >> 3) % CLUB.length] : l.pants, hair: l.hair === '#b8b2a8' ? '#2a211c' : l.hair }
  }
  const out_ = (key: string, female: boolean): Pick<ColorSpot, 'dress' | 'glam'> => {
    const h = hashId(`${it.id}:${key}:out`)
    const top = CLUB[h % CLUB.length]
    if (female) return { dress: { outfit: h % 3 === 0 ? 'skirt' : 'dress', top, bottom: h % 3 === 0 ? '#0d0d10' : top, hat: 'none', glasses: 'none', backpack: false }, glam: h % 2 === 0 }
    return { dress: { outfit: (['shirt', 'tee', 'jacket', 'shirt'] as const)[(h >> 2) % 4], top, bottom: (h >> 4) % 3 ? '#15161a' : '#2b3a55', hat: 'none', backpack: false, glasses: (h >> 6) % 7 ? 'none' : 'square' } }
  }
  const guest = (s: Omit<ColorSpot, 'role' | 'look'>): ColorSpot => ({ ...s, role: 'clubber', look: clubLook, ...out_(s.key, s.female) })
  // Staff.
  spots.push(
    { key: 'doorman', at: [-1.9, 1.2], to: [0, -2], role: 'bouncer', female: false, look: (id, f) => ({ ...uniform(id, '#0e0e10', f), height: 1.08 }) },
    { key: 'reception', at: [lobby.a0 + 1.0, lobby.b - 0.3], to: [lobby.a0 + 1.0, 0], role: 'colorStaff', female: true, look: black, job: J('the woman at reception (受付) who takes the cover charge, hands out drink tickets and sells locker coins') },
  )
  const bartenders = c > 0.75 ? 4 : c > 0.4 ? 3 : 2
  for (let i = 0; i < bartenders; i++) {
    const b = bar.b - bar.hb + ((i + 0.5) / bartenders) * bar.hb * 2
    spots.push({ key: `bartender-${i}`, at: [room.a0 + 1.05, b], to: [room.a1, b], role: 'colorStaff', female: i % 2 === 1, look: black, job: J('a club bartender known for bottle tricks, pouring as fast as you can') })
  }
  if (c >= 0.5) {
    const ladies = plan.seats.find((s) => s.zone === 'ladies')
    if (ladies) spots.push({ key: 'security', at: [ladies.at[0] - 1.9, ladies.at[1] + 0.6], to: [ladies.at[0], ladies.at[1]], role: 'bouncer', female: false, look: (id, f) => ({ ...uniform(id, '#0e0e10', f), height: 1.06 }) })
  }
  // The floor: packed toward the booth, friends in twos and threes.
  const djA = riser.a
  const dancers = Math.round(6 + 28 * c)
  const taken: [number, number][] = []
  for (let i = 0, tries = 0; i < dancers && tries < 400; tries++) {
    const a = Math.min(dance.a1 - 0.4, Math.max(dance.a0 + 0.4, djA + gauss() * 7.5))
    const b = Math.max(dance.b0 + 0.3, dance.b1 - Math.abs(gauss()) * (dance.b1 - dance.b0) * 0.9)
    if (taken.some(([x, y]) => Math.hypot(x - a, y - b) < 0.75)) continue
    taken.push([a, b])
    const group = `floor-${Math.floor(i / 3)}`
    const face: [number, number] = rnd() < 0.75 ? [djA, D] : [taken[Math.max(0, i - 1)][0], taken[Math.max(0, i - 1)][1] + 0.01]
    spots.push(guest({ key: `dancer-${i}`, at: [a, b], to: face, female: rnd() < 0.6, group, dance: true }))
    i++
  }
  // At the bar, ordering, and two deep at peak.
  const front = bar.a + bar.ha + 0.5
  const atBar = 1 + Math.round(5 * c)
  for (let i = 0; i < atBar; i++) {
    const b = bar.b - bar.hb + 0.8 + (i * (bar.hb * 2 - 1.6)) / Math.max(1, atBar - 1)
    spots.push(guest({ key: `bar-${i}`, at: [front, b], to: [bar.a, b], female: i % 2 === 0, group: `bar-${Math.floor(i / 2)}` }))
    if (c > 0.7 && i % 2 === 1) spots.push(guest({ key: `bar-${i}-back`, at: [front + 0.75, b - 0.4], to: [bar.a, b], female: i % 4 === 1, group: `bar-${Math.floor(i / 2)}` }))
  }
  // Round the high tables.
  const highs = plan.boxes.filter((b) => b.kind === 'high' && b.b > split)
  highs.slice(0, c > 0.5 ? 3 : 1).forEach((h, i) => {
    spots.push(guest({ key: `table-${i}-a`, at: [h.a + 0.8, h.b], to: [h.a, h.b], female: true, group: `table-${i}` }))
    spots.push(guest({ key: `table-${i}-b`, at: [h.a - 0.8, h.b + 0.3], to: [h.a, h.b], female: false, group: `table-${i}` }))
  })
  // VIP booths and the ladies' seats.
  if (c >= 0.3) {
    plan.seats
      .filter((s) => s.zone === 'vip')
      .slice(0, c > 0.7 ? 4 : 2)
      .forEach((s, i) => spots.push(guest({ key: `vip-${i}`, at: s.at, to: s.to, female: i % 2 === 1, group: `vip-${Math.floor(i / 2)}`, sit: true })))
  }
  if (c >= 0.5) plan.seats.filter((s) => s.zone === 'ladies').forEach((s, i) => spots.push(guest({ key: `ladies-${i}`, at: s.at, to: s.to, female: true, group: 'ladies', sit: true })))
  // The café front becomes the lounge: a couple on a sofa.
  sofas.slice(0, 2).forEach((s, i) => spots.push(guest({ key: `lounge-${i}`, at: s.at, to: s.to, female: i === 0, group: 'lounge', sit: true })))
  // The lobby: someone paying, someone at the lockers.
  if (c >= 0.2) {
    spots.push(guest({ key: 'paying', at: [lobby.a0 + 1.0, lobby.b - 1.75], to: [lobby.a0 + 1.0, lobby.b], female: false }))
    spots.push(guest({ key: 'lockers', at: [lobby.a1 - 1.1, 2.4], to: [lobby.a1, 2.4], female: true }))
  }
  // The restrooms: someone at the men's sink, two friends redoing their
  // makeup at the women's mirror, and at peak the line outside the women's.
  if (c >= 0.3) {
    const sinkM = plan.boxes.find((b) => b.kind === 'sink' && b.a < wc.mid)
    const sinkW = plan.boxes.find((b) => b.kind === 'sink' && b.a > wc.mid)
    if (sinkM) spots.push(guest({ key: 'wc-men', at: [sinkM.a - 0.75, sinkM.b], to: [wc.mid, sinkM.b], female: false }))
    if (sinkW)
      for (const [k, d] of [[0, -0.35], [1, 0.4]] as const) spots.push(guest({ key: `wc-mirror-${k}`, at: [sinkW.a - 0.75, sinkW.b + d], to: [wc.a1, sinkW.b + d], female: true, group: 'mirror' }))
  }
  if (c >= 0.6)
    for (let i = 0; i < (c > 0.85 ? 3 : 2); i++) spots.push(guest({ key: `wc-line-${i}`, at: [wc.womenDoor[1] + 0.35 + i * 0.7, wc.b0 - 0.5], to: [wc.womenDoor[0], wc.b0], female: true, group: 'wc-line' }))
  const out = finish(it, spots, toMap)
  // Up on the riser, the DJ; up on the platforms either side, once it's busy.
  const up = (key: string, a: number, b: number, h: number, female: boolean, extra: Partial<Figure>) => {
    const [x, y] = toMap(a, b)
    const [tx, ty] = toMap(a, 0)
    out.push({ key, x, y, z: it.z + h, fx: tx - x, fy: ty - y, look: clubLook(`${it.id}:${key}`, female), role: 'clubber', female, ...extra })
  }
  up('dj', djA, D - 1.25, riser.h, false, { role: 'dj', dance: 3, dress: { outfit: 'tee', top: '#0d0d10', bottom: '#0d0d10', hat: 'cap', accent: '#0d0d10', backpack: false } })
  if (c >= 0.4)
    plan.boxes
      .filter((b) => b.kind === 'platform')
      .forEach((p, i) => {
        const n = c > 0.8 ? 2 : 1
        for (let k = 0; k < n; k++) {
          const key = `platform-${i}-${k}`
          const female = (i + k) % 2 === 0
          up(key, p.a + (n === 1 ? 0 : k ? 0.6 : -0.6), p.b, p.h, female, { dance: true, ...out_(key, female) })
        }
      })
  return out
}

type ColorSpot = Spot & { sit?: boolean; dance?: boolean | number; dress?: Figure['dress']; glam?: boolean }

/** Spots to figures, keeping who's sitting and who's dancing. */
function finish(it: Interior, spots: ColorSpot[], toMap: (a: number, b: number) => [number, number]) {
  return place(it, spots, toMap).map((f) => {
    const s = spots.find((x) => x.key === f.key)
    return { ...f, ...(s?.sit ? { sit: true } : {}), ...(s?.dance ? { dance: s.dance } : {}), ...(s?.job ? { job: s.job } : {}), ...(s?.dress ? { dress: s.dress } : {}), ...(s?.glam ? { glam: true } : {}) }
  })
}

/** Don Quijote: two clerks at the registers, one stocking shelves, a
 *  couple at the snack wagon, someone in the checkout line and someone
 *  browsing an aisle. */
function donki(it: Interior): Figure[] {
  const plan = donkiPlan(it.place)
  const reg = plan.boxes.find((b) => b.kind === 'counter')!
  const shelves = plan.boxes.filter((b) => b.kind === 'shelf' && Math.abs(b.a) < 6).sort((a, b) => Math.abs(a.a) - Math.abs(b.a))
  const wagon = plan.boxes.find((b) => b.kind === 'wagon')
  const blue = (id: string, female: boolean) => uniform(id, '#1e3799', female, '#ffd400')
  const behind = reg.b + 0.65
  const spots: Spot[] = [
    { key: 'clerk-register-1', at: [reg.a - reg.ha / 2, behind], to: [reg.a - reg.ha / 2, 0], role: 'clerk', female: true, look: blue },
    { key: 'clerk-register-2', at: [reg.a + reg.ha / 2, behind], to: [reg.a + reg.ha / 2, 0], role: 'clerk', female: false, look: blue },
    { key: 'checkout', at: [reg.a - reg.ha / 2, reg.b - 1.0], to: [reg.a - reg.ha / 2, reg.b], role: 'shopper', female: false },
  ]
  const s = shelves[0]
  if (s) {
    const side = s.a > 0 ? -1 : 1
    spots.push({ key: 'clerk-stocking', at: [s.a + side * 0.95, s.b - s.hb / 2], to: [s.a, s.b - s.hb / 2], role: 'clerk', female: false, look: blue })
    spots.push({ key: 'browsing', at: [s.a - side * 0.95, s.b + s.hb / 3], to: [s.a, s.b + s.hb / 3], role: 'shopper', female: true })
  }
  if (wagon) {
    spots.push({ key: 'couple-1', at: [wagon.a - 0.35, wagon.b + 0.85], to: [wagon.a, wagon.b], role: 'shopper', female: true, group: 'couple' })
    spots.push({ key: 'couple-2', at: [wagon.a + 0.4, wagon.b + 0.9], to: [wagon.a, wagon.b], role: 'shopper', female: false, group: 'couple' })
  }
  return place(it, spots, placeFrame(it.place))
}

/** The National Art Center: staff at the ticket and information counters,
 *  a guard by the door, and visitors under the cones and at the café. */
function nact(it: Interior): Figure[] {
  const p = it.place
  const { u, v } = axes(p)
  // Local here: (du along the glass, dv in from it) from a named spot.
  const spot = (k: string) => p.spots?.[k]
  const at = (k: string) => {
    const s = spot(k)
    return s ? (du: number, dv: number): [number, number] => [s[0] + u[0] * du + v[0] * dv, s[1] + u[1] * du + v[1] * dv] : null
  }
  const grey = (id: string, female: boolean) => uniform(id, '#2f3542', female, '#e9e4d8')
  const navy = (id: string, female: boolean) => uniform(id, '#273c75', female, '#273c75')
  const out: Figure[] = []
  const add = (k: string, list: Spot[]) => {
    const f = at(k)
    if (f) out.push(...place(it, list, f))
  }
  add('ticket', [
    { key: 'ticket-1', at: [-0.9, 0.9], to: [-0.9, -3], role: 'museumStaff', female: true, look: grey },
    { key: 'ticket-2', at: [0.9, 0.9], to: [0.9, -3], role: 'museumStaff', female: false, look: grey },
    { key: 'ticket-queue', at: [-0.9, -1.2], to: [-0.9, 0], role: 'visitor', female: false },
  ])
  add('info', [{ key: 'info', at: [0, 1.0], to: [0, -3], role: 'museumStaff', female: true, look: grey }])
  add('door', [{ key: 'guard', at: [2.6, 1.6], to: [0, 1.6], role: 'guard', female: false, look: navy }])
  add('coneBig', [
    { key: 'photo-1', at: [3.2, 1.6], to: [0, 0], role: 'visitor', female: true, group: 'pair' },
    { key: 'photo-2', at: [3.8, 0.8], to: [0, 0], role: 'visitor', female: false, group: 'pair' },
  ])
  add('cafe', [{ key: 'cafe', at: [1.0, 1.2], to: [0, 1.2], role: 'visitor', female: true }])
  add('lockers', [{ key: 'lockers', at: [0.5, -1.1], to: [0.5, 0], role: 'visitor', female: false }])
  return out
}

/** UJS Language Institute: the office behind the reception desk in the
 *  lobby, and a class on each floor above. In class time the teacher stands
 *  at the whiteboard and the students sit at their desks, one seat left
 *  free for you (FREE_SEAT); between classes a couple chat by the window;
 *  after school only the office, and someone reading the classroom guide;
 *  at night and at weekends nobody. Teachers and students are always the
 *  same people (lessons/). */
function ujs(it: Interior, now: Date): Figure[] {
  const plan = ujsPlan(it.place)
  const when = schoolTime(now)
  if (when === 'closed') return []
  const toMap = placeFrame(it.place)
  const D = plan.room.b1
  const out: Figure[] = []
  const navy = (id: string, female: boolean) => uniform(id, '#1d4e89', female, '#1d4e89')
  const smart = (id: string, female: boolean) => ({ ...guestLook(id, female), shirt: female ? '#c9b7d9' : '#e8eef5', pants: '#2d3440', backpack: false })
  const add = (level: number, spots: (Spot & { sit?: boolean; quiet?: boolean })[]) => {
    const z = it.z + level * FLOOR_H
    for (const f of place(it, spots, toMap, z)) {
      const s = spots.find((s) => s.key === f.key)
      out.push({ ...f, ...(s?.sit ? { sit: true } : {}), ...(s?.quiet ? { quiet: true } : {}) })
    }
  }
  const lobby = plan.levels[0]
  const counter = lobby.boxes.find((b) => b.kind === 'counter')!
  const lobbySpots: (Spot & { sit?: boolean })[] = [{ key: 'office', at: [counter.a + counter.ha * 0.4, D - 0.4], to: [counter.a, 0], role: 'schoolStaff', female: true, look: navy }]
  const person = (s: SchoolPerson): NonNullable<Figure['who']> => ({ name: s.name, family: s.family, nameEn: s.nameEn, age: s.age, occupation: s.occupation, voice: s.voice })
  const student = (key: string, at: [number, number], to: [number, number], extra: Partial<Spot> & { sit?: boolean; quiet?: boolean } = {}): Spot & { sit?: boolean; quiet?: boolean } => {
    const s = studentOf(key)!
    return { key, at, to, role: 'student', female: s.female, who: person(s), ...extra }
  }
  for (const lv of plan.levels) {
    const cls = lv.cls
    if (!cls) continue
    const t = cls.teacher
    const desk = lv.boxes.find((b) => b.kind === 'teacher')!
    const teacher = (at: [number, number]): Spot => ({ key: `teacher-${cls.id}`, at, to: [desk.a, 0], role: 'teacher', female: t.female, look: smart, who: { ...person(t), occupation: teacherJob(cls, now), slow: slowFor(cls) } })
    if (when === 'class') {
      const seats = lv.seats.filter((_, i) => i !== FREE_SEAT)
      add(lv.level, [
        // Beside the whiteboard, so you can read it.
        // In class: nobody to chat with (joining the class is the thing to
        // do); the teacher and classmates talk to you inside the lesson.
        { ...teacher([desk.a + plan.side * (plan.whiteboard.w / 2 + 0.5), plan.cr.b1 - 0.7]), quiet: true },
        ...cls.students.slice(0, seats.length).map((key, i) => student(key, seats[i], [seats[i][0], seats[i][1] + 2], { sit: true, quiet: true })),
      ])
    } else if (when === 'break') {
      const a = plan.cr.mid
      add(lv.level, [
        teacher([desk.a, desk.b + 0.6]),
        student(cls.students[0], [a - 0.4, 0.8], [a + 0.4, 0.8], { group: `break-${cls.id}` }),
        student(cls.students[1], [a + 0.4, 0.8], [a - 0.4, 0.8], { group: `break-${cls.id}` }),
      ])
    }
  }
  if (when === 'office') {
    const g = lobby.boxes.find((b) => b.kind === 'guide')
    if (g) lobbySpots.push(student('chen', [g.a - plan.side * 0.9, g.b], [g.a, g.b]))
  }
  add(0, lobbySpots)
  return out
}

/** Who the teacher is, with today's lesson, for live chat. */
function teacherJob(c: SchoolClass, now: Date) {
  const l = lessonOf(c, now)
  return `${c.teacher.occupation}. You teach in room ${c.room} on the ${c.floor}th floor. Today's lesson is 「${l.title}」 (${l.titleEn}): ${l.point}, ${l.pointEn}. When a student raises their hand to ask about it, answer at the level of the class (${c.level}, JLPT ${c.jlpt}) with a short example or two, and check they've understood`
}

/** The hostesses at Kamasutra: always the same women, from all over (as
 *  in Roppongi's foreigner clubs), in cocktail dresses, on the tallest
 *  grown-up builds. */
/** Nothing from the street look: no bag, glasses or hat at work. */
const OFF_DUTY = { backpack: false, glasses: 'none', hat: 'none' } as const

const HOSTESSES: Record<string, { who: NonNullable<Figure['who']>; dress: Figure['dress'] }> = {
  maria: { who: { name: 'マリア', nameEn: 'Maria', age: 29, occupation: 'hostess, from Manila, three years in Tokyo' }, dress: { outfit: 'dress', top: '#b0102f', bottom: '#b0102f', body: 'curvy', height: 'tall', hair: 'waves', hairColor: '#141414', face: 'round', lips: '#a81f33', ...OFF_DUTY } },
  elena: { who: { name: 'エレナ', nameEn: 'Elena', age: 26, occupation: 'hostess, from Bucharest, came to Tokyo on a dance contract' }, dress: { outfit: 'dress', top: '#0b0b0b', bottom: '#0b0b0b', body: 'tall-elegant', height: 'tall', hair: 'bun', hairColor: '#e2c98f', face: 'oval', iris: '#5f8099', ...OFF_DUTY } },
  camila: { who: { name: 'カミラ', nameEn: 'Camila', age: 25, occupation: 'hostess, from Medellín, studying Japanese by day' }, dress: { outfit: 'dress', top: '#d9a521', bottom: '#d9a521', body: 'hourglass', height: 'tall', skin: '#d19a70', ...CAMILA_LOOK, ...OFF_DUTY } },
  miki: { who: { name: 'ミキ', nameEn: 'Miki', age: 24, occupation: 'hostess, from Chiba, the only Japanese girl working tonight' }, dress: { outfit: 'dress', top: '#1f3fa8', bottom: '#1f3fa8', body: 'slim-model', height: 'tall', hair: 'hime', hairColor: '#6b3a22', face: 'puppy', lips: '#d9566b', ...OFF_DUTY } },
}

/** Kamasutra (4F): open 8 pm to 5 am. A black-suited man at the register,
 *  the bartender, hostesses sitting in with customers in the round booths
 *  and one in a private room, one waiting by the elevator for whoever
 *  comes up. Before opening only the staff; in the day nobody. The dancer
 *  on the stage is drawn by the room (KamasutraRoom.tsx). */
function kamasutra(it: Interior, now: Date): Figure[] {
  const when = clubTime(now)
  if (when === 'closed') return []
  const plan = kamasutraPlan(it.place)
  const toMap = placeFrame(it.place)
  const z = it.z + CLUB_LEVEL * CLUB_FLOOR_H
  const A = (x: number) => plan.side * x
  const black = (id: string, female: boolean) => ({ ...uniform(id, '#111111', female, '#111111'), pants: '#111111' })
  const suit = { outfit: 'jacket' as const, top: '#111111', bottom: '#111111', hat: 'none' as const, glasses: 'none' as const, backpack: false }
  const out: Figure[] = []
  const fig = (key: string, at: [number, number], to: [number, number], role: Figure['role'], female: boolean, extra: Partial<Figure> = {}): Figure => {
    const [x, y] = toMap(...at)
    const [tx, ty] = toMap(...to)
    return { key, x, y, z, fx: tx - x, fy: ty - y, look: guestLook(`${it.id}:${key}`, female), role, female, ...extra }
  }
  const hostess = (key: keyof typeof HOSTESSES, at: [number, number], to: [number, number], extra: Partial<Figure> = {}) =>
    fig(key, at, to, 'hostess', true, { who: HOSTESSES[key].who, dress: HOSTESSES[key].dress, glam: true, flirt: true, look: { ...guestLook(`${it.id}:${key}`, true), longHair: true, height: 1.05 }, ...extra })
  const host = plan.host
  const counter = plan.counter
  out.push(fig('kurofuku', [host.a, host.b + 0.6], [host.a, 3], 'clubStaff', false, { look: black(`${it.id}:kurofuku`, false), dress: { ...suit, body: 'muscular-hero', height: 'tall', ...KUROFUKU_LOOK } }))
  out.push(fig('bartender', [counter.a, counter.b + 0.7], [counter.a, 0], 'clubStaff', false, { look: black(`${it.id}:bartender`, false), dress: { ...suit, outfit: 'shirt', top: '#f2f2f2' }, job: 'bartender at Kamasutra, a buy-me-a-drink club with a stage on a 4th floor in Roppongi: you make the drinks (whisky 水割り, highballs, shots, champagne from ¥30,000), keep quiet about the prices unless asked, and pour the girls’ lady drinks (¥1,500 each, mostly tea)' }))
  if (when === 'setup') return out.filter((f) => standable(it, f.x, f.y, 0.15, z))
  // Someone on a booth's couch: round its middle, at `deg` from its open
  // side, facing in.
  const onCouch = (bt: (typeof plan.booths)[number], deg: number): { at: [number, number]; to: [number, number] } => {
    const t = bt.open + Math.PI + (deg * Math.PI) / 180
    return { at: [bt.a + Math.sin(t) * 0.78, bt.b + Math.cos(t) * 0.78], to: [bt.a, bt.b] }
  }
  const [b1, b2, b3] = plan.booths
  // Booth 1: two salarymen on a work night out, Miki between them.
  let c = onCouch(b1, -45)
  out.push(fig('salaryman-1', c.at, c.to, 'clubGuest', false, { sit: true, group: 'booth-1', dress: { outfit: 'jacket', top: '#2f3542', bottom: '#2f3542', hat: 'none' } }))
  c = onCouch(b1, 0)
  out.push(hostess('miki', c.at, c.to, { sit: true, group: 'booth-1' }))
  c = onCouch(b1, 45)
  out.push(fig('salaryman-2', c.at, c.to, 'clubGuest', false, { sit: true, group: 'booth-1', dress: { outfit: 'jacket', top: '#1f2329', bottom: '#1f2329', hat: 'none', glasses: 'square' } }))
  // Booth 2: a pair of foreign tourists, with Elena.
  c = onCouch(b2, -40)
  out.push(fig('tourist-1', c.at, c.to, 'clubGuest', false, { sit: true, group: 'booth-2' }))
  c = onCouch(b2, 40)
  out.push(hostess('elena', c.at, c.to, { sit: true, group: 'booth-2' }))
  // Booth 3: empty, for you; Camila waits by the elevator.
  void b3
  out.push(hostess('camila', [A(1.0), 2.0], [0, 3.0]))
  // At the bar: a regular, standing, and Maria working on him.
  out.push(fig('regular', [counter.a - A(0.5), counter.b - 0.75], [counter.a - A(0.5), counter.b], 'clubGuest', false, { group: 'bar' }))
  out.push(fig('maria', [counter.a + A(0.3), counter.b - 0.8], [counter.a - A(0.5), counter.b - 0.75], 'hostess', true, { who: HOSTESSES.maria.who, dress: HOSTESSES.maria.dress, glam: true, flirt: true, look: { ...guestLook(`${it.id}:maria`, true), longHair: true, height: 1.05 }, group: 'bar' }))
  return out
}

/** Frey's Famous Pizzeria: the pizzaiolo at the marble by the oven and
 *  someone on the counter, in white T-shirts and white aprons. At lunch
 *  the office crowd from Midtown fills the counter and both tables
 *  (12:00–13:20), and after seven at night it's full again; otherwise a
 *  few at the counter and a pair at a table. Before and between services
 *  the pizzaiolo is getting the oven going; on Mondays and at night
 *  nobody's there. */
function freys(it: Interior, now: Date): Figure[] {
  const plan = freysPlan(it.place)
  const when = pizzaTime(now)
  if (when === 'shut') return []
  const { side, wall, counter, oven, seats } = plan
  const inK = (d: number) => wall - side * d
  const white = (id: string, female: boolean) => ({ ...uniform(id, '#f4f2ec', female, '#f4f2ec'), pants: '#2d3a55' })
  type SeatSpot = Spot & { sit?: boolean; lift?: number }
  const spots: SeatSpot[] = [{ key: 'pizzaiolo', at: [inK(1.1), oven.b - oven.r - 0.55], to: [oven.a, oven.b], role: 'pizzaiolo', female: false, look: white }]
  if (when === 'prep') return place(it, spots, placeFrame(it.place))
  spots.push({ key: 'counter-staff', at: [inK(1.1), counter.b0 + 0.55], to: [counter.a, counter.b0 + 0.55], role: 'pizzaStaff', female: true, look: white })
  const lunch = (now.getUTCHours() + 9) % 24 < 16
  const at = (where: string) => seats.filter((x) => x.where === where)
  const bar = at('counter')
  const win = at('window')
  const t0 = at('table').filter((x) => x.table === 0)
  const t1 = at('table').filter((x) => x.table === 1)
  let n = 0
  const sit = (x: (typeof seats)[number] | undefined, group: string, female: boolean): SeatSpot | null => (x ? { key: `seat-${n++}`, at: x.at, to: x.to, role: 'pizzaGuest', female, group, sit: true, lift: x.lift } : null)
  const more: (SeatSpot | null)[] = []
  if (when === 'quiet') {
    more.push(sit(bar[1], 'solo-1', false), sit(bar[bar.length - 2], 'pair', true), sit(bar[bar.length - 1], 'pair', false))
    more.push(sit(t0[0], 'table', true), sit(t0[2], 'table', !lunch))
  } else {
    // Full: the counter, the window and both tables, and someone by the
    // door waiting for a pizza to go.
    const sexes = [false, true, false, false, true, false, true, true]
    bar.slice(0, 7).forEach((x, i) => more.push(sit(x, i < 2 ? 'colleagues' : i < 4 ? `solo-${i}` : 'friends', sexes[i % sexes.length])))
    win.forEach((x, i) => more.push(sit(x, 'window', i === 0)))
    t0.slice(0, 3).forEach((x, i) => more.push(sit(x, 'table-a', i !== 1)))
    t1.slice(0, lunch ? 2 : 4).forEach((x, i) => more.push(sit(x, 'table-b', i % 2 === 0)))
    more.push({ key: 'to-go', at: [counter.front - side * 0.9, counter.b0 - 0.3], to: [counter.a, counter.b0 + 0.4], role: 'pizzaGuest', female: false })
  }
  spots.push(...more.filter((x): x is SeatSpot => !!x))
  return place(it, spots, placeFrame(it.place)).map((f) => {
    const s = spots.find((x) => x.key === f.key)
    return s?.sit ? { ...f, sit: true, lift: s.lift } : f
  })
}

/** BrewDog Roppongi: two bartenders behind the brick bar by the taps,
 *  and an even mix of expats and Japanese out front (The City Lane). In the
 *  first two hours a couple of people at the bar and two on the
 *  Chesterfield; later the booths, the back room and the cinema seats fill
 *  up and a third member of staff works the floor. Before opening, one
 *  bartender getting ready. */
function brewdog(it: Interior, now: Date): Figure[] {
  const plan = brewdogPlan(it.place)
  const when = pubTime(now)
  const q = -plan.side
  const { counter, taps, seats } = plan
  const inBar = (d: number) => plan.wall - q * d
  const olive = (id: string, female: boolean) => uniform(id, '#3b4433', female, '#3b4433')
  const tapMid = (taps[0] + taps[taps.length - 1]) / 2
  const front = counter.a - q * 0.75
  const spots: (Spot & { sit?: boolean })[] = [{ key: 'bartender-taps', at: [inBar(1.0), tapMid], to: [counter.a, tapMid], role: 'pubStaff', female: false, look: olive }]
  if (when === 'closed') return place(it, spots, placeFrame(it.place))
  spots.push({ key: 'bartender-bar', at: [inBar(1.0), counter.b0 + 5.2], to: [counter.a, counter.b0 + 5.2], role: 'pubStaff', female: true, look: olive })
  spots.push({ key: 'at-bar-1', at: [front, tapMid + 0.3], to: [counter.a, tapMid + 0.3], role: 'pubGuest', female: false, group: 'bar' })
  spots.push({ key: 'at-bar-2', at: [front - q * 0.1, tapMid + 1.0], to: [counter.a, tapMid + 0.6], role: 'pubGuest', female: true, group: 'bar' })
  const by = (where: string) => seats.filter((s) => s.where === where)
  const sit = (key: string, s: (typeof seats)[number] | undefined, female: boolean, group: string): (Spot & { sit?: boolean }) | null => (s ? { key, at: s.at, to: s.to, role: 'pubGuest', female, group, sit: true } : null)
  const sofa = by('chesterfield')
  const booth = by('booth')
  const bench = by('banquette')
  const cinema = by('cinema')
  const more: ((Spot & { sit?: boolean }) | null)[] = [sit('sofa-1', sofa[0], true, 'sofa'), sit('sofa-2', sofa[1], false, 'sofa')]
  if (when === 'busy') {
    more.push(
      // Three after work in the first booth (two on one bench, one facing).
      sit('booth-1', booth[0], false, 'booth-a'),
      sit('booth-2', booth[1], false, 'booth-a'),
      sit('booth-3', booth[2], true, 'booth-a'),
      // A pair further down.
      sit('booth-4', booth[8], true, 'booth-b'),
      sit('booth-5', booth[10], false, 'booth-b'),
      // Under the neon.
      sit('banquette-1', bench[0], true, 'back'),
      sit('banquette-2', bench[1], true, 'back'),
      sit('cinema', cinema[1], false, 'cinema'),
    )
    const hb = plan.backB + 0.9
    const ha = (plan.room.a0 + plan.room.a1) / 2 - plan.side * 0.4
    more.push({ key: 'high-1', at: [ha - 0.85, hb], to: [ha, hb], role: 'pubGuest', female: false, group: 'high' })
    more.push({ key: 'high-2', at: [ha + 0.85, hb + 0.1], to: [ha, hb], role: 'pubGuest', female: false, group: 'high' })
    more.push({ key: 'floor-staff', at: [(plan.room.a0 + plan.room.a1) / 2 + plan.side * 0.3, counter.b1 - 1.0], to: [counter.a, counter.b1 - 0.4], role: 'pubStaff', female: true, look: olive })
  }
  spots.push(...more.filter((s): s is Spot & { sit?: boolean } => !!s))
  const toMap = placeFrame(it.place)
  return place(it, spots, toMap).map((f) => (spots.find((s) => s.key === f.key)?.sit ? { ...f, sit: true } : f))
}

/** Feria: who's on each floor (heights by level). Before 18:00 nobody.
 *  18:00 to 21:00: dinner in the 1F brasserie (host, waiter, the wine
 *  bar), the first drinks up on the 4F terrace, B1's bartender setting
 *  up. From 21:00 the club (feriaCrowd): the doorman and reception
 *  inside the street door; B1's DJ, bartender and the banquette; the 2F
 *  studio's DJ, a floor that fills toward 1:00 to 3:00 and, at peak, an MC
 *  on the little stage; bottle service in the 3F Crystal Lounge; the 4F
 *  terrace round the statues and the black glass bar. */
function feria(it: Interior, now: Date): Figure[] {
  const when = feriaTime(now)
  if (when === 'closed') return []
  const plan = feriaPlan(it.place)
  const toMap = placeFrame(it.place)
  const { room, boxes, seats } = plan
  const c = feriaCrowd(now)
  const rnd = seeded(hashId(`feria:${when}:${c}`))
  const J = (what: string, floor: string) => `${what} at FERIA TOKYO (フェリア), a five-floor restaurant, lounge and club at 7-13-7 Roppongi, a block from Tokyo Midtown, with a vertical garden on its front (it's the mid-2010s). You work on ${floor}`
  const black = (id: string, female: boolean) => ({ ...uniform(id, '#121214', female, '#121214'), pants: '#121214' })
  const whiteShirt = (id: string, female: boolean) => uniform(id, '#f2f0ea', female, '#1b1b1f')
  const PARTY = ['#0d0d10', '#0d0d10', '#f4f4f6', '#b0124f', '#e8b04a', '#7e22ce', '#dc2626', '#111827', '#1d4ed8', '#c0c4cc']
  const dressUp = (key: string, female: boolean): Pick<FeriaSpot, 'dress' | 'glam'> => {
    const h = hashId(`feria:${key}:out`)
    const top = PARTY[h % PARTY.length]
    if (female) return { dress: { outfit: h % 3 === 0 ? 'skirt' : 'dress', top, bottom: h % 3 === 0 ? '#0d0d10' : top, hat: 'none', glasses: 'none', backpack: false }, glam: h % 2 === 0 }
    return { dress: { outfit: (['shirt', 'jacket', 'shirt', 'tee'] as const)[(h >> 2) % 4], top, bottom: (h >> 4) % 3 ? '#15161a' : '#2b3a55', hat: 'none', backpack: false, glasses: (h >> 6) % 7 ? 'none' : 'square' } }
  }
  const partyLook = (id: string, female: boolean): Look => {
    const l = guestLook(id, female)
    return { ...l, backpack: false, hair: l.hair === '#b8b2a8' ? '#2a211c' : l.hair }
  }
  const byLevel = new Map<number, FeriaSpot[]>()
  const add = (level: number, s: FeriaSpot) => {
    if (!byLevel.has(level)) byLevel.set(level, [])
    byLevel.get(level)!.push(s)
  }
  const guest = (level: number, s: Omit<FeriaSpot, 'role' | 'look'>, dressed = when === 'club') => add(level, { ...s, role: 'feriaGuest', look: partyLook, ...(dressed ? dressUp(s.key, s.female) : {}) })
  const staff = (level: number, s: Omit<FeriaSpot, 'role'>) => add(level, { ...s, role: 'feriaStaff' })
  const barOf = (L: number) => boxes.find((b) => b.level === L && b.kind === 'bar')!
  const seatsOf = (L: number, zone?: string) => seats.filter((s) => s.level === L && (!zone || s.zone === zone))
  const sit = (L: number, list: typeof seats, n: number, prefix: string, female = (i: number) => i % 2 === 0) =>
    list.slice(0, n).forEach((s, i) => guest(L, { key: `${prefix}-${i}`, at: s.at, to: s.to, female: female(i), group: `${prefix}-${Math.floor(i / 2)}`, sit: true }))
  /** People along a bar's customer side: n of them. */
  const atBar = (L: number, n: number, prefix: string) => {
    const bar = barOf(L)
    for (let i = 0; i < n; i++) {
      if (L === 3) {
        const a = bar.a - bar.ha + 0.5 + (i * (bar.ha * 2 - 1)) / Math.max(1, n - 1)
        guest(L, { key: `${prefix}-${i}`, at: [a, bar.b - bar.hb - 1.05], to: [a, bar.b], female: i % 2 === 1, group: `${prefix}-${Math.floor(i / 2)}` })
      } else {
        const b = bar.b - bar.hb + 0.5 + (i * (bar.hb * 2 - 1)) / Math.max(1, n - 1)
        guest(L, { key: `${prefix}-${i}`, at: [bar.a - bar.ha - 1.05, b], to: [bar.a, b], female: i % 2 === 1, group: `${prefix}-${Math.floor(i / 2)}` })
      }
    }
  }
  const bartender = (L: number, i: number, n: number, floor: string, female: boolean) => {
    const bar = barOf(L)
    if (L === 3) {
      const a = bar.a - bar.ha + ((i + 0.5) * bar.ha * 2) / n
      staff(L, { key: `bartender-${L}-${i}`, at: [a, bar.b + bar.hb + 0.5], to: [a, 0], female, look: black, job: J('a bartender at the black glass bar of the rooftop terrace (cocktails ¥1,000–1,500, champagne by the glass ¥1,800)', floor) })
    } else {
      const b = bar.b - bar.hb + ((i + 0.5) * bar.hb * 2) / n
      staff(L, { key: `bartender-${L}-${i}`, at: [bar.a + bar.ha + 0.5, b], to: [room.a0, b], female, look: L === 0 ? whiteShirt : black, job: J(L === 0 ? 'the bartender at the brasserie’s wine bar' : 'a bartender (cocktails ¥1,000–1,500)', floor) })
    }
  }
  const podium = boxes.find((b) => b.kind === 'podium')!
  // 1F: the brasserie.
  if (when === 'dinner') {
    staff(0, { key: 'host', at: [podium.a, podium.b + 0.55], to: [0, 0], female: true, look: black, job: J('the host at the brasserie, who seats diners', 'the 1F brasserie (California-style food)') })
    staff(0, { key: 'waiter', at: [room.a0 + 2.5, 2.2], to: [room.a0 + 1.6, 1.2], female: false, look: whiteShirt, job: J('a waiter in the brasserie (California-style food: California rolls, avocado and salmon tartare, wagyu burgers, seafood linguine)', 'the 1F brasserie') })
    bartender(0, 0, 1, 'the 1F brasserie', false)
    sit(0, seatsOf(0, 'dining'), 6, 'diner', (i) => i % 3 !== 2)
    sit(0, seatsOf(0, 'banquette'), 1, 'banquette')
  } else {
    staff(0, { key: 'doorman', at: [-1.0, 1.1], to: [0, -2], female: false, look: (id, f) => ({ ...black(id, f), height: 1.08 }), role: 'feriaStaff', job: J('the doorman: you check photo ID (20 and over) and turn away shorts and sandals, big, calm and firm, few words', 'the street door') } as FeriaSpot)
    staff(0, { key: 'reception', at: [podium.a, podium.b + 0.55], to: [0, 0], female: true, look: black, job: J('the woman at reception (受付) who takes the cover charge (around ¥3,000 for men, less for women, a drink included, depending on the event) and says which floor has what', 'the 1F entrance') })
    bartender(0, 0, 1, 'the 1F bar', false)
    sit(0, seatsOf(0, 'banquette'), c >= 0.5 ? 3 : 2, 'banquette')
    if (c >= 0.5) atBar(0, 2, 'wine')
  }
  // B1: the music lounge.
  const djB1 = boxes.find((b) => b.level === -1 && b.kind === 'dj')!
  bartender(-1, 0, when === 'club' && c >= 0.5 ? 2 : 1, 'the B1 music lounge', true)
  if (when === 'club') {
    if (c >= 0.5) bartender(-1, 1, 2, 'the B1 music lounge', false)
    staff(-1, { key: 'dj-b1', at: [djB1.a, djB1.b + djB1.hb + 0.45], to: [djB1.a, 0], female: false, role: 'feriaStaff', look: partyLook, dance: 3, job: J('the lounge DJ, playing deep house and disco edits low enough to talk over, with music videos on the screen', 'the B1 music lounge') } as FeriaSpot)
    // B1 is the floor that's always rammed (Henry): it fills early and
    // stays full, every seat taken, a second row at the bar and the floor
    // between the bar and the banquette a standing, dancing crush.
    const k = Math.max(c, 0.6)
    sit(-1, seatsOf(-1), Math.round(8 * k + 2), 'lounge')
    atBar(-1, Math.round(3 + 5 * k), 'b1bar')
    const bar = barOf(-1)
    const cube = boxes.filter((x) => x.level === -1 && x.kind === 'cube')
    const a0 = Math.max(...cube.map((x) => x.a + x.ha)) + 0.4
    const a1 = bar.a - bar.ha - 1.55
    const b0 = 0.9
    const b1 = plan.stairs.lanes[0][0] - 0.5
    const n = Math.round(10 + 18 * k)
    const taken: [number, number][] = []
    for (let i = 0, tries = 0; i < n && tries < 400; tries++) {
      const a = a0 + rnd() * (a1 - a0)
      const b = b0 + rnd() * (b1 - b0)
      if (taken.some(([x, y]) => Math.hypot(x - a, y - b) < 0.6)) continue
      taken.push([a, b])
      const dancing = rnd() < 0.6
      guest(-1, { key: `crush-${i}`, at: [a, b], to: dancing && rnd() < 0.6 ? [djB1.a, djB1.b] : [a + (rnd() - 0.5) * 2, b + (rnd() - 0.5) * 2], female: rnd() < 0.55, group: `crush-${Math.floor(i / 3)}`, ...(dancing ? { dance: true } : {}) })
      i++
    }
  }
  // 2F: the studio.
  if (when === 'club') {
    const dj = boxes.find((b) => b.level === 1 && b.kind === 'dj')!
    const stage = boxes.find((b) => b.level === 1 && b.kind === 'stage')!
    staff(1, { key: 'dj-2f', at: [dj.a, dj.b - 0.05], to: [dj.a, 5], female: false, role: 'feriaStaff', look: partyLook, dance: 3, dress: { outfit: 'tee', top: '#0d0d10', bottom: '#0d0d10', hat: 'cap', accent: '#0d0d10', backpack: false }, job: J('the DJ in the studio, playing hip-hop and R&B old and new (from 90s classics to the latest), hyped, shouting over the music between tracks', 'the 2F Feria Studio') } as FeriaSpot)
    bartender(1, 0, c > 0.6 ? 2 : 1, 'the 2F studio', true)
    if (c > 0.6) bartender(1, 1, 2, 'the 2F studio', false)
    const { dance } = plan
    const n = Math.round(4 + 14 * c)
    const taken: [number, number][] = []
    for (let i = 0, tries = 0; i < n && tries < 300; tries++) {
      const a = dance.a0 + rnd() * (dance.a1 - dance.a0)
      const b = dance.b0 + Math.pow(rnd(), 1.4) * (dance.b1 - dance.b0)
      if (taken.some(([x, y]) => Math.hypot(x - a, y - b) < 0.72)) continue
      taken.push([a, b])
      guest(1, { key: `dancer-${i}`, at: [a, b], to: rnd() < 0.7 ? [dj.a, 0] : [a + (rnd() - 0.5) * 2, b + 0.01], female: rnd() < 0.55, group: `floor-${Math.floor(i / 3)}`, dance: true })
      i++
    }
    sit(1, seatsOf(1), Math.round(2 + 4 * c), 'sofa')
    atBar(1, Math.round(1 + 3 * c), 'studiobar')
    if (c >= 0.75) add(1, { key: 'mc', at: [stage.a, stage.b], to: [stage.a, 5], female: rnd() < 0.5, role: 'feriaStaff', look: partyLook, dance: 2, y: stage.h, job: J('the MC tonight, up on the little live stage hyping the crowd between tracks', 'the 2F Feria Studio') } as FeriaSpot)
  }
  // 3F: the Crystal Lounge.
  if (when === 'club') {
    bartender(2, 0, 1, 'the 3F Crystal Lounge (bottle service: champagne from ¥30,000, vodka bottles from ¥25,000)', false)
    sit(2, seatsOf(2, 'sofa'), Math.round(2 + 4 * c), 'vip', (i) => i % 3 !== 1)
    sit(2, seatsOf(2, 'armchair'), c >= 0.5 ? 2 : 1, 'armchair', () => false)
    if (c >= 0.5) staff(2, { key: 'vip-host', at: [room.a0 + 3.1, 2.4], to: [room.a0 + 1.2, 2.4], female: true, look: black, job: J('the VIP host who looks after the tables with bottle service', 'the 3F Crystal Lounge') })
  }
  // 4F: the roof.
  bartender(3, 0, when === 'club' && c >= 0.5 ? 2 : 1, 'the 4F rooftop terrace and bar', false)
  if (when === 'club' && c >= 0.5) bartender(3, 1, 2, 'the 4F rooftop terrace and bar', true)
  const highs = boxes.filter((b) => b.level === 3 && b.kind === 'high')
  highs.slice(0, when === 'club' ? 2 : 1).forEach((h, i) => {
    guest(3, { key: `high-${i}-a`, at: [h.a + 0.7, h.b], to: [h.a, h.b], female: true, group: `high-${i}` })
    guest(3, { key: `high-${i}-b`, at: [h.a - 0.7, h.b + 0.2], to: [h.a, h.b], female: false, group: `high-${i}` })
  })
  if (when === 'club') {
    atBar(3, Math.round(1 + 3 * c), 'roofbar')
    // Two by the parapet, looking out over Roppongi.
    if (c >= 0.5)
      for (const [k, d] of [
        [0, -0.4],
        [1, 0.4],
      ] as const)
        guest(3, { key: `view-${k}`, at: [(room.a0 + room.a1) / 2 + d, 0.85], to: [(room.a0 + room.a1) / 2 + d, -5], female: k === 0, group: 'view' })
  }
  const out: Figure[] = []
  for (const [level, spots] of byLevel) {
    const z = it.z + levelY(level)
    for (const f of place(it, spots, toMap, z)) {
      const s = spots.find((x) => x.key === f.key)!
      out.push({ ...f, ...(s.y ? { z: z + s.y } : {}), ...(s.sit ? { sit: true } : {}), ...(s.dance ? { dance: s.dance } : {}), ...(s.job ? { job: s.job } : {}), ...(s.dress ? { dress: s.dress } : {}), ...(s.glam ? { glam: true } : {}) })
    }
  }
  return out
}

/** Shamrock: two behind the bar (three when it's busy) in dark green;
 *  regulars at the bar; at lunch a few with curry on the banquette; happy
 *  hour's after-work crowd; in the evening every stool, the banquette,
 *  the barrels and a knot standing round the high table watching the
 *  match; after the clubs a late crowd at the bar. */
function shamrock(it: Interior, now: Date): Figure[] {
  const when = shamrockTime(now)
  const plan = shamrockPlan(it.place)
  const toMap = placeFrame(it.place)
  const { bar, seats, room } = plan
  const green = (id: string, female: boolean) => uniform(id, '#1f3a26', female, '#1f3a26')
  // Bags go under the stool; only a few keep a backpack on.
  const out = (id: string, female: boolean): Look => ({ ...guestLook(id, female), backpack: hashId(id) % 5 === 0 })
  type S = Spot & { sit?: boolean }
  const spots: S[] = []
  const staff = (key: string, b: number, female: boolean) => spots.push({ key, at: [bar.staff, b], to: [bar.a, b], role: 'shamrockStaff', female, look: green })
  const mid = (bar.b0 + bar.b1) / 2
  staff('bartender-taps', bar.b0 + 1.4, false)
  if (when === 'closed') return place(it, spots, toMap)
  if (when !== 'lunch' && when !== 'quiet') staff('bartender-whisky', mid + 1.2, true)
  const stools = seats.filter((s) => s.zone === 'stool')
  const bench = seats.filter((s) => s.zone === 'banquette')
  const rnd = seeded(hashId(`shamrock:${when}`))
  const sitAt = (list: typeof seats, idx: number[], prefix: string) =>
    idx.forEach((k, i) => {
      const s = list[k]
      if (s) spots.push({ key: `${prefix}-${k}`, at: s.at, to: s.to, role: 'shamrockGuest', look: out, female: rnd() < 0.4, group: `${prefix}-${Math.floor(i / 2)}`, sit: true })
    })
  const n = { lunch: [2, 4], quiet: [2, 0], happy: [4, 4], busy: [99, 99], late: [5, 2], closed: [0, 0] }[when]
  sitAt(stools, stools.map((_, i) => i).filter((i) => i % (when === 'busy' ? 1 : 2) === 0).slice(0, n[0]), 'stool')
  sitAt(bench, bench.map((_, i) => i).slice(0, n[1]), 'bench')
  if (when === 'busy' || when === 'happy') {
    // A knot standing round the high table, under the TV.
    const ht = plan.boxes.find((b) => b.kind === 'high')!
    const ring = when === 'busy' ? 4 : 2
    for (let i = 0; i < ring; i++) {
      const ang = (i / ring) * Math.PI * 2 + 0.4
      spots.push({ key: `high-${i}`, at: [ht.a + Math.cos(ang) * 0.75, ht.b + Math.sin(ang) * 0.6], to: [ht.a, ht.b], role: 'shamrockGuest', look: out, female: i === 1, group: 'high' })
    }
    // Round the barrel by the window.
    const br = plan.boxes.find((b) => b.kind === 'barrel')!
    spots.push({ key: 'barrel-1', at: [br.a - 0.7, br.b + 0.1], to: [br.a, br.b], role: 'shamrockGuest', look: out, female: false, group: 'barrel' })
    spots.push({ key: 'barrel-2', at: [br.a - 0.2, br.b + 0.75], to: [br.a, br.b], role: 'shamrockGuest', look: out, female: true, group: 'barrel' })
  }
  if (when === 'busy') {
    staff('bartender-end', bar.b1 - 0.8, false)
    // Standing two deep at the bar near the taps, waiting to order.
    for (let i = 0; i < 3; i++) spots.push({ key: `queue-${i}`, at: [bar.a + 1.25, bar.b0 + 0.9 + i * 0.75], to: [bar.a, bar.b0 + 0.9 + i * 0.75], role: 'shamrockGuest', look: out, female: i === 2, group: 'queue' })
    const lowStools = plan.boxes.filter((b) => b.kind === 'stool' && b.h < 0.6)
    lowStools.forEach((b, i) => spots.push({ key: `low-${i}`, at: [b.a, b.b], to: [b.a + 0.7, b.b], role: 'shamrockGuest', look: out, female: i % 3 === 0, group: `bench-${i}`, sit: true }))
  }
  void room
  return place(it, spots, toMap).map((f) => (spots.find((s) => s.key === f.key)?.sit ? { ...f, sit: true } : f))
}

/** R2 Supperclub: the bartenders inside the square bar (two early, three
 *  later), a host by the door and a waiter; early, a few at the bar and
 *  couples at dinner by the glass; 20:00 to midnight full, a pianist at
 *  the baby grand; late, the bar crowd, and Friday and Saturday nights a
 *  DJ in the corner with a few dancing in front of him. */
function r2(it: Interior, now: Date): Figure[] {
  const when = r2Time(now)
  if (when === 'closed') return []
  const plan = r2Plan(it.place)
  const toMap = placeFrame(it.place)
  const { bar, seats, side, room } = plan
  const dj = r2Dj(now)
  const J = (what: string) => `${what} at R2 Supperclub (アールツーサパークラブ), a big dark bar and restaurant with a square bar in the middle, on the ground floor of Round Cross Roppongi at 7-14-23 Roppongi (it's the mid-2010s)`
  const black = (id: string, female: boolean) => ({ ...uniform(id, '#141414', female, '#141414'), pants: '#141414' })
  const smart = (id: string, female: boolean): Look => ({ ...guestLook(id, female), backpack: false })
  const rnd = seeded(hashId(`r2:${when}:${dj}`))
  const spots: ColorSpot[] = []
  const inner = bar.h - bar.d - 0.4
  spots.push({ key: 'bartender-front', at: [bar.a, bar.b - inner], to: [bar.a, bar.b - bar.h], role: 'r2Staff', female: false, look: black, job: J('a bartender (martinis, daiquiris, cocktails ¥1,200–1,600)') })
  spots.push({ key: 'bartender-solid', at: [bar.a - side * inner, bar.b], to: [bar.a - side * bar.h, bar.b], role: 'r2Staff', female: true, look: black, job: J('a bartender') })
  if (when !== 'early') spots.push({ key: 'bartender-window', at: [bar.a + side * inner, bar.b - 0.5], to: [bar.a + side * bar.h, bar.b - 0.5], role: 'r2Staff', female: false, look: black, job: J('the head bartender') })
  if (when !== 'late') {
    spots.push({ key: 'host', at: [-1.4, 1.2], to: [0, 0], role: 'r2Staff', female: true, look: black, job: J('the host who greets guests and shows them to tables') })
    spots.push({ key: 'waiter', at: [plan.win - side * 2.6, room.b1 * 0.5], to: [plan.win, room.b1 * 0.5], role: 'r2Staff', female: false, look: black, job: J('a waiter (food from mezze to sizzling garlic prawns and wagyu)') })
  }
  const piano = plan.boxes.find((b) => b.kind === 'piano')!
  if (when === 'prime' && !dj) spots.push({ key: 'pianist', at: [piano.a, piano.b - 0.9], to: [piano.a, piano.b], role: 'r2Staff', female: rnd() < 0.5, look: black, sit: true, job: J('the jazz pianist who plays standards from nine') })
  if (dj) spots.push({ key: 'dj', at: [plan.dj[0], room.b1 - 0.42], to: [plan.dj[0], plan.dj[1] - 2], role: 'r2Staff', female: false, dance: 3, job: J('the DJ on Friday and Saturday nights (soul, disco, house)') })
  const stools = seats.filter((x) => x.zone === 'stool')
  const bench = seats.filter((x) => x.zone === 'banquette')
  const dining = seats.filter((x) => x.zone === 'dining')
  const share = { early: [0.3, 0.25, 0.35], prime: [0.8, 0.8, 0.9], late: [0.85, 0.45, 0.2], closed: [0, 0, 0] }[when]
  const sitSome = (list: typeof seats, p: number, prefix: string, pairs: boolean) => {
    for (let i = 0; i < list.length; i += pairs ? 2 : 1) {
      if (rnd() > p) continue
      for (const k of pairs ? [i, i + 1] : [i]) {
        const x = list[k]
        if (x) spots.push({ key: `${prefix}-${k}`, at: x.at, to: x.to, role: 'r2Guest', female: rnd() < 0.5, look: smart, group: `${prefix}-${pairs ? i : Math.floor(k / 2)}`, sit: true })
      }
    }
  }
  sitSome(stools, share[0], 'stool', false)
  sitSome(bench, share[1], 'bench', true)
  sitSome(dining, share[2], 'dining', true)
  if (when !== 'early') {
    plan.boxes
      .filter((b) => b.kind === 'high')
      .forEach((h, i) => {
        for (const k of [0, 1]) spots.push({ key: `high-${i}-${k}`, at: [h.a + (k ? 0.6 : -0.6), h.b + 0.15], to: [h.a, h.b], role: 'r2Guest', female: k === 1, look: smart, group: `high-${i}` })
      })
  }
  if (dj) {
    // A few dancing in the open floor in front of the DJ.
    const fa = plan.dj[0] - side * 1.6
    for (let i = 0; i < 6; i++) {
      const at: [number, number] = [fa + (i % 3) * 0.75 * -side, room.b1 - 2.4 - Math.floor(i / 3) * 0.8]
      spots.push({ key: `dance-${i}`, at, to: plan.dj, role: 'r2Guest', female: i % 2 === 0, look: smart, group: 'dance', dance: (i % 3) as number || 1 })
    }
  }
  return finish(it, spots, toMap)
}

type FeriaSpot = Spot & { sit?: boolean; dance?: boolean | number; dress?: Figure['dress']; glam?: boolean; y?: number }

/** Tsutaya Books: booksellers at the register and shelving, readers along
 *  the Magazine Street and at the book tables, two in the armchairs.
 *  Nobody between 2:00 and 7:00; more people afternoons and evenings. */
function tsite(it: Interior, now: Date): Figure[] {
  const t = shopTime(now)
  if (t === 'closed') return []
  const plan = tsitePlan(it.place)
  const reg = plan.boxes.find((b) => b.kind === 'counter')
  const navy = (id: string, female: boolean) => uniform(id, '#2b2f3a', female, '#6b4a31')
  const spots: Spot[] = []
  if (reg) {
    spots.push({ key: 'bookseller-register', at: [reg.a - 0.6, reg.b - 0.75], to: [reg.a - 0.6, reg.b + 2], role: 'bookseller', female: true, look: navy })
    if (t === 'busy') {
      spots.push({ key: 'bookseller-register-2', at: [reg.a + 0.7, reg.b - 0.75], to: [reg.a + 0.7, reg.b + 2], role: 'bookseller', female: false, look: navy })
      spots.push({ key: 'paying', at: [reg.a + 0.7, reg.b + 0.85], to: [reg.a + 0.7, reg.b], role: 'reader', female: true })
    }
  }
  const sb = (plan.street.b0 + plan.street.b1) / 2
  const rows = plan.boxes.filter((b) => b.kind === 'shelf')
  const rowA = rows.length ? Math.min(...rows.map((r) => r.b)) : sb - 2
  const rowB = rows.length ? Math.max(...rows.map((r) => r.b)) : sb + 2
  // A bookseller shelving new stock along the street.
  const s0 = rows.find((r) => r.b === rowB && r.a > 0) ?? rows[0]
  if (s0) spots.push({ key: 'bookseller-shelving', at: [s0.a, rowB - 0.75], to: [s0.a, rowB], role: 'bookseller', female: true, look: navy })
  // Readers: along the street, facing the shelves or the magazine racks.
  const along = rows.filter((r) => r.b === rowA).map((r) => r.a)
  const mags = plan.boxes.filter((b) => b.kind === 'mags')
  const readers: [number, number, number, number, boolean][] = []
  if (along[0] !== undefined) readers.push([along[0], rowA + 0.75, along[0], rowA, true])
  if (mags[0]) readers.push([mags[0].a - mags[0].ha / 2, sb - 0.85, mags[0].a - mags[0].ha / 2, sb, false])
  if (mags[1]) readers.push([mags[1].a + mags[1].ha / 3, sb + 0.85, mags[1].a + mags[1].ha / 3, sb, true])
  if (t === 'busy' && along[along.length - 1] !== undefined) readers.push([along[along.length - 1], rowA + 0.75, along[along.length - 1], rowA, false])
  readers.forEach(([a, b, ta, tb, female], k) => spots.push({ key: `reader-${k}`, at: [a, b], to: [ta, tb], role: 'reader', female }))
  // A couple at the new-books table by the door.
  const table = plan.boxes.find((b) => b.kind === 'table')
  if (table) {
    spots.push({ key: 'couple-1', at: [table.a - 0.4, table.b + table.hb + 0.45], to: [table.a, table.b], role: 'reader', female: true, group: 'couple' })
    if (t === 'busy') spots.push({ key: 'couple-2', at: [table.a + 0.35, table.b + table.hb + 0.5], to: [table.a, table.b], role: 'reader', female: false, group: 'couple' })
  }
  // Someone reading in an armchair (two when it's busy).
  const chairs = plan.boxes.filter((b) => b.kind === 'armchair')
  const sitters = chairs.slice(0, t === 'busy' ? 2 : 1).map((c, k) => ({ key: `armchair-${k}`, at: [c.a, c.b] as [number, number], to: [c.a + (c.face ?? 1), c.b] as [number, number], role: 'reader' as Role, female: k === 0 ? false : true }))
  spots.push(...sitters)
  const toMap = placeFrame(it.place)
  const down = place(it, spots, toMap).map((f) => (f.key.startsWith('armchair') ? { ...f, sit: true } : f))
  return [...down, ...anjin(it, now, plan, toMap)]
}

/** Anjin, upstairs (11:00 to 22:00): a barista by day, a bartender from
 *  18:00 (two when busy), people in the wooden armchairs and the red sofas
 *  with a book or a drink, others along the bar, and a pianist at night. */
function anjin(it: Interior, now: Date, plan: ReturnType<typeof tsitePlan>, toMap: (a: number, b: number) => [number, number]): Figure[] {
  const t = shopTime(now)
  if (t === 'closed') return []
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', hourCycle: 'h23' }).format(now))
  // Anjin keeps its own hours: 11:00 to 22:00, a bar from 18:00.
  if (hour < 11 || hour >= 22) return []
  const night = hour >= 18
  const { boxes } = plan.upper
  const bar = boxes.find((b) => b.kind === 'bar')
  const black = (id: string, female: boolean) => uniform(id, night ? '#1d1d1f' : '#e9e4d8', female, '#3a2a1f')
  const spots: (Spot & { sit?: boolean })[] = []
  if (bar) {
    // Behind the long bar (it runs along b; the room is toward -a).
    const behind = bar.a + bar.ha + 0.5
    spots.push({ key: 'anjin-staff', at: [behind, bar.b - bar.hb / 3], to: [bar.a, bar.b - bar.hb / 3], role: 'anjinStaff', female: !night, look: black })
    if (t === 'busy') spots.push({ key: 'anjin-staff-2', at: [behind, bar.b + bar.hb / 3], to: [bar.a, bar.b + bar.hb / 3], role: 'anjinStaff', female: night, look: black })
    const stools = boxes.filter((b) => b.kind === 'stool')
    const taken = night ? [1, 2, 5, 9, 10] : [3, 7]
    taken.forEach((i, k) => {
      const st = stools[i]
      if (st) spots.push({ key: `anjin-bar-${k}`, at: [st.a, st.b], to: st.to ?? [bar.a, st.b], role: 'anjinGuest', female: k % 2 === 0, group: night && k < 2 ? 'date' : undefined, sit: true })
    })
  }
  // Wooden armchairs round the tables: a few taken by day, more at night.
  const chairs = boxes.filter((b) => b.kind === 'woodchair')
  const every = t === 'busy' ? 2 : 3
  chairs.forEach((c, k) => {
    if (k % every) return
    spots.push({ key: `anjin-chair-${k}`, at: [c.a, c.b], to: c.to ?? [c.a + 1, c.b], role: 'anjinGuest', female: k % 4 < 2, sit: true })
  })
  // People sunk into the red sofas.
  boxes
    .filter((b) => b.kind === 'sofa')
    .forEach((c, k) => {
      if (k % 2 && t !== 'busy') return
      for (const [j, off] of [-0.45, 0.45].entries()) {
        if (j && !night) continue
        spots.push({ key: `anjin-sofa-${k}-${j}`, at: [c.a + off, c.b], to: c.to ?? [c.a, c.b + 1], role: 'anjinGuest', female: (k + j) % 2 === 0, group: j ? `sofa-${k}` : undefined, sit: true })
      }
    })
  // At night someone plays the grand piano.
  const piano = boxes.find((b) => b.kind === 'piano')
  if (piano && night)
    spots.push({ key: 'anjin-pianist', at: [piano.a, piano.b - piano.hb - 0.45], to: [piano.a, piano.b], role: 'anjinStaff', female: true, look: black, job: 'pianist at Anjin, the lounge above Daikanyama Tsutaya Books, playing jazz standards on the grand piano in the evening; friendly between songs', sit: true })
  return place(it, spots, toMap, it.z + UP).map((f) => {
    const s = spots.find((x) => x.key === f.key)
    return { ...f, ...(s?.sit ? { sit: true } : {}), ...(s?.job ? { job: s.job } : {}) }
  })
}

/** AFURI Roppongi Crossing: the crew in black T-shirts behind the
 *  counter (one at the noodle boilers, one searing chāshū at the charcoal
 *  grill, one putting bowls up and taking tickets, and at busy times one
 *  more at the steps calling いらっしゃいませ), and people on the stools:
 *  office workers at lunch, a few loners in the afternoon, couples and
 *  colleagues at dinner, and from midnight the after-drinks crowd (groups
 *  from the bars and clubs, a couple of people waiting by the ticket
 *  machine). 5:00 to 11:00 it's shut: one cook prepping the stock. */
function afuri(it: Interior, now: Date): Figure[] {
  const plan = afuriPlan(it.place)
  const when = ramenTime(now)
  const { counter, line, seats, room } = plan
  const black = (id: string, female: boolean) => uniform(id, '#151517', female, '#151517')
  const J = (what: string) => `${what} at AFURI Roppongi Crossing (AFURI 六本木交差点), the yuzu shio ramen shop on Roppongi-dori by the crossing (it’s the mid-2010s)`
  const lineFront = room.a1 - 0.38 - 0.36 - 0.4
  const behind = counter.a + 0.5 + 0.35
  const spots: (Spot & { sit?: boolean })[] = [
    { key: 'noodles', at: [lineFront, line.boiler], to: [room.a1, line.boiler], role: 'ramenStaff', female: false, look: black, job: J('the cook at the noodle boilers') },
  ]
  if (when === 'closed') return place(it, spots, placeFrame(it.place), it.z)
  spots.push({ key: 'grill', at: [lineFront, line.grill], to: [room.a1, line.grill], role: 'ramenStaff', female: false, look: black, job: J('the cook searing the chāshū over the charcoal grill') })
  spots.push({ key: 'counter', at: [behind, (counter.b0 + counter.b1) / 2 - 0.8], to: [counter.a, (counter.b0 + counter.b1) / 2 - 0.8], role: 'ramenStaff', female: true, look: black, job: J('the counter staff who takes the tickets and puts the bowls up') })
  // Who's on the stools, by seat index (long side from the window end,
  // then the window end): how many and in what groups.
  const plans: Record<Exclude<typeof when, 'closed'>, { seat: number; female: boolean; group?: string }[]> = {
    quiet: [
      { seat: 2, female: false },
      { seat: 6, female: true },
    ],
    steady: [
      { seat: 1, female: false },
      { seat: 4, female: true, group: 'pair' },
      { seat: 5, female: false, group: 'pair' },
      { seat: 8, female: false },
      { seat: -1, female: true },
    ],
    lunch: [
      { seat: 0, female: false, group: 'office' },
      { seat: 1, female: false, group: 'office' },
      { seat: 2, female: true, group: 'office' },
      { seat: 4, female: false },
      { seat: 5, female: true },
      { seat: 7, female: false },
      { seat: 8, female: false },
      { seat: 9, female: true },
      { seat: -1, female: false },
      { seat: -2, female: false },
    ],
    dinner: [
      { seat: 0, female: true, group: 'couple' },
      { seat: 1, female: false, group: 'couple' },
      { seat: 3, female: false },
      { seat: 5, female: false, group: 'work' },
      { seat: 6, female: false, group: 'work' },
      { seat: 7, female: true, group: 'work' },
      { seat: 9, female: true },
      { seat: -1, female: false },
      { seat: -3, female: true },
    ],
    late: [
      { seat: 0, female: false, group: 'drinkers' },
      { seat: 1, female: false, group: 'drinkers' },
      { seat: 2, female: false, group: 'drinkers' },
      { seat: 4, female: true, group: 'club' },
      { seat: 5, female: true, group: 'club' },
      { seat: 6, female: false, group: 'club' },
      { seat: 7, female: false },
      { seat: 8, female: true, group: 'late-pair' },
      { seat: 9, female: false, group: 'late-pair' },
      { seat: -1, female: false },
      { seat: -2, female: true, group: 'window' },
      { seat: -3, female: true, group: 'window' },
    ],
  }
  const long = seats.filter((s) => !s.end)
  const end = seats.filter((s) => s.end)
  for (const g of plans[when]) {
    const s = g.seat >= 0 ? long[g.seat] : end[-g.seat - 1]
    if (!s) continue
    spots.push({ key: `seat-${s.n}`, at: s.at, to: s.to, role: 'ramenGuest', female: g.female, group: g.group, sit: true })
  }
  const busy = when === 'lunch' || when === 'dinner' || when === 'late'
  if (busy) {
    // The fourth crew member at the top of the steps, and people waiting
    // for seats along the aisle wall by the menu board.
    spots.push({ key: 'host', at: [room.a0 + 0.45, counter.end + 0.35], to: [0, 0], role: 'ramenStaff', female: false, look: black, job: J('the staff who greets people at the top of the steps and seats them') })
    spots.push({ key: 'wait-1', at: [room.a0 + 0.35, counter.end + 1.05], to: [room.a0 + 0.35, 0], role: 'ramenGuest', female: when !== 'lunch', group: 'waiting' })
    if (when === 'late') spots.push({ key: 'wait-2', at: [room.a0 + 0.4, counter.end + 1.6], to: [room.a0 + 0.4, 0], role: 'ramenGuest', female: false, group: 'waiting' })
  }
  // Up on the stools (a little higher than a chair); the crew's jobs.
  return place(it, spots, placeFrame(it.place), it.z).map((f) => {
    const s = spots.find((x) => x.key === f.key)
    return { ...f, ...(s?.sit ? { sit: true, z: f.z + 0.17 } : {}), ...(s?.job ? { job: s.job } : {}) }
  })
}

/** Hard Rock Cafe Roppongi: the host at the stand by the door, servers in
 *  black logo T-shirts working the tables, a bartender (two at dinner and
 *  late), the Rock Shop's clerk, and tables filling with tourists, expats
 *  and Japanese couples and families by the hour: a fair lunch, a quiet
 *  afternoon, a full dinner, and late on mostly the bar. Upstairs opens up
 *  when the ground floor is busy. */
const HRC_FILL: Record<string, { tables: number; bar: number; up: number; shop: number }> = {
  lunch: { tables: 0.45, bar: 0.2, up: 0.15, shop: 2 },
  afternoon: { tables: 0.25, bar: 0.2, up: 0, shop: 1 },
  dinner: { tables: 0.8, bar: 0.6, up: 0.55, shop: 2 },
  late: { tables: 0.3, bar: 0.85, up: 0.15, shop: 1 },
}

const HRC_JOB = {
  host: 'host at the stand by the door at Hard Rock Cafe Tokyo in Roppongi (mid-2010s), greeting guests and showing them to tables',
  bartender: 'bartender at Hard Rock Cafe Tokyo in Roppongi (mid-2010s), mixing Hurricanes and pulling beers at the red bar',
}

function hardrock(it: Interior, now: Date): Figure[] {
  const t = cafeTime(now)
  if (t === 'closed') return []
  const fill = HRC_FILL[t]
  const plan = hardrockPlan(it.place)
  const { side } = plan
  const toMap = placeFrame(it.place)
  const rnd = seeded(hashId(`hardrock:${t}`))
  const tee = (id: string, female: boolean) => uniform(id, '#151517', female, '#151517')
  type S = Spot & { sit?: boolean }
  /** Fill some tables on a floor, whole tables at a time. */
  const diners = (seats: HrcSeat[], share: number, pre: string): S[] => {
    const tables = [...new Set(seats.filter((x) => x.t !== 'bar').map((x) => x.t))]
    const out: S[] = []
    for (const tb of tables) {
      // Each table's own dice, so one busy table doesn't empty the next.
      const h = hashId(`hardrock:${t}:${pre}:${tb}`)
      if ((h % 1000) / 1000 > share) continue
      const at = seats.filter((x) => x.t === tb)
      // Two, three or four of them.
      const roll = ((h >> 10) % 100) / 100
      const n = Math.min(at.length, roll < 0.45 ? 2 : roll < 0.75 ? 3 : 4)
      const mixed = (h >> 17) % 10 < 6
      at.slice(0, n).forEach((x, k) => out.push({ key: `${pre}-${tb}-${k}`, at: x.at, to: x.to, role: 'rockGuest', female: mixed ? k % 2 === 1 : ((h >> (20 + k)) & 1) === 1, group: `${pre}-${tb}`, sit: true }))
    }
    return out
  }
  const bar = (seats: HrcSeat[], share: number, pre: string): S[] =>
    seats
      .filter((x) => x.t === 'bar')
      .flatMap((x, k) => (rnd() < share ? [{ key: `${pre}-bar-${k}`, at: x.at, to: x.to, role: 'rockGuest' as Role, female: rnd() < 0.4, group: k % 2 ? `${pre}-bar-${k - 1}` : `${pre}-bar-${k}` }] : []))
  // Ground floor staff.
  const g = plan.ground
  const host = g.boxes.find((x) => x.kind === 'host')
  const cs = g.boxes.find((x) => x.kind === 'shopcase')
  const down: S[] = []
  if (host) down.push({ key: 'host', at: [host.a, host.b + 0.6], to: [host.a, 0], role: 'rockStaff', female: true, look: tee, job: HRC_JOB.host })
  const behind = g.bar.a + side * 0.62
  const bmid = (g.bar.b0 + g.bar.b1) / 2
  down.push({ key: 'bartender-1', at: [behind, g.bar.taps[0] + 0.2], to: [g.bar.a, g.bar.taps[0] + 0.2], role: 'rockStaff', female: false, look: tee, job: HRC_JOB.bartender })
  if (t === 'dinner' || t === 'late') down.push({ key: 'bartender-2', at: [behind, bmid + 1.2], to: [g.bar.a, bmid + 1.2], role: 'rockStaff', female: true, look: tee, job: HRC_JOB.bartender })
  if (cs) {
    down.push({ key: 'shop-clerk', at: [cs.a, cs.b + 0.62], to: [cs.a, cs.b], role: 'rockShop', female: rnd() < 0.5, look: tee })
    for (let k = 0; k < fill.shop; k++) down.push({ key: `shopper-${k}`, at: [cs.a + (k ? side * 0.5 : -side * 0.3), cs.b - 0.75 - k * 0.35], to: k ? [plan.near, cs.b - 1.4] : [cs.a, cs.b], role: 'rockGuest', female: k % 2 === 0, group: 'shop' })
  }
  // Servers between the tables, facing a table.
  const tables = g.boxes.filter((x) => x.kind === 'table')
  const servers = t === 'dinner' ? 3 : t === 'afternoon' ? 1 : 2
  for (let k = 0; k < servers && k < tables.length; k++) {
    const tb = tables[Math.floor((k + 0.5) * (tables.length / servers))]
    const a = tb.a + side * (tb.ha + 0.45)
    down.push({ key: `server-${k}`, at: [a, tb.b], to: [tb.a, tb.b], role: 'rockStaff', female: k % 2 === 0, look: tee })
  }
  down.push(...diners(g.seats, fill.tables, 'g'), ...bar(g.seats, fill.bar, 'g'))
  // Upstairs, when it's open.
  const up: S[] = []
  if (fill.up > 0) {
    const u = plan.upper
    const ub = u.bar.a + side * 0.6
    up.push({ key: 'up-bartender', at: [ub, (u.bar.b0 + u.bar.b1) / 2], to: [u.bar.a, (u.bar.b0 + u.bar.b1) / 2], role: 'rockStaff', female: true, look: tee, job: HRC_JOB.bartender })
    const ut = u.boxes.filter((x) => x.kind === 'table')
    if (ut.length) {
      const tb = ut[Math.floor(ut.length / 2)]
      up.push({ key: 'up-server', at: [tb.a - side * (tb.ha + 0.45), tb.b], to: [tb.a, tb.b], role: 'rockStaff', female: false, look: tee })
    }
    up.push(...diners(u.seats, fill.up, 'u'), ...bar(u.seats, fill.up * 0.6, 'u'))
  }
  const sat = (spots: S[]) => (f: Figure) => (spots.find((x) => x.key === f.key)?.sit ? { ...f, sit: true } : f)
  return [...place(it, down, toMap).map(sat(down)), ...place(it, up, toMap, it.z + HRC_UP).map(sat(up))]
}

/** Pet Super WAN: staff in orange (one at the register, one at the meeting
 *  table letting a customer hold a puppy, one by the window cases), and
 *  people looking at the puppies: a couple at the window, someone at the
 *  back cases; at the weekend and after work, more (at the kittens, round
 *  the island, on the bench). Nobody after closing (the animals sleep). */
function wan(it: Interior, now: Date): Figure[] {
  const when = petShopTime(now)
  if (when === 'closed') return []
  const plan = wanPlan(it.place)
  const { side, room, table, counter } = plan
  const D = room.b1
  const L = Math.abs(plan.far)
  const at = (u: number) => side * u
  const orange = (id: string, female: boolean) => uniform(id, '#e98b2e', female, '#e98b2e')
  const spots: (Spot & { sit?: boolean })[] = [
    { key: 'staff-register', at: [at(L - 0.38), (counter.b0 + counter.b1) / 2], to: [counter.a, (counter.b0 + counter.b1) / 2], role: 'petStaff', female: true, look: orange },
    { key: 'staff-window', at: [at(Math.min(5.2, L - 3)), 1.25], to: [at(Math.min(5.2, L - 3)), 0], role: 'petStaff', female: true, look: orange },
    { key: 'window-1', at: [at(3.0), 1.2], to: [at(3.0), 0], role: 'petGuest', female: true, group: 'couple' },
    { key: 'window-2', at: [at(3.55), 1.25], to: [at(3.4), 0], role: 'petGuest', female: false, group: 'couple' },
    { key: 'back-1', at: [at(2.1), D - CASE_D - 0.45], to: [at(2.1), D], role: 'petGuest', female: true },
  ]
  if (table) {
    const tu = Math.abs(table.a)
    spots.push({ key: 'staff-table', at: [at(tu + 0.65), table.b], to: [table.a, table.b], role: 'petStaff', female: false, look: orange, group: 'table' })
    spots.push({ key: 'table-guest', at: [at(tu - 0.72), table.b - 0.32], to: [table.a, table.b], role: 'petGuest', female: true, group: 'table', sit: true })
  }
  if (when === 'busy') {
    const ib = D / 2
    spots.push(
      { key: 'cats-1', at: [at(L - 2.1), D - CASE_D - 0.45], to: [at(L - 2.1), D], role: 'petGuest', female: false },
      { key: 'island-1', at: [at(3.4), ib + CASE_D + 0.45], to: [at(3.4), ib], role: 'petGuest', female: true, group: 'friends' },
      { key: 'island-2', at: [at(4.0), ib + CASE_D + 0.5], to: [at(3.7), ib], role: 'petGuest', female: true, group: 'friends' },
      { key: 'window-3', at: [at(Math.min(7.4, L - 2.4)), 1.2], to: [at(Math.min(7.4, L - 2.4)), 0], role: 'petGuest', female: false },
      { key: 'bench', at: [at(1.85), ib - 0.2], to: [at(3), ib - 0.2], role: 'petGuest', female: false, sit: true },
      { key: 'staff-cats', at: [at(L - 2.9), D - CASE_D - 0.5], to: [at(L - 2.1), D - CASE_D - 0.4], role: 'petStaff', female: true, look: orange },
    )
  }
  const toMap = placeFrame(it.place)
  return place(it, spots, toMap).map((f) => (spots.find((s) => s.key === f.key)?.sit ? { ...f, sit: true } : f))
}

/** The people in a place, by its id. */
export function castOf(it: Interior, now = new Date()): Figure[] {
  if (it.id === 'ujs') return ujs(it, now)
  if (it.id === 'kamasutra') return kamasutra(it, now)
  if (it.id === 'brewdog') return brewdog(it, now)
  if (it.id === 'freys') return freys(it, now)
  if (it.id === 'afuri') return afuri(it, now)
  if (it.id === 'hardrock') return hardrock(it, now)
  if (it.id === 'wan') return wan(it, now)
  if (it.id === 'starbucks') return starbucks(it)
  if (it.id === 'frijoles') return frijoles(it, now)
  if (it.id === 'color') return color(it, now)
  if (it.id === 'donki') return donki(it)
  if (it.id === 'tsite') return tsite(it, now)
  if (it.id === 'nact') return nact(it)
  if (it.id === 'feria') return feria(it, now)
  if (it.id === 'shamrock') return shamrock(it, now)
  if (it.id === 'r2') return r2(it, now)
  return []
}
