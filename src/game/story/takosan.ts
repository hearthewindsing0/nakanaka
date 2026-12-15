import { planOpen, tokyoMidnight } from './engine'
import type { Arc } from './types'

// Tako-san (たこさん): manager and main bartender of Ant 'n Bee, the
// basement craft beer bar. Super warm, only a little English, slow simple
// Japanese with lots of encouragement (storylines design doc, "Second arc").
// Henry, 2026-12-15: keep the name, it isn't a real person's.
// Beats 1 and 2 are written; the arc waits at beat 3 (いつもの？) for now.

/** She's the bartender behind the counter (Interiors.tsx), so she keeps
 *  that figure's id: bonds made with the bartender before carry over. */
export const TAKO_ID = 'room:antnbee:staff'

const H = 3600_000

/** Keg night: from 17:00 next Thursday (Tokyo) until 2:00 that night. */
function kegNight(now: number) {
  const today = tokyoMidnight(now)
  const weekday = new Date(now + 9 * H).getUTCDay()
  // The coming Thursday, a week on if it's Thursday already.
  const days = (4 - weekday + 7) % 7 || 7
  const thu = today + days * 24 * H
  return { place: 'antnbee', placeJa: 'アントンビー', placeEn: 'Ant ’n Bee', from: thu + 17 * H, to: thu + 26 * H, what: 'Keg night at Ant ’n Bee (Thursday, from 5 PM)' }
}

export const TAKO_ARC: Arc = {
  id: 'takosan',
  person: TAKO_ID,
  first: 'pint',
  beats: {
    pint: {
      id: 'pint',
      title: 'First pint',
      at: { place: 'antnbee', inside: 'antnbee' },
      // Whenever you come down the stairs: she's always behind the bar.
      when: () => true,
      start: (c) => (c.flags.has('met') ? 'again' : 'start'),
      live: {
        goal: (c) =>
          `You're Tako-san, behind the counter of your bar. ${c.flags.has('met') ? 'The player has been in before; you remember their face.' : 'A new face has just come down the stairs, a foreigner.'} You help them order with gestures, a word or two of English and slow, simple Japanese, teach them 乾杯 and おすすめ, and mention the new keg arriving Thursday so they'll come back.`,
        points: [
          'Welcome them warmly and help them pick a beer; sizes are S, M, L and a pitcher, and you can recommend one (おすすめ)',
          'Teach them to say 乾杯 when the beer comes, and say it with them',
          'Ask where they’re from, and be delighted whatever they answer',
          'Tell them a new keg from a Hokkaido brewery arrives this Thursday, and invite them to come try it',
        ],
        endings: {
          keg: 'they said they’d come back for the new keg on Thursday (or seemed keen to)',
          brief: 'they left without making any plan to come back, or were cold to you',
        },
      },
      nodes: {
        again: {
          say: { ja: 'あ、また来てくれたの！うれしい〜。今日は何にする？', en: 'Oh, you came back! I’m so happy. What’ll it be today?' },
          choices: [
            { ja: 'おすすめは何ですか？', en: 'What do you recommend?', to: 'osusume', tone: 1 },
            { ja: 'こんばんは、たこさん！', en: 'Good evening, Tako-san!', to: 'osusume', tone: 2 },
          ],
        },
        start: {
          say: { ja: 'いらっしゃいませ〜！Beer？ビール、何にしますか？', en: 'Welcome! Beer? What beer would you like?' },
          choices: [
            { ja: 'おすすめは何ですか？', en: 'What do you recommend?', to: 'osusume', tone: 1 },
            { ja: 'Um… English menu?', en: '(in English)', to: 'english' },
            { ja: 'ビールをください。', en: 'A beer, please.', to: 'size', tone: 1 },
          ],
        },
        english: {
          say: { ja: 'English…ごめんね、ちょっとだけ！This… IPA, Pale Ale… おすすめ、言える？「おすすめは？」', en: 'English… sorry, just a little! This… IPA, Pale Ale… Can you say おすすめ? “おすすめは？” (what do you recommend?)' },
          choices: [{ ja: 'おすすめは？', en: 'What do you recommend?', to: 'osusume', tone: 2 }],
        },
        osusume: {
          say: { ja: '今日のおすすめは、このペールエール！飲みやすくて、香りがいいの。サイズは？S、M、L？', en: 'Today I’d go for this pale ale! Easy to drink, and it smells great. What size? S, M, L?' },
          choices: [
            { ja: 'Mでお願いします。', en: 'An M, please.', to: 'kanpai', tone: 1 },
            { ja: 'Lで！', en: 'Large!', to: 'kanpai', tone: 1 },
            { ja: 'Sでお願いします。', en: 'An S, please.', to: 'kanpai', tone: 1 },
          ],
        },
        size: {
          say: { ja: 'はーい！どのビール？サイズは？…わからなかったら、おすすめにする？', en: 'Sure! Which beer? What size? …If you’re not sure, want my recommendation?' },
          choices: [{ ja: 'はい、おすすめで！', en: 'Yes, your pick!', to: 'osusume', tone: 1 }],
        },
        kanpai: {
          say: { ja: 'はい、どうぞ！日本では飲む前に「乾杯！」って言うの。一緒に…せーの！', en: 'Here you go! In Japan we say 乾杯! before drinking. Together… ready, go!' },
          choices: [{ ja: '乾杯！', en: 'Cheers!', to: 'where', tone: 2 }],
        },
        where: {
          say: { ja: '乾杯〜！あはは、上手！どこから来たの？', en: 'Cheers! Haha, nice! Where are you from?' },
          choices: [
            { ja: 'アメリカから来ました。', en: 'I’m from the US.', to: 'thursday', tone: 1 },
            { ja: 'イギリスから来ました。', en: 'I’m from the UK.', to: 'thursday', tone: 1 },
            { ja: 'ひみつです。', en: 'It’s a secret.', to: 'thursday' },
          ],
        },
        thursday: {
          say: { ja: 'へえ〜、いいね！あ、そうだ。木曜日に北海道の新しいビールが来るの。樽、新しいの！飲みに来て？', en: 'Oh nice! Oh, right. On Thursday a new beer from Hokkaido is coming in. A new keg! Come try it?' },
          choices: [
            { ja: 'はい、木曜日に来ます！', en: 'Yes, I’ll come on Thursday!', to: 'keg', tone: 2 },
            { ja: 'たぶん…。', en: 'Maybe…', to: 'brief' },
          ],
        },
      },
      outcomes: {
        keg: {
          say: { ja: 'やった〜！じゃあ木曜日ね。待ってるよ！', en: 'Yay! Thursday, then. I’ll be waiting!' },
          next: 'keg',
          flags: ['met'],
          fact: 'Had a first pint at Ant ’n Bee and learned 乾杯; promised to come back for the new Hokkaido keg on Thursday',
          plan: (now) => kegNight(now),
        },
        brief: { say: { ja: 'ゆっくりしていってね〜。', en: 'Take your time and enjoy~' }, flags: ['met'] },
      },
    },
    keg: {
      id: 'keg',
      title: 'Keg night',
      at: { place: 'antnbee', inside: 'antnbee' },
      when: ({ now }, s) => planOpen(s, now),
      start: 'start',
      missed: {
        // No phone between them yet: she tells you herself next time; the
        // keg's still on next week.
        text: { ja: '木曜日、来なかったね〜。まだ樽あるよ！', en: 'You didn’t make it Thursday~ The keg’s still on!' },
        plan: (now) => kegNight(now),
      },
      live: {
        goal: () =>
          'You’re Tako-san, and it’s keg night: the new beer from a Hokkaido brewery is on tap, and the player came back for it like they promised. You’re thrilled to see them. You pour them the new beer and ask what they think, teaching them words to talk about taste.',
        points: [
          'Pour them the new Hokkaido beer and say 乾杯 together',
          'Ask what they think of it: どう？',
          'Teach a few taste words as they come up: 苦い (bitter), フルーティー (fruity), すっきり (clean, crisp), 飲みやすい (easy to drink)',
          'Tell them you’ll remember what they like next time',
        ],
        endings: {
          good: 'they tried the new beer and told you what they thought of it, and the chat wraps up warmly',
          meh: 'they were cold or left in a hurry without really talking about the beer',
        },
      },
      nodes: {
        start: {
          say: { ja: 'あ〜！来てくれた！見て、新しい樽！北海道のIPA。はい、乾杯！', en: 'Ah, you came! Look, the new keg! An IPA from Hokkaido. Here, cheers!' },
          choices: [
            { ja: '乾杯！', en: 'Cheers!', to: 'dou', tone: 2 },
            { ja: '約束しましたから！', en: 'I promised!', to: 'dou', tone: 2 },
          ],
        },
        dou: {
          say: { ja: 'どう？おいしい？苦い？', en: 'So? Good? Bitter?' },
          choices: [
            { ja: 'ちょっと苦いです。', en: 'A little bitter.', to: 'nigai', tone: 1 },
            { ja: 'フルーティーですね！', en: 'It’s fruity!', to: 'fruity', tone: 1 },
            { ja: 'すっきりしてます。', en: 'It’s crisp.', to: 'fruity', tone: 2 },
          ],
        },
        nigai: {
          say: { ja: 'そう、IPAは苦いの！でも、後からフルーティーでしょ？「苦いけど、おいしい」！', en: 'Right, IPAs are bitter! But it gets fruity after, right? “Bitter, but good”!' },
          choices: [{ ja: '苦いけど、おいしい！', en: 'Bitter, but good!', to: 'remember', tone: 2 }],
        },
        fruity: {
          say: { ja: 'そうそう！ホップの香り。すごい、日本語で味の話ができるね！', en: 'Yes yes! That’s the hops. Wow, you can talk about taste in Japanese!' },
          choices: [{ ja: 'たこさんのおかげです。', en: 'Thanks to you, Tako-san.', to: 'remember', tone: 2 }],
        },
        remember: {
          say: { ja: 'あはは、うれしい！あなたの好きなビール、覚えとくね。また来てね！', en: 'Haha, that makes me happy! I’ll remember the beer you like. Come again!' },
          choices: [{ ja: 'また来ます！', en: 'I’ll be back!', to: 'good', tone: 1 }],
        },
      },
      outcomes: {
        good: {
          say: { ja: 'いってらっしゃい〜！', en: 'See you!' },
          next: 'usual',
          flags: ['keg'],
          warmth: 1,
          fact: 'Came back for keg night and tried the Hokkaido IPA; talked about how it tasted',
        },
        meh: { say: { ja: 'またね〜。', en: 'See you~' }, next: 'usual', flags: ['keg-meh'] },
      },
    },
  },
}
