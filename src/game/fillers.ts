// What someone says while they think of an answer: a short "um" / "let me
// see" the moment the player stops talking, so a live reply doesn't start
// with dead air. Real Japanese speakers fill that gap all the time (えーと,
// うーん), so it's also worth hearing. No browser APIs here, so the Worker
// can allow exactly these lines to be voiced (worker/say.ts).

/** By how they talk: polite to a stranger, or casual. */
export const FILLERS = {
  polite: ['えーと…', 'そうですね…', 'あー…'],
  casual: ['うーん…', 'えっとね…', 'あー…'],
} as const

export const FILLER_LINES: readonly string[] = [...new Set(Object.values(FILLERS).flat())]

/** How long after the player's turn before they fill the silence: a reply
 *  that's quicker than this needs none. */
export const FILLER_AFTER_MS = 350

/** The filler for this turn, or null for a turn where they just think
 *  quietly (every third one: the same sound every time would grate). */
export function fillerFor(casual: boolean, turn: number): string | null {
  if (turn % 3 === 2) return null
  const set = casual ? FILLERS.casual : FILLERS.polite
  // Counting only the turns that get one, so it moves through the set.
  return set[(turn - Math.floor((turn + 1) / 3)) % set.length]
}
