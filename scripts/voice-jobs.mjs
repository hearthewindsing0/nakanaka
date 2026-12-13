// What the Voice lines workflow shares between voice-lines.mjs (VOICEVOX)
// and voice-lines-elevenlabs.mjs (ElevenLabs): which clips still need
// voicing, a share of them for one of several runners, and doing them a few
// at a time.
//
//   --server      a clip counts as done if the server has it (the `voice`
//                 set's index), so the workflow doesn't download thousands
//                 of clips just to see which exist
//   --shard=K/N   only every Nth line of the full list, starting at K
//                 (0-based), so N runners can split the work (by the full
//                 list, so a runner's share doesn't depend on what's done)
import { existsSync } from 'node:fs'
import { serverFiles } from './data.mjs'

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)

/** The items still to voice: [path, ...rest] with path under public/. */
export async function todoOf(items, redo) {
  const shard = arg('shard')
  if (shard) {
    const [k, n] = shard.split('/').map(Number)
    if (!(Number.isInteger(k) && Number.isInteger(n) && n >= 1 && k >= 0 && k < n)) throw new Error(`Bad --shard=${shard} (want K/N, 0 <= K < N)`)
    items = items.filter((_, i) => i % n === k)
    console.log(`Shard ${k + 1} of ${n}: ${items.length} lines`)
  }
  const server = !redo && process.argv.includes('--server') ? await serverFiles('voice') : {}
  return items.filter(([path]) => redo || !(existsSync(`public/${path}`) || server[`public/${path}`]))
}

/** Runs fn over items, n at a time (fn gets the item and the worker's number). */
export async function pool(items, n, fn) {
  let i = 0
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(n, items.length)) }, async (_, w) => {
      while (i < items.length) await fn(items[i++], w)
    }),
  )
}

/** Logs progress every 50 done. */
export function progress(total) {
  let n = 0
  return () => {
    if (++n % 50 === 0) console.log(`  ${n}/${total}`)
    return n
  }
}
