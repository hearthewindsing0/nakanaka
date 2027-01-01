import { CAST } from './cast'
import { recordedLines, SCENES } from './steer'

// The scenes' recorded lines, in the voices they're said in: voiced ahead
// of time by the Voice lines workflow, or by the Worker the first time
// anyone hears them (worker/say.ts allows exactly these).

export { CHIEMI_VOICE, TAKO_VOICE } from './cast'

export const SCENE_LINES: { voice: string; text: string }[] = Object.values(SCENES).flatMap((s) => recordedLines(s).map((l) => ({ voice: CAST[l.who].voice, text: l.ja })))
const texts = new Set(SCENE_LINES.map((l) => l.text))
export const isSceneLine = (ja: string) => texts.has(ja)
