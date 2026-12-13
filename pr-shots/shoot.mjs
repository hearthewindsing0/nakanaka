// One-off: ColoR. walk-in screenshots (pr-shots workflow). Removed before review.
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
if (SET === 'desktop') {
  await go(`&at=${out(4, 9)}&time=23:30&day=sat&dist=34&yaw=227`, 40000)
  await shot('front-night')
  await go(`&at=${out(6, 9)}&time=14:00&day=sat&dist=34&yaw=227`, 40000)
  await shot('front-day')
  await go(`&at=${out(14, 2)}&time=20:30&day=fri&dist=12&yaw=210`, 40000)
  await shot('terrace-evening')
  await go(`&at=${inn(0, 2.4)}&time=23:30&day=sat&dist=9&yaw=227`, 40000)
  await shot('lobby-doorman-reception')
  await go(`&at=${inn(13, 3.6)}&time=14:30&day=sat&dist=12&yaw=227`, 40000)
  await shot('cafe-afternoon')
  await go(`&at=${inn(5, 10)}&time=02:30&day=sun&dist=20&yaw=227`, 40000)
  await shot('club-peak-saturday')
  await go(`&at=${inn(-5, 8)}&time=02:30&day=sun&dist=12&yaw=227`, 40000)
  await shot('club-bar-and-floor')
  await go(`&at=${inn(17, 12)}&time=02:30&day=sun&dist=12&yaw=227`, 40000)
  await shot('club-vip-booths')
  await go(`&at=${inn(5, 11)}&time=22:40&day=wed&dist=15&yaw=227`, 40000)
  await shot('club-early-weeknight')
} else {
  await go(`&at=${out(2, 6)}&time=23:30&day=sat&dist=20&yaw=227`, 45000)
  await shot('front-night')
  await go(`&at=${inn(5, 11)}&time=02:30&day=sun&dist=12&yaw=227`, 45000)
  await shot('club-peak')
  await go(`&at=${inn(13, 3.6)}&time=14:30&day=sat&dist=10&yaw=227`, 45000)
  await shot('cafe')
}
await browser.close()
