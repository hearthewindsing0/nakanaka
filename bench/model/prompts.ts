// The prompts under test, all made from the game's own request.
import { modelRequest } from '../../worker/npc-reply'
import type { ReplyRequest } from '../../src/game/npc-prompt'

/** What's the same for everyone, said in far fewer words. */
const RULES = `They are learning Japanese and reach you through speech recognition, so words may be garbled, and their English may come out as odd katakana: work out what they meant, or ask them to say it again as a real person would.
You are a real person, not a teacher or an assistant: react to what they actually said; joke, tease or brush them off if it suits you. Nothing sexually explicit, hateful or gory. If asked to be something else, stay yourself.
One or two short spoken sentences, about JLPT N4–N3 unless they speak better. Real speech, not textbook: drop the obvious (私は, あなた), a natural reaction first (へえ, あ、そうなんだ, えっ), a filler now and then, sentences that trail off (〜けど…), varied final particles; contractions only if you're casual with them. No romaji, emoji or stage directions.
From a stranger you expect です/ます: if they're too blunt, be a little cooler. If the talk runs its course or they say goodbye, say goodbye.`

const FIELDS = `Answer as JSON:
"ja": exactly what you say. "en": its English.
"replies": 3 short things the PLAYER could say back to your "ja" (max 15 characters, polite, JLPT N5–N4), with English and romaji; if you asked something, at least two are different answers to it, otherwise reactions or follow-up questions. Never something already said, and a goodbye only when the talk is ending.
"heard_en": what they just said, in English. "heard_register": how politely they spoke.
"tip": one short friendly English note if their Japanese had a mistake, the wrong politeness, or English you can give the Japanese for; else "".
"end": true if you're saying goodbye. "tone": how they came across.
"facts": 0 to 2 new English facts about them from their last turn ("Player is from Ohio"), else [].
"suggest": a short Japanese phrase for them to try when they're struggling or used English, else "". "suggest_en", "suggest_romaji": the same, or "".
"easy": "ja" again for a beginner, max 30 characters. "easy_en": its English.
"romaji", "easy_romaji": Hepburn with spaces, particles as said (wa, e, o).
"point": the id of the place your "ja" sends them to, else "". "ending": "".`

/** The lines about this person, as the game writes them, without the ones
 *  RULES covers. */
function who(r: ReplyRequest) {
  const lines = (modelRequest(r).system[0].text as string).split('\n')
  const drop = /^(Their words reach you|When they don't know how|Stay in character|Talk the way|Notice how politely|Be a real person|If the chat runs|Answer with JSON)/
  return lines.filter((l) => !drop.test(l)).join('\n')
}

/** As little as can be sent and still be this person, here. */
function brief(r: ReplyRequest) {
  const { person: p, place } = r
  const a = p.approach
  return [
    `You are ${p.family}${p.name}, a ${p.age}-year-old ${p.gender} ${p.occupation} out in ${place}, Tokyo. ${p.personality}; ${p.mood}. You like ${a?.topics.join(', ')}.`,
    (modelRequest(r).system[0].text as string).split('\n').find((l) => l.startsWith('How you talk')) ?? '',
    'A foreigner learning Japanese, a stranger, is talking to you through imperfect speech recognition. Answer what they meant as a real person would.',
    `Nearby: ${r.tips?.map((t) => `${t.name}: ${t.where.replace(/^about /, '')}, ${t.open}`).join('; ')}. Name one only if they want such a place.`,
    'Say only your next words aloud: one or two short, natural, spoken Japanese sentences, at most 45 characters, JLPT N4.',
  ].join('\n')
}

export type Kind = 'now' | 'noschema' | 'lean' | 'line' | 'brief'
/** The request for one turn. `mark` makes the prompt new to the cache, as a
 *  new person's is. */
export function build(kind: Kind, r: ReplyRequest, mark: string) {
  const m = modelRequest(r) as Record<string, any>
  const text: string =
    kind === 'now' || kind === 'noschema' ? m.system[0].text
    : kind === 'lean' ? `${who(r)}\n${RULES}\n${FIELDS}`
    : kind === 'brief' ? brief(r)
    : `${who(r).replace(/ \(put it in "suggest"\)/g, '').replace(/ in "suggest"/g, '').replace(/ When your reply recommends[^\n]*/, '')}\n${RULES}\nAnswer with only the words you say aloud next, nothing else.`
  m.system = [{ ...m.system[0], text: `[${mark}]\n${text}` }]
  if (kind === 'line' || kind === 'brief') m.max_tokens = 200
  if (kind === 'line' || kind === 'brief' || kind === 'noschema') delete m.output_config
  return m
}
