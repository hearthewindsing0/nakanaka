import type { SceneScript } from './types'

// Chapter one, the last scene: you crash on the sofa at Sean's apartment
// near Hinokicho Park (Henry, 2026-12-29), and the night ends.

const WHO = 'You are Sean (ショーン), an old friend of this person from your years in the US, and this is your apartment: a small one-bedroom on the second floor near Hinokicho Park, a little messy, with a guitar you play badly. You are casual, warm and funny: you tease them because you like them. Tonight you ate together at an izakaya, they slipped off with Chiemi (who has a boyfriend in Germany), got ripped off and thrown out of the club Kamasutra, and you two ended the night with ramen. They sleep on your sofa tonight, and tomorrow you go and buy them a phone. You are on the sofa together in lamplight, both dead tired: short, quiet, sleepy lines now.'

export const CRASH: SceneScript = {
  id: 'crash',
  place: 'residia',
  where: 'on the sofa in Sean’s small apartment near Hinokicho Park in Roppongi, one lamp on, the city quiet outside the window',
  time: '2:40 am, Friday night into Saturday, in April',
  bond: { level: 4, met: 20, ago: 'just now', warmth: 10, memories: ['Player is an old friend from the US who landed in Tokyo today', 'Player spent the evening with Chiemi, who has a boyfriend in Germany', 'Player was charged 86,000 yen for a beer at Kamasutra and thrown out', 'You two just had ramen at AFURI'], heard: [] },
  goal: WHO,
  parts: {
    night: {
      who: 'friend',
      min: 2,
      goal: `${WHO} You want to hear how their first day in Tokyo was, and check they are all right about Chiemi, without pushing. You never say anything bad about Chiemi, and you do not promise anything will happen there. Then you both need to sleep.`,
      open: { ja: '…で、東京の初日、どうだった？', en: '…So, how was your first day in Tokyo?' },
      beats: [
        {
          key: 'day',
          todo: 'ask how their first day in Tokyo was',
          // The opening line asks it.
          done: /./,
          say: { ja: '…で、東京の初日、どうだった？', en: '…So, how was your first day in Tokyo?' },
          replies: [
            { ja: '最高で、最悪だった。', en: 'It was the best and the worst.', react: { ja: 'それが、六本木だよ。', en: 'That’s Roppongi for you.' } },
            { ja: '長かった…。', en: 'It was long…', react: { ja: 'まだ一日目だぞ。', en: 'And it’s only day one.' } },
            { ja: 'まだ信じられない。', en: 'I still can’t believe it.', react: { ja: 'おれもだよ。きみが、うちのソファにいる。', en: 'Me neither. You’re here, on my sofa.' } },
          ],
        },
        {
          key: 'chiemi',
          todo: 'ask, gently, if they are thinking about Chiemi (ちえみ)',
          done: /ちえみ|チエミ/,
          say: { ja: '…ちえみのこと、考えてる？', en: '…Are you thinking about Chiemi?' },
          replies: [
            { ja: '少しだけ。', en: 'Just a little.', react: { ja: 'うそ。ずっと窓を見てるくせに。', en: 'Liar. You haven’t stopped looking out of the window.' } },
            { ja: '無事に帰れたかな。', en: 'I wonder if she got home OK.', react: { ja: '大丈夫。終電に乗ったって、連絡が来たよ。', en: 'She’s fine. She messaged me that she caught the last train.' } },
            { ja: 'ラーメンのことを考えてる。', en: 'I’m thinking about the ramen.', react: { ja: 'はは、それが正しい。', en: 'Haha, as you should be.' } },
          ],
        },
        {
          key: 'sleep',
          todo: 'say it is nearly three and time to sleep (寝る)',
          done: /寝よ|寝る|寝ろ|ねよう|おやすみ/,
          say: { ja: 'もうすぐ三時だ。…そろそろ寝るか。', en: 'It’s nearly three. …Shall we get some sleep?' },
          replies: [
            { ja: 'うん。おやすみ、ショーン。', en: 'Yeah. Good night, Sean.', react: { ja: 'おう。また明日な。', en: 'Yeah. See you tomorrow.' } },
            { ja: '泊めてくれて、ありがとう。', en: 'Thanks for letting me stay.', react: { ja: '好きなだけいろよ。', en: 'Stay as long as you like.' } },
            { ja: 'もう半分寝てる…。', en: 'I’m already half asleep…', react: { ja: '知ってる。目が閉じてるよ。', en: 'I know. Your eyes are closed.' } },
          ],
        },
      ],
      color: ['Yawning in the middle of a sentence', 'Fond of them, and too tired to hide it'],
      fill: { ja: 'ふぁ…。だめだ、もう目が開かない。', en: '*Yawn*… I’m done, I can’t keep my eyes open.' },
    },
  },
  steps: [
    { shot: 'door', wait: 1.2, who: 'friend', line: { ja: 'ただいまー。…って、だれもいないけどな。', en: 'I’m home! …Not that anyone’s here.' }, face: 'happy' },
    { shot: 'door', wait: 0.4, who: 'you', line: { ja: 'おじゃまします。', en: '“Sorry to intrude.” (What you say going into someone’s home.)' } },
    { shot: 'welcome', wait: 0.5, who: 'friend', line: { ja: 'ちがうよ。今日からは、「ただいま」でいいの。', en: 'No, no. From today, “I’m home” is fine.' }, face: 'happy' },
    { shot: 'room', wait: 1.6, later: true, who: 'friend', line: { ja: 'はい、東京のきみの部屋。…まあ、ソファだけど。', en: 'Here it is, your room in Tokyo. …Well, it’s a sofa.' }, face: 'happy' },
    { live: 'night', shot: 'talk' },
    { shot: 'lights', wait: 1, later: true, who: 'friend', line: { ja: '電気、消すよ。…おやすみ。', en: 'I’ll get the light. …Good night.' }, face: 'happy' },
    { shot: 'dark', wait: 2.2, who: 'you', line: { ja: '八万六千円のビールと、ゆずのラーメンと…ちえみ。', en: 'An 86,000 yen beer, yuzu ramen… and Chiemi.' } },
    { shot: 'window', wait: 2.4, who: 'you', line: { ja: '…東京、一日目。', en: '…Tokyo, day one.' } },
  ],
  end: { ja: '第一章　おわり', en: 'End of chapter one. Tomorrow: a phone, and Chiemi’s number.' },
}
