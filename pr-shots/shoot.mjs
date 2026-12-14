// One-off: screenshots of the T-Site landmark (pr-shots workflow). Removed before review.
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
const shot = async (name, q, wait = 35000) => {
  await page.goto(`http://localhost:5173/?area=ebisu&play&weather=clear${q}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.japango?.focus, null, { timeout: 300000 }).catch((e) => say('no focus', e.message))
  await sleep(wait)
  if (name) writeFileSync(`${OUT}/${name}.png`, await page.screenshot())
  say('shot', name)
}
// Find Building 2's door from the game itself, then start inside.
await shot('', '&at=800,772&time=15:00', 30000)
const door = await page.evaluate(() => {
  const it = window.japango?.ug?.interiors?.find((i) => i.id === 'tsite')
  return it ? { ...it.place, people: undefined } : null
})
say('door', JSON.stringify(door))
writeFileSync(`${OUT}/door.json`, JSON.stringify(door))
if (door) {
  const len = Math.hypot(door.ux, door.uy)
  const ux = door.ux / len
  const uy = door.uy / len
  const at = (a, b) => [door.x + a * ux - b * uy, door.y + a * uy + b * ux].map((v) => v.toFixed(1)).join(',') + `,${door.z.toFixed(2)}`
  // Camera yaw that looks into the building from the door side.
  const yaw = Math.round(((Math.atan2(-uy, ux) * 180) / Math.PI + 360) % 360)
  const up = (a, b) => [door.x + a * ux - b * uy, door.y + a * uy + b * ux].map((v) => v.toFixed(1)).join(',') + `,${(door.z + 4.4).toFixed(2)}`
  const room = door.room
  for (const [name, q] of [
    ['anjin-day', `&at=${up(0, room.depth / 2)}&time=15:00&dist=14&yaw=${yaw}`],
    ['anjin-bar', `&at=${up(2, room.depth - 4)}&time=15:00&dist=12&yaw=${(yaw + 180) % 360}`],
    ['anjin-night', `&at=${up(0, room.depth / 2)}&time=21:00&dist=14&yaw=${(yaw + 90) % 360}`],
    ['stairs', `&at=${at(room.a0 + 3, 3)}&time=15:00&dist=12&yaw=${(yaw + 270) % 360}`],
  ])
    await shot(name, q)
}
await browser.close()
