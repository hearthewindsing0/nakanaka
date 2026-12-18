import type { Conversation } from './talk'

// Lines that only make sense when it's hot, or cold. (The conversations
// were written once and play all year.)
const HOT = /暑|猛暑|熱中症/
const COLD = /寒|しばれ|凍え/
/** Whether a conversation talks about the heat or the cold, kept per id. */
const feel = new Map<string, 'hot' | 'cold' | null>()
function feelOf(c: Conversation) {
  let f = feel.get(c.id)
  if (f === undefined) {
    const all = c.lines.map((l) => l.ja).join('\n')
    f = HOT.test(all) ? 'hot' : COLD.test(all) ? 'cold' : null
    feel.set(c.id, f)
  }
  return f
}
/** Whether a conversation fits the time of year: Tokyo is hot June to
 *  September and cold December to March. */
export function fitsSeason(c: Conversation, month: number) {
  const f = feelOf(c)
  if (f === 'hot') return month >= 6 && month <= 9
  if (f === 'cold') return month >= 11 || month <= 3
  return true
}
