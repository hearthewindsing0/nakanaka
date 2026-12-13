// One-off: first look at the Ebisu map (pr-shots workflow). Removed before review.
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
page.on('console', (m) => m.type() === 'error' && say('console', m.text().slice(0, 200)))
const spots = [
  ['spawn', ''],
  ['spawn-wide', '&dist=90'],
  ['ebisu-statue', '&at=1328.9,1554.6&dist=22'],
  ['garden-place', '&at=1302.9,2191.3&dist=40'],
  ['daikanyama-tsite', '&at=832.5,758.7&dist=40'],
  ['unit', '&at=854.4,1105.2&dist=25'],
  ['naka-meguro', '&at=368.0,1129.5&dist=40'],
  ['roastery', '&at=346.6,350.7&dist=40'],
  ['good-honest-grub', '&at=1674.6,1005.3&dist=25'],
]
let i = 0
for (const [name, q] of spots) {
  i += 1
  await page.goto(`http://localhost:5173/?area=ebisu&play&time=13:00&weather=clear${q}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.japango?.focus, null, { timeout: 300000 }).catch((e) => say('no focus', e.message))
  await sleep(45000)
  writeFileSync(`${OUT}/${String(i).padStart(2, '0')}-${name}.png`, await page.screenshot())
  const info = await page.evaluate(() => ({ text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 300) })).catch(() => ({}))
  say('shot', name, JSON.stringify(info))
}
await browser.close()
