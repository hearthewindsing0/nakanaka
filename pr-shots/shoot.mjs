// One-off: run 2: the front by day (Saturday afternoon, open from 15:00)
// and the smaller tap towers. Removed before review.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const set = process.argv[2] ?? 'desktop'
const BASE = 'http://localhost:5173'
const OUT = `pr-shots/out/${set}`
mkdirSync(OUT, { recursive: true })
const t0 = Date.now()
const say = (...a) => console.log(`[${set} ${Math.round((Date.now() - t0) / 1000)}s]`, ...a)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'Asia/Tokyo' })
await ctx.addInitScript(() => {
  localStorage.setItem('japango.talkHint', 'done')
  localStorage.setItem('japango.wordHint', 'done')
})
const page = await ctx.newPage()
await page.clock.install({ time: new Date('2026-12-12T15:30:00+09:00') })
page.setDefaultTimeout(300000)
page.on('pageerror', (e) => say('pageerror', e.message.slice(0, 300)))
const cdp = await ctx.newCDPSession(page)
async function shot(name) {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(`${OUT}/run2-${name}.png`, Buffer.from(data, 'base64'))
  say('shot', name)
}
const J = (fn, arg) => page.evaluate(fn, arg)
// From run 1: the door and its axes.
const door = { place: { x: 1114.099, y: 1107.595 }, z: 13.70, ux: 0.7492, uy: 0.6623 }
const at = (a, b) => ({ x: door.place.x + a * door.ux - b * door.uy, y: door.place.y + a * door.uy + b * door.ux })
for (const [yaw, dist, a, b] of [
  [90, 12, 3, -4],
  [90, 9, 0.5, -3],
  [135, 10, 3, -4],
]) {
  const o = at(a, b)
  await page.goto(`${BASE}/?play&at=${o.x.toFixed(1)},${o.y.toFixed(1)}&yaw=${yaw}&weather=clear&dist=${dist}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.japango?.focus, null, { timeout: 300000 })
  await sleep(55000)
  await shot(`front-day-yaw${yaw}-d${dist}`)
}
const p = at(3.2, 3.5)
await J(([x, y, z]) => (window.japango.focus.current = { ...window.japango.focus.current, x, y, z, under: true }), [p.x, p.y, door.z])
await sleep(14000)
await shot('inside-taps-day')
await browser.close()
