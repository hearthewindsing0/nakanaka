// One-off: Frijoles door + curved counter screenshots (pr-shots workflow). Removed before review.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, devices } from 'playwright'
const SET = process.argv[2] ?? 'desktop'
const OUT = `pr-shots/out/${SET}`
mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const view = SET === 'phone' ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
const ctx = await browser.newContext({ ...view, locale: 'en-US', timezoneId: 'Asia/Tokyo' })
await ctx.addInitScript(() => {
  for (const k of ['japango.talkHint', 'japango.wordHint', 'nakanaka.turnHint', 'nakanaka.readHint']) localStorage.setItem(k, 'done')
})
const page = await ctx.newPage()
page.setDefaultTimeout(300000)
const z = 14.905870438741816
const go = async (q) => {
  await page.goto(`http://localhost:5173/?play&weather=clear${q}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.japango?.focus, null, { timeout: 300000 }).catch(() => {})
  await sleep(45000)
}
await go(`&at=936.1,1046.9,${z}&time=12:30&dist=11&yaw=180`)
writeFileSync(`${OUT}/01-inside-door.png`, await page.screenshot())
await go(`&at=937.5,1046.5,${z}&time=12:30&dist=9&yaw=230`)
writeFileSync(`${OUT}/02-inside-curve.png`, await page.screenshot())
await browser.close()
