// Every Japanese line written into the game's code (src/game/**/*.ts, .tsx):
// what passers-by say, the places locals point you to, the suggested
// replies, Huh?, taxi drivers, storylines. build-dict.mjs splits them into
// words so they get furigana, romaji and word cards in the game.
//
// It reads quoted strings ('…', "…", and `…` without ${}) that have kana or
// kanji in them, skipping comments and tests. {placeholders} are dropped.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'


/** The quoted strings in one file of TypeScript, comments left out. */
export function stringsIn(src) {
  const out = []
  let i = 0
  while (i < src.length) {
    const c = src[i]
    const next = src[i + 1]
    if (c === '/' && next === '/') {
      const end = src.indexOf('\n', i)
      i = end < 0 ? src.length : end
      continue
    }
    if (c === '/' && next === '*') {
      const end = src.indexOf('*/', i + 2)
      i = end < 0 ? src.length : end + 2
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      let s = ''
      let dynamic = false
      let j = i + 1
      for (; j < src.length; j++) {
        const d = src[j]
        if (d === '\\') {
          const e = src[j + 1]
          s += e === 'n' ? '\n' : e
          j++
          continue
        }
        if (d === c) break
        // A line break ends a broken '…' or "…" (it's JSX text, not a string).
        if (d === '\n' && c !== '`') break
        if (c === '`' && d === '$' && src[j + 1] === '{') {
          dynamic = true
          // Skip to the matching }, keeping nested braces.
          let depth = 0
          for (j += 1; j < src.length; j++) {
            if (src[j] === '{') depth++
            else if (src[j] === '}' && --depth === 0) break
          }
          continue
        }
        s += d
      }
      if (!dynamic) out.push(s)
      i = j + 1
      continue
    }
    i++
  }
  return out
}

function* filesIn(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) yield* filesIn(p)
    else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) yield p
  }
}

/** The game's Japanese lines, each once. */
export function gameLines(dir = 'src/game') {
  const lines = new Set()
  for (const f of filesIn(dir)) {
    for (const s of stringsIn(readFileSync(f, 'utf8'))) {
      const t = s.replace(/\{[a-zA-Z]+\}/g, '').trim()
      // Mostly English (a prompt, a description) isn't a line anyone says.
      const ja = t.match(/[぀-ヿ一-鿿]/g)?.length ?? 0
      const latin = t.match(/[a-zA-Z]/g)?.length ?? 0
      if (ja && latin <= ja && t.length <= 200) lines.add(t)
    }
  }
  return lines
}

if (import.meta.main) {
  const lines = gameLines()
  console.log(`${lines.size} Japanese lines in src/game`)
}
