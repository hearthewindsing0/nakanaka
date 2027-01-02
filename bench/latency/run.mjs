// Times real conversations: bun bench/latency/run.mjs [--small] [--out file]
// Needs ANTHROPIC_API_KEY and ELEVENLABS_API_KEY (a few hundred ElevenLabs
// credits and a few cents). Starts the Worker (wrangler dev, local D1/R2) and
// vite, opens page.tsx in Chrome, and talks to people out loud.
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright-core')

const here = import.meta.dirname
const root = resolve(here, '../..')
const arg = (n) => process.argv.includes(`--${n}`)
const small = arg('small')
const out = resolve(process.argv[process.argv.indexOf('--out') + 1] || 'latency.json')
const KEY = process.env.ELEVENLABS_API_KEY
const conf = resolve(here, 'wrangler.toml')
const store = resolve(root, '.wrangler/bench')
const LAG = Number(process.argv.find((a) => a.startsWith('--lag='))?.slice(6) ?? 100)
const site = 'https://nakanaka.app'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const CONVERSATIONS = [
  ['すみません、駅はどこですか？', 'この近くに、おいしいラーメン屋はありますか？', 'I want to eat something cheap. 安いところがいいです。', '今日はお仕事ですか？', '週末は何をするのが好きですか？', 'いいですね。私もやってみたいです。'],
  ['こんにちは。ちょっと聞いてもいいですか？', '六本木で一番好きな場所はどこですか？', 'どうしてですか？', 'I see. 夜も人が多いですか？', 'おすすめの飲み物は何ですか？', '日本語がまだ下手ですみません。'],
]
const line = (c, i) => `c${c}-${i}`

// ---- The player's lines, as recordings ----
const said = resolve(here, 'said')
mkdirSync(said, { recursive: true })
const cast = await (await fetch(`${site}/voice/elevenlabs.json`)).json()
if (KEY && !process.env.NO_VOICING)
  for (const [c, lines] of CONVERSATIONS.entries())
    for (const [i, text] of lines.entries()) {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${cast['雀松朱司'].id}?output_format=mp3_44100_64`, {
        method: 'POST', headers: { 'xi-api-key': KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ text, model_id: 'eleven_flash_v2_5', language_code: 'ja' }),
      })
      if (!r.ok) throw new Error(`voicing the player's lines: ${r.status} ${(await r.text()).slice(0, 200)}`)
      writeFileSync(resolve(said, `${line(c, i)}.mp3`), Buffer.from(await r.arrayBuffer()))
    }

// ---- The Worker and the page ----
rmSync(store, { recursive: true, force: true })
const wr = (...a) => execFileSync('bunx', ['wrangler', ...a, '--config', conf, '--local', '--persist-to', store], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, CI: '1' } })
writeFileSync(resolve(said, 'cast.json'), JSON.stringify(cast))
wr('d1', 'migrations', 'apply', 'japango')
wr('r2', 'object', 'put', 'japango-tiles/voice/elevenlabs.json', '--file', resolve(said, 'cast.json'), '--content-type', 'application/json')
// The keys go to wrangler in a file only this run has, never on a command line.
const vars = resolve(here, '.dev.vars')
writeFileSync(vars, `${process.env.FAST_MODEL ? `FAST_MODEL=${process.env.FAST_MODEL}\nOPENROUTER_API_KEY=${process.env.OPENROUTER_API_KEY}\n` : ''}ANTHROPIC_API_KEY=${process.env.ANTHROPIC_API_KEY ?? ''}\nELEVENLABS_API_KEY=${KEY ?? ''}\n${process.env.ANTHROPIC_BASE ? `ANTHROPIC_BASE_URL=${process.env.ANTHROPIC_BASE}\n` : ''}`, { mode: 0o600 })
const kids = [
  spawn('bunx', ['wrangler', 'dev', '--show-interactive-dev-session=false', '--config', conf, '--local', '--persist-to', store, '--port', '8787'], { cwd: root, stdio: ['ignore', 'inherit', 'inherit'], detached: true }),
  spawn('bunx', ['vite', '--port', '5173', '--strictPort'], { cwd: root, env: { ...process.env, JAPANGO_API: 'http://127.0.0.1:8787' }, stdio: ['ignore', 'inherit', 'inherit'], detached: true }),
]
let browser
const result = { at: new Date().toISOString(), where: process.env.GITHUB_ACTIONS ? `GitHub runner ${process.env.RUNNER_REGION ?? ''}` : 'local', runs: [], net: {} }
try {
  for (const u of ['http://127.0.0.1:8787/api/health', 'http://localhost:5173/bench/latency/index.html'])
    for (let i = 0; ; i++) {
      if (await fetch(u).then((r) => r.ok, () => false)) break
      if (i > 120) throw new Error(`${u} never came up`)
      await sleep(500)
    }

  // ---- The live site's own trips: the edge, and one round of D1 reads ----
  const time = async (u) => {
    const t = performance.now()
    const r = await fetch(u, { cache: 'no-store' })
    await r.arrayBuffer()
    return { ms: performance.now() - t, colo: r.headers.get('cf-ray')?.split('-')[1] }
  }
  const health = [], d1 = []
  await time(`${site}/api/health`)
  for (let i = 0; i < (small ? 5 : 25); i++) {
    health.push(await time(`${site}/api/health`))
    d1.push(await time(`${site}/api/ai/reply?player=00000000-0000-4000-8000-000000000001`))
  }
  result.net = { colo: health[0].colo, health: health.map((x) => x.ms), d1: d1.map((x) => x.ms) }

  const file = await (await fetch(`${site}/life/roppongi/people.json`)).json()
  const people = file.people ?? file
  const who = ['c001-chihiro', 'c002-nakajima', 'c003-koji', 'c002-ohashi'].map((id) => people.find((p) => p.id === id))
  browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'], ...(process.env.CHROME ? { executablePath: process.env.CHROME } : process.env.CI ? { channel: 'chrome' } : {}) })

  /** One conversation. mode: live (realtime Scribe) | tape (recording sent
   *  with the reply) | typed. */
  const talk = async (mode, person, c, first, trying = '') => {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => console.log('page error', e.message))
    page.on('console', (m) => m.type() === 'error' && console.log('console', m.text().slice(0, 300)))
    await page.goto(`http://localhost:5173/bench/latency/index.html?voicelog&devtools=0${mode === 'tape' ? '&nolive' : ''}${trying ? `&try=${trying}` : ''}&lag=${LAG}`)
    await page.waitForFunction(() => window.bench, null, { timeout: 60_000 })
    // A tap, so sound is unlocked as in the game; then the page's first
    // queries (allowance, hearing) get a moment to come in.
    await page.mouse.click(5, 5)
    await sleep(2500)
    // Which turns have a filler follows from the chat's random first turn.
    await page.evaluate((n) => { const r = Math.random; Math.random = () => (n + 0.1) / 3; setTimeout(() => (Math.random = r), 0) }, first)
    const turns = [{ kind: 'greeting', ...(await page.evaluate((p) => window.bench.open(p), person)) }]
    const lines = CONVERSATIONS[c].slice(0, small ? 3 : mode === 'typed' ? 4 : 6)
    for (const [i, text] of lines.entries()) {
      let r
      if (mode === 'typed') {
        const show = page.getByLabel('Type instead')
        if (await show.count()) await show.click()
        await page.locator('input[lang=ja]').fill(text)
        r = await page.evaluate(() => window.bench.typed())
      } else r = await page.evaluate((u) => window.bench.speak(u), `/bench/latency/said/${line(c, i)}.mp3`)
      turns.push({ kind: mode, text, ...r })
      console.log(mode, person.id, i, JSON.stringify(r.out))
      if (!r.out.ok || r.out.step === 'bye') break
      await sleep(700)
    }
    if (small) await page.screenshot({ path: resolve(said, `${mode}.png`) })
    await ctx.close()
    result.runs.push({ mode, trying, lag: LAG, person: person.id, register: person.approach.register, turns })
  }
  // --early: the game as it is against asking ahead, side by side.
  const plan = arg('early') ? [[0, 0, 0], [1, 1, 1], [2, 0, 2], [3, 1, 0], [0, 1, 1], [1, 0, 2]].flatMap(([p, c, f], i) => { return [['live', p, c, f, 'sentence']] }).slice(0, small ? 2 : 99) : small ? [['live', 0, 0, 0], ['tape', 1, 1, 1], ['typed', 2, 0, 0]] : [
    ['live', 0, 0, 0], ['live', 1, 1, 1], ['live', 2, 0, 2], ['live', 3, 1, 0], ['live', 0, 1, 1],
    ['tape', 1, 0, 0], ['tape', 2, 1, 1], ['typed', 3, 0, 0], ['typed', 0, 1, 1],
  ]
  // --part=i/n: every nth conversation, so several machines can share them.
  const [part, of] = (process.argv.find((a) => a.startsWith('--part='))?.slice(7) ?? '0/1').split('/').map(Number)
  for (const [mode, p, c, first, trying] of plan.filter((_, i) => (i) % of === part)) await talk(mode, who[p], c, first, trying).catch((e) => console.log('conversation failed', mode, e.message))
} finally {
  rmSync(vars, { force: true })
  writeFileSync(out, JSON.stringify(result))
  await browser?.close()
  for (const k of kids) try { process.kill(-k.pid) } catch { /* gone */ }
}
console.log('wrote', out)
process.exit(0)
