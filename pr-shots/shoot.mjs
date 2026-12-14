// One-off: Hard Rock Cafe walk-in screenshots (pr-shots workflow). Removed before review.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, devices } from 'playwright'
const SET = process.argv[2] ?? 'desktop'
const OUT = `pr-shots/out/${SET}`
mkdirSync(OUT, { recursive: true })
const t0 = Date.now()
const say = (...a) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s]`, ...a)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const view = SET === 'phone' ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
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
  const info = await page.evaluate(() => ({ f: window.japango?.focus?.current, people: [...(window.japango?.streetLive?.keys?.() ?? [])].filter((k) => k.startsWith('room:')).length, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 160) })).catch(() => ({}))
  say('shot', name, JSON.stringify(info))
}
// Outside, by the café's map point, until the landmark's door shows up.
await go(`&at=1152.0,1196.7&time=14:00&dist=24`, 60000)
const door = await page.evaluate(() => window.japango?.ug?.interiors?.find((i) => i.id === 'hardrock')?.place ?? null)
say('door', JSON.stringify(door))
if (!door) {
  await shot('no-door')
  await browser.close()
  process.exit(0)
}
const UP = 3.8
const len = Math.hypot(door.ux, door.uy)
const ux = door.ux / len
const uy = door.uy / len
// Out on the street d m in front of a along the front; inside at (a, b).
const out = (a, d) => [door.x + a * ux + uy * d, door.y + a * uy - ux * d].map((v) => v.toFixed(1)).join(',')
const inn = (a, b, up = 0) => [door.x + a * ux - b * uy, door.y + a * uy + b * ux, door.z + up].map((v) => v.toFixed(2)).join(',')
const yawFrom = (oa, ob) => {
  const x = oa * ux - ob * uy
  const y = oa * uy + ob * ux
  return Math.round((Math.atan2(x, y) * 180) / Math.PI)
}
const outside = (a, d, dist, oa, ob, time) => `&at=${out(a, d)}&time=${time}&day=wed&dist=${dist}&yaw=${yawFrom(oa, ob)}`
const at = (a, b, dist, oa, ob, time = '19:30', up = 0, day = 'fri') => `&at=${inn(a, b, up)}&time=${time}&day=${day}&dist=${dist}&yaw=${yawFrom(oa, ob)}`
if (SET === 'desktop') {
  await go(outside(-2, 7, 24, 0.35, -1, '14:00'), 50000)
  await shot('front-day')
  await go(outside(-2, 7, 24, 0.35, -1, '20:00'), 40000)
  await shot('front-night')
  await go(outside(3, 4, 14, -0.6, -1, '20:00'), 40000)
  await shot('guitar-close')
  await go(outside(-12, 5, 18, -0.5, -1, '20:00'), 40000)
  await shot('corner-and-tony-romas')
  await go(at(-4, 6, 16, 0.15, -1), 45000)
  await shot('ground-floor-dinner')
  await go(at(-7.5, 4.5, 9, 0.6, -1), 40000)
  await shot('bar')
  await go(at(-4, 6, 16, 0.15, -1, '19:30', UP), 45000)
  await shot('upstairs-dinner')
  await go(at(-8, 2.5, 9, 0.4, -1, '19:30', UP), 40000)
  await shot('upstairs-stage')
  await go(at(-4, 6, 16, 0.15, -1, '12:30', 0, 'tue'), 40000)
  await shot('ground-floor-lunch')
} else {
  await go(outside(-2, 7, 20, 0.35, -1, '20:00'), 45000)
  await shot('phone-front-night')
  await go(at(-4, 6, 13, 0.15, -1), 40000)
  await shot('phone-ground-floor')
  await go(at(-4, 6, 13, 0.15, -1, '19:30', UP), 40000)
  await shot('phone-upstairs')
}
await browser.close()
