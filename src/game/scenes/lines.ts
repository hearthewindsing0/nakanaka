import { recordedLines, SCENES } from './steer'

// The scenes' recorded lines, in the voices they're said in: voiced ahead
// of time by the Voice lines workflow, or by the Worker the first time
// anyone hears them (worker/say.ts allows exactly these).

export const CHIEMI_VOICE = '九州そら'
/** The one Tako-san has as the bartender (voiceFor; worker/scenes.test.ts). */
export const TAKO_VOICE = '冥鳴ひまり'

export const SCENE_LINES: { voice: string; text: string }[] = Object.values(SCENES).flatMap((s) => recordedLines(s).map((l) => ({ voice: l.who === 'tako' ? TAKO_VOICE : CHIEMI_VOICE, text: l.ja })))
const texts = new Set(SCENE_LINES.map((l) => l.text))
export const isSceneLine = (ja: string) => texts.has(ja)
