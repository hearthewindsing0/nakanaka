// One-off: Frijoles walk-in screenshots (pr-shots workflow). Removed before review.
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
const man = await (await fetch('http://localhost:5173/tiles/roppongi/manifest.json')).json()
const pl = man.places.find((p) => p.id === 'frijoles')
say('place', JSON.stringify(pl))
const go = async (q, wait = 45000) => {
  await page.goto(`http://localhost:5173/?play&weather=clear${q}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.japango?.focus, null, { timeout: 300000 }).catch((e) => say('no focus', e.message))
  await sleep(wait)
}
let n = 0
const shot = async (name) => {
  n += 1
  writeFileSync(`${OUT}/${String(n).padStart(2, '0')}-${name}.png`, await page.screenshot())
  const info = await page.evaluate(() => ({ f: window.japango?.focus?.current, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200) })).catch(() => ({}))
  say('shot', name, JSON.stringify(info))
}
await go(`&at=${pl.x},${pl.y}&time=12:30&dist=30`)
const door = await page.evaluate(() => window.japango?.ug?.interiors?.find((i) => i.id === 'frijoles')?.place ?? null)
say('door', JSON.stringify(door))
if (!door) {
  await shot('no-door')
  await browser.close()
  process.exit(0)
}
const len = Math.hypot(door.ux, door.uy)
const ux = door.ux / len
const uy = door.uy / len
// Into the building is (-uy, ux); out is (uy, -ux).
const out = (d) => [door.x + uy * d, door.y - ux * d].map((v) => v.toFixed(1)).join(',')
const inn = (a, b) => [door.x + a * ux - b * uy, door.y + a * uy + b * ux].map((v) => v.toFixed(1)).join(',')
// Camera yaw that looks into the building from outside: try each quarter
// once from outside and keep going (cheap enough).
if (SET === 'desktop') {
  await go(`&at=${inn(0, 3)},${door.z}&time=12:30&dist=11&yaw=180`, 40000)
  await shot('inside-lunch')
  await go(`&at=${inn(-2, 2)},${door.z}&time=12:30&dist=6&yaw=160`, 40000)
  await shot('inside-line-close')
  await go(`&at=${inn(0, 3)},${door.z}&time=15:30&dist=11&yaw=200`, 40000)
  await shot('inside-afternoon')
  await go(`&at=${inn(0, 3)},${door.z}&time=22:30&dist=11&yaw=180`, 40000)
  await shot('inside-closed')
  await go(`&at=${out(3)}&time=12:30&dist=12&yaw=180`, 40000)
  await shot('front-day')
  await go(`&at=${out(3)}&time=18:45&dist=12&yaw=200`, 40000)
  await shot('front-evening')
} else {
  await go(`&at=${out(3)}&time=12:30&dist=10&yaw=180`, 45000)
  await shot('front')
  await go(`&at=${inn(0, 3)},${door.z}&time=12:30&dist=9&yaw=180`, 45000)
  await shot('inside')
}
await browser.close()
