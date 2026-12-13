// One-off: ColoR. livelier club screenshots (pr-shots workflow). Removed before review.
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
// The door, from restored.ts's numbers (door 12 m along the edge, 3.5 m in).
await go(`&at=878.8,1329.9&time=23:30&day=sat&dist=24&yaw=227`, 60000)
const door = await page.evaluate(() => window.japango?.ug?.interiors?.find((i) => i.id === 'color')?.place ?? null)
say('door', JSON.stringify(door))
if (!door) {
  await shot('no-door')
  await browser.close()
  process.exit(0)
}
const len = Math.hypot(door.ux, door.uy)
const ux = door.ux / len
const uy = door.uy / len
const out = (a, d) => [door.x + a * ux + uy * d, door.y + a * uy - ux * d].map((v) => v.toFixed(1)).join(',')
const inn = (a, b) => [door.x + a * ux - b * uy, door.y + a * uy + b * ux, door.z].map((v) => v.toFixed(2)).join(',')
const yawFrom = (oa, ob) => {
  // A camera offset of oa along the front and ob into the building.
  const x = oa * ux - ob * uy
  const y = oa * uy + ob * ux
  return Math.round((Math.atan2(x, y) * 180) / Math.PI)
}
const at = (a, b, dist, oa, ob, time = '02:30', day = 'sun') => `&at=${inn(a, b)}&time=${time}&day=${day}&dist=${dist}&yaw=${yawFrom(oa, ob)}`
if (SET === 'desktop') {
  await go(at(4, 11, 20, 0.2, -1), 50000)
  await shot('club-peak-wide')
  await go(at(4.5, 14.2, 10, 0.15, -1), 40000)
  await shot('dj-and-dancers')
  await go(at(-7.5, 7, 10, 1, -0.4), 40000)
  await shot('long-bar')
  await go(at(-8.6, 15.0, 10, 0.3, -1), 40000)
  await shot('restrooms')
  await go(at(8, 12, 12, -0.6, -1), 40000)
  await shot('floor-close')
  await go(at(4, 11, 20, 0.2, -1, '23:00', 'tue'), 40000)
  await shot('club-early-weekday')
} else {
  await go(at(4.5, 13.5, 10, 0.15, -1), 45000)
  await shot('phone-dj-floor')
  await go(at(-8.6, 15.0, 10, 0.3, -1), 40000)
  await shot('phone-restrooms')
}
await browser.close()

