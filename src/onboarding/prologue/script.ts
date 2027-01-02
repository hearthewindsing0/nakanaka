// The prologue: the short first-person scene a new game opens on, before
// the character creator. A Japanese person who speaks English (your
// seatmate on the plane into Haneda, or the driver of your taxi from the
// airport) asks why you've come to Tokyo and whether you speak any
// Japanese. Your two answers choose how the game starts (state/start.ts)
// and how much help it gives you with Japanese.
//
// Lines are in English, voiced in the speaker's ElevenLabs voice by the
// Worker the first time anyone hears them (worker/say.ts allows exactly
// the lines below). `ja` lines are said in Japanese with the English
// under them.

export type Why = 'study' | 'friend' | 'job' | 'adventure'
export type Level = 'none' | 'little' | 'getby' | 'fluent'
export type PrologueId = 'plane' | 'taxi'

export interface Line {
  en: string
  /** Cut back to the view when the speaker points something out. */
  look?: 'out' | 'them'
  /** Said in Japanese (English shown under it). */
  ja?: string
  /** Romaji for the Japanese, for players who can't read kana. */
  romaji?: string
  expression?: 'happy' | 'laughing' | 'surprised' | 'thinking' | 'neutral'
}

export const WHY_OPTIONS: { v: Why; label: string }[] = [
  { v: 'study', label: 'I’m here to study Japanese.' },
  { v: 'friend', label: 'Visiting a friend.' },
  { v: 'job', label: 'Work. I’m starting a new job.' },
  { v: 'adventure', label: 'No plan. Just an adventure.' },
]

export const LEVEL_OPTIONS: { v: Level; label: string; lang?: 'ja'; hint?: string }[] = [
  { v: 'none', label: 'Not a word, honestly.' },
  { v: 'little', label: 'A little. Konnichiwa, arigatō…' },
  { v: 'getby', label: 'I can get by.' },
  // Answering in Japanese is the tell. (少し話せます read as humbler than
  // "I can get by", though it's the most fluent choice.)
  { v: 'fluent', label: 'はい、日本語で大丈夫ですよ。', lang: 'ja', hint: 'Yes, Japanese is fine.' },
]

export interface Script {
  id: PrologueId
  /** Who's talking to you. */
  speaker: { name: string; kana: string; id: string; gender: 'female' | 'male'; age: number; voice: string }
  intro: Line[]
  askWhy: Line
  whyReply: Record<Why, Line>
  askLevel: Line
  levelReply: Record<Level, Line>
  /** Tokyo has so much to do: said just before the montage of it
   *  (Montage.tsx). Japanese for fluent players. */
  tokyo: Line
  tokyoJa: Line
  /** A pointer toward your first goal. */
  handoff: Record<Why, Line>
  /** The last line, as the scene ends (Japanese for fluent players). */
  last: Line
  lastJa: Line
}

export const PLANE: Script = {
  id: 'plane',
  speaker: { name: 'Nodoka', kana: 'のどか', id: 'c005-nodoka', gender: 'female', age: 33, voice: '九州そら' },
  intro: [
    { en: 'Sorry, I have to ask. Is this your first time? You’ve been glued to that window.', expression: 'happy' },
    { en: 'Look, that’s Tokyo down there. We land at Haneda in about ten minutes.', look: 'out' },
  ],
  askWhy: { en: 'So you’re headed to Tokyo! What for?', expression: 'happy' },
  whyReply: {
    study: { en: 'Oh, good for you! It’s hard, but people will love that you’re trying.', expression: 'happy' },
    friend: { en: 'Lucky! A friend who knows the city is the best guidebook there is.', expression: 'happy' },
    job: { en: 'A new job in Tokyo? Brave. The trains at eight in the morning will test you.', expression: 'laughing' },
    adventure: { en: 'No plan? I love that. Just… be a little careful in Roppongi at night.', expression: 'laughing' },
  },
  askLevel: { en: 'Do you speak any Japanese?', expression: 'thinking' },
  levelReply: {
    none: { en: 'That’s OK, everyone starts somewhere. Here’s your first word: daijōbu. It means “it’s fine.” You’ll hear it ten times a day.', expression: 'happy' },
    little: { en: 'Konnichiwa is a great start! People will help you more than you think.', expression: 'happy' },
    getby: { en: 'Oh, nice! Then don’t let people switch to English on you. Make them talk Japanese.', expression: 'laughing' },
    fluent: { en: 'Wow, you’re good! Shall we talk in Japanese, then?', ja: 'えっ、上手ですね！じゃあ、日本語で話しましょうか。', romaji: 'E, jōzu desu ne! Jā, nihongo de hanashimashō ka.', expression: 'surprised' },
  },
  tokyo: { en: 'You’re going to love it. There’s so much to do in Tokyo. Bars, clubs, classes, ramen at two in the morning, friends you haven’t met yet…', expression: 'happy' },
  tokyoJa: { en: 'Tokyo has so much to do. Drinking, dancing, eating… you’ll never be bored.', ja: '東京は楽しいことがいっぱいありますよ。飲んだり、踊ったり、食べたり…退屈しませんよ。', romaji: 'Tōkyō wa tanoshii koto ga ippai arimasu yo. Nondari, odottari, tabetari… taikutsu shimasen yo.', expression: 'happy' },
  handoff: {
    study: { en: 'There’s a little language school in Roppongi, UJS. They do trial lessons in the afternoon. You should go!' },
    friend: { en: 'Are you meeting in Roppongi? Then it’s ALMOND, by the crossing. Everybody meets at ALMOND.' },
    job: { en: 'If work gets too much, Tonchan near Roppongi Crossing does the best lunch set. I’m there every Tuesday.' },
    adventure: { en: 'Start at Roppongi Crossing. Something always happens there.', expression: 'happy' },
  },
  last: { en: 'Oh, we’re landing! Welcome to Tokyo.', expression: 'happy' },
  lastJa: { en: 'Welcome to Tokyo!', ja: '東京へようこそ！', romaji: 'Tōkyō e yōkoso!', expression: 'happy' },
}

export const TAXI: Script = {
  id: 'taxi',
  speaker: { name: 'Mr Ishida', kana: '石田さん', id: 'prologue-ishida', gender: 'male', age: 64, voice: '麒ヶ島宗麟' },
  intro: [
    { en: 'Haneda to Roppongi, OK! Seatbelt, please.', expression: 'happy' },
    { en: 'First time in Tokyo? Look, look! Rainbow Bridge!', look: 'out', expression: 'laughing' },
  ],
  askWhy: { en: 'So, what brings you to Tokyo, my friend?', expression: 'happy' },
  whyReply: {
    study: { en: 'Japanese study! Very good. I study English, you study Japanese. Fair deal!', expression: 'laughing' },
    friend: { en: 'A friend in Roppongi? Ha! Then you’ll be out late. Tokyo never sleeps.', expression: 'laughing' },
    job: { en: 'New job! Ganbatte! Salaryman life, eh? Karaoke with the boss!', expression: 'laughing' },
    adventure: { en: 'Adventure! Like Indiana Jones! Roppongi is very good for adventure.', expression: 'laughing' },
  },
  askLevel: { en: 'And you speak Japanese?', expression: 'thinking' },
  levelReply: {
    none: { en: 'No problem! Repeat after me: arigatō. That means thank you. Very useful!', expression: 'happy' },
    little: { en: 'Good, good! Little by little. Sukoshi zutsu, we say.', expression: 'happy' },
    getby: { en: 'Oh! Then you don’t need my English. But I like to practise, OK?', expression: 'laughing' },
    fluent: { en: 'Oh, amazing! Japanese it is, then.', ja: 'おお、すごい！じゃあ、日本語でいきましょう。', romaji: 'Ō, sugoi! Jā, nihongo de ikimashō.', expression: 'surprised' },
  },
  tokyo: { en: 'Tokyo, my friend… every night, a new adventure! Drinking, dancing, karaoke, ramen at three in the morning. So much to do!', expression: 'laughing' },
  tokyoJa: { en: 'In Tokyo, every night is an adventure! Drink, dance, eat!', ja: '東京はね、毎晩が冒険ですよ！飲んで、踊って、食べて！', romaji: 'Tōkyō wa ne, maiban ga bōken desu yo! Nonde, odotte, tabete!', expression: 'laughing' },
  handoff: {
    study: { en: 'But first, dinner with your friend! Gonpachi, good taste. Big wooden izakaya, down the hill. School can wait.' },
    friend: { en: 'Your friend is waiting at Gonpachi? Good taste! Big wooden izakaya, down the hill. You can’t miss it.', expression: 'happy' },
    job: { en: 'Work is Monday. Tonight, your friend is at Gonpachi! Big wooden izakaya, down the hill. Eat the skewers.', expression: 'happy' },
    adventure: { en: 'Start at Gonpachi, with your friend. Big wooden izakaya, down the hill. And watch out for the guys with flyers! Ha.', expression: 'laughing' },
  },
  last: { en: 'Look, Roppongi Crossing! Almost there. I’ll drop you by Gonpachi. Ganbatte!', look: 'out', expression: 'happy' },
  lastJa: { en: 'Look, Roppongi Crossing. Gonpachi’s just ahead. Good luck!', look: 'out', ja: 'ほら、六本木交差点です。権八は、もうすぐですよ。頑張って！', romaji: 'Hora, Roppongi kōsaten desu. Gonpachi wa, mō sugu desu yo. Ganbatte!', expression: 'happy' },
}

export const SCRIPTS: Record<PrologueId, Script> = { plane: PLANE, taxi: TAXI }

/** One step of the conversation. */
export type Step = { kind: 'line'; line: Line } | { kind: 'ask'; q: 'why' | 'level'; line: Line } | { kind: 'montage' } | { kind: 'end' }

/** The conversation so far, given the answers so far: it stops at the
 *  next unanswered question. */
export function stepsFor(s: Script, why: Why | null, level: Level | null): Step[] {
  const out: Step[] = s.intro.map((line) => ({ kind: 'line', line }))
  out.push({ kind: 'ask', q: 'why', line: s.askWhy })
  if (!why) return out
  out.push({ kind: 'line', line: s.whyReply[why] })
  out.push({ kind: 'ask', q: 'level', line: s.askLevel })
  if (!level) return out
  out.push({ kind: 'line', line: s.levelReply[level] })
  out.push({ kind: 'line', line: level === 'fluent' ? s.tokyoJa : s.tokyo })
  out.push({ kind: 'montage' })
  out.push({ kind: 'line', line: s.handoff[why] })
  out.push({ kind: 'line', line: level === 'fluent' ? s.lastJa : s.last })
  out.push({ kind: 'end' })
  return out
}

/** Every line a prologue can say: what the Worker may voice (worker/say.ts). */
export const PROLOGUE_LINES: { voice: string; text: string; lang: 'en' | 'ja' }[] = Object.values(SCRIPTS).flatMap((s) => {
  const all = [...s.intro, s.askWhy, ...Object.values(s.whyReply), s.askLevel, ...Object.values(s.levelReply), s.tokyo, s.tokyoJa, ...Object.values(s.handoff), s.last, s.lastJa]
  return all.map((l) => (l.ja ? { voice: s.speaker.voice, text: l.ja, lang: 'ja' as const } : { voice: s.speaker.voice, text: l.en, lang: 'en' as const }))
})

/** What the line says out loud. */
export const spoken = (l: Line) => l.ja ?? l.en

/** Your first goal, shown once you're on the street. */
export const GOALS: Record<Why, { title: string; body: string }> = {
  study: { title: 'UJS日本語学校', body: 'Find the UJS language school near Roppongi-itchome and ask about a trial lesson.' },
  friend: { title: 'アーモンドで待ち合わせ', body: 'Meet your friend outside ALMOND, by Roppongi Crossing.' },
  job: { title: 'はじめての六本木', body: 'Get to know your new neighbourhood. Tonchan, near the crossing, does lunch.' },
  adventure: { title: '六本木交差点', body: 'Roppongi Crossing. See what happens.' },
}
