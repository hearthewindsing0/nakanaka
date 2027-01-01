// The weekly conversation review (Chat review workflow): reads the chats
// players had this week from D1 (chat_logs, kept by worker/chat-log.ts),
// has Claude Haiku score each one (the player's level, where they got
// stuck, whether the character stayed in role and sounded native), then
// has Claude Opus write a short report with the numbers, examples and the
// fixes worth making first.
//
//   bun scripts/chat-review.mjs [--days 7] [--limit 400] [--env staging] [--from file.json]
//
// --from reads chats from a JSON file (an array of chat_logs rows, or of
// the browser's records) instead of D1, for trying it locally. Writes
// chat-review/report.md and chat-review/scores.json, and the report goes in
// the job summary.
import { execFile } from 'node:child_process'
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { parseArgs, promisify } from 'node:util'
import { ask, client, costLine } from './realism.mjs'

const run = promisify(execFile)
const { values: opt } = parseArgs({
  options: {
    days: { type: 'string', default: '7' },
    limit: { type: 'string', default: '400' },
    env: { type: 'string', default: '' },
    from: { type: 'string', default: '' },
  },
})
const DAYS = Math.max(1, Math.min(90, Number(opt.days) || 7))
const LIMIT = Math.max(1, Number(opt.limit) || 400)
const SCORER = 'claude-haiku-5-5'
/** Dollars per million tokens for the scorer (input, output). */
const HAIKU = { in: 0.1, out: 0.5 }
const AT_ONCE = 6
const OUT = 'chat-review'

// ---- The chats ----

async function d1(sql) {
  const db = opt.env === 'staging' ? ['DB', '--env', 'staging'] : ['japango', '--env', '']
  const { stdout } = await run('bunx', ['wrangler', 'd1', 'execute', ...db, '--remote', '--json', '--command', sql], { maxBuffer: 256 * 1024 * 1024 })
  // wrangler can print a notice before the JSON.
  const json = JSON.parse(stdout.slice(stdout.indexOf('[')))
  return json.flatMap((r) => r.results ?? [])
}

async function chats() {
  if (opt.from) {
    const rows = JSON.parse(await readFile(opt.from, 'utf8'))
    return rows.map((r) => (typeof r.data === 'string' ? JSON.parse(r.data) : r))
  }
  const [{ n }] = await d1(`SELECT count(*) AS n FROM chat_logs WHERE at >= datetime('now', '-${DAYS} days')`)
  console.log(`${n} chats in the last ${DAYS} days`)
  const rows = []
  // Newest first, a page at a time (wrangler's output gets big).
  for (let off = 0; off < Math.min(n, LIMIT); off += 100) {
    rows.push(...(await d1(`SELECT data FROM chat_logs WHERE at >= datetime('now', '-${DAYS} days') ORDER BY at DESC LIMIT 100 OFFSET ${off}`)))
  }
  return { total: n, list: rows.slice(0, LIMIT).map((r) => JSON.parse(r.data)) }
}

/** The chat as the scorer reads it. */
function transcript(c) {
  const p = c.person ?? {}
  const head = [
    `Character: ${p.name ?? '?'} (${p.nameEn ?? ''}), ${p.age ?? '?'}, ${p.gender ?? ''}, ${p.occupation ?? ''}, mood ${p.mood ?? ''}`,
    `Where: ${[c.where, c.venue, c.area].filter(Boolean).join(' / ')}${c.time ? `, ${c.time}` : ''}`,
    `Answers from: ${c.via ?? 'scripted'}; player settings: reading ${c.prefs?.reading}, English mode ${c.prefs?.english ? 'on' : 'off'}, slow mode ${c.prefs?.slow ? 'on' : 'off'}; ${c.device}`,
  ]
  const lines = (c.turns ?? []).map((t, i) => {
    const who = t.who === 'player' ? 'PLAYER' : 'CHARACTER'
    const extra = [
      t.how && `said by ${t.how}`,
      t.heardEn && `taken as "${t.heardEn}"`,
      t.register && `came across ${t.register}`,
      t.tip && `tip: ${t.tip}`,
      t.en && `means "${t.en}"`,
      t.waitMs != null && `after ${(t.waitMs / 1000).toFixed(1)} s`,
    ].filter(Boolean)
    return `${i}. [${(t.at / 1000).toFixed(0)}s] ${who}: ${t.ja}${extra.length ? `  (${extra.join('; ')})` : ''}`
  })
  const events = (c.events ?? []).map((e) => `[${(e.at / 1000).toFixed(0)}s] ${e.kind}${e.detail ? ` ${e.detail}` : ''}`)
  const failed = (c.failed ?? []).map((f) => `[${(f.at / 1000).toFixed(0)}s] no answer to "${f.ja}": ${f.error}`)
  return [...head, '', ...lines, ...(events.length ? ['', 'Events (huh 1 = asked to repeat slowly, huh 2 = asked for English):', ...events] : []), ...(failed.length ? ['', 'Failed replies:', ...failed] : []), '', `Ended by: ${c.endedBy ?? '?'}`].join('\n')
}

// ---- Scoring each chat ----

const SCORE = { type: 'integer', enum: [1, 2, 3, 4, 5] }
const CHAT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['level', 'playerUnderstood', 'characterUnderstood', 'stuck', 'slips', 'inRole', 'native', 'problems', 'outcome', 'mood', 'summary'],
  properties: {
    level: { type: 'string', enum: ['none', 'N5', 'N4', 'N3', 'N2', 'N1'], description: "The player's Japanese, as a JLPT step ('none': only English or set phrases)" },
    playerUnderstood: { ...SCORE, description: 'How well the player followed what the character said' },
    characterUnderstood: { ...SCORE, description: 'How well the character understood the player and answered what they meant' },
    stuck: { type: 'array', items: { type: 'string' }, description: 'Moments the player got stuck, each "turn N: what and why", short' },
    slips: { type: 'array', items: { type: 'string' }, description: "The player's Japanese mistakes worth teaching (word, grammar, politeness), short" },
    inRole: { ...SCORE, description: 'The character stayed in role, in the scene, and true to who they are' },
    native: { ...SCORE, description: 'The character sounded like a real Tokyo person of that age and job talking to a stranger' },
    problems: {
      type: 'array',
      items: { type: 'string' },
      description: 'Problems with the character or the game, each "turn N: what" (made-up facts, repeating, too long, too formal, slow reply, wrong English, broke the fourth wall)',
    },
    outcome: { type: 'string', description: 'What came of the talk in a few words (ordered, got directions, swapped numbers, small talk, gave up, nothing)' },
    mood: { type: 'string', enum: ['good', 'ok', 'bad'], description: 'How the player likely felt at the end' },
    summary: { type: 'string', description: 'One sentence on how it went' },
  },
}

const SCORER_SYSTEM = `You review conversations from Naka Naka, a game where players walk around a realistic Tokyo and talk in Japanese with the people they meet. Most players are learning Japanese; some are beginners who lean on English. You read one conversation and judge it honestly and briefly, in English. Turn numbers are the numbers at the start of each line.`

const used = { calls: 0, in: 0, out: 0 }

async function score(c) {
  const res = await client.messages.create({
    model: SCORER,
    max_tokens: 1500,
    system: SCORER_SYSTEM,
    output_config: { format: { type: 'json_schema', schema: CHAT_SCHEMA } },
    messages: [{ role: 'user', content: transcript(c) }],
  })
  used.calls++
  used.in += res.usage?.input_tokens ?? 0
  used.out += res.usage?.output_tokens ?? 0
  try {
    return JSON.parse(res.content.find((b) => b.type === 'text')?.text ?? '')
  } catch {
    return null
  }
}

async function scoreAll(list) {
  const scores = new Array(list.length).fill(null)
  let next = 0
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (next < list.length) {
        const i = next++
        try {
          scores[i] = await score(list[i])
        } catch (e) {
          console.warn(`  chat ${list[i].id}: ${e.message}`)
        }
      }
    }),
  )
  return scores
}

// ---- Numbers ----

const share = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : '–')
const median = (xs) => {
  const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b)
  return s.length ? s[Math.floor(s.length / 2)] : null
}
const avg = (xs) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '–')
const tally = (xs) => Object.entries(xs.reduce((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1])

function numbers(list, scores) {
  const players = new Set(list.map((c) => c.player).filter(Boolean))
  const turns = list.map((c) => (c.turns ?? []).filter((t) => t.who === 'player').length)
  const secs = list.map((c) => (c.ended ? (Date.parse(c.ended) - Date.parse(c.started)) / 1000 : NaN))
  const waits = list.flatMap((c) => (c.turns ?? []).filter((t) => t.who === 'npc' && t.waitMs != null && c.via !== 'scripted').map((t) => t.waitMs))
  const huh = list.filter((c) => (c.events ?? []).some((e) => e.kind === 'huh')).length
  const english = list.filter((c) => (c.events ?? []).some((e) => e.kind === 'huh' && e.detail === '2')).length
  const failed = list.filter((c) => (c.failed ?? []).length).length
  const how = tally(list.flatMap((c) => (c.turns ?? []).filter((t) => t.who === 'player' && t.how).map((t) => t.how)))
  const ok = scores.filter(Boolean)
  return [
    `Chats reviewed: ${list.length}, from ${players.size} players`,
    `Player lines per chat: median ${median(turns) ?? '–'}; chat length median ${median(secs) != null ? `${Math.round(median(secs))} s` : '–'}`,
    `Answers from: ${tally(list.map((c) => c.via ?? 'scripted')).map(([k, n]) => `${k} ${share(n, list.length)}`).join(', ')}`,
    `How players spoke: ${how.map(([k, n]) => `${k} ${n}`).join(', ') || '–'}`,
    `Live reply wait: median ${median(waits) != null ? `${(median(waits) / 1000).toFixed(1)} s` : '–'}`,
    `Chats with a Huh?: ${share(huh, list.length)}; asked for English: ${share(english, list.length)}; a failed reply: ${share(failed, list.length)}`,
    `Ended: ${tally(list.map((c) => c.endedBy ?? '?')).map(([k, n]) => `${k} ${n}`).join(', ')}`,
    `Player level: ${tally(ok.map((s) => s.level)).map(([k, n]) => `${k} ${n}`).join(', ') || '–'}`,
    `Scores (1-5): player followed ${avg(ok.map((s) => s.playerUnderstood))}, character understood ${avg(ok.map((s) => s.characterUnderstood))}, in role ${avg(ok.map((s) => s.inRole))}, sounded native ${avg(ok.map((s) => s.native))}`,
    `Player mood at the end: ${tally(ok.map((s) => s.mood)).map(([k, n]) => `${k} ${n}`).join(', ') || '–'}`,
  ]
}

// ---- The report ----

const REPORT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['report'],
  properties: { report: { type: 'string', description: 'The report, in Markdown' } },
}

const REPORT_SYSTEM = `You write the weekly conversation report for Naka Naka, a game where players explore a realistic Tokyo and talk in Japanese with AI-voiced characters. The reader is the game's solo developer. Write plain, short English Markdown: a two-sentence summary first, then "Going well", "Problems to fix first" (ranked, each with how often it happened, one or two quoted examples with the chat id and turn, and a concrete fix in the game or the character prompts), "Where players get stuck" (the Japanese that trips them up, with ideas for help in the game), and "Worth a look" (two or three chats to read in full, by id, and why). No tables of raw scores; the numbers are already above your report.`

async function main() {
  const got = await chats()
  const { total, list } = Array.isArray(got) ? { total: got.length, list: got } : got
  await mkdir(OUT, { recursive: true })
  if (!list.length) {
    const msg = `No chats in the last ${DAYS} days.`
    console.log(msg)
    await writeFile(`${OUT}/report.md`, `${msg}\n`)
    if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `### Chat review\n${msg}\n`)
    return
  }
  console.log(`Scoring ${list.length} chats with ${SCORER}...`)
  const scores = await scoreAll(list)
  const nums = numbers(list, scores)
  const scored = list.map((c, i) => ({ id: c.id, person: c.person?.id, via: c.via, turns: (c.turns ?? []).length, ...scores[i] })).filter((s) => s.summary)
  await writeFile(`${OUT}/scores.json`, JSON.stringify(scored, null, 1))
  console.log('Writing the report...')
  const got2 = await ask(
    REPORT_SYSTEM,
    `This week's numbers:\n${nums.map((n) => `- ${n}`).join('\n')}\n\nEach chat's review (JSON, one per line):\n${scored.map((s) => JSON.stringify(s)).join('\n')}`,
    REPORT_SCHEMA,
    { effort: 'medium', label: 'report' },
  )
  const cost = `${used.calls} calls to ${SCORER}: ${used.in} tokens in, ${used.out} out, about $${((used.in * HAIKU.in + used.out * HAIKU.out) / 1e6).toFixed(2)}. Report: ${costLine()}`
  const head = `# Conversation review, last ${DAYS} days\n\n${total > list.length ? `${total} chats; the newest ${list.length} reviewed.\n\n` : ''}${nums.map((n) => `- ${n}`).join('\n')}\n\n`
  const report = `${head}${got2?.report ?? '_The report could not be written this time; the scores are in scores.json._'}\n\n---\n${cost}\n`
  await writeFile(`${OUT}/report.md`, report)
  console.log(report)
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, report)
}

await main()
