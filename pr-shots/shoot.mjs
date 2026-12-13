// One-off: screenshots of BrewDog Roppongi (the front, inside, talking to
// the bartender) for the PR. Run against `bun run dev` (dev build, so
// window.japango exists). Removed before review.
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
})
const page = await ctx.newPage()
await page.clock.install({ time: new Date('2026-12-14T21:00:00+09:00') })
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
// The bar's point; the door is found once the tiles load.
const PIN = [1114.7, 1113.0]
async function load(time, yaw, at, dist = phone ? 20 : 16) {
  await page.clock.setSystemTime(new Date(`2026-12-14T${time}:00+09:00`))
  await page.goto(`${BASE}/?play&at=${at[0].toFixed(1)},${at[1].toFixed(1)}&yaw=${yaw}&weather=clear&dist=${dist}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.japango?.focus, null, { timeout: 300000 })
  await sleep(55000)
}
const doorOf = () =>
  J(() => {
    const it = window.japango.ug?.interiors.find((i) => i.id === 'brewdog')
    if (!it) return null
    const pl = it.place
    const len = Math.hypot(pl.ux, pl.uy) || 1
    return { place: pl, z: it.z, ux: pl.ux / len, uy: pl.uy / len }
  })
const at = (d, a, b) => ({ x: d.place.x + a * d.ux - b * d.uy, y: d.place.y + a * d.uy + b * d.ux })

await load('21:00', 0, PIN)
let door = await doorOf()
say('door', JSON.stringify(door))
if (!door) {
  await shot('no-door')
  await browser.close()
  process.exit(0)
}
// Yaw that looks at the front from the street: the camera sits behind the
// player, so face along +b (into the building). Try the four quarter turns
// near that and keep them all; the PR uses the best.
const intoDeg = (Math.atan2(-door.uy, door.ux) * 180) / Math.PI
say('ry deg', intoDeg)
const out = at(door, 2.5, -4.5)
for (const yaw of [0, 90, 180, 270]) {
  await load(yaw === 0 ? '17:30' : '21:00', yaw, [out.x, out.y])
  await shot(`front-yaw${yaw}`)
  door = (await doorOf()) ?? door
  // Inside, by the Chesterfield, looking down the room.
  let p = at(door, 1.2, 2.2)
  await goUnder(p.x, p.y, door.z)
  await sleep(14000)
  await shot(`inside-front-yaw${yaw}`)
  // The back room.
  const deep = door.place.room?.depth ?? 16
  p = at(door, 2.2, deep - 3.2)
  await goUnder(p.x, p.y, door.z)
  await sleep(10000)
  await shot(`inside-back-yaw${yaw}`)
  if (yaw !== 90) continue
  // Talk to the bartender by the taps, then a customer on the sofa.
  const people = await figs('room:brewdog')
  say('people', JSON.stringify(people.map((f) => f.id)))
  const bart = people.find((f) => f.id.endsWith(':bartender-taps'))
  for (const [f, name] of [
    [bart, 'bartender'],
    [people.find((f) => f.id.endsWith(':booth-3')), 'booth'],
  ]) {
    if (!f) continue
    const from = at(door, 2.0, 5.0)
    const d = Math.hypot(from.x - f.x, from.y - f.y) || 1
    await goUnder(f.x + ((from.x - f.x) / d) * 1.4, f.y + ((from.y - f.y) / d) * 1.4, f.z)
    await sleep(12000)
    await shot(`${name}-bubble`)
    await page.keyboard.press('Space')
    await sleep(40000)
    await shot(`${name}-chat`)
    await page.keyboard.press('Escape')
    await sleep(15000)
  }
}
// Before opening: one bartender getting ready.
await load('16:00', 90, [out.x, out.y])
const p = at(door, 1.2, 2.2)
await goUnder(p.x, p.y, door.z)
await sleep(14000)
await shot('before-opening')
await browser.close()
