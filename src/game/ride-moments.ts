// Small things that happen to you on the train, with a choice of what to
// say: an older woman gets on and you could give up your seat, someone
// asks whether this train goes to Ginza, a man who nodded off asks where
// you are, someone behind you at a packed door needs to get off, a phone
// rings. Their lines are voiced ahead of time with the stock lines
// (scripts/street-lines.mjs: momentLines), so each speaker has one voice.
import { HIBIYA, ROPPONGI, isOpen, stopAfter, terminus, type Dir } from './hibiya'

export interface MomentLine {
  ja: string
  en: string
}

export interface MomentChoice {
  /** What you say (or do, when ja is empty). */
  ja: string
  en: string
  /** Their answer. */
  reply?: MomentLine
  /** Someone else's, after (the passenger who gives up their seat). */
  then?: { voice: string; line: MomentLine; reply?: MomentLine }
  /** You give them your seat. */
  seat?: boolean
  /** How it went, for the note after. */
  verdict?: 'good' | 'wrong' | 'neutral'
}

export interface Moment {
  id: string
  voice: string
  /** Who they are, for drawing them and the speaker label. */
  who: { name: string; en: string; female: boolean; age: number; tag?: 'elder' | 'maternity' }
  /** What happens, in English, before anyone speaks. */
  scene: string
  /** What they say first, if anything. */
  ask?: MomentLine
  choices: MomentChoice[]
  /** A short note on the language or manners. */
  note: string
}

const L = (ja: string, en: string): MomentLine => ({ ja, en })

const ELDER = '東北イタコ'
const STRANGER = '雀松朱司'

/** An older woman gets on and stands in front of you. She may say no. */
export function elderMoment(declines: boolean): Moment {
  const thanks = declines ? L('いえいえ、大丈夫ですよ。すぐ降りますから。', 'Oh no, I’m fine. I’m getting off soon.') : L('あら、すみません。ありがとうございます。', 'Oh, how kind. Thank you very much.')
  return {
    id: declines ? 'elder-declines' : 'elder',
    voice: ELDER,
    who: { name: 'おばあさん', en: 'older woman', female: true, age: 76, tag: 'elder' },
    scene: 'An older woman with a shopping bag got on. There are no free seats, and she’s standing right in front of you, holding the strap.',
    choices: [
      { ja: 'どうぞ、座ってください。', en: 'Please, have a seat.', reply: thanks, seat: !declines, verdict: 'good' },
      { ja: 'よかったら、どうぞ。', en: 'Go ahead, if you’d like.', reply: thanks, seat: !declines, verdict: 'good' },
      {
        ja: '',
        en: '(Stay seated)',
        then: { voice: STRANGER, line: L('どうぞ。', 'Here, please.'), reply: L('すみませんねえ。ありがとう。', 'So sorry. Thank you.') },
        verdict: 'neutral',
      },
    ],
    note: '席を譲る (せきをゆずる) is to give up your seat. A quiet どうぞ is all it takes. Some older people say no so as not to be a bother: 大丈夫です、すぐ降りますから. If they do, just say そうですか and stay put.',
  }
}

/** A pregnant woman with a maternity badge on her bag. */
export function maternityMoment(): Moment {
  const thanks = L('ありがとうございます。助かります。', 'Thank you. That really helps.')
  return {
    id: 'maternity',
    voice: '冥鳴ひまり',
    who: { name: '女性', en: 'woman', female: true, age: 31, tag: 'maternity' },
    scene: 'A woman with a pink マタニティマーク (maternity mark) tag on her bag got on and is standing in front of you.',
    choices: [
      { ja: 'あの、よかったらどうぞ。', en: 'Um, please take my seat.', reply: thanks, seat: true, verdict: 'good' },
      { ja: 'どうぞ。', en: 'Here you go.', reply: thanks, seat: true, verdict: 'good' },
      { ja: '', en: '(Stay seated)', then: { voice: STRANGER, line: L('どうぞ、座ってください。', 'Please, sit down.'), reply: thanks }, verdict: 'neutral' },
    ],
    note: 'The pink マタニティマーク says “there’s a baby inside”: early on, a pregnancy doesn’t show, so the tag asks for a seat for you. Priority seats are 優先席 (ゆうせんせき), but you can offer any seat.',
  }
}

/** Stations someone might ask about, either side of Roppongi. */
const ASKED = ['銀座', '秋葉原', '上野', '築地', '恵比寿', '中目黒', '日比谷', '六本木']

/** Someone visiting Tokyo asks whether this train goes to a station. */
export function whichWayMoment(dir: Dir, at: number, pick: number): Moment {
  const options = ASKED.map((ja) => HIBIYA.findIndex((s) => s.ja === ja)).filter((i) => i >= 0 && i !== at && isOpen(i))
  const target = options[pick % options.length]
  const s = HIBIYA[target]
  const ahead = (target - at) * dir > 0
  let stops = 0
  for (let k = at; k !== target && k >= 0; k = stopAfter(k, target > at ? 1 : -1)) stops++
  const yes = L('よかった。ありがとうございます。', 'Phew. Thank you.')
  const turn = L('えっ、反対ですか！ありがとうございます、次で降ります。', 'What, the other way? Thank you, I’ll get off at the next one.')
  const unsure = L('あ、すみません。', 'Oh, sorry.')
  return {
    id: `which-way:${s.ja}`,
    voice: '春日部つむぎ',
    who: { name: '旅行者', en: 'visitor', female: true, age: 20 },
    scene: 'A young woman with a suitcase, looking at the map over the door, turns to you.',
    ask: L(`すみません、この電車、${s.ja}に行きますか？`, `Excuse me, does this train go to ${s.en}?`),
    choices: [
      { ja: 'はい、行きますよ。', en: 'Yes, it does.', reply: ahead ? yes : L('ありがとうございます。', 'Thank you.'), verdict: ahead ? 'good' : 'wrong' },
      { ja: 'いいえ、反対方向ですよ。', en: 'No, that’s the other direction.', reply: ahead ? L('あれ、そうですか…。あ、でも、地図だと行くみたいです。', 'Oh, really...? Oh, but the map says it does.') : turn, verdict: ahead ? 'wrong' : 'good' },
      { ja: 'すみません、わかりません。', en: 'Sorry, I don’t know.', reply: unsure, verdict: 'neutral' },
    ],
    note: ahead
      ? `${s.ja}は${stops}駅目です: ${s.en} is ${stops} stop${stops > 1 ? 's' : ''} from ${HIBIYA[at].en}, this way. 〜に行きますか？ asks if a train goes somewhere; 〜駅目 counts the stops.`
      : `${s.en} is the other way: this train is going toward ${HIBIYA[terminus(dir)].en}. 反対方向 (はんたいほうこう) is the opposite direction; for ${s.en}, cross to the other platform.`,
  }
}

/** A man who nodded off wakes up and asks where you are. */
export function whereMoment(at: number, next: number): Moment {
  const n = HIBIYA[next]
  const a = HIBIYA[at]
  const thanks = L('あ、どうも。助かりました。', 'Ah, thanks. That helps.')
  return {
    id: 'where',
    voice: '麒ヶ島宗麟',
    who: { name: '男性', en: 'man', female: false, age: 61 },
    scene: 'The man next to you wakes with a start and looks around.',
    ask: L('すみません、今どこですか？', 'Excuse me, where are we now?'),
    choices: [
      { ja: `次は${n.ja}ですよ。`, en: `The next stop is ${n.en}.`, reply: thanks, verdict: 'good' },
      { ja: `さっき${a.ja}を出ました。`, en: `We just left ${a.en}.`, reply: thanks, verdict: 'good' },
      { ja: 'すみません、わかりません。', en: 'Sorry, I don’t know.', reply: L('あ、いえいえ。', 'Oh, no worries.'), verdict: 'neutral' },
    ],
    note: '今どこですか？ Where are we now? Answer with 次は〜です (next is ...) or さっき〜を出ました (we just left ...). The screens over the doors always show the next station.',
  }
}

/** At a packed door, someone behind you needs to get off. */
export function getOffMoment(): Moment {
  return {
    id: 'get-off',
    voice: '玄野武宏',
    who: { name: '会社員', en: 'office worker', female: false, age: 27 },
    scene: 'The car is packed. The doors open, and someone behind you is trying to get out.',
    ask: L('すみません、降ります！', 'Excuse me, getting off!'),
    choices: [
      { ja: 'あ、すみません。', en: 'Oh, sorry. (Step aside)', reply: L('すみません。', 'Sorry.'), verdict: 'good' },
      { ja: '', en: '(Step out onto the platform and back on)', reply: L('ありがとうございます。', 'Thank you.'), verdict: 'good' },
      { ja: '', en: '(Don’t move)', reply: L('すみません、通ります…。', 'Sorry, coming through...'), verdict: 'wrong' },
    ],
    note: 'すみません、降ります: excuse me, I’m getting off. At rush hour, people by the doors step out onto the platform to let others off, then get back on first.',
  }
}

/** A phone rings; they answer it under their breath. */
export function phoneMoment(): Moment {
  return {
    id: 'phone',
    voice: '青山龍星',
    who: { name: '会社員', en: 'office worker', female: false, age: 44 },
    scene: 'A phone buzzes. The man beside you answers it, hand over his mouth.',
    ask: L('もしもし。…すみません、今電車なので、降りたらかけ直します。はい、失礼します。', 'Hello... Sorry, I’m on the train, I’ll call you back when I get off. Yes, bye.'),
    choices: [{ ja: '', en: '(Carry on)', verdict: 'neutral' }],
    note: 'Talking on the phone on the train is bad manners in Japan. People keep it to a whisper: 今電車なので、かけ直します (I’m on the train, I’ll call back). 失礼します is a polite goodbye on the phone.',
  }
}

/** Every line anyone in a moment says, with their voice, for voicing. */
export function momentLines(): [string, string][] {
  const out: [string, string][] = []
  const add = (voice: string, l?: MomentLine) => l && out.push([voice, l.ja])
  const all: Moment[] = [elderMoment(false), elderMoment(true), maternityMoment(), getOffMoment(), phoneMoment()]
  for (const dir of [1, -1] as Dir[]) for (let k = 0; k < ASKED.length; k++) all.push(whichWayMoment(dir, ROPPONGI, k), whichWayMoment(dir, ROPPONGI + dir, k))
  for (const m of all) {
    add(m.voice, m.ask)
    for (const c of m.choices) {
      add(m.voice, c.reply)
      if (c.then) {
        add(c.then.voice, c.then.line)
        add(m.voice, c.then.reply)
      }
    }
  }
  return out
}
