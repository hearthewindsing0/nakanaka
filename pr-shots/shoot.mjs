// One-off: Pet Super WAN screenshots (pr-shots workflow). Removed before review.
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
  const info = await page.evaluate(() => ({ f: window.japango?.focus?.current, people: [...(window.japango?.streetLive?.keys?.() ?? [])].filter((k) => k.startsWith('room:')), text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 160) })).catch(() => ({}))
  say('shot', name, JSON.stringify(info))
}
// Start on the pavement by the pin, then read the door.
await go(`&at=1068.5,808&time=15:00&day=sat&dist=14`, 60000)
const door = await page.evaluate(() => window.japango?.ug?.interiors?.find((i) => i.id === 'wan')?.place ?? null)
say('door', JSON.stringify(door))
if (!door) {
  await shot('no-door')
  await browser.close()
  process.exit(0)
}
const len = Math.hypot(door.ux, door.uy)
const ux = door.ux / len
const uy = door.uy / len
const side = door.room.a1 > -door.room.a0 ? 1 : -1
const out = (a, d) => [door.x + a * ux + uy * d, door.y + a * uy - ux * d].map((v) => v.toFixed(1)).join(',')
const inn = (a, b) => [door.x + a * ux - b * uy, door.y + a * uy + b * ux, door.z].map((v) => v.toFixed(2)).join(',')
const yawFrom = (oa, ob) => {
  const x = oa * ux - ob * uy
  const y = oa * uy + ob * ux
  return Math.round((Math.atan2(x, y) * 180) / Math.PI)
}
const L = Math.abs(side > 0 ? door.room.a1 : door.room.a0)
const D = door.room.depth
const street = (a, d, dist, oa, ob, time = '15:00', day = 'sat') => `&at=${out(side * a, d)}&time=${time}&day=${day}&dist=${dist}&yaw=${yawFrom(side * oa, ob)}`
const at = (a, b, dist, oa, ob, time = '15:00', day = 'sat') => `&at=${inn(side * a, b)}&time=${time}&day=${day}&dist=${dist}&yaw=${yawFrom(side * oa, ob)}`
if (SET === 'desktop') {
  await go(street(L / 2, 2.6, 16, -0.5, -1))
  await shot('front-day')
  await go(street(4.5, 0.9, 10, -0.6, -1))
  await shot('puppies-in-the-window')
  await go(street(L / 2, 2.6, 16, -0.5, -1, '19:30', 'fri'))
  await shot('front-evening')
  await go(at(L / 2, D / 2 - 1.2, 14, 0.2, -1), 50000)
  await shot('inside-wide')
  await go(at(3.2, 1.25, 10, 0.4, 1), 40000)
  await shot('window-cases-from-inside')
  await go(at(L - 3.3, D / 2 - 0.4, 10, -0.6, -0.6), 40000)
  await shot('table-and-register')
  await go(at(L - 2.0, D - 1.35, 10, -0.3, -1), 40000)
  await shot('kittens')
  await go(at(L / 2, D / 2 - 1.2, 14, 0.2, -1, '21:00', 'tue'), 40000)
  await shot('after-closing-asleep')
} else {
  await go(street(4.5, 1.0, 10, -0.6, -1))
  await shot('phone-window-puppies')
  await go(at(L / 2, D / 2 - 1.2, 12, 0.2, -1), 45000)
  await shot('phone-inside')
}
await browser.close()
