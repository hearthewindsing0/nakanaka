import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Button, ChoiceList, DialogueBox, Subtitle, Furigana, Kbd, cn } from '../ui'
import { npcReplyMutation, type ReplyCtx, type Turn } from './ai'
import { useTalkSettings } from '../state/talk'
import { noteSaid } from '../analytics/chatlog'
import { setChat, useChat } from '../state/chat'
import { chatsNoticeSeen, declineMode, offerMode, setEnglish, setSlow, talkHintSeen } from '../state/prefs'
import { toast } from '../ui/components/Toast'
import { GameAiError, gameReplyMutation, NOTHING, useAllowance, type Out } from './game-ai'
import { FREE_ACCOUNT, type AiAllowance } from './free-ai'
import { yen } from './shop'
import { useAccount } from './account'
import { firstGreeting } from './passersby'
import { againLine, allBonds, bondOf, LEVEL_NAME, levelOf, meet, TONE } from './bonds'
import { ENGLISH_BADGE, ENGLISH_LINES, englishAnswer, englishOf } from './english'
import type { Dict } from './dict'
import { chatView, inputLock } from './input'
import { NOT_CAUGHT, matchIntent } from './intent'
import { jaSegments, pickWord, type WordPick } from './JaText'
import { holdUp, lifeLive, type Approachable, type ApproachLine, type LifePerson } from './life'
import { expressionFor } from './people3d/expressions'
import { chatFace } from './people3d/mode'
import { fadeOut, hush, isSpeaking, speak, useListen, warmClip } from './speech'
import { FILLER_AFTER_MS, FILLERS, fillerFor } from './fillers'
import { HUH_ASK, HUH_PREFACE } from './huh'
import { loadAvatar } from './avatar'
import { voiceFor } from './voices'
import { playerId } from '../state/player'
import { toRomaji } from './romaji'
import { usePrefs } from '../state/prefs'
import { useBag } from '../state/bag'
import { styleOf } from './speech-style'
import { ARCS, arcFor, finishBeat, storyBrief, storyCtx } from './story/engine'
import { tokyoWeekMinute } from './hours'
import type { Newcomer, TipBrief } from './npc-prompt'
import { fitting } from './lineFit'
import { namedIn, needOf, pickFor, pointTo, tipById, tipDistance, tipsNear, tipsWorld, type Need, type TipHere } from './tips'
import { answersTo, askFor } from './asks'
import { afterReply, beatReplies, PAUSE, ready, recordedReply, sceneBrief, sceneWhere, SCENES } from './scenes/steer'
import { endScene } from './scenes/director'
import { isSceneLine } from './scenes/lines'
import type { SceneTalk } from './scenes/types'

// Walking up to someone: a "Join the conversation" prompt (Space, or tap
// it), then they greet you and you talk back. Say it out loud (hold Space, or
// the mic button), type it, or pick one of a few stock replies. They stop
// (and their group with them) while you talk, and carry on after.
//
// With the player's own AI connected (ai.ts), they answer whatever you say,
// in character. Without it, the game's AI does (game-ai.ts): 30 free
// replies, 250 more with an account, then ¥10 a reply from the KAERU card
// if the player says so. Otherwise what you say is matched to the nearest stock reply and they
// answer with their scripted line (intent.ts), so it's free.

type Step = 'greet' | 'recommend' | 'directions' | 'topic' | 'english' | 'bye' | 'live' | 'again' | 'number'

/** Stock replies, with the kind of answer each gets. */
const REPLIES: { step: Step; ja: string; en: string; romaji: string }[] = [
  { step: 'recommend', ja: 'このへんで、おすすめはありますか？', en: 'Anything around here you’d recommend?', romaji: 'Kono hen de, osusume wa arimasu ka?' },
  { step: 'directions', ja: 'すみません、道を教えてもらえますか？', en: 'Excuse me, could you tell me the way?', romaji: 'Sumimasen, michi o oshiete moraemasu ka?' },
  { step: 'topic', ja: '最近どうですか？', en: 'How have you been?', romaji: 'Saikin dō desu ka?' },
  { step: 'english', ja: '英語、話せますか？', en: 'Do you speak English?', romaji: 'Eigo, hanasemasu ka?' },
  { step: 'bye', ja: 'ありがとうございました！', en: 'Thank you! (say goodbye)', romaji: 'Arigatō gozaimashita!' },
]

type Fit = { ja: string; en: string; romaji?: string; step?: Step }

/** The stock replies, worded for this person and what they're about to
 *  say (asks.ts): each asks the question their next line of that kind
 *  answers. Answers first when their line asked you something. */
function stockReplies(c: Chat): Fit[] {
  const p = c.person
  const next = c.turn + 1
  const known = (bondOf(p.id)?.met ?? 0) > 0
  const at = p.approach?.at ?? 'street'
  const greeting = c.step === 'greet' && !c.log.some((t) => t.who === 'player')
  // A scene's own openers (class pair work: the invitations to practise)
  // come first until you've said something, live AI or not.
  const scene: Fit[] = greeting && c.replies?.length ? c.replies : []
  const answers: Fit[] = [...scene, ...answersTo(c.line, { greeting }).map((a) => ({ ...a, step: a.step ?? (c.step === 'greet' ? 'recommend' : stepOfLine(c)) }))]
  const used = new Set(c.asked ?? [])
  const asks: Fit[] = REPLIES.map((r) => {
    if (r.step !== 'recommend' && r.step !== 'directions' && r.step !== 'topic') return r
    // Asked already: "any others?", not the same question again.
    if (r.step === 'recommend' && used.has('recommend')) return { ...OTHER_RECOMMEND, step: r.step }
    return { ...askFor(r.step, lineFor(p, r.step, next), at, known), step: r.step }
  })
  // What you haven't asked yet comes first; goodbye stays last.
  const order = (f: Fit) => (f.step === 'bye' ? 2 : used.has(f.step!) ? 1 : 0)
  return [...answers, ...asks.map((f, i) => ({ f, i })).sort((a, b) => order(a.f) - order(b.f) || a.i - b.i).map(({ f }) => f)]
}

/** "Any other places you'd recommend?", once they've recommended one. */
const OTHER_RECOMMEND = { ja: 'ほかにもおすすめはありますか？', en: 'Anywhere else you’d recommend?', romaji: 'Hoka ni mo osusume wa arimasu ka?' }

/** Which kind of line they just said, to answer it with the next of the
 *  same kind (the konbini clerk's next question). */
function stepOfLine(c: Chat): Step {
  return c.step === 'recommend' || c.step === 'directions' || c.step === 'topic' || c.step === 'bye' ? c.step : 'recommend'
}

/** Live chats, before their AI has written replies that fit (the greeting
 *  is scripted): an answer to the greeting when it needs one, then the
 *  questions that fit who they are and where you are (asks.ts). */
function liveOpeners(c: Chat): Fit[] {
  const p = c.person
  const known = (bondOf(p.id)?.met ?? 0) > 0
  const at = p.approach?.at ?? 'street'
  const answers: Fit[] = answersTo(c.line, { greeting: c.step === 'greet', live: true }).slice(0, 2)
  const ask = (step: 'recommend' | 'directions' | 'topic'): Fit => askFor(step, lineFor(p, step, c.turn + 1), at, known)
  // On the street, small talk before asking the way; at someone's work,
  // what you'd ask staff.
  const order = at === 'street' || at === 'guest' ? (['recommend', 'topic', 'directions'] as const) : (['recommend', 'directions', 'topic'] as const)
  const asks = order.map(ask).filter((a, i, all) => all.findIndex((b) => b.ja === a.ja) === i)
  // On the street, something you might be after (a phone, lunch...):
  // the person can point you somewhere (tips.ts).
  const need = at === 'street' ? needReply(c) : null
  return [...answers, ...(need ? [need] : []), ...asks].slice(0, 3)
}

/** After swapping numbers (or not): what you'd say to that. */
function numberReplies(yes: boolean): Fit[] {
  return yes
    ? [
        { ja: 'ありがとうございます！また連絡します。', en: 'Thank you! I’ll be in touch.', romaji: 'Arigatō gozaimasu! Mata renraku shimasu.' },
        { ja: 'じゃあ、またね！', en: 'See you, then!', romaji: 'Jā, mata ne!' },
      ]
    : [
        { ja: 'そうですか。大丈夫です。', en: 'I see. That’s OK.', romaji: 'Sō desu ka. Daijōbu desu.' },
        { ja: 'ありがとうございました！', en: 'Thank you! (say goodbye)', romaji: 'Arigatō gozaimashita!' },
      ]
}

/** Asking to swap numbers: offered once you have a Japanese phone (bought at
 *  a carrier shop, PhoneShop.tsx) and they're not a contact yet. */
const NUMBER_ASK = { step: 'number' as const, ja: '番号交換しませんか？', en: 'Shall we swap numbers?', romaji: 'Bangō kōkan shimasen ka?' }

/** Whether they'll swap numbers with you, and what they say. Decided by the
 *  game, never by the AI, so it's fair and the same each time: people who
 *  won't talk to foreigners or are in a hurry say no; anyone who's met you
 *  before, or warmed to you in this chat, or is chatty by nature, says yes. */
function numberAnswer(c: Chat): { yes: boolean; line: ApproachLine } {
  const p = c.person
  const b = bondOf(p.id)
  const { foreigners } = englishOf(p)
  const said = c.log.filter((t) => t.who === 'player').length
  const open = p.approach?.openness
  const yes = foreigners !== 'refuses' && open !== 'busy' && ((b?.met ?? 0) >= 1 || c.warmth >= 2 || (open === 'chatty' && said >= 2) || (b?.warmth ?? 0) >= 2)
  const reg = styleOf(p).register
  const casual = reg === 'casual' || reg === 'rough'
  const line = yes
    ? casual
      ? { ja: 'いいよ！LINEでいい？…はい、送っといた。', en: 'Sure! LINE OK? …There, sent you mine.' }
      : { ja: 'いいですよ。じゃあ、私の番号です。また連絡しますね。', en: 'Sure. Here’s my number. I’ll be in touch.' }
    : foreigners === 'refuses' || open === 'busy'
      ? casual
        ? { ja: 'いや、ちょっと…ごめん、急いでるんで。', en: 'Nah, um… sorry, I’m in a hurry.' }
        : { ja: 'すみません、それはちょっと…。', en: 'Sorry, that’s a bit…' }
      : casual
        ? { ja: 'えー、今日会ったばっかじゃん。また今度ね！', en: 'Eh, we only just met. Next time!' }
        : { ja: 'うーん、また今度会ったときに、ぜひ。', en: 'Hmm, next time we meet, for sure.' }
  return { yes, line }
}

/** What the player said last, as heard, with the AI's reading of it. */
interface Heard {
  ja: string
  en?: string
  tip?: string
  /** How formally you came across (live replies). */
  register?: string
  /** Free mode: which stock reply it was taken as. */
  as?: string
}

/** How long you can say nothing before a story scene takes it as a pause. */
const SILENCE_MS = 45_000

export interface Chat {
  person: LifePerson
  group: LifePerson[]
  /** Where each of the group stood when the chat started (they stay put). */
  spots: { x: number; y: number }[]
  step: Step
  line: ApproachLine
  /** How many times they've answered, to vary the lines. */
  turn: number
  log: Turn[]
  heard: Heard | null
  thinking: boolean
  error: string | null
  /** What they said when the reply failed, to say again with one tap. */
  retry?: string
  /** How this meeting is going (bonds.ts): summed tone of your turns, and
   *  what they picked up about you. */
  warmth: number
  facts: string[]
  /** A phrase they offered for you to try (live replies), with its romaji
   *  and English when the AI gave them. */
  suggest: string
  suggestHelp?: { romaji: string; en: string }
  /** The game's AI stopped answering: free ones used up, card low, or
   *  paying needs an account. They're back to scripted lines. */
  out: Out | null
  /** The player closed that note: don't show it again this chat. */
  quiet: boolean
  /** They've given a live (unscripted) reply. */
  live?: boolean
  /** You swapped numbers this chat. */
  contact?: boolean
  /** "Huh?" on their latest line (`of`, its Japanese): asked once, they
   *  say it again slowly (or more simply); twice, its English shows. */
  huh?: { of: string; n: number; pre?: boolean }
  /** An easier way to say their latest line (`of`), from a live reply. */
  easy?: { of: string; ja: string; en: string; romaji?: string; sig?: string }
  /** The player has said "Huh?" in this chat: from then on they keep it
   *  simple, say everything slowly, and the replies show romaji and English. */
  slow?: boolean
  /** After a "Huh?", the offer to keep that help on everywhere: slow mode
   *  after the first, English mode after the second. Shown while their
   *  line (`of`) is; asked at most once each chat. */
  offer?: { mode: 'slow' | 'english'; of: string }
  offered?: ('slow' | 'english')[]
  /** What the player has asked them in a scripted chat (recommend,
   *  directions...), so the replies move on instead of asking it again. */
  asked?: Step[]
  /** Things the player could say next, from the latest live reply. */
  replies?: { ja: string; en: string; romaji?: string }[]
  /** A story beat being played (story/engine.ts): which, and where in its
   *  talk you are, with the sum of your choices' tone so far. */
  story?: { arc: string; beat: string; node: string; tone: number }
  /** A beat was played to its end (it already counted as a meeting). */
  storyDone?: boolean
  /** Their live line is being said, and the rest of the reply (English,
   *  romaji, what you could say next) is still on its way. */
  partial?: boolean
  /** Places nearby they could point you to (tips.ts), worked out once
   *  when the chat starts so the prompt stays the same (and cached). */
  tips?: TipHere[]
  /** The walk-in they're in, if they're inside one (tips.ts id). */
  venue?: string
  newcomer?: Newcomer
  /** The place their latest line pointed you to. */
  pointed?: string
  /** You're talking inside a walk-in place (a shop, a bar). */
  indoors?: boolean
  /** A live part of a story scene (scenes/): steered to what it needs, and
   *  the scene, not the chat, decides when it's over. */
  scene?: SceneTalk
}

/** The game's clock (App.tsx sets the offset for ?time and ?day). */
const gameWeek = () => tokyoWeekMinute(new Date(Date.now() + tipsWorld.offset))

/** What a stranger can tell about you: new in town, no phone yet. */
function newcomerNow(): Newcomer {
  const met = Object.values(allBonds()).filter((b) => b.met > 0).length
  return { fresh: met < 3, noPhone: !useBag.getState().items.phone }
}

/** The places worth bringing up from where they stand (not in a story). */
function chatTips(near: Approachable): { tips: TipHere[]; newcomer: Newcomer; indoors: boolean; venue?: string } {
  const at = near.spots()[0] ?? near.where()
  const newcomer = newcomerNow()
  // People in walk-ins stand on a floor (z); people on the street don't.
  const indoors = near.z !== undefined
  // Someone inside a walk-in (room:<place>:...) is at that place: they
  // don't send you to it.
  const venue = /^room:([^:]+):/.exec(near.person.id)?.[1]
  if (!at) return { tips: [], newcomer, indoors, venue }
  const { day, minute } = gameWeek()
  const keep: Need[] = [...(newcomer.noPhone ? (['phone'] as Need[]) : []), ...(newcomer.fresh ? (['learn'] as Need[]) : [])]
  return { tips: tipsNear(at, day, minute, { keep }).filter((t) => t.id !== venue), newcomer, indoors, venue }
}

/** "What's good here?": about this place, not somewhere else. */
const HERE = /ここ|この店|このお店|このみせ|here/i

/** The places as the prompt has them. */
const tipBriefs = (tips: TipHere[] | undefined): TipBrief[] | undefined =>
  tips?.map((t) => ({ id: t.id, name: `${t.en} (${t.ja})`, what: t.pitch, where: tipDistance(t), open: t.open ? 'open now' : `closed now, opens ${t.opens}` }))

/** They point you somewhere: the map shows the way until you're there. */
function pointed(c: Chat, id: string | undefined) {
  const tip = id ? c.tips?.find((t) => t.id === id) : undefined
  if (!tip) return undefined
  pointTo(tip, `${c.person.family}${c.person.name}`)
  return tip.id
}

/** Without live AI: a place you named, or one for what you're after. */
function scriptedTip(c: Chat, said: string, stock?: Step): { tip: TipHere; line: ApproachLine } | null {
  if (!c.tips?.length) return null
  const named = namedIn(said, c.tips)
  let need = needOf(said)
  // Asked about this place, or just "any recommendations?" inside a shop
  // or bar: their own answer (the stock line), not a place down the road.
  if (!named && !need && (c.indoors || HERE.test(said))) return null
  // Something this place does itself (a beer in a bar): answered here.
  if (!named && need && c.venue && tipById(c.venue)?.needs.includes(need)) return null
  if (!named && !need && (stock === 'recommend' || (!stock && matchIntent(said) === 'recommend'))) {
    // "Anything you'd recommend?": what fits the hour.
    const { minute } = gameWeek()
    need = minute >= 660 && minute < 840 ? 'lunch' : minute >= 1020 || minute < 240 ? 'drinks' : minute < 660 ? 'coffee' : 'hungry'
  }
  const tip = named ?? (need ? pickFor(need, c.tips) : null)
  const t = tip && tipById(tip.id)
  if (!tip || !t) return null
  return { tip, line: casualOf(c.person) ? t.line.casual : t.line.polite }
}

/** Something you might be after, for the reply buttons: a phone first if
 *  you have none, else what fits the hour. */
function needReply(c: Chat): Fit | null {
  if (!c.tips?.length) return null
  const has = (n: Need) => c.tips!.some((t) => t.needs.includes(n))
  if (c.newcomer?.noPhone && has('phone')) return { ja: '携帯を買いたいんですが、どこがいいですか？', en: 'I want to get a phone. Where’s good?', romaji: 'Keitai o kaitai n desu ga, doko ga ii desu ka?' }
  const { minute } = gameWeek()
  if (minute >= 660 && minute < 840 && has('lunch')) return { ja: 'おなかがすきました。お昼はどこがいいですか？', en: 'I’m hungry. Where’s good for lunch?', romaji: 'Onaka ga sukimashita. Ohiru wa doko ga ii desu ka?' }
  if ((minute >= 1080 || minute < 180) && has('friends')) return { ja: '友達を作りたいです。いいお店、ありますか？', en: 'I want to make friends. Know a good place?', romaji: 'Tomodachi o tsukuritai desu. Ii omise, arimasu ka?' }
  if (has('learn')) return { ja: '日本語を勉強したいです。', en: 'I want to study Japanese.', romaji: 'Nihongo o benkyō shitai desu.' }
  return null
}

const lineFor = (p: LifePerson, step: Step, turn: number): ApproachLine => {
  if (step === 'again' || step === 'live' || step === 'number') return NOT_CAUGHT[turn % NOT_CAUGHT.length]
  if (step === 'english') {
    const { english, foreigners } = englishOf(p)
    const bank = ENGLISH_LINES[englishAnswer(english, foreigners)]
    return bank[turn % bank.length]
  }
  // Skips lines that don't fit the season, the hour or the place (lineFit.ts).
  const bank = fitting(p.approach?.lines[step] ?? [], p.id.startsWith('room:'))
  return bank[turn % Math.max(1, bank.length)] ?? { ja: 'こんにちは。', en: 'Hello.' }
}

/** How you came across, as a little tag by what you said. */
const REGISTER_TAG: Record<string, string> = { keigo: '敬語 keigo', polite: 'です・ます polite', casual: 'タメ口 casual', rough: '乱暴 rough' }

const AS: Record<string, string> = {
  recommend: 'asking for a recommendation',
  directions: 'asking the way',
  topic: 'asking how they are',
  bye: 'saying goodbye',
  greet: 'saying hello',
  english: 'asking if they speak English',
}

/** Starts talking to whoever is near (Space, or the bubble over their head). */
export function startChat(near: Approachable | null) {
  if (!near || useChat.getState().chat) return
  talkHintSeen()
  const turn = Math.floor(Math.random() * 3)
  // Someone who knows you says so.
  // Someone in a story, at their beat: the beat's talk instead.
  const found = arcFor(near.person.id)
  if (found) {
    const { arc, beat } = found
    const node = typeof beat.start === 'string' ? beat.start : beat.start(storyCtx(arc))
    const say = beat.nodes[node].say
    setChat({ person: near.person, group: near.group, spots: near.spots(), step: 'greet', line: say, turn, log: [{ who: 'npc', ja: say.ja }], heard: null, thinking: false, error: null, warmth: 0, facts: [], suggest: '', out: null, quiet: false, story: { arc: arc.id, beat: beat.id, node, tone: 0 } })
    return
  }
  const line = againLine(near.person, turn) ?? firstGreeting(near.person, turn)
  setChat({ person: near.person, group: near.group, spots: near.spots(), step: 'greet', line, turn, log: [{ who: 'npc', ja: line.ja }], heard: null, thinking: false, error: null, warmth: 0, facts: [], suggest: '', out: null, quiet: false, ...chatTips(near), ...(near.person.approach?.slow || usePrefs.getState().slow ? { slow: true } : {}) })
}

/** The reply choices in a story beat, right now. */
function storyChoices(c: Chat) {
  const arc = c.story && ARCS.find((a) => a.id === c.story!.arc)
  const beat = arc?.beats[c.story!.beat]
  const node = beat?.nodes[c.story!.node]
  if (!arc || !beat || !node) return null
  const ctx = storyCtx(arc)
  return { arc, beat, choices: node.choices.filter((ch) => !ch.if || ch.if(ctx)) }
}

/** The player picks a reply in a story beat: on to the next line, or the
 *  beat ends and its outcome happens. */
function storyChoose(i: number) {
  const c = useChat.getState().chat
  const s = c && storyChoices(c)
  const ch = s?.choices[i]
  if (!c || !c.story || !s || !ch) return
  const { arc, beat } = s
  const log: Turn[] = [...c.log, { who: 'player', ja: ch.ja }]
  const turn = c.turn + 1
  const tone = c.story.tone + (ch.tone ?? 0)
  const next = beat.nodes[ch.to]
  if (next) {
    setChat({ ...c, line: next.say, turn, log: [...log, { who: 'npc', ja: next.say.ja }], heard: { ja: ch.ja }, story: { ...c.story, node: ch.to, tone } })
    return
  }
  const p = c.person
  finishBeat(arc, beat, ch.to, tone, { name: `${p.family}${p.name}`, nameEn: p.nameEn, job: p.occupation, age: p.age })
  const line = beat.outcomes[ch.to]?.say ?? lineFor(p, 'bye', turn)
  setChat({ ...c, line, step: 'bye', turn, log: [...log, { who: 'npc', ja: line.ja }], heard: { ja: ch.ja }, story: undefined, storyDone: true })
}

/** Leaves the conversation (Escape, goodbye).
 *  True when it counted as a meeting: the player said something. */
export function endChat() {
  const c = useChat.getState().chat
  if (!c) return false
  hush()
  // Leaving a story scene: it fades out and closes the chat itself.
  if (c.scene) {
    endScene(false)
    return false
  }
  setChat(null)
  if (!c.log.some((t) => t.who === 'player')) return false
  chatsNoticeSeen()
  // A finished beat has already counted (finishBeat).
  if (c.storyDone) return true
  // Live replies say how you came across; a friendly scripted chat warms
  // them a little.
  meet(c.person.id, {
      warmth: c.live ? c.warmth : 1,
      facts: c.facts,
      who: { name: `${c.person.family}${c.person.name}`, nameEn: c.person.nameEn, job: c.person.occupation, age: c.person.age },
      contact: c.contact,
    })
  return true
}

/** How many times the player has said "Huh?" to their latest line. */
export const huhCount = (c: Chat) => (c.huh?.of === c.line.ja ? c.huh.n : 0)

/** What they're saying now, after any "Huh?": the line, or, said again,
 *  "I'll say it slowly" and the line (or an easier way to say it). */
export function shownLine(c: Chat, dict: Dict | null, short = false): { ja: string; en: string; romaji: string | null; again: boolean } {
  const romaji = (l: { ja: string; romaji?: string }) => l.romaji || toRomaji(l.ja, dict)
  if (!huhCount(c)) return { ...c.line, romaji: romaji(c.line), again: false }
  const easy = c.easy?.of === c.line.ja ? c.easy : null
  const r = romaji(easy ?? c.line)
  const line = { ja: easy?.ja ?? c.line.ja, en: easy?.en || c.line.en, romaji: r, again: true }
  // "I'll say it slowly" only the first time in a chat; after that they just
  // do. On a small screen it's heard, not shown, so the line itself fits.
  if (!c.huh?.pre || short) return line
  const pre = prefaceFor(c.person)
  return { ja: `${pre.ja}\n${line.ja}`, en: `${pre.en} ${line.en}`, romaji: r && `${pre.romaji} ${r}`, again: true }
}

const casualOf = (p: LifePerson) => {
  const reg = styleOf(p).register
  return reg === 'casual' || reg === 'rough'
}

/**
 * While a live reply is on its way: after the player's own line (and a
 * moment, in case the answer is quick), they fill the silence with a short
 * えーと or うーん, like anyone thinking of what to say. Their answer waits
 * for it to finish (playerTalk), so it never cuts them off mid-sound.
 */
function fillSilence(p: LifePerson, turn: number, thinking: () => boolean) {
  const filler = fillerFor(casualOf(p), turn)
  if (!filler) return
  playerTalk = playerTalk.then(
    () =>
      new Promise<void>((resolve) => {
        let over = false
        let watch = 0
        const done = () => {
          if (over) return
          over = true
          window.clearInterval(watch)
          resolve()
        }
        window.setTimeout(() => {
          if (!thinking()) return done()
          void speak(filler, p, done, { huh: true })
          // The answer is ready: they drop the えーと (a quick fade) and
          // say it, instead of the answer waiting for the filler to end.
          watch = window.setInterval(() => {
            if (thinking()) return
            window.clearInterval(watch)
            void fadeOut(FILLER_FADE_MS).then(done)
          }, 40)
          // Never hold their answer up for long.
          window.setTimeout(done, 2500)
        }, FILLER_AFTER_MS)
      }),
  )
}

/** How quickly a filler fades when the answer comes in mid-filler. */
const FILLER_FADE_MS = 120

const prefaceFor = (p: LifePerson) => {
  const reg = styleOf(p).register
  return reg === 'casual' || reg === 'rough' ? HUH_PREFACE.casual : HUH_PREFACE.polite
}

/** The player didn't follow. First time: they ask "once more, please" and
 *  the person says it again slowly (more simply, when there's an easier
 *  way from the AI). Second time: the line's English shows. Called inside
 *  the tap, so phones let the voice play. */
export function huh(muted = false) {
  const c = useChat.getState().chat
  if (!c || c.thinking || c.partial) return
  const n = huhCount(c)
  if (n >= 2) return
  // Slow mode on: they already speak slowly, so the button asks for the
  // English straight away.
  const slowMode = usePrefs.getState().slow
  // Both modes on: nothing left to ask for (the ? key lands here too).
  if (usePrefs.getState().english && (n === 1 || slowMode)) return
  // Each "Huh?" also offers to keep that help on: slow mode after the
  // first, English mode after the second (once a chat, unless it's on).
  const offer = (mode: 'slow' | 'english') => (offerMode(mode) && !c.offered?.includes(mode) ? { offer: { mode, of: c.line.ja }, offered: [...(c.offered ?? []), mode] } : { offer: undefined })
  if (n === 1 || slowMode) {
    setChat({ ...c, huh: { of: c.line.ja, n: 2 }, ...offer('english') })
    return
  }
  // Said "I'll say it slowly" once already (or always slow, like a
  // beginners' teacher): now they just say it slowly, no preface.
  const pre = c.slow ? null : prefaceFor(c.person)
  const easy = c.easy?.of === c.line.ja ? c.easy : null
  const again = easy?.ja ?? c.line.ja
  setChat({
    ...c,
    slow: true,
    huh: { of: c.line.ja, n: 1, pre: !!pre },
    ...offer('slow'),
    log: [...c.log, { who: 'player', ja: HUH_ASK.ja }, { who: 'npc', ja: `${pre?.ja ?? ''}${again}` }],
    heard: { ja: HUH_ASK.ja, en: HUH_ASK.en },
    error: null,
  })
  if (muted) return
  const p = c.person
  // Still on that line (they haven't moved on, or left).
  const still = () => {
    const now = useChat.getState().chat
    return now?.person.id === p.id && now.line.ja === c.line.ja
  }
  // The player's "once more, please" shows on screen but isn't voiced.
  const slowly = () => still() && void speak(again, p, undefined, { huh: true, slow: true, sig: easy?.sig })
  if (pre) void speak(pre.ja, p, slowly, { huh: true })
  else slowly()
}

/** Yes or not now to the offer after a "Huh?". Yes turns the mode on for
 *  every chat from now on (the menu turns it off again). */
export function answerOffer(yes: boolean) {
  const c = useChat.getState().chat
  if (!c?.offer) return
  const { mode } = c.offer
  setChat({ ...c, offer: undefined })
  keepMode(mode, yes)
}

/** Yes or not now to keeping slow / English mode on, from any "Huh?" (a
 *  chat's, or a scripted scene's like the apartment viewing). */
export function keepMode(mode: 'slow' | 'english', yes: boolean) {
  if (!yes) return declineMode(mode)
  if (mode === 'slow') {
    setSlow(true)
    toast({ title: 'ゆっくりモード · Slow mode on', body: 'Everyone will speak slowly and simply, with romaji and English on your replies. Turn it off in the menu.', duration: 6000 })
  } else {
    setEnglish(true)
    toast({ title: '英語モード · English mode on', body: 'English shows under everything people say. Turn it off in the menu.', duration: 6000 })
  }
}

/** The player's line being said, so their answer waits for it. */
let playerTalk: Promise<void> = Promise.resolve()

/** Says the player's line in their character's voice (what they picked or
 *  typed; not what they said into the mic, which they just heard). */
function sayAsPlayer(ja: string) {
  const woman = loadAvatar()?.gender === 'woman'
  const me = { id: `player:${playerId() ?? ''}`, gender: woman ? 'female' : 'male', age: 27 }
  const who = { ...me, voice: voiceFor(me) } as unknown as LifePerson
  playerTalk = new Promise<void>((done) => {
    void speak(ja, who, () => done(), { huh: true, me: true })
    // Never hold their answer up for long.
    window.setTimeout(done, 6000)
  })
  return playerTalk
}

export function Approach({
  near,
  dict,
  furigana,
  english,
  muted,
  place,
  onWord,
  onTalked,
  onAiSettings,
  onSignIn,
  onCharge,
  quiet = false,
  compact = false,
}: {
  near: Approachable | null
  dict: Dict | null
  furigana: boolean
  english: boolean
  /** Sound off: no voices either. */
  muted: boolean
  /** Where and when, for the AI: e.g. "Roppongi", "9:40 pm, light rain". */
  place: { where: string; time: string }
  onWord: (w: WordPick) => void
  /** A conversation ended in which the player said something. */
  onTalked: () => void
  /** Open the AI settings window. */
  onAiSettings: () => void
  /** Open the account window (for more free replies and card payment). */
  onSignIn: () => void
  /** Open the card window, to charge it. */
  onCharge: () => void
  /** No "Space: join" prompt: the bubble over their heads is the invite
   *  (the clean screen). Space and the bubble still start a chat. */
  quiet?: boolean
  /** Fewer controls while talking (the clean screen): no explainer, the
   *  AI button only once it's connected, three replies until you ask for
   *  more. */
  compact?: boolean
}) {
  const [more, setMore] = useState(false)
  const romajiOn = usePrefs((s) => s.reading === 'romaji')
  const slowMode = usePrefs((s) => s.slow)
  // Once, until the first chat ends: chats are saved (analytics/chatlog.ts).
  const chatsNotice = usePrefs((s) => s.chatsNotice && s.saveChats)
  const chat = useChat((s) => s.chat)
  const canSwap = useBag((s) => !!s.items.phone)
  const ai = useTalkSettings((s) => s.ownKey)
  const payCard = useTalkSettings((s) => s.payByCard)
  // The game's own AI, for players without one of their own.
  const allowance = useAllowance()
  const gameOn = !ai && !!allowance?.on
  const gameLive = gameOn && (allowance!.left > 0 || payCard)
  const live = !!ai || gameLive
  // Their thinking sounds, fetched as the chat opens, so they play at once.
  const chatWith = chat?.person
  useEffect(() => {
    if (!chatWith || !live || muted) return
    for (const f of casualOf(chatWith) ? FILLERS.casual : FILLERS.polite) warmClip(f, chatWith, { huh: true })
  }, [chatWith, live, muted])
  const game = useMutation(gameReplyMutation)
  // Signing in only helps where accounts are switched on.
  const canSignIn = useAccount().status === 'guest'
  const [typed, setTyped] = useState('')
  /** Talking is the main way in; the keyboard button slides the text box
   *  open for the times you'd rather type. */
  const [keyboard, setKeyboard] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const reply = useMutation(npcReplyMutation)
  // The chat boxes' top edge, so the camera frames faces above them.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (!el || !chat) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      chatView.uiTop = Math.min(1, Math.max(0, r.top / Math.max(1, window.innerHeight)))
      chatView.uiLeft = r.left / Math.max(1, window.innerWidth)
      chatView.uiRight = r.right / Math.max(1, window.innerWidth)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    // It also moves without changing size (docked to the other side).
    const timer = window.setInterval(measure, 300)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.clearInterval(timer)
      window.removeEventListener('resize', measure)
      chatView.uiTop = 1
      chatView.uiLeft = 0
      chatView.uiRight = 1
    }
  }, [!!chat]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => startChat(near)
  const end = () => {
    // A conversation happened (App asks guests to save after each one).
    if (endChat()) onTalked()
  }

  /** The player says something: out loud, typed, or a stock reply. `clip`:
   *  said into the mic, and the game's AI will write it down on the way. */
  const say = async (said: string, stock?: Step, spoken = false, clip?: Blob) => {
    const c = useChat.getState().chat
    if (!c || c.thinking || c.partial || c.scene?.over || !said.trim()) return
    noteSaid(
      spoken ? (clip ? 'recorded' : 'speech') : stock ? 'stock' : said === c.suggest || c.replies?.some((r) => r.ja === said) ? 'suggested' : storyChoices(c)?.choices.some((ch) => ch.ja === said) ? 'choice' : 'typed',
      ai ? 'own-key' : gameLive ? (allowance && allowance.left > 0 ? 'free' : 'card') : 'scripted',
      { where: place.where, time: place.time },
    )
    if (!spoken && !muted) void sayAsPlayer(said)
    // What they said: the recording's words replace the browser's when
    // they come back with the reply.
    let ja = said
    let log: Turn[] = [...c.log, { who: 'player', ja }]
    const turn = c.turn + 1
    // Swapping numbers is the game's call, not the AI's (numberAnswer).
    if (stock === 'number') {
      const { yes, line } = numberAnswer(c)
      setChat({ ...c, step: 'number', line, turn, log: [...log, { who: 'npc', ja: line.ja }], heard: { ja }, thinking: false, error: null, suggest: '', replies: numberReplies(yes), contact: c.contact || yes })
      return
    }
    // Scripted: the nearest stock reply gets their line for it.
    const scripted = (now: Chat, out: Out | null = now.out): Chat => {
      // In a story scene: her recorded answer.
      if (now.scene) {
        const { line, talk } = recordedReply(now.scene, ja)
        return { ...now, step: 'live', line, turn, log: [...log, { who: 'npc', ja: line.ja }], heard: { ja }, thinking: false, partial: false, error: null, suggest: '', replies: undefined, out, scene: talk }
      }
      // Something you're after, or a place you named: they point the way.
      const tipped = scriptedTip(now, ja, stock)
      if (tipped) return { ...now, step: 'recommend', line: tipped.line, turn, log: [...log, { who: 'npc', ja: tipped.line.ja }], heard: { ja, as: stock ? undefined : 'telling them what you’re after' }, thinking: false, partial: false, error: null, suggest: '', replies: undefined, out, pointed: pointed(now, tipped.tip.id), asked: [...(now.asked ?? []), 'recommend'] }
      const intent = stock ?? matchIntent(ja)
      const step: Step = intent ?? 'again'
      const line = lineFor(now.person, step, turn)
      return { ...now, step, line, turn, log: [...log, { who: 'npc', ja: line.ja }], heard: { ja, as: stock ? undefined : intent ? AS[intent] : undefined }, thinking: false, partial: false, error: null, suggest: '', replies: undefined, out, asked: [...(now.asked ?? []), step] }
    }
    if (ai || gameLive) {
      setChat({ ...c, log, heard: { ja }, thinking: true, error: null })
      if (!muted) fillSilence(c.person, turn, () => useChat.getState().chat?.person.id === c.person.id && !!useChat.getState().chat?.thinking)
      try {
        // In a story beat, the AI steers it and says which ending it reached.
        const beat = c.story && storyChoices(c)
        // Said in their own words: the ideas move along the beat anyway, so
        // they don't sit on the opening lines.
        if (beat && c.story && !beat.choices.some((ch) => ch.ja === ja)) {
          const on = beat.choices.find((ch) => beat.beat.nodes[ch.to])
          if (on) setChat((now) => (now?.story ? { ...now, story: { ...now.story, node: on.to } } : now))
        }
        const ctx: ReplyCtx = { place: place.where, time: place.time, story: beat ? storyBrief(beat.arc, beat.beat) : undefined, simple: c.slow, ...(!beat && { tips: tipBriefs(c.tips), newcomer: c.newcomer }) }
        if (c.scene) {
          const s = SCENES[c.scene.id]
          Object.assign(ctx, { place: sceneWhere(c.scene), time: s.time, story: sceneBrief(c.scene), bond: s.bond, tips: undefined, newcomer: undefined })
        }
        const r = ai
          ? await reply.mutateAsync({ ai, person: c.person, group: c.group, turns: log, ctx })
          : await game.mutateAsync({
              person: c.person,
              group: c.group,
              turns: log,
              ctx,
              pay: payCard,
              clip,
              heard: (text) => {
                ja = text
                log = [...log.slice(0, -1), { who: 'player', ja }]
                setChat((now) => (now && now.person.id === c.person.id && now.thinking ? { ...now, log, heard: { ja } } : now))
              },
              // Their line is ready (with its voice) before the rest of the
              // reply: they start saying it now, and the English, romaji
              // and what you could say next fill in when they come.
              said: (line) =>
                setChat((now) =>
                  now && now.person.id === c.person.id && now.thinking
                    ? { ...now, step: 'live', line: { ja: line, en: '' }, turn, log: [...log, { who: 'npc', ja: line }], heard: { ja }, thinking: false, partial: true, suggest: '', replies: undefined, easy: undefined, live: true, pointed: undefined }
                    : now,
                ),
            })
        // The ending is the game's to check: only one of the beat's own.
        const ended = beat && r.ending && beat.beat.outcomes[r.ending] ? r.ending : null
        if (beat && ended) {
          const p = c.person
          const tone = (useChat.getState().chat?.story?.tone ?? 0) + TONE[r.tone]
          finishBeat(beat.arc, beat.beat, ended, tone, { name: `${p.family}${p.name}`, nameEn: p.nameEn, job: p.occupation, age: p.age })
        }
        setChat((now) =>
          now && now.person.id === c.person.id
            ? {
                ...now,
                ...(beat && now.story && { story: ended ? undefined : { ...now.story, tone: now.story.tone + TONE[r.tone] }, storyDone: now.storyDone || !!ended }),
                ...(now.scene && { scene: afterReply(now.scene, r.ja, r.ending === PAUSE || r.end) }),
                step: (r.end || ended) && !now.scene ? 'bye' : 'live',
                line: { ja: r.ja, en: r.en, romaji: r.romaji || undefined },
                turn,
                log: [...log, { who: 'npc', ja: r.ja }],
                heard: { ja, en: r.heardEn, tip: r.tip, register: r.heardRegister || undefined },
                thinking: false,
                partial: false,
                warmth: now.warmth + TONE[r.tone],
                facts: [...now.facts, ...r.facts],
                suggest: r.suggest,
                suggestHelp: r.suggest ? { romaji: r.suggestRomaji, en: r.suggestEn } : undefined,
                replies: r.replies.length ? r.replies : undefined,
                easy: r.easy ? { of: r.ja, ja: r.easy, en: r.easyEn, romaji: r.easyRomaji || undefined, sig: r.easySig } : undefined,
                out: null,
                live: true,
                pointed: pointed(now, r.point),
              }
            : now,
        )
      } catch (e) {
        // The game's AI has stopped for now: they answer from the script,
        // and the box says why and what the player can do.
        if (e instanceof GameAiError && e.out) {
          const out = e.out
          setChat((now) => (now && now.person.id === c.person.id ? scripted(now, out) : now))
          return
        }
        const msg = e instanceof Error ? e.message : String(e)
        // No answer, so the line wasn't said: take it back out of the talk.
        // Left in, the screen showed it under their previous answer (as if
        // that answered it), and the next reply answered it instead of the
        // newest line: the talk ran one step behind.
        setChat((now) => (now && now.person.id === c.person.id ? { ...now, line: c.line, log: c.log, heard: c.heard, replies: c.replies, thinking: false, partial: false, error: msg, retry: ja === NOTHING ? undefined : ja } : now))
      }
      return
    }
    setChat(scripted(c))
  }

  const mic = useListen(
    (text) => void say(text, undefined, true),
    // Live with the game's AI: the recording goes with the reply request,
    // heard and answered in one trip, and they react the moment you let go.
    (clip, words) => {
      const c = useChat.getState().chat
      if (!gameLive || ai || !c || c.thinking || c.partial || c.scene?.over || c.step === 'bye') return false
      void say(words.trim() || NOTHING, undefined, true, clip)
      return true
    },
  )
  // A failed recording belongs to one turn, not the rest of the chat.
  const clearMicError = mic.clearError
  useEffect(() => clearMicError(), [clearMicError, chat?.person.id, chat?.turn, chat?.huh, keyboard])
  /** The mic button: press and hold to speak, let go to say it. */
  const holdToTalk = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return
      // Keep the pointer, so letting go anywhere ends the turn.
      e.currentTarget.setPointerCapture(e.pointerId)
      hush()
      mic.start()
    },
    onPointerUp: () => mic.stop(),
    onPointerCancel: () => mic.stop(),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onKeyDown: (e: React.KeyboardEvent) => {
      // Enter on the focused button: toggle, for keyboards without Space.
      if (e.key !== 'Enter' || e.repeat) return
      e.preventDefault()
      if (mic.listening) mic.stop()
      else {
        hush()
        mic.start()
      }
    },
  }

  // A story scene with everything said: a long silence is a pause too, and
  // the scene goes on. Any sign of you (a key, a touch, the mic) and it waits.
  const resting = !!chat?.scene && live && ready(chat.scene) && !chat.thinking && !chat.partial && !mic.listening && !mic.hearing && !typed
  useEffect(() => {
    if (!resting) return
    let quiet = performance.now()
    const here = () => (quiet = performance.now())
    const t = window.setInterval(() => {
      if (isSpeaking()) here()
      else if (performance.now() - quiet > SILENCE_MS) setChat((c) => c && (c.scene ? { ...c, scene: { ...c.scene, over: true } } : c))
    }, 500)
    const signs = ['keydown', 'pointerdown', 'pointermove'] as const
    for (const e of signs) window.addEventListener(e, here)
    return () => {
      window.clearInterval(t)
      for (const e of signs) window.removeEventListener(e, here)
    }
  }, [resting])

  /** With live replies, a story choice is just something to say: the AI
   *  answers it, and the choices move on to ideas for the next turn. */
  const sayChoice = async (i: number) => {
    const c = useChat.getState().chat
    const s = c && storyChoices(c)
    const ch = s?.choices[i]
    if (!c?.story || !s || !ch) return
    if (s.beat.nodes[ch.to]) setChat({ ...c, story: { ...c.story, node: ch.to } })
    await say(ch.ja)
  }

  // Space to join; in a chat, hold Space (or V) to speak and let go to say
  // it; hold it again for another turn. Escape to leave.
  useEffect(() => {
    const talkKey = (e: KeyboardEvent) => e.code === 'Space' || e.code === 'KeyV' 
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
    const onKey = (e: KeyboardEvent) => {
      if (typing(e)) return
      if (!chat && near && e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        start()
      } else if (chat && (e.key === 'Escape' || (chat.step === 'bye' && (e.code === 'Space' || e.key === 'Enter')))) {
        e.preventDefault()
        end()
      } else if (chat && e.key === '?' && !e.repeat) {
        e.preventDefault()
        huh(muted)
      } else if (chat && chat.step !== 'bye' && !chat.scene?.over && talkKey(e) && mic.supported) {
        // Before the reply list sees it (Space there picks a reply).
        e.preventDefault()
        e.stopPropagation()
        if (e.repeat || chat.thinking || chat.partial || mic.hearing) return
        hush()
        mic.start()
      }
    }
    const onUp = (e: KeyboardEvent) => {
      if (chat && talkKey(e) && !typing(e)) mic.stop()
    }
    // Capture: ahead of the focused reply list.
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('keyup', onUp, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('keyup', onUp, true)
    }
  })

  // While talking: they stand still facing you, you stand still, and the
  // one answering gestures.
  useEffect(() => {
    if (!chat) return
    const ids = chat.group.map((p) => p.id)
    const from = Date.now()
    for (const id of ids) lifeLive.paused.add(id)
    inputLock.on = true
    // The camera comes down over your shoulder (Player.tsx).
    chatView.people = chat.spots
    chatView.speaker = Math.max(0, chat.group.indexOf(chat.person))
    chatView.on = true
    return () => {
      chatView.on = false
      chatView.street = null
      // They walk on from where they stopped, not from where their day
      // says they'd be by now.
      for (const id of ids) {
        lifeLive.paused.delete(id)
        holdUp(id, (Date.now() - from) / 1000)
      }
      inputLock.on = false
      if (lifeLive.speaking?.outing === 'player') lifeLive.speaking = null
    }
  }, [chat?.person.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (chat) lifeLive.speaking = { outing: 'player', person: chat.person.id }
  }, [chat])
  // Their face follows what they say (modeled people, people3d/); a
  // puzzled look while they think about what you said.
  useEffect(() => {
    if (!chat) {
      chatFace.id = ''
      return
    }
    chatFace.id = chat.person.id
    chatFace.expression = chat.thinking ? 'thinking' : expressionFor(chat.line.ja, chat.line.en)
  }, [chat])

  // They say each line out loud, after the player's own line; slowly once
  // the player has said "Huh?".
  const said = chat && !chat.thinking ? chat.line.ja : null
  useEffect(() => {
    const c = useChat.getState().chat
    if (!said || muted || !c) return
    let off = false
    void playerTalk.then(() => {
      const now = useChat.getState().chat
      if (!off && now?.line.ja === said) void speak(said, now.person, undefined, now.slow ? { huh: true, slow: true } : now.scene && isSceneLine(said) ? { huh: true } : {})
    })
    return () => {
      off = true
    }
  }, [said, muted])
  useEffect(() => hush, [])

  if (!chat) {
    if (!near || quiet) return null
    const p = near.person
    const group = near.group.length > 1
    const level = levelOf(bondOf(p.id))
    return (
      <button
        type="button"
        onClick={start}
        className="corner pointer-events-auto flex items-center gap-3 bg-ink/90 px-4 py-2 text-left text-paper frame elevation-sm"
      >
        <Kbd className="text-[0.8em]">Space</Kbd>
        <span className="flex flex-col leading-tight">
          <span className="text-[1.05em]">{group ? '会話に入る' : '話しかける'}</span>
          <span className="text-[0.8em] text-paper-dim">
            {group ? `Join the conversation · ${near.group.map((g) => g.name).join('、')}` : `Talk to ${p.family}${p.name} · ${p.age}, ${p.occupation}`}
          </span>
          {level > 0 && (
            <span className="text-[0.8em] text-accent">
              {LEVEL_NAME[level].ja} · {group ? `${p.name}: ` : ''}
              {LEVEL_NAME[level].en}, met {bondOf(p.id)!.met}× · {ENGLISH_BADGE[englishOf(p).english]}
            </span>
          )}
        </span>
      </button>
    )
  }

  const p = chat.person
  const bye = chat.step === 'bye'
  // With a phone, ask to swap numbers (until you have, or they've said no).
  const canAsk = canSwap && !chat.scene && !chat.contact && !bondOf(chat.person.id)?.contact && !chat.log.some((t) => t.who === 'player' && t.ja === NUMBER_ASK.ja)
  // Worded for who they are and what they'll say next (asks.ts).
  const stock = stockReplies(chat)
  const replies: Fit[] = canAsk ? [...stock, NUMBER_ASK] : stock
  const choose = (i: number) => void say(replies[i].ja, replies[i].step)
  const send = () => {
    const t = typed.trim()
    if (!t) return
    setTyped('')
    void say(t)
  }
  const h = chat.heard
  // The mic is open, or what was said is still being written down.
  const ear = mic.listening || mic.hearing
  // Compact: ask for a tip, ask how they are, or say goodbye; "more" for the rest.
  // In a live story beat the beat's ideas start it off; after that the
  // AI's replies (it knows the beat) fit what was just said, the ideas don't.
  const story = chat.story && !(live && chat.replies?.length) ? storyChoices(chat) : null
  // Live replies come with a few fitting things to say (plus swapping
  // numbers, when that's on offer); scripted chats use the stock list.
  // Until their first answer (the greeting is scripted), a few openers
  // that fit it. Never the last line's replies under a new line: while the
  // rest of a streamed reply comes in, they wait (pending).
  const swap = canAsk ? [NUMBER_ASK] : []
  const pending = live && !!chat.partial
  // A story scene: her recorded lines come with their own answers.
  const sceneSays = chat.scene ? beatReplies(chat.scene) : null
  const fitting: Fit[] | null = sceneSays ?? (!live ? null : chat.replies?.length ? [...chat.replies, ...swap] : chat.scene ? [] : [...liveOpeners(chat), ...swap])
  // Compact: answers to what they asked, then a recommendation, small talk
  // and goodbye; "more" for the rest.
  // Two questions you haven't asked yet (the list puts those first), and
  // goodbye only once you've said something: not as a choice before the
  // chat has started.
  const lead = stock.length - REPLIES.length
  const talked = chat.log.some((t) => t.who === 'player')
  const askIdx = stock.map((f, i) => ({ f, i })).filter(({ f, i }) => i >= lead && f.step !== 'bye' && f.step !== 'english').map(({ i }) => i)
  const byeIdx = stock.findIndex((f, i) => i >= lead && f.step === 'bye')
  const shown = compact && !more ? [...stock.slice(0, lead).map((_, i) => i), ...askIdx.slice(0, talked ? 2 : 3), ...(talked && byeIdx >= 0 ? [byeIdx] : []), ...(canAsk ? [stock.length] : [])] : replies.map((_, i) => i)
  // Already used up when the chat starts: say so up front.
  const out = chat.out ?? (gameOn && !gameLive && !chat.quiet ? 'free-used' : null)
  const freeLeft = !ai && gameLive && !payCard && allowance && allowance.left > 0 && allowance.left <= 10 && !out ? allowance.left : null
  // "Huh?": said again (with furigana), then its English.
  const asked = huhCount(chat)
  const now = shownLine(chat, dict, compact)
  // Romaji under what they say, and on the replies, for players who can't
  // read kana yet (the reading switch, F).
  const helped = romajiOn || !!chat.slow
  const hint = (r: { ja: string; en: string; romaji?: string }) => [helped && (r.romaji || toRomaji(r.ja, dict)), (english || chat.slow) && r.en].filter(Boolean).join(' · ') || undefined
  const tryRomaji = chat.suggest ? chat.suggestHelp?.romaji || toRomaji(chat.suggest, dict) : null
  // Waiting on them: their answer, or the rest of it.
  const busy = chat.thinking || !!chat.partial
  const offer = !busy && chat.offer?.of === chat.line.ja ? chat.offer.mode : null
  // Slow mode on: no "Huh?" (they already speak slowly), just "English?".
  // English mode on: no "English?" (it's already showing).
  const askSlow = !slowMode && asked === 0
  const askEnglish = !english && asked < 2 && (asked === 1 || slowMode)
  // Only one secondary prompt below the current line. Errors and payment
  // take priority, then a mode choice, or a suggested phrase.
  const micError = !busy && !ear && !bye && !chat.error && !out ? mic.error : null
  const canHint = !busy && !chat.scene?.over && !ear && !bye && !chat.error && !out && !micError
  // The next "Huh?" (英語で？) stays up beside the mode offer: a player
  // who's lost wants the English, not a question first.
  const huhButton = canHint && (offer || (!chat.suggest && (askSlow || askEnglish))) && (
    <div className={cn('flex flex-wrap items-center gap-1.5', compact ? 'justify-center' : 'justify-start')}>
      {(askSlow || askEnglish) && <HuhButton asked={askSlow ? 0 : 1} compact={compact} onClick={() => huh(muted)} />}
      {offer && <ModeOffer mode={offer} compact={compact} />}
    </div>
  )
  const dialogue = (
    <div className="flex min-w-0 flex-col gap-2">
      {/* What you said, as the game heard it. On a phone, not the "say it
          again" a Huh? sends for you: the screen is small and you know. */}
      {(ear || (h && !(compact && h.ja === HUH_ASK.ja))) && (
        <div className="corner-sm self-end max-w-[90%] bg-paper px-3 py-1.5 text-ink elevation-sm [&_rt]:text-ink/60">
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-sans text-[0.75em] text-shu">{ear ? '🎤 …' : 'あなた'}</span>
            {!ear && h?.register && <span className="shrink-0 corner-sm border border-ink/30 px-1.5 text-[0.7em] text-ink/70">{REGISTER_TAG[h.register]}</span>}
            <span className="text-[1.1em] leading-[1.8]">
              {ear ? (
                <>
                  {mic.interim && <span className={cn(mic.hearing && 'text-ink/50')}>{mic.interim}</span>}
                  {mic.hearing ? (
                    <span className="ml-1 text-[0.8em] text-ink/50">聞き取り中… catching your words</span>
                  ) : (
                    !mic.interim && <span className="text-ink/50">聞いています… Listening</span>
                  )}
                </>
              ) : (
                <Furigana text={jaSegments(h!.ja, dict)} furigana={furigana} onWord={pickWord(onWord)} />
              )}
            </span>
          </div>
          {!ear && h?.en && english && <p className="text-[0.85em] text-ink/70">“{h.en}”</p>}
          {!ear && h?.as && <p className="text-[0.8em] text-ink/60">Heard as {h.as}.</p>}
          {!ear && h?.tip && <p className="mt-0.5 text-[0.85em] text-ink/80">💡 {h.tip}</p>}
        </div>
      )}
      {compact ? (
        <Subtitle
          speaker={`${p.family}${p.name}`}
          speakerIndex={1}
          text={chat.thinking ? '……' : jaSegments(now.ja, dict)}
          english={chat.thinking ? undefined : now.en}
          showEnglish={english || asked >= 2}
          furigana={(furigana || asked > 0 || !!chat.slow) && !romajiOn}
          romaji={romajiOn && !chat.thinking ? now.romaji : null}
          onWord={pickWord(onWord)}
        >
          {huhButton}
          {bye && (
            <button type="button" onClick={end} className="mt-2 corner-sm bg-ink/85 px-4 py-1 text-[0.85em] text-white/80 hover:bg-ink-3 hover:text-white">
              またね · Walk on ▸
            </button>
          )}
        </Subtitle>
      ) : (
        <DialogueBox
          className="w-full"
          mode="talk"
          speaker={`${p.family}${p.name}`}
          speakerIndex={1}
          text={chat.thinking ? '……' : jaSegments(now.ja, dict)}
          english={chat.thinking ? undefined : now.en}
          showEnglish={english || asked >= 2}
          furigana={furigana || asked > 0}
          typeSpeed={chat.thinking ? 6 : 28}
          more={bye}
          onNext={bye ? end : undefined}
          onWord={pickWord(onWord)}
        />
      )}
      {!compact && huhButton}
      {canHint && !offer && chat.suggest && (
        <button
          type="button"
          onClick={() => void say(chat.suggest)}
          className={cn('self-start px-3 py-1.5 text-left', compact ? 'mx-auto corner-sm bg-ink/85 text-white/90 hover:bg-ink-3' : 'corner-sm bg-coral text-sumi elevation-sm')}
          title="Say this"
        >
          <span className="font-sans text-[0.75em]">Try saying</span>{' '}
          <span className="text-[1.05em]">
            <Furigana text={jaSegments(chat.suggest, dict)} furigana={furigana} />
          </span>
          {/* How to say it and what it means, for players who can't read it yet. */}
          {(tryRomaji || chat.suggestHelp?.en) && (
            <span className="block text-[0.8em] leading-snug opacity-80">
              {tryRomaji && <i>{tryRomaji}</i>}
              {tryRomaji && chat.suggestHelp?.en && ' · '}
              {chat.suggestHelp?.en}
            </span>
          )}
        </button>
      )}
      {chat.error &&
        (chat.retry && !chat.thinking ? (
          <button type="button" onClick={() => void say(chat.retry!)} className="corner-sm bg-shu px-3 py-1.5 text-left text-sm text-white" title="Say it again">
            {chat.error} <span className="font-bold underline">Say 「{chat.retry}」 again</span>
          </button>
        ) : (
          <div className="corner-sm bg-shu px-3 py-1.5 text-sm text-white">{chat.error}</div>
        ))}
      {out && !bye && !ai && allowance && (
        <OutOfFree
          out={out}
          signedIn={allowance.signedIn}
          canSignIn={canSignIn}
          paused={allowance.paused}
          held={allowance.held ?? null}
          price={allowance.yen}
          balance={allowance.balance}
          onPay={() => {
            useTalkSettings.getState().setPayByCard(true)
            setChat((now) => (now ? { ...now, out: null, quiet: true } : now))
          }}
          onSignIn={onSignIn}
          onCharge={onCharge}
          onOwnAi={onAiSettings}
          onDismiss={() => setChat((now) => (now ? { ...now, out: null, quiet: true } : now))}
        />
      )}
      {chatsNotice && (
        <p className={cn('corner-sm bg-ink/70 px-2.5 py-1 text-[0.75em] text-paper-dim', compact ? 'mx-auto text-center' : 'self-start')}>
          {compact ? 'Chats are saved to improve the game. Turn off in Menu › Settings.' : 'Chats are saved to help make the characters better. You can turn this off in the menu under Settings.'}
        </p>
      )}
      {micError && (
        <button type="button" onClick={mic.clearError} className="self-center corner-sm bg-ink/90 px-3 py-2 text-sm text-paper">
          <span role="status">🎤 {micError}</span> <span className="ml-2 underline">Dismiss</span>
        </button>
      )}
    </div>
  )
  return (
    <div
      ref={box}
      data-ui
      className={cn(
        'hud-scroll pointer-events-auto grid max-h-[calc(var(--hud-h)*0.8)] w-full touch-pan-y items-end gap-2 overflow-y-auto overscroll-contain',
        compact && !bye && !chat.scene?.over && 'jg-chat-layout',
      )}
    >
      {dialogue}
      {!bye && !chat.scene?.over && (
        <div className={cn('flex flex-col gap-2 p-2', compact ? 'w-full min-w-0 corner-sm bg-ink/85' : 'corner bg-ink/95 frame')}>
          <div className="flex items-center gap-2">
            {compact ? (
              <CompactTalkRow
                mic={mic}
                holdToTalk={holdToTalk}
                busy={busy}
                typing={keyboard || !mic.supported || !!typed}
                canTalk={mic.supported}
                keyboard={keyboard}
                onKeyboard={() => {
                  const open = !keyboard
                  setKeyboard(open)
                  // Straight into the box (and the phone's keyboard comes up).
                  if (open) requestAnimationFrame(() => field.current?.focus())
                }}
              >
                <input
                  ref={field}
                  className="h-10 w-full min-w-0 corner-sm bg-white/8 px-3 text-white outline-none placeholder:text-paper-dim focus:ring-1 focus:ring-inset focus:ring-accent"
                  value={typed}
                  lang="ja"
                  placeholder="日本語で入力… type it"
                  disabled={busy}
                  tabIndex={keyboard || !mic.supported || typed ? 0 : -1}
                  onChange={(e) => setTyped(e.target.value)}
                  onKeyDown={(e) => {
                    // Not while the IME is still choosing kanji.
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) send()
                    if (e.key === 'Escape') {
                      ;(e.target as HTMLInputElement).blur()
                      if (!typed) setKeyboard(false)
                    }
                    e.stopPropagation()
                  }}
                />
              </CompactTalkRow>
            ) : (
              <>
                {mic.supported && (
                  <Button
                    size="md"
                    variant={mic.listening ? 'primary' : 'gold'}
                    aria-pressed={mic.listening}
                    disabled={busy || mic.hearing}
                    {...holdToTalk}
                    className="touch-none select-none"
                    title="Hold to speak (Japanese, English or both), let go to say it (or hold Space)"
                  >
                    🎤 <span className="hidden sm:inline">{mic.listening ? '話し中… let go to say it' : '押して話す'}</span>
                    {!mic.listening && <Kbd className="hidden text-[0.7em] sm:inline-flex">Space</Kbd>}
                  </Button>
                )}
                <input
                  className="corner-sm h-10 min-w-0 flex-1 bg-ink-3 px-3 text-paper outline-none placeholder:text-paper-dim/70 focus:shadow-[inset_0_0_0_2px_var(--color-coral)]"
                  value={typed}
                  lang="ja"
                  placeholder={mic.supported ? 'または日本語で入力… or type' : '日本語で入力… type in Japanese'}
                  disabled={busy}
                  onChange={(e) => setTyped(e.target.value)}
                  onKeyDown={(e) => {
                    // Not while the IME is still choosing kanji.
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) send()
                    if (e.key === 'Escape') (e.target as HTMLInputElement).blur()
                    e.stopPropagation()
                  }}
                />
              </>
            )}
            {/* Leave any time (Escape on a keyboard; phones had no way out
                but saying goodbye). Kept with the controls, not floating
                over the scene. */}
            <button
              type="button"
              onClick={end}
              aria-label="Leave the conversation"
              title="Leave (Esc)"
              className={cn('h-10 shrink-0 px-3 text-[0.8em]', compact ? 'corner-sm bg-white/8 text-white/80 hover:text-white' : 'corner-sm bg-ink-3 text-paper-dim hover:text-paper')}
            >
              ✕<span className={cn(compact ? 'sr-only' : 'ml-1')}>Leave</span>
            </button>
            {(!compact || ai) && <button
              type="button"
              onClick={onAiSettings}
              className={cn('h-10 shrink-0 px-2 text-[0.75em] leading-tight', compact ? 'corner-sm bg-white/8 text-white/70 hover:text-white' : cn('corner-sm', ai ? 'bg-matcha text-sumi' : 'bg-ink-3 text-paper-dim hover:text-paper'))}
              title={ai ? 'Talking through your own key. Click for settings.' : 'Use your own key, or change how you pay for conversations.'}
            >
              🔑 Own key
            </button>}
          </div>
          {!live && !out && !compact && chat.log.length <= 3 && (
            <p className="px-1 text-[0.75em] text-paper-dim">
              Say or type anything. For now they understand the questions below; with your own key they answer whatever you say.
            </p>
          )}
          {story && live && <p className="px-1 text-[0.75em] text-paper-dim">Ideas: pick one, or say anything.</p>}
          {/* Running low on free replies: say so before they run out, not after. */}
          {freeLeft !== null && (
            <p className="px-1 text-[0.75em] text-paper-dim" aria-live="polite">
              無料 あと{freeLeft}回 · {freeLeft} free {freeLeft === 1 ? 'reply' : 'replies'} left
            </p>
          )}
          {story ? (
            <ChoiceList
              key={`story:${chat.story!.node}:${chat.turn}`}
              autoFocus={!typed}
              numbered
              subtle={compact}
              items={story.choices.map((r) => ({ label: r.ja, hint: hint(r), disabled: busy }))}
              onChoose={(i) => (live ? void sayChoice(i) : storyChoose(i))}
            />
          ) : pending ? (
            // Their line is out; what you could say back is still coming.
            <p className="px-2 py-1 text-[0.8em] text-white/45" aria-live="polite">
              …
            </p>
          ) : fitting ? (
            // Live: a few things to say that fit what they just said.
            <ChoiceList
              key={`fit:${chat.turn}`}
              autoFocus={!typed}
              numbered
              subtle={compact}
              items={fitting.map((r) => ({ label: r.ja, hint: hint(r), disabled: busy }))}
              onChoose={(i) => void say(fitting[i].ja, fitting[i].step === 'number' ? 'number' : undefined)}
            />
          ) : (
            <ChoiceList
              key={`${chat.step}:${chat.turn}:${more}`}
              autoFocus={!typed}
              numbered
              subtle={compact}
              items={shown.map((i) => replies[i]).map((r) => ({ label: r.ja, hint: hint(r), disabled: busy }))}
              onChoose={(i) => choose(shown[i])}
            />
          )}
          {compact && !more && !story && !fitting && (
            <button type="button" onClick={() => setMore(true)} className="self-start min-h-9 px-2 text-[0.85em] text-paper-dim hover:text-accent">
              もっと · more replies
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** "Huh?" under their line: small, so it's there when you need it and easy
 *  to ignore when you don't. Asked once already, it offers the English. */
/** The clean screen's talk row: one wide hold-to-talk button, and a keyboard
 *  button at the end that slides the text box open (mic shrinks to a dot). */
function CompactTalkRow({
  mic,
  holdToTalk,
  busy,
  typing,
  canTalk,
  keyboard,
  onKeyboard,
  children,
}: {
  mic: { listening: boolean; hearing: boolean }
  holdToTalk: React.HTMLAttributes<HTMLButtonElement>
  busy: boolean
  typing: boolean
  canTalk: boolean
  keyboard: boolean
  onKeyboard: () => void
  children: React.ReactNode
}) {
  const slide = 'transition-[flex-grow,opacity] duration-300 ease-out motion-reduce:transition-none'
  return (
    <>
      {canTalk && (
        <button
          type="button"
          aria-pressed={mic.listening}
          disabled={busy || mic.hearing}
          {...holdToTalk}
          title="Hold to speak (Japanese, English or both), let go to say it (or hold Space)"
          aria-label="Hold to speak (Japanese, English or both)"
          style={{ flexGrow: typing ? 0 : 1 }}
          className={cn(
            'flex shrink-0 basis-10 touch-none items-center justify-center gap-2 overflow-hidden corner-sm whitespace-nowrap select-none disabled:opacity-40',
            slide,
            typing ? 'h-10' : 'h-12',
            mic.listening ? 'animate-pulse bg-shu/85 text-white' : typing ? 'bg-white/10 text-white/80 hover:bg-white/20 hover:text-white' : 'bg-ink-2 text-paper frame hover:bg-ink-3',
          )}
        >
          <span className={cn('shrink-0', typing ? 'text-[1em]' : 'text-[1.25em]')}>🎤</span>
          {!typing && (
            <span className="flex min-w-0 items-center gap-1.5 text-[0.95em]">
              {mic.listening ? (
                <span>話し中… let go to say it</span>
              ) : mic.hearing ? (
                <span className="text-white/70">聞いています…</span>
              ) : (
                <>
                  <span className="font-bold">押して話す</span>
                  <span className="text-white/75">Hold to talk</span>
                  <span className="hidden items-center gap-1 text-[0.85em] text-white/60 pointer-fine:inline-flex">
                    or hold <Kbd className="text-[0.85em]">Space</Kbd>
                  </span>
                </>
              )}
            </span>
          )}
        </button>
      )}
      <div style={{ flexGrow: typing ? 1 : 0 }} className={cn('min-w-0 basis-0 overflow-hidden', slide, typing ? 'opacity-100' : 'pointer-events-none opacity-0')} aria-hidden={!typing}>
        {children}
      </div>
      {canTalk && (
        <button
          type="button"
          onClick={onKeyboard}
          aria-pressed={keyboard}
          aria-label={keyboard ? 'Hide the text box' : 'Type instead'}
          title={keyboard ? 'Hide the text box' : 'Type instead'}
          className={cn(
            // Same height as the button beside it: the wide talk button, or the text box.
            'grid shrink-0 place-items-center corner-sm transition-colors',
            typing ? 'size-10' : 'size-12',
            keyboard ? 'bg-coral text-sumi' : 'bg-white/8 text-white/70 hover:bg-white/20 hover:text-white',
          )}
        >
          <KeyboardIcon />
        </button>
      )}
    </>
  )
}

function KeyboardIcon() {
  return (
    <svg viewBox="0 0 24 24" width="1.2em" height="1.2em" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
      <path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M6.5 13.5h.01M17 13.5h.01M9.5 14h5" />
    </svg>
  )
}

export function HuhButton({ asked, compact, onClick }: { asked: number; compact: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={asked ? 'Still lost? Show the English (?)' : 'Didn’t catch that? Ask them to say it again, slowly (?)'}
      className={cn(
        'mt-1.5 inline-flex min-h-9 items-center gap-1.5 corner-sm px-3 py-1 text-[0.85em] transition-colors',
        compact ? 'frame bg-ink-2 text-paper hover:bg-ink-3' : 'corner-sm self-start bg-ink/80 text-paper-dim hover:text-paper',
      )}
    >
      {asked ? (
        <>
          <span lang="ja">英語で？</span>
          <span className="text-[0.85em] opacity-75">English</span>
        </>
      ) : (
        <>
          <span lang="ja">え？</span>
          <span className="text-[0.85em] opacity-75">Huh?</span>
        </>
      )}
    </button>
  )
}

const OFFERS = {
  slow: { ja: 'ゆっくりモードにする？', en: 'Turn on slow mode?', why: 'Everyone speaks slowly and simply, in every chat.' },
  english: { ja: '英語モードにする？', en: 'Turn on English mode?', why: 'English under everything people say.' },
}

/** "Keep this on?" after a "Huh?": slow mode, then English mode. */
export function ModeOffer({ mode, compact, onAnswer = answerOffer }: { mode: 'slow' | 'english'; compact: boolean; onAnswer?: (yes: boolean) => void }) {
  const o = OFFERS[mode]
  return (
    <div
      role="group"
      aria-label={o.en}
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 text-[0.85em]',
        compact ? 'corner-sm bg-ink/90 text-paper' : 'corner-sm bg-ink/90 text-paper elevation-sm',
      )}
    >
      <span className="flex flex-col leading-tight" title={o.why}>
        <span>
          <span lang="ja">{o.ja}</span> <span className="opacity-80">{o.en}</span>
        </span>
        {!compact && <span className="text-[0.85em] opacity-60">{o.why}</span>}
      </span>
      <span className="flex gap-1.5">
        <button type="button" onClick={() => onAnswer(true)} className="corner-sm bg-coral px-3 py-0.5 text-sumi hover:brightness-110">
          うん · Yes
        </button>
        <button type="button" onClick={() => onAnswer(false)} className={cn('corner-sm px-3 py-0.5', compact ? 'bg-white/10 hover:bg-white/20' : 'bg-paper/10 hover:bg-paper/20')}>
          Not now
        </button>
      </span>
    </div>
  )
}

/** Why free replies are held back (worker/abuse.ts), in the player's words. */
const HELD: Record<NonNullable<AiAllowance['held']>, { ja: string; en: string }> = {
  email: { ja: 'いつものメールアドレスでどうぞ', en: 'Free conversations need an account with your usual email address, not a throwaway one.' },
  network: { ja: '今週の無料分は終わりました', en: 'Accounts on this network have had their free conversations this week.' },
  busy: { ja: 'ただいま混み合っています', en: 'Lots of people are talking right now; free conversations are back within the hour.' },
  blocked: { ja: '明日までお休みです', en: 'Conversations are off from this network until tomorrow.' },
}

/** Shown when the game's AI stops answering mid-chat: what happened, and
 *  the ways to keep going (pay from the card, sign in, own AI). */
function OutOfFree({
  out,
  signedIn,
  canSignIn,
  paused,
  held,
  price,
  balance,
  onPay,
  onSignIn,
  onCharge,
  onOwnAi,
  onDismiss,
}: {
  out: Out
  signedIn: boolean
  canSignIn: boolean
  paused: boolean
  held: AiAllowance['held']
  price: number
  balance: number | null
  onPay: () => void
  onSignIn: () => void
  onCharge: () => void
  onOwnAi: () => void
  onDismiss: () => void
}) {
  const low = out === 'low' || (balance ?? 0) < price
  if (out === 'human')
    return (
      <div className="corner-sm flex flex-col gap-2 bg-paper px-3 py-2 text-ink elevation-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[1.05em]">確認できませんでした</p>
            <p className="text-[0.85em] text-ink/70">
              The quick human check didn’t load (an ad blocker or your network may block challenges.cloudflare.com), so they answered from the script. Say something and it tries again.
            </p>
          </div>
          <button type="button" onClick={onDismiss} className="shrink-0 px-1 text-ink/50 hover:text-ink" aria-label="Close">
            ✕
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={onOwnAi}>
            🔑 Use your own key
          </Button>
        </div>
      </div>
    )
  const title =
    out === 'low'
      ? { ja: 'カードの残高が足りません', en: `Your card is low. A reply costs ${yen(price)}.` }
      : paused
        ? { ja: '無料の会話は明日まで休み', en: 'Free conversations are paused until tomorrow.' }
        : held
          ? HELD[held]
          : { ja: '無料の会話はここまで', en: 'That’s all your free conversations.' }
  return (
    <div className="corner-sm flex flex-col gap-2 bg-paper px-3 py-2 text-ink elevation-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[1.05em]">{title.ja}</p>
          <p className="text-[0.85em] text-ink/70">
            {title.en} {paused && out !== 'low' ? 'Until midnight Tokyo time t' : 'For now t'}hey answer the questions below. To keep talking freely:
          </p>
        </div>
        <button type="button" onClick={onDismiss} className="shrink-0 px-1 text-ink/50 hover:text-ink" aria-label="Close" title="Keep to the questions below">
          ✕
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {!signedIn ? (
          canSignIn && (
            <Button size="sm" variant="primary" onClick={onSignIn}>
              Create an account: {FREE_ACCOUNT} more free
            </Button>
          )
        ) : low ? (
          <Button size="sm" variant="primary" onClick={onCharge}>
            🐸 Charge card{balance !== null ? ` (${yen(balance)})` : ''}
          </Button>
        ) : (
          <Button size="sm" variant="primary" onClick={onPay}>
            🐸 Pay {yen(price)} a reply from card ({yen(balance ?? 0)})
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={onOwnAi}>
          🔑 Use your own key
        </Button>
      </div>
    </div>
  )
}
