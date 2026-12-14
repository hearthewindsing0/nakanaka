// One-off: Frey's Famous Pizzeria screenshots (pr-shots workflow). Removed before review.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, devices } from 'playwright'
const SET = process.argv[2] ?? 'desktop'
const OUT = `pr-shots/out/${SET}`
mkdirSync(OUT, { recursive: true })
const t0 = Date.now()
const say = (...a) => console.log(`[${SET} ${Math.round((Date.now() - t0) / 1000)}s]`, ...a)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const phone = SET === 'phone'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const view = phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
const ctx = await browser.newContext({ ...view, locale: 'en-US', timezoneId: 'Asia/Tokyo' })
await ctx.addInitScript(() => {
  for (const k of ['japango.talkHint', 'japango.wordHint', 'nakanaka.turnHint', 'nakanaka.readHint']) localStorage.setItem(k, 'done')
})
const page = await ctx.newPage()
page.setDefaultTimeout(300000)
page.on('pageerror', (e) => say('pageerror', e.message.slice(0, 300)))
page.on('console', (m) => m.type() === 'error' && say('console', m.text().slice(0, 200)))
const go = async (q, wait = 45000) => {
  await page.goto(`http://localhost:5173/?play&weather=clear${q}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.japango?.focus, null, { timeout: 300000 }).catch((e) => say('no focus', e.message))
  await sleep(wait)
}
let n = 0
const shot = async (name) => {
  n += 1
  writeFileSync(`${OUT}/${String(n).padStart(2, '0')}-${name}.png`, await page.screenshot())
  const info = await page.evaluate(() => ({ f: window.japango?.focus?.current, people: (window.japango?.streetLive?.get?.('room:freys')?.() ?? []).map((p) => p.id.split(':').pop()), text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200) })).catch(() => ({}))
  say('shot', name, JSON.stringify(info))
}
// In the street in front of the shop.
await go(`&at=1226.5,786.4&time=12:30&day=tue&dist=16`, 60000)
const door = await page.evaluate(() => {
  const it = window.japango?.ug?.interiors?.find((i) => i.id === 'freys')
  return it ? { ...it.place, z: it.z } : null
})
say('door', JSON.stringify(door))
if (!door) {
  await shot('no-door')
  await browser.close()
  process.exit(0)
}
const len = Math.hypot(door.ux, door.uy)
const ux = door.ux / len
const uy = door.uy / len
const map = (a, b) => [door.x + a * ux - b * uy, door.y + a * uy + b * ux]
const inn = (a, b) => [...map(a, b), door.z].map((v) => v.toFixed(2)).join(',')
const outside = (a, b) => map(a, b).map((v) => v.toFixed(1)).join(',')
const yawFrom = (oa, ob) => {
  const x = oa * ux - ob * uy
  const y = oa * uy + ob * ux
  return Math.round((Math.atan2(x, y) * 180) / Math.PI)
}
const room = door.room ?? { a0: -2.5, a1: 2.5, depth: 9 }
const side = room.a1 >= -room.a0 ? 1 : -1
say('room', JSON.stringify(room), 'side', side, 'start', inn(0, 1.6))
if (!phone) {
  for (const [t, d, label] of [
    ['12:30', 'tue', 'front-lunch'],
    ['20:00', 'sat', 'front-night'],
  ]) {
    await go(`&at=${outside(-0.3, -3.2)}&time=${t}&day=${d}&dist=14&yaw=${yawFrom(0.15, -1)}`, 50000)
    await shot(label)
  }
  await go(`&at=${outside(1.6, -2.6)}&time=12:30&day=tue&dist=10&yaw=${yawFrom(-0.7, -1)}`, 45000)
  await shot('front-angle')
  await go(`&at=${inn(-side * 0.6, 2.2)}&time=12:30&day=tue&dist=12&yaw=${yawFrom(0.1, -1)}`, 50000)
  await shot('inside-lunch-rush')
  await go(`&at=${inn(-side * 0.6, room.depth - 3)}&time=12:30&day=tue&dist=9&yaw=${yawFrom(-side, -0.25)}`, 45000)
  await shot('counter-and-oven')
  await go(`&at=${inn(-side * 0.4, 3)}&time=18:00&day=wed&dist=12&yaw=${yawFrom(-side * 0.4, -1)}`, 45000)
  await shot('inside-early-evening')
  // Talk to the pizzaiolo from across the counter.
  await go(`&at=${inn(side * ((room.a1 - room.a0) / 2 - 2.6), room.depth - 2.6)}&time=15:30&day=thu&dist=9&yaw=${yawFrom(-side, -0.3)}`, 50000)
  await shot('pizzaiolo-bubble')
  await page.keyboard.press('Space')
  await sleep(35000)
  await shot('pizzaiolo-chat')
} else {
  await go(`&at=${outside(-0.3, -3.4)}&time=19:30&day=sat&dist=14&yaw=${yawFrom(0.15, -1)}`, 50000)
  await shot('phone-front-night')
  await go(`&at=${inn(-side * 0.6, 2.4)}&time=12:30&day=tue&dist=12&yaw=${yawFrom(0.1, -1)}`, 50000)
  await shot('phone-inside-lunch')
}
await browser.close()
