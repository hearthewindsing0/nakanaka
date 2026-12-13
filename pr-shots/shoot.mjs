// One-off: screenshots of Kamasutra (the street front, the hall and the
// elevator, the club on 4F, a hostess) for the PR. Run against `bun run
// dev` (dev build, so window.japango exists). Removed before review.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, devices } from 'playwright'

const set = process.argv[2] ?? 'desktop'
const BASE = 'http://localhost:5173'
const OUT = `pr-shots/out/${set}`
mkdirSync(OUT, { recursive: true })
const t0 = Date.now()
const say = (...a) => console.log(`[${set} ${Math.round((Date.now() - t0) / 1000)}s]`, ...a)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const phone = set === 'phone'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ ...(phone ? { ...devices['iPhone 13'], deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }), locale: 'en-US', timezoneId: 'Asia/Tokyo' })
await ctx.addInitScript(() => {
  localStorage.setItem('japango.talkHint', 'done')
  localStorage.setItem('japango.wordHint', 'done')
  localStorage.setItem('nakanaka.turnHint', 'done')
  localStorage.setItem('nakanaka.readHint', 'done')
})
const page = await ctx.newPage()
await page.clock.install({ time: new Date('2026-12-14T22:30:00+09:00') })
page.setDefaultTimeout(300000)
page.on('pageerror', (e) => say('pageerror', e.message.slice(0, 300)))
page.on('console', (m) => m.type() === 'error' && say('console', m.text().slice(0, 200)))
const cdp = await ctx.newCDPSession(page)
let n = 0
async function shot(name) {
  n += 1
  try {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(`${OUT}/${String(n).padStart(2, '0')}-${name}.png`, Buffer.from(data, 'base64'))
    say('shot', name)
  } catch (e) {
    say('screenshot failed', name, e.message)
  }
  const text = await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 800)).catch(() => '')
  say('text:', text.replace(/\n/g, ' | ').slice(0, 300))
}
const J = (fn, arg) => page.evaluate(fn, arg)
const goUnder = (x, y, z) => J(([x, y, z]) => (window.japango.focus.current = { ...window.japango.focus.current, x, y, z, under: true }), [x, y, z])
const goStreet = (x, y) => J(([x, y]) => (window.japango.focus.current = { ...window.japango.focus.current, x, y, under: false }), [x, y])
const figs = (key) => J((key) => (window.japango.streetLive.get(key)?.() ?? []).map((f) => ({ id: f.id, x: f.x, y: f.y, z: f.z })), key)
async function load(at, yaw, dist) {
  await page.goto(`${BASE}/?play&at=${at[0].toFixed(1)},${at[1].toFixed(1)}&yaw=${yaw.toFixed(0)}&weather=clear&dist=${dist}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.japango?.focus, null, { timeout: 300000 })
  await sleep(60000)
}
const doorOf = () =>
  J(() => {
    const it = window.japango.ug?.interiors.find((i) => i.id === 'kamasutra')
    if (!it) return null
    const pl = it.place
    const len = Math.hypot(pl.ux, pl.uy) || 1
    return { place: pl, z: it.z, ux: pl.ux / len, uy: pl.uy / len }
  })
const at = (d, a, b) => ({ x: d.place.x + a * d.ux - b * d.uy, y: d.place.y + a * d.uy + b * d.ux })

// The pin, from the manifest.
await load([1350.1, 1274.9], 0, 20)
const lookup = await J(() => {
  const m = window.japango.map
  const pin = m?.places?.find((p) => p.id === 'kamasutra')
  const near = []
  for (const t of window.japango.tiles ?? [])
    for (const b of t.buildings) {
      let cx = 0
      let cy = 0
      for (let i = 0; i < b.p.length; i += 2) (cx += b.p[i]), (cy += b.p[i + 1])
      cx /= b.p.length / 2
      cy /= b.p.length / 2
      if (pin && Math.hypot(cx - pin.x, cy - pin.y) < 25) near.push({ cx: +cx.toFixed(1), cy: +cy.toFixed(1), h: b.h })
    }
  return { pin, near }
})
say('lookup', JSON.stringify(lookup))
let door = await doorOf()
say('door', JSON.stringify(door))
if (!door) {
  await shot('no-door')
  await browser.close()
  process.exit(0)
}
// Camera out over the street, looking at the front.
const yaw = (Math.atan2(door.uy, -door.ux) * 180) / Math.PI + 35
const out = at(door, 0, -2.5)
await load([out.x, out.y], yaw, phone ? 22 : 24)
door = await doorOf()
await shot('street-night')
// Closer in for the inside.
await load([out.x, out.y], yaw - 35, phone ? 14 : 15)
door = await doorOf()
// The hall, and the elevator.
let p = at(door, 0, 1.4)
await goUnder(p.x, p.y, door.z)
await sleep(10000)
await shot('hall')
// Step into the car: it takes you up.
p = at(door, 0, 3.9)
await goUnder(p.x, p.y, door.z)
await sleep(3500)
await shot('riding-up')
await sleep(7000)
const z4 = await J(() => window.japango.focus.current.z)
say('z after ride', z4)
await shot('arrived-4F')
// Out of the car and into the club.
p = at(door, 0, 2.4)
await goUnder(p.x, p.y, z4)
await sleep(8000)
await shot('club-from-elevator')
const S = door.place.room && door.place.room.a1 >= -door.place.room.a0 ? 1 : -1
for (const [name, a, b] of [
  ['stage', 5.6, 3.0],
  ['bar', 2.0, 6.4],
  ['vip-room', 5.4, 8.4],
  ['restroom', -0.1, 8.6],
]) {
  p = at(door, S * a, b)
  await goUnder(p.x, p.y, z4)
  await sleep(9000)
  await shot(name)
}
// Talk to the hostess by the elevator, and the floor staff.
const people = await figs('room:kamasutra')
say('people', JSON.stringify(people.map((f) => f.id)))
for (const key of ['camila', 'kurofuku']) {
  const f = people.find((x) => x.id.endsWith(`:${key}`))
  if (!f) continue
  const from = at(door, S * 2.0, 2.4)
  const d = Math.hypot(from.x - f.x, from.y - f.y) || 1
  await goUnder(f.x + ((from.x - f.x) / d) * 1.3, f.y + ((from.y - f.y) / d) * 1.3, f.z)
  await sleep(9000)
  await shot(`${key}-bubble`)
  await page.keyboard.press('Space')
  await sleep(30000)
  await shot(`${key}-chat`)
  await page.keyboard.press('Escape')
  await sleep(12000)
}
// In the day: shut.
await browser.close()
