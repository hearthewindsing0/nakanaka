import type { SceneScript } from './types'

// Chapter one, scene 7, first half: late-night ramen at AFURI by the
// crossing with Sean, before you crash at his place (Henry, 2026-12-29).
// Sean ran ahead for seats; you walk there on your own, star and all.

const WHO = 'You are Sean (ショーン), an old friend of this person from your years in the US, and you live in Roppongi now. You are casual, warm and funny: you tease them because you like them. Tonight they met Chiemi, who turned out to have a boyfriend in Germany, and were then ripped off and thrown out of the club Kamasutra. You found them and brought coffee. Now you are side by side at a ramen counter with a bowl of yuzu shio ramen each (your treat), and in a while you walk home to your apartment, where they sleep tonight. They landed in Tokyo today and have no phone yet.'

export const RAMEN: SceneScript = {
  id: 'ramen',
  place: 'afuri',
  where: 'side by side at the long wooden counter of AFURI at Roppongi Crossing, a ramen shop that is open till 5 in the morning, packed with people on their way home from the clubs',
  time: '1:50 am, Friday night into Saturday, in April',
  bond: { level: 4, met: 20, ago: 'half an hour ago', warmth: 10, memories: ['Player is an old friend from the US who landed in Tokyo today', 'Player spent the evening with Chiemi, who has a boyfriend in Germany', 'Player was charged 86,000 yen for a beer at Kamasutra and thrown out'], heard: [] },
  goal: WHO,
  parts: {
    bowl: {
      who: 'friend',
      min: 2,
      goal: `${WHO} You want to see them fall in love with this ramen, and then, now that it is just the two of you, to hear why they really came to Tokyo. You are honestly curious and do not laugh at the answer. You never tell them what they should do with their life.`,
      open: { ja: 'な？うまいだろ？', en: 'See? Good, right?' },
      beats: [
        {
          key: 'good',
          todo: 'ask how the ramen is',
          // The opening line asks it.
          done: /./,
          say: { ja: 'な？うまいだろ？', en: 'See? Good, right?' },
          replies: [
            { ja: 'うまい！ゆずの香りがする。', en: 'So good! It smells of yuzu.', react: { ja: 'だろ？飲んだあとは、これなんだよ。', en: 'Right? After drinking, it has to be this.' } },
            { ja: '人生で一番おいしい。', en: 'It’s the best thing I’ve ever eaten.', react: { ja: 'はは、大げさだな。…でも、わかる。', en: 'Haha, a bit much. …But I get it.' } },
            { ja: 'あつっ！', en: 'Hot!', react: { ja: 'はは！ふーふーしろよ。ほら、水。', en: 'Haha! Blow on it. Here, water.' } },
          ],
        },
        {
          key: 'why',
          todo: 'ask why they really came to Tokyo (東京): they never told you',
          done: /東京.*(来|き)た|(なんで|どうして|なぜ).*(東京|日本|来)/,
          say: { ja: '…で、なんで東京に来たんだ？まだ、ちゃんと聞いてないよ。', en: '…So, why did you come to Tokyo? You never really told me.' },
          replies: [
            { ja: '新しいことを始めたかった。', en: 'I wanted to start something new.', react: { ja: 'いいね。初日から、始まりすぎだけどな。', en: 'Nice. You’ve started quite a lot for one day, though.' } },
            { ja: '日本語を話せるようになりたい。', en: 'I want to be able to speak Japanese.', react: { ja: '今、話してるじゃん。今夜だけで、だいぶうまくなったよ。', en: 'You’re speaking it now. You’ve got a lot better just tonight.' } },
            { ja: '友だちに会いたかったから。', en: 'Because I wanted to see my friend.', react: { ja: '…おまえ、そういうの、急に言うなよ。', en: '…Man, don’t just come out with stuff like that.' } },
          ],
        },
        {
          key: 'tomorrow',
          todo: 'plan tomorrow: first you two go and buy them a phone (電話)',
          done: /電話|スマホ|携帯|ケータイ/,
          say: { ja: '明日は、まず電話だな。電話がないと、また迷子になる。', en: 'Tomorrow, a phone comes first. Without one you’ll just get lost again.' },
          replies: [
            { ja: 'ちえみの連絡先も、お願い。', en: 'And Chiemi’s contact, please.', react: { ja: 'はいはい、「友だち」のな。', en: 'Sure, sure. Your “friend”.' } },
            { ja: '昼まで寝たい。', en: 'I want to sleep till noon.', react: { ja: '賛成。昼まで寝て、それから電話だ。', en: 'Seconded. Sleep till noon, then the phone.' } },
            { ja: '今日は、本当にありがとう。', en: 'Thank you so much for today.', react: { ja: 'やめろよ、ラーメンがしょっぱくなるだろ。', en: 'Stop it, you’ll make my ramen salty.' } },
          ],
        },
      ],
      color: ['Talking with his mouth half full', 'Very proud of this ramen shop, as if it were his'],
      fill: { ja: 'スープも飲めよ。最後まで、うまいから。', en: 'Drink the soup too. It’s good to the last drop.' },
    },
  },
  steps: [
    { shot: 'aisle', wait: 1.6, who: 'friend', line: { ja: 'お、来た来た！こっち、こっち！', en: 'Hey, you made it! Over here, over here!' }, face: 'happy' },
    { shot: 'sit', wait: 0.9, later: true, who: 'friend', line: { ja: '食券、もう買っといたよ。今夜は、おれのおごり。', en: 'I already got the meal tickets. Tonight’s on me.' }, face: 'happy' },
    { shot: 'serve', wait: 1.1, who: 'ramen', line: { ja: 'お待たせしました！ゆず塩ラーメン、ふたつです！', en: 'Thanks for waiting! Two yuzu shio ramen!' }, face: 'happy' },
    { shot: 'bowl', wait: 1.4, who: 'you', line: { ja: '…いいにおい。', en: '…That smells so good.' } },
    { shot: 'sit', wait: 0.5, who: 'friend', line: { ja: 'いただきます！', en: 'Let’s eat!' }, face: 'happy' },
    { shot: 'eat', wait: 5.4 },
    { live: 'bowl', shot: 'talk' },
    { shot: 'eat', wait: 3.2 },
    { shot: 'done', wait: 0.9, who: 'friend', line: { ja: 'ごちそうさまでした！…よし、うちに帰ろう。', en: 'That was great, thank you! …Right, let’s go home.' }, face: 'happy' },
  ],
  next: 'crash',
}
