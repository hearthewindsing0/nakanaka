import { CHIEMI_TAB } from './chiemi'
import type { SceneScript } from './types'

// Chapter one, scene 4: just before midnight, the end of the night with
// Chiemi (Henry, 2026-12-29). The last train; thank you; you pay; "let's do
// this again", and your LINE, but you've no phone yet: you'll get hold of
// each other through the friend you both had dinner with. You walk out
// together, Chiemi leaves, and you're not ready to go home.

export const CHIEMI_GOODBYE: SceneScript = {
  id: 'chiemi-goodbye',
  place: 'antnbee',
  where: 'Ant ’n Bee, a small basement craft beer bar in Roppongi, standing at the counter about to leave',
  time: '11:45 pm on a Friday in April',
  bond: { level: 3, met: 1, ago: 'earlier tonight', warmth: 8, memories: ['Player is an old friend of a friend of yours, from the US, and landed in Tokyo only today', 'You two slipped away from the group after dinner and talked for two hours at the quiet table here', 'Player just paid for all the drinks'], heard: [] },
  goal: 'You are Chiemi, at the end of something like a first date that went really well. Your last train leaves in a few minutes, so you are short of time but do not want to go. You want to see them again and just asked for their LINE. They have NO phone yet, so nothing can be exchanged now: if they offer an ID or a number, tease them that they said they have no phone. The way to find each other is the friend you both had dinner with, who has your contact. PRIVATE: you have a long-distance boyfriend in Germany. Never bring him up. Asked if you have a boyfriend or who called, dodge softly, like 「…難しい質問だね」: never confirm it, and never deny it or say you are single.',
  parts: {
    line: {
      min: 2,
      open: { ja: '…LINE、教えて？', en: '…What’s your LINE?' },
      beats: [
        {
          key: 'line',
          todo: 'ask for their LINE',
          // Her opening line asks it.
          done: /./,
          say: { ja: '…LINE、教えて？', en: '…What’s your LINE?' },
          replies: [
            { ja: 'まだ電話がないんだ。', en: 'I don’t have a phone yet.', react: { ja: 'え、うそ。電話、ないの？', en: 'What, no way. You don’t have a phone?' } },
            { ja: '今日着いたばかりで、電話がなくて。', en: 'I only got here today, I’ve no phone.', react: { ja: 'あ、そっか。今日着いたばかりだもんね。', en: 'Oh, right. You only got here today.' } },
            { ja: '教えたいけど、電話がない…', en: 'I want to, but I have no phone…', react: { ja: 'ふふ、そんな断り方、はじめて。…え、ほんとに？', en: 'Heh, nobody’s ever turned me down like that. …Wait, really?' } },
          ],
        },
        {
          key: 'friend',
          todo: 'ask how you will find each other again, and settle on this: they get your contact (連絡先) from the friend you both had dinner with (友だち)',
          done: /連絡先|(友だち|友達|ともだち).*(聞い|きい|もら|教え)/,
          say: { ja: 'じゃあ、どうやって連絡すればいい？', en: 'Then how do I get in touch with you?' },
          replies: [
            { ja: '友だちに連絡先を聞くよ。', en: 'I’ll get your contact from my friend.', react: { ja: 'うん。…ちゃんと聞いてね。待ってるから。', en: 'OK. …Make sure you ask. I’ll be waiting.' } },
            { ja: 'すぐ電話を買うよ。', en: 'I’ll buy a phone right away.', react: { ja: 'じゃあ、買ったら、友だちに私の連絡先を聞いて。約束ね。', en: 'Then once you have, ask our friend for my contact. Promise.' } },
            { ja: 'きっとまた会えるよ。', en: 'We’ll meet again, I’m sure.', react: { ja: 'だめ。運命にまかせないで、友だちに連絡先を聞いて。', en: 'No. Don’t leave it to fate, ask our friend for my contact.' } },
          ],
        },
      ],
      color: ['A little breathless: you keep not leaving', 'Warm and teasing, a bit bolder than earlier'],
    },
  },
  steps: [
    { shot: 'late', wait: 1.4, who: 'chiemi', line: { ja: 'あ…もう11時45分。終電、行かなきゃ。', en: 'Oh… it’s already 11:45. I have to catch the last train.' }, face: 'surprised' },
    { shot: 'thanks', wait: 0.5, who: 'chiemi', line: { ja: '今日は、ありがとう。…すごく、楽しかった。', en: 'Thank you for tonight. …I had such a good time.' }, face: 'happy' },
    // It's on you (Henry, 2026-12-30).
    { shot: 'till', later: true, bill: true, wait: 0.8, who: 'tako', line: { ja: 'お会計、2,800円です。', en: 'That’s 2,800 yen.' }, face: 'happy' },
    { shot: 'pair', wait: 0.6, who: 'chiemi', line: { ja: 'ごちそうさま。…ねえ、また、二人で飲もうよ。', en: 'Thank you for treating me. …Hey, let’s do this again, just us.' }, face: 'happy' },
    { live: 'line', shot: 'ask' },
    { shot: 'outside', later: true, go: 'out', wait: 1.2, who: 'chiemi', line: { ja: '外、気持ちいいね。', en: 'It feels nice out here.' }, face: 'happy' },
    { shot: 'goodnight', wait: 0.8, who: 'chiemi', line: { ja: 'じゃあ…またね。おやすみ。', en: 'Well… see you. Good night.' }, face: 'happy' },
    { shot: 'away', leave: true, wait: 6 },
    { shot: 'alone', wait: 1.4, who: 'you', line: { ja: 'まだ、帰りたくないな。…みんな、どこに行ったんだろう。', en: 'I don’t want to go home yet. …Where did everyone go?' } },
  ],
  bill: CHIEMI_TAB,
  owes: 0,
  walkTo: { scene: 'touts', hint: { ja: 'もう少し、夜の街を歩こう。', en: 'You’re not done with the night. Walk down the street: follow the star.' } },
}
