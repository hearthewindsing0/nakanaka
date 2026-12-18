import type { ApproachLine } from './life'
import { tipsWorld } from './tips'

// Stock lines that would sound wrong right now: 「今日も暑いですね」 in
// December, 「こんにちは」 at midnight, or "sorry, I'm in a hurry" from
// someone sitting at a bar. Banks keep them; the picker skips them while
// another line is left.

/** The game's month (1-12) and hour in Tokyo (?time/?day move it). */
function tokyoNow() {
  const t = new Date(Date.now() + tipsWorld.offset + 9 * 3600_000)
  return { month: t.getUTCMonth() + 1, hour: t.getUTCHours() }
}

/** Does a stock line fit the season, the hour and where they are? */
export function fitsNow(l: ApproachLine, indoors = false) {
  const { month, hour } = tokyoNow()
  if (/暑/.test(l.ja) && (month >= 11 || month <= 3)) return false
  if (/寒/.test(l.ja) && month >= 5 && month <= 9) return false
  if (/こんにちは/.test(l.ja) && (hour >= 18 || hour < 4)) return false
  if (/こんばんは/.test(l.ja) && hour >= 4 && hour < 17) return false
  if (/おはよう/.test(l.ja) && hour >= 11) return false
  // Someone sitting in a bar or a ramen shop isn't rushing off.
  if (indoors && /急いで|バタバタ|時間がない|時間ない/.test(l.ja)) return false
  return true
}

/** Lines from `bank` that fit now, or all of them if none do. */
export const fitting = (bank: ApproachLine[], indoors = false) => {
  const fit = bank.filter((l) => fitsNow(l, indoors))
  return fit.length ? fit : bank
}
