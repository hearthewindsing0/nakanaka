// One-off: screenshots of UJS日本語学校 (outside, the lobby and classroom,
// talking to the teacher, a student and the office) for the PR. Run against
// `bun run dev` (dev build, so window.japango exists). Removed before review.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, devices } from 'playwright'

const set = process.argv[2] ?? 'desktop'
const YAWS = (process.env.YAWS ?? '0,90,180,270').split(',').map(Number)
const TALK_YAW = Number(process.env.TALK_YAW ?? YAWS[0])
const BASE = 'http://localhost:5173'
const OUT = `pr-shots/out/${set}`
mkdirSync(OUT, { recursive: true })
const t0 = Date.now()
const say = (...a) => console.log(`[${set} ${Math.round((Date.now() - t0) / 1000)}s]`, ...a)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const phone = set === 'phone'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ ...(phone ? { ...devices['iPhone 13'], deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }), locale: 'en-US', timezoneId: 'Asia/Tokyo' })
await ctx.addInitScript(() => {
  localStorage.setItem('japango.talkHint', 'done')
  localStorage.setItem('japango.wordHint', 'done')
})
const page = await ctx.newPage()
// Classes run Monday to Friday: shoot on a Monday.
await page.clock.install({ time: new Date('2026-12-14T10:29:00+09:00') })
page.setDefaultTimeout(300000)
page.on('pageerror', (e) => say('pageerror', e.message.slice(0, 300)))
page.on('console', (m) => m.type() === 'error' && say('console', m.text().slice(0, 200)))
const cdp = await ctx.newCDPSession(page)
let n = 0
async function shot(name) {
  n += 1
  try {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(`${OUT}/${String(n).padStart(2, '0')}-${name}.png`, Buffer.from(data, 'base64'))
    say('shot', name)
  } catch (e) {
    say('screenshot failed', name, e.message)
  }
  const text = await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 800)).catch(() => '')
  say('text:', text.replace(/\n/g, ' | ').slice(0, 400))
}
const J = (fn, arg) => page.evaluate(fn, arg)
const goUnder = (x, y, z) => J(([x, y, z]) => (window.japango.focus.current = { ...window.japango.focus.current, x, y, z, under: true }), [x, y, z])
const figs = (key) => J((key) => (window.japango.streetLive.get(key)?.() ?? []).map((f) => ({ id: f.id, x: f.x, y: f.y, z: f.z })), key)
async function talkTo(f, name, from) {
  const d = Math.hypot(from.x - f.x, from.y - f.y) || 1
  await goUnder(f.x + ((from.x - f.x) / d) * 1.4, f.y + ((from.y - f.y) / d) * 1.4, f.z)
  await sleep(12000)
  await shot(`${name}-bubble`)
  await page.keyboard.press('Space')
  await sleep(45000)
  await shot(`${name}-chat`)
  await page.keyboard.press('Escape')
  await sleep(20000)
}
const PIN = [1400.5, 1158.1]
async function load(time, yaw, at) {
  await page.clock.setSystemTime(new Date(`2026-12-14T${time}:00+09:00`))
  await page.goto(`${BASE}/?play&at=${at[0].toFixed(1)},${at[1].toFixed(1)}&yaw=${yaw}&weather=clear&dist=${phone ? 20 : 18}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.japango?.focus, null, { timeout: 300000 })
  await sleep(55000)
}
const doorOf = () =>
  J(() => {
    const it = window.japango.ug?.interiors.find((i) => i.id === 'ujs')
    if (!it) return null
    const pl = it.place
    const len = Math.hypot(pl.ux, pl.uy) || 1
    const [ux, uy] = [pl.ux / len, pl.uy / len]
    return { place: pl, z: it.z, out: { x: pl.x + 3.5 * uy, y: pl.y - 3.5 * ux }, in: { x: pl.x - 1.6 * uy, y: pl.y + 1.6 * ux }, mid: { x: pl.x - (pl.room.depth / 2) * uy, y: pl.y + (pl.room.depth / 2) * ux }, blocks: it.blocks.length, signs: it.signs.map((s) => s.t) }
  })

await load('10:30', YAWS[0], PIN)
let door = await doorOf()
say('door', JSON.stringify(door))
if (!door) {
  await shot('no-door')
  await browser.close()
  process.exit(0)
}
writeFileSync(`${OUT}/door.json`, JSON.stringify(door, null, 2))
if (process.env.OUTSIDE_ONLY) {
  for (const yaw of YAWS) {
    for (const time of ['10:29', '18:30']) {
      await load(time, yaw, [door.out.x, door.out.y])
      await shot(`outside-${time.replace(':', '')}-yaw${yaw}`)
    }
  }
  await browser.close()
  process.exit(0)
}
for (const yaw of YAWS) {
  await load('10:29', yaw, [door.out.x, door.out.y])
  await shot(`outside-yaw${yaw}`)
  await goUnder(door.in.x, door.in.y, door.z)
  await sleep(15000)
  await shot(`lobby-yaw${yaw}`)
  await goUnder(door.mid.x, door.mid.y, door.z)
  await sleep(15000)
  await shot(`classroom-yaw${yaw}`)
}
// Talk to people, in class time.
await load('10:29', TALK_YAW, [door.out.x, door.out.y])
await goUnder(door.in.x, door.in.y, door.z)
await sleep(15000)
const list = await figs('room:ujs')
say('people', JSON.stringify(list))
const from = door.in
const teacher = list.find((f) => f.id.endsWith(':teacher'))
const student = list.find((f) => f.id.endsWith(':emily')) ?? list.find((f) => !/:(teacher|office)$/.test(f.id))
const office = list.find((f) => f.id.endsWith(':office'))
if (teacher) await talkTo(teacher, 'teacher', door.mid)
if (student) await talkTo(student, 'student', door.mid)
if (office && !phone) await talkTo(office, 'office', from)
// Evening: the lit front.
if (!phone) {
  await load('18:30', TALK_YAW, [door.out.x, door.out.y])
  await shot('outside-evening')
}
await browser.close()
