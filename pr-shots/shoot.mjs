// One-off: screenshots of the UJS classes (the lobby and its guide, the
// classrooms upstairs, sitting in on a lesson, asking reception) for the PR. Run against
// `bun run dev` (dev build, so window.japango exists). Removed before review.
// Run 2: ceiling over your seat, teacher beside the board, guide facing the room.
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
const AT = [1400.0, 1167.2]
async function load(time, yaw, at = AT) {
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
    // local (a, b) to map
    return { place: pl, z: it.z, ux, uy }
  })
const at = (d, a, b) => ({ x: d.place.x + a * d.ux - b * d.uy, y: d.place.y + a * d.uy + b * d.ux })
const FH = 2.8

await load('10:29', 270)
const door = await doorOf()
say('door', JSON.stringify(door))
if (!door) {
  await shot('no-door')
  await browser.close()
  process.exit(0)
}
// The lobby: reception and the classroom guide.
let p = at(door, 0, 1.2)
await goUnder(p.x, p.y, door.z)
await sleep(15000)
await shot('lobby')
// Ask reception where the beginner class is.
const people = await figs('room:ujs')
say('people', JSON.stringify(people.map((f) => f.id)))
const office = people.find((f) => f.id.endsWith(':office'))
if (office) await talkTo(office, 'reception', at(door, -1.2, 3))
// By the guide board, to read it.
p = at(door, -2.6, 3.25)
await goUnder(p.x, p.y, door.z)
await sleep(12000)
await page.keyboard.press('Enter')
await sleep(4000)
await shot('guide')
// Halfway up the stairs, and each classroom.
p = at(door, 3.16, 3.3)
await goUnder(p.x, p.y, door.z + 1.4)
await sleep(12000)
await shot('stairs')
for (const k of phone ? [1] : [1, 4]) {
  p = at(door, -1.2, 1.2)
  await goUnder(p.x, p.y, door.z + k * FH)
  await sleep(15000)
  await shot(`classroom-${k + 1}F`)
}
// Sit in on the beginner class: the empty seat, then the lesson.
p = at(door, -1.885, 2.95)
await goUnder(p.x, p.y, door.z + FH)
await sleep(12000)
await shot('by-the-seat')
await page.keyboard.press('KeyJ')
for (let i = 0; i < (phone ? 4 : 10); i++) {
  await sleep(14000)
  await shot(`lesson-${i}`)
  const text = await page.evaluate(() => document.body.innerText).catch(() => '')
  // Answer the teacher (the first choice); no questions at question time.
  await page.keyboard.press(text.includes('Raise your hand') ? 'Digit2' : 'Digit1')
}
await browser.close()
