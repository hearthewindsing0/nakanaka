// One-off: screenshots of riding the Hibiya Line (pr-shots workflow), run
// against `bun run dev` (dev build, so window.japango exists). Removed
// before review.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, devices } from 'playwright'

const set = process.argv[2] ?? 'desktop'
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
  localStorage.setItem('nakanaka.turnHint', 'done')
  localStorage.setItem('nakanaka.readHint', 'done')
})
// A stand-in overheard scene on the train (the real ones come from the
// Conversations run after merge), so the subtitles show.
await ctx.route('**/talk/roppongi.json', async (route) => {
  const res = await route.fetch()
  const j = await res.json()
  j.spots.push({ id: 'hibiya', name: '日比谷線の車内', nameEn: 'On the Hibiya Line', x: 0, y: 0, ride: true })
  j.conversations.push({
    id: 'sample-hibiya', spot: 'hibiya', when: ['morning', 'lunch', 'afternoon', 'evening', 'night'], weather: 'any', title: 'Which stop for Ginza', summary: 'Two friends work out where to get off.', note: 'Sample text for the screenshot: the real scenes are written by the Conversations run.',
    speakers: [{ name: 'ミカ', about: '', voice: '春日部つむぎ' }, { name: 'ユイ', about: '', voice: '冥鳴ひまり' }],
    lines: [
      { s: 0, ja: 'ねえ、銀座って次の次？', en: 'Hey, is Ginza the one after next?' },
      { s: 1, ja: 'ううん、まだ五つ先だよ。', en: 'No, it’s five more stops.' },
      { s: 0, ja: 'え、遠っ。座れてよかった。', en: 'Huh, that far. Glad we got seats.' },
      { s: 1, ja: 'しーっ、声大きいって。', en: 'Shh, you’re too loud.' },
    ],
  })
  await route.fulfill({ response: res, json: j })
})
const page = await ctx.newPage()
await page.clock.install({ time: new Date('2026-12-14T13:05:00+09:00') })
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
    say('shot', name, JSON.stringify((await state().catch(() => null))?.dbg ?? null).slice(0, 700))
  } catch (e) {
    say('screenshot failed', name, e.message)
  }
  const text = await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 600)).catch(() => '')
  say('text:', text.replace(/\n/g, ' | ').slice(0, 400))
}
const J = (fn, arg) => page.evaluate(fn, arg)
const state = () =>
  J(() => {
    const r = window.japango.ride?.live
    const n = r?.now
    return { on: r?.on, away: r?.away, seat: r?.seat, cars: window.japango.ug?.cars.map((c) => c.key + ' open ' + c.open), seg: n && { kind: n.seg.kind, at: n.at, next: n.next, t: Math.round(n.t), togo: Math.round(n.togo), left: Math.round((n.seg.t1 - Date.now()) / 1000) }, dbg: r?.dbg }
  })

async function load(time, at) {
  await page.clock.setSystemTime(new Date(`2026-12-14T${time}:00+09:00`))
  await page.goto(`${BASE}/?play&at=${at}&weather=clear&dist=${phone ? 20 : 18}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.japango?.focus && !!window.japango?.ug, null, { timeout: 300000 })
  await sleep(50000)
}
/** The Hibiya platforms: each track's middle, direction and the side its
 *  platform is on. */
const tracks = () =>
  J(() => {
    const s = window.japango.ug.stations.find((x) => x.line.ref[0] === 'H')
    return s.tracks.map((t, i) => {
      const f = s.floors[s.platforms[i].i]
      let cx = 0
      let cy = 0
      for (let k = 0; k < f.p.length; k += 2) (cx += f.p[k]), (cy += f.p[k + 1])
      cx /= f.p.length / 2
      cy /= f.p.length / 2
      const mx = (t.ax + t.bx) / 2
      const my = (t.ay + t.by) / 2
      const side = Math.sign(-t.dy * (cx - mx) + t.dx * (cy - my)) || 1
      return { i, mx, my, z: t.z, dx: t.dx, dy: t.dy, half: t.half, side, next: s.platforms[i].next, id: s.id }
    })
  })
const go = (x, y, z) => J(([x, y, z]) => (window.japango.focus.current = { ...window.japango.focus.current, x, y, z, under: true }), [x, y, z])
// Camera looking along map direction (lx, ly).
const look = (lx, ly) => J(([lx, ly]) => (window.japango.view.yaw = window.japango.view.target = Math.atan2(-lx, -ly)), [lx, ly])
const pt = (t, along, across) => [t.mx + t.dx * along - t.dy * across, t.my + t.dy * along + t.dx * across]

async function waitTrain(tk) {
  // Until a train stands at this track with its doors open.
  for (let k = 0; k < 150; k++) {
    const ok = await J((key) => window.japango.ug.cars.some((c) => c.key.startsWith(key) && c.open && Number(c.key.split(':')[2]) - Date.now() > 16000), `${tk.id}:${tk.i}:`)
    if (ok) return true
    await page.clock.fastForward(5000)
    await sleep(800)
  }
  return false
}

const AT = process.env.AT ?? '975,943,9.78'
await load('13:05', AT)
const tks = await tracks()
say('tracks', JSON.stringify(tks))
const tk = tks.find((t) => t.next === '神谷町') ?? tks[0]
// On the platform, by a door.
let [x, y] = pt(tk, 6, tk.side * 2.6)
await go(x, y, tk.z)
await sleep(8000)
say('train?', await waitTrain(tk), JSON.stringify(await state()))
const door = await J((key) => {
  const c = window.japango.ug.cars.find((c) => c.key.startsWith(key))
  return c ? c.doors.reduce((b, d) => (Math.abs(d - 6) < Math.abs(b - 6) ? d : b), c.doors[0]) : 6
}, `${tk.id}:${tk.i}:`)
// Quick look from the platform, then straight in (the doors stay open ~25 s).
;[x, y] = pt(tk, door + 3, tk.side * 2.2)
await go(x, y, tk.z)
await look(-tk.dx, -tk.dy)
await sleep(2500)
await shot('platform-train-in')
;[x, y] = pt(tk, door, 0)
await go(x, y, tk.z)
for (let k = 0; k < 8; k++) {
  await sleep(1000)
  const st = await state()
  say('boarding', k, JSON.stringify(st))
  if (st.on) break
}
say('boarded', JSON.stringify(await state()))
await look(tk.dx, tk.dy)
await sleep(6000)
await shot('inside-at-roppongi')
await look(-tk.dx, -tk.dy)
await sleep(5000)
await shot('inside-looking-back')
// Off we go.
let st = await state()
if (st.seg?.kind === 'dwell') await page.clock.fastForward(Math.max(0, (st.seg.left - 6) * 1000))
await sleep(9000)
say('leaving', JSON.stringify(await state()))
await look(tk.dx, tk.dy)
await shot('doors-closing')
await sleep(8000)
await shot('pulling-out')
await page.clock.fastForward(25000)
await sleep(6000)
say('tunnel', JSON.stringify(await state()))
await shot('tunnel-standing')
if (process.env.QUICK) {
  await look(-tk.dx, -tk.dy)
  await sleep(4000)
  say('tunnel back', JSON.stringify(await state()))
  await shot('tunnel-looking-back')
  await browser.close()
  process.exit(0)
}
// Sit down (J), look across the car.
await J(() => window.japango.ride && 0)
;[x, y] = pt(tk, door + 1.2, 0.3)
await go(x, y, tk.z)
await sleep(1500)
await page.keyboard.press('KeyJ')
await sleep(5000)
say('sat', JSON.stringify(await state()))
await shot('seated-view')
// The overheard pair, and a moment: an older woman stands in front of you.
await sleep(9000)
await shot('overheard')
await J(() => window.japango.rideMoment?.('elder'))
await sleep(6000)
await shot('moment-elder-scene')
await sleep(5000)
await shot('moment-elder-choose')
await page.keyboard.press('Digit1')
await sleep(9000)
await shot('moment-elder-thanks')
await sleep(6000)
await shot('moment-elder-note')
// Coming into Kamiyacho.
st = await state()
if (st.seg?.kind === 'run') await page.clock.fastForward(Math.max(0, (st.seg.left - 14) * 1000))
await sleep(6000)
await look(-tk.side * -tk.dy, -tk.side * tk.dx)
await sleep(5000)
say('arriving', JSON.stringify(await state()))
await shot('arriving-kamiyacho')
await sleep(12000)
await shot('kamiyacho-doors-open')
await look(tk.dx, tk.dy)
await sleep(3000)
await shot('kamiyacho-screen')
// Someone asks if this train goes to Ginza.
await J(() => window.japango.rideMoment?.('which-way'))
await sleep(9000)
await shot('moment-which-way')
await page.keyboard.press('Digit1')
await sleep(9000)
await shot('moment-which-way-note')
// Ride back to Roppongi.
st = await state()
if (st.seg?.kind !== 'dwell') {
  await page.clock.fastForward(Math.max(0, (st.seg.left + 4) * 1000))
  await sleep(3000)
}
await J(() => window.japango.ride.back())
await sleep(5000)
await page.clock.runFor(3000)
await sleep(8000)
say('back', JSON.stringify(await state()))
await shot('changed-trains')
st = await state()
if (st.seg?.kind === 'dwell') await page.clock.fastForward(Math.max(0, (st.seg.left + 2) * 1000))
await sleep(4000)
st = await state()
if (st.seg?.kind === 'run') await page.clock.fastForward(Math.max(0, (st.seg.left - 25) * 1000))
await sleep(10000)
say('home', JSON.stringify(await state()))
await shot('pulling-into-roppongi')
await sleep(20000)
await shot('back-at-roppongi')

// Rush hour.
await load('08:12', AT)
const tks2 = await tracks()
const tk2 = tks2.find((t) => t.next === '神谷町') ?? tks2[0]
;[x, y] = pt(tk2, 6, tk2.side * 2.6)
await go(x, y, tk2.z)
await sleep(5000)
say('rush train?', await waitTrain(tk2))
const door2 = await J((key) => {
  const c = window.japango.ug.cars.find((c) => c.key.startsWith(key))
  return c ? c.doors.reduce((b, d) => (Math.abs(d - 6) < Math.abs(b - 6) ? d : b), c.doors[0]) : 6
}, `${tk2.id}:${tk2.i}:`)
;[x, y] = pt(tk2, door2, 0)
await go(x, y, tk2.z)
for (let k = 0; k < 8; k++) {
  await sleep(1000)
  if ((await state()).on) break
}
say('rush boarded', JSON.stringify(await state()))
await look(tk2.dx, tk2.dy)
await sleep(8000)
await shot('rush-hour')
st = await state()
if (st.seg?.kind === 'dwell') await page.clock.fastForward(Math.max(0, (st.seg.left + 30) * 1000))
await sleep(8000)
await shot('rush-hour-tunnel')
await browser.close()
