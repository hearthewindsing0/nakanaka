// One-off: screenshots of the new walk-in places (pr-shots workflow). Removed before review.
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { chromium, devices } from 'playwright'
const SET = process.argv[2] ?? 'desktop'
const PLACES = JSON.parse(readFileSync(new URL('./places.json', import.meta.url)))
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
  const info = await page.evaluate(() => ({ f: window.japango?.focus?.current, people: [...(window.japango?.streetLive?.keys?.() ?? [])].filter((k) => k.startsWith('room:')).length })).catch(() => ({}))
  say('shot', name, JSON.stringify(info))
}
for (const P of PLACES) {
  if (P.only && P.only !== SET) continue
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(P.id)) continue
  const area = P.area === 'roppongi' ? '' : `&area=${P.area}`
  await go(`${area}&at=${P.near.join(',')}&time=${P.time ?? '19:30'}&dist=${P.dist ?? 26}`, 60000)
  const door = await page.evaluate((id) => window.japango?.ug?.interiors?.find((i) => i.id === id)?.place ?? null, P.id)
  say(P.id, 'door', JSON.stringify(door))
  if (!door) {
    await shot(`${P.id}-no-door`)
    continue
  }
  const len = Math.hypot(door.ux, door.uy)
  const ux = door.ux / len
  const uy = door.uy / len
  const inn = (a, b, y = 0) => [door.x + a * ux - b * uy, door.y + a * uy + b * ux, door.z + y].map((v) => v.toFixed(2)).join(',')
  const out = (a, d) => [door.x + a * ux + uy * d, door.y + a * uy - ux * d].map((v) => v.toFixed(1)).join(',')
  const yawFrom = (oa, ob) => Math.round((Math.atan2(oa * ux - ob * uy, oa * uy + ob * ux) * 180) / Math.PI)
  const R = door.room ?? { a0: -5, a1: 5, depth: 10 }
  const num = (v) => (typeof v === 'string' ? Function('a0', 'a1', 'D', `return ${v}`)(R.a0, R.a1, R.depth) : v)
  for (const s of P.shots) {
    if (s.only && s.only !== SET) continue
    const at = s.outside ? out(num(s.a), s.d) : inn(num(s.a), num(s.b), s.y ?? 0)
    await go(`${area}&at=${at}&time=${s.time ?? '19:30'}&day=${s.day ?? 'fri'}&dist=${s.dist ?? 10}&yaw=${yawFrom(s.oa ?? 0, s.ob ?? -1)}${s.q ?? ''}`, s.wait ?? 40000)
    await shot(`${P.id}-${s.name}`)
  }
}
await browser.close()
