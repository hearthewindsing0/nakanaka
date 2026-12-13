// One-off: Frijoles, door on the plaza side, counter beside the door (pr-shots workflow). Removed before review.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
const OUT = 'pr-shots/out/desktop'
mkdirSync(OUT, { recursive: true })
const t0 = Date.now()
const say = (...a) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s]`, ...a)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'Asia/Tokyo' })
await ctx.addInitScript(() => {
  for (const k of ['japango.talkHint', 'japango.wordHint', 'nakanaka.turnHint', 'nakanaka.readHint']) localStorage.setItem(k, 'done')
})
const page = await ctx.newPage()
page.setDefaultTimeout(300000)
page.on('pageerror', (e) => say('pageerror', e.message.slice(0, 300)))
const go = async (q, wait = 45000) => {
  await page.goto(`http://localhost:5173/?play&weather=clear${q}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.japango?.focus, null, { timeout: 300000 }).catch(() => {})
  await sleep(wait)
}
const shot = (name) => page.screenshot().then((b) => writeFileSync(`${OUT}/${name}.png`, b))
await go(`&at=937.2,1040.4&time=12:30&dist=40&yaw=0`)
const door = await page.evaluate(() => window.japango?.ug?.interiors?.find((i) => i.id === 'frijoles')?.place ?? null)
say('door', JSON.stringify(door))
await shot('01-wide')
if (door) {
  const len = Math.hypot(door.ux, door.uy)
  const ux = door.ux / len
  const uy = door.uy / len
  const out = (d) => [door.x + uy * d, door.y - ux * d].map((v) => v.toFixed(1)).join(',')
  const inn = (a, b) => [door.x + a * ux - b * uy, door.y + a * uy + b * ux].map((v) => v.toFixed(1)).join(',')
  say('inside start', inn(0, 3))
  await go(`&at=${out(4)}&time=12:30&dist=14&yaw=0`)
  await shot('02-front')
  await go(`&at=${out(4)}&time=12:30&dist=30&yaw=0`)
  await shot('03-front-plaza')
  await go(`&at=${inn(0, 3)},${door.z}&time=12:30&dist=11&yaw=0`)
  await shot('04-inside')
}
await browser.close()
