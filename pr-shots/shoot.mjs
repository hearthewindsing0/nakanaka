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
// Where things are on the Ebisu map, for picking shot spots.
if (process.env.INFO) {
  const base = 'http://localhost:5173/tiles/ebisu/'
  const man = await (await fetch(base + 'manifest.json')).json()
  const info = { spawn: man.spawn, water: [], pois: [], poles: {}, trees: {} }
  for (const [c, r] of man.tiles) {
    const t = await (await fetch(`${base}${c}_${r}.json?v=${man.builtAt ?? ''}`)).json()
    for (const a of t.areas) {
      if (a.t !== 5) continue
      let x = 0, y = 0
      const n = a.p.length / 2
      for (let i = 0; i < n; i++) (x += a.p[2 * i]), (y += a.p[2 * i + 1])
      info.water.push([Math.round(x / n), Math.round(y / n), n])
    }
    for (const p of t.pois) if (/えびす|恵比寿|目黒川|代官山|蔦屋|ガーデン|中目黒|横丁/.test(p.name)) info.pois.push([p.name, Math.round(p.x), Math.round(p.y)])
    for (const p of t.props) if (p.k === 'pole') { const k = `${Math.floor(p.x / 40) * 40},${Math.floor(p.y / 40) * 40}`; info.poles[k] = (info.poles[k] || 0) + 1 }
    for (let i = 0; i < t.trees.length; i += 3) { const k = `${Math.floor(t.trees[i] / 40) * 40},${Math.floor(t.trees[i + 1] / 40) * 40}`; info.trees[k] = (info.trees[k] || 0) + 1 }
  }
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 15)
  info.poles = top(info.poles)
  info.trees = top(info.trees)
  writeFileSync(`${OUT}/ebisu-info.json`, JSON.stringify(info, null, 1))
}
const spots = (process.env.SPOTS || '').split(';').filter(Boolean).map((s) => s.split('|'))
for (const [name, q] of spots) {
  await page.goto(`http://localhost:5173/?play&weather=clear&month=12${q}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !!window.japango?.focus, null, { timeout: 300000 }).catch((e) => console.log('no focus', e.message))
  await sleep(32000)
  await page.addStyleTag({ content: 'body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important}' }).catch(() => {})
  await sleep(800)
  writeFileSync(`${OUT}/${name}.png`, await page.screenshot())
  console.log('shot', name)
}
await browser.close()
