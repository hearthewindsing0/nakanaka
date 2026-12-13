// Temporary: before/after shots for the area makeover PR (pr-shots workflow).
// Removed before review. Usage: node shoot.mjs <outdir>
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
const OUT = process.argv[2]
mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'Asia/Tokyo' })
await ctx.addInitScript(() => {
  for (const k of ['japango.talkHint', 'japango.wordHint', 'nakanaka.turnHint', 'nakanaka.readHint']) localStorage.setItem(k, 'done')
})
const page = await ctx.newPage()
page.setDefaultTimeout(300000)
page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 300)))
const spots = (process.env.SPOTS || '').split(';').filter(Boolean).map((s) => s.split('|'))
for (const [name, q] of spots) {
  await page.goto(`http://localhost:5173/?play&weather=clear&month=12${q}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.japango?.focus, null, { timeout: 300000 }).catch((e) => console.log('no focus', e.message))
  await sleep(40000)
  await page.addStyleTag({ content: 'body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important}' }).catch(() => {})
  await sleep(800)
  writeFileSync(`${OUT}/${name}.png`, await page.screenshot())
  console.log('shot', name)
}
await browser.close()
