// One-off: Agave + El Café Latino screenshots (pr-shots workflow), round 2. Removed before review. (v2)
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
const shot = async (name, id) => {
  n += 1
  writeFileSync(`${OUT}/${String(n).padStart(2, '0')}-${name}.png`, await page.screenshot())
  const info = await page.evaluate((id) => ({ f: window.japango?.focus?.current, people: (window.japango?.streetLive?.get?.(`room:${id}`)?.() ?? []).length, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 160) }), id).catch(() => ({}))
  say('shot', name, JSON.stringify(info))
}
const doorOf = (id) =>
  page.evaluate((id) => {
    const it = window.japango?.ug?.interiors?.find((i) => i.id === id)
    return it ? { ...it.place, z: it.z } : null
  }, id)
const frame = (door) => {
  const len = Math.hypot(door.ux, door.uy)
  const ux = door.ux / len
  const uy = door.uy / len
  const map = (a, b) => [door.x + a * ux - b * uy, door.y + a * uy + b * ux]
  return {
    inn: (a, b, y = 0) => [...map(a, b), door.z + y].map((v) => v.toFixed(2)).join(','),
    out: (a, b) => map(a, b).map((v) => v.toFixed(1)).join(','),
    yaw: (oa, ob) => {
      const x = oa * ux - ob * uy
      const y = oa * uy + ob * ux
      return Math.round((Math.atan2(x, y) * 180) / Math.PI)
    },
  }
}

// --- Agave -------------------------------------------------------------
await go(`&at=781,931&time=22:00&day=fri&dist=16`, 60000)
let door = await doorOf('agave')
say('agave door', JSON.stringify(door))
if (door) {
  const f = frame(door)
  if (!phone) {
    await go(`&at=${f.out(1.5, -2.5)}&time=22:00&day=fri&dist=11&yaw=${f.yaw(0.3, -1)}`, 45000)
    await shot('agave-front-night-v2', 'agave')
    await go(`&at=${f.inn(0, 7, -3)}&time=22:00&day=fri&dist=12&yaw=${f.yaw(0, -1)}`, 50000)
    await shot('agave-inside-friday-10pm-v2', 'agave')
    await go(`&at=${f.inn(2.2, 11, -3)}&time=22:00&day=fri&dist=8&yaw=${f.yaw(-1, -0.3)}`, 45000)
    await shot('agave-bar-and-bottles-v2', 'agave')
    await go(`&at=${f.inn(-2, 12, -3)}&time=19:00&day=tue&dist=9&yaw=${f.yaw(1, -0.5)}`, 45000)
    await shot('agave-lounge-early-v2', 'agave')
  } else {
    await go(`&at=${f.inn(0, 8, -3)}&time=22:00&day=fri&dist=12&yaw=${f.yaw(0, -1)}`, 50000)
    await shot('phone-agave-inside-v2', 'agave')
  }
}

// --- El Café Latino ----------------------------------------------------
await go(`&at=1292.5,1169.5&time=20:00&day=wed&dist=16`, 60000)
door = await doorOf('latino')
say('latino door', JSON.stringify(door))
if (door) {
  const f = frame(door)
  const room = door.room ?? { a0: -3.5, a1: 3.5, depth: 9 }
  say('latino room', JSON.stringify(room))
  if (!phone) {
    await go(`&at=${f.out(-1.0, -2.5)}&time=21:30&day=sat&dist=11&yaw=${f.yaw(-0.3, -1)}`, 45000)
    await shot('latino-front-night-v2', 'latino')
    await go(`&at=${f.inn(0.5, 3)}&time=21:30&day=sat&dist=10&yaw=${f.yaw(0, -1)}`, 45000)
    await shot('latino-bar-upstairs-v2', 'latino')
    await go(`&at=${f.inn(1.5, 7, -3.4)}&time=20:00&day=wed&dist=12&yaw=${f.yaw(0, -1)}`, 50000)
    await shot('latino-lesson-wednesday-8pm-v2', 'latino')
    await go(`&at=${f.inn(1.5, 6.5, -3.4)}&time=23:30&day=sat&dist=12&yaw=${f.yaw(0.2, -1)}`, 50000)
    await shot('latino-dance-floor-saturday-1130pm-v2', 'latino')
    await go(`&at=${f.inn(2.5, 8, -3.4)}&time=23:30&day=sat&dist=6&yaw=${f.yaw(-1, -0.4)}`, 45000)
    await shot('latino-couples-close-up-v2', 'latino')
  } else {
    await go(`&at=${f.inn(1.5, 6.5, -3.4)}&time=23:30&day=sat&dist=12&yaw=${f.yaw(0.2, -1)}`, 50000)
    await shot('phone-latino-dance-floor-v2', 'latino')
  }
}
await browser.close()
