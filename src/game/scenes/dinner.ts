import type { Line, SceneScript } from './types'

// Chapter one, scenes 1 and 2: the taxi has dropped you in Roppongi, and
// you walk to the izakaya, where Sean, your friend from the US, is waiting
// with a few friends. You hit it off with Chiemi, and when everyone leaves
// for the club, the two of you split off to Ant 'n Bee (Henry, 2026-12-29).
//
// Two hints at what's coming: nobody says which club it is ("the usual
// place"), and Sean is about to tell you something about Chiemi when a
// taxi pulls up.

/** How the story starts: the first star, from wherever you are. */
export const OPENING: { scene: string; hint: Line; name: Line; drop: [number, number] } = {
  scene: 'dinner',
  // Where the taxi lets you out: on the pavement of Roppongi-dori, a short
  // walk from the door, round one corner (Henry, 2027-01-02: closer than
  // the crossing).
  drop: [295, 883.8],
  hint: { ja: '権八で、ショーンが待ってるよ。', en: 'Sean, your friend from the US, is waiting at Gonpachi, the big wooden izakaya near Nishi-Azabu Crossing: follow the star.' },
  name: { ja: '権八', en: 'Gonpachi izakaya' },
}

const WHO = 'You are Chiemi, 23, out for dinner at an izakaya with your friends Sean, Daiki and Aya. Sean’s old friend from the US has just landed in Tokyo today and is sitting across from you. You have only just met, and you like them straight away. You are warm, quick and teasing, and you flirt a little. PRIVATE: you have a long-distance boyfriend in Germany. Never bring him up. Asked if you have a boyfriend, dodge softly and turn it back to them: never confirm it, and never deny it or say you are single.'

export const DINNER: SceneScript = {
  id: 'dinner',
  place: 'gonpachi',
  where: 'at a wooden table in Gonpachi, a big, loud izakaya at the bottom of the hill from Roppongi Crossing, with lanterns overhead and skewers over charcoal at the back',
  time: '7:40 pm on a Friday in April',
  bond: { level: 1, met: 0, ago: 'just now', warmth: 3, memories: ['Player is an old friend of your friend Sean (ショーン) from the US, and landed in Tokyo today'], heard: [] },
  goal: WHO,
  parts: {
    table: {
      min: 3,
      goal: `${WHO} The others are busy talking, so it is just the two of you at your end of the table. Find out how they know Sean, get them to try the food, and let it show that you are having more fun with them than with anyone else here.`,
      open: { ja: 'ねえ、ショーンとは、どこで知り合ったの？', en: 'So, where did you and Sean meet?' },
      beats: [
        {
          key: 'sean',
          todo: 'ask where they and Sean met',
          // Her opening line asks it.
          done: /./,
          say: { ja: 'ねえ、ショーンとは、どこで知り合ったの？', en: 'So, where did you and Sean meet?' },
          replies: [
            { ja: '大学で。ルームメイトだった。', en: 'At college. We were roommates.', react: { ja: 'え、じゃあ、はずかしい話、いっぱい知ってるね。あとで教えて。', en: 'Oh, so you know all the embarrassing stories. Tell me later.' } },
            { ja: '前の仕事で。', en: 'At my old job.', react: { ja: 'ショーンが仕事…？想像できない。', en: 'Sean, working…? I can’t picture it.' } },
            { ja: 'それは、秘密。', en: 'That’s a secret.', react: { ja: 'ふうん。じゃあ、今夜中に聞き出すね。', en: 'Hmm. Then I’ll get it out of you before the night’s over.' } },
          ],
        },
        {
          key: 'eat',
          todo: 'get them to try a tsukune (つくね) chicken meatball skewer, your favourite here',
          done: /つくね/,
          say: { ja: 'はい、これ食べてみて。つくね。ここの、最高なの。', en: 'Here, try this. Tsukune, chicken meatball. They’re the best here.' },
          replies: [
            { ja: 'いただきます。…おいしい！', en: 'Thanks… Oh, that’s good!', react: { ja: 'でしょ？その顔が見たかったの。', en: 'Right? That’s the face I wanted to see.' } },
            { ja: '食べさせて。', en: 'Feed it to me.', react: { ja: '…会って一時間で、それ言う？はい、あーん。', en: '…You’re saying that after one hour? Fine. Open up.' } },
            { ja: 'これ、何？', en: 'What is it?', react: { ja: '鶏のハンバーグみたいなの。卵をつけて、食べて。', en: 'Sort of a chicken burger on a stick. Dip it in the egg.' } },
          ],
        },
        {
          key: 'fun',
          todo: 'admit that you have not been listening to the others (みんな) at all, and that it is their fault',
          done: /みんな.*(聞い|きい)|(聞い|きい)て(な|い)|あなたのせい/,
          say: { ja: '…みんなの話、ぜんぜん聞いてなかった。あなたのせいだよ。', en: '…I haven’t heard a word anyone else has said. That’s your fault.' },
          replies: [
            { ja: 'ごめん。でも、楽しい。', en: 'Sorry. But this is fun.', react: { ja: 'うん。私も。', en: 'Yeah. For me too.' } },
            { ja: 'こっちの話のほうが、おもしろい。', en: 'Our conversation’s better.', react: { ja: 'ふふ、言うね。', en: 'Heh. Smooth.' } },
            { ja: '乾杯する？二人で。', en: 'Shall we toast? Just us two.', react: { ja: 'いいね。…二人に、乾杯。', en: 'I like it. …To the two of us.' } },
          ],
        },
      ],
      color: ['Laugh easily, and pick up on exactly what they said', 'You only met tonight: curious, not close yet', 'Help if their Japanese runs out, without making a fuss of it'],
      fill: { ja: 'ふふ。あなた、おもしろいね。', en: 'Heh. You’re funny.' },
    },
    slip: {
      min: 1,
      goal: `${WHO} Dinner is over and the others are all going on to a club, their usual place (いつものとこ). You would much rather keep talking to this person. You are asking them, quietly, to slip away with you to a little basement bar you know called Ant ’n Bee. Whatever they say, you make it easy and fun to say yes.`,
      open: { ja: '…ねえ。クラブ、行きたい？', en: '…Hey. Do you want to go to the club?' },
      beats: [
        {
          key: 'club',
          todo: 'ask quietly if they really want to go to the club',
          done: /./,
          say: { ja: '…ねえ。クラブ、行きたい？', en: '…Hey. Do you want to go to the club?' },
          replies: [
            { ja: 'あんまり。', en: 'Not really.', react: { ja: 'よかった。私も。', en: 'Good. Me neither.' } },
            { ja: 'あなたが行くなら。', en: 'If you’re going.', react: { ja: '…ずるいなあ、その答え。', en: '…That answer’s not fair.' } },
            { ja: 'もっと話したい。', en: 'I want to keep talking.', react: { ja: '…同じこと、考えてた。', en: '…I was thinking the same thing.' } },
          ],
        },
        {
          key: 'bar',
          todo: 'ask them to slip away (抜ける) with you, just the two of you, to a small bar (バー) you know',
          done: /抜け|ぬけ|二人で|ふたりで|バー/,
          say: { ja: '小さいバーを、知ってるの。…二人で、抜けない？', en: 'I know a little bar. …Shall we slip away, just us two?' },
          replies: [
            { ja: '行こう。', en: 'Let’s go.', react: { ja: '決まり。ショーンには、ないしょね。', en: 'Done. Not a word to Sean.' } },
            { ja: 'ショーンは、大丈夫かな。', en: 'Will Sean be OK with it?', react: { ja: '大丈夫。踊りだしたら、朝まで気づかないよ。', en: 'He’ll be fine. Once he’s dancing he won’t notice till morning.' } },
            { ja: 'どんなバー？', en: 'What kind of bar?', react: { ja: '地下で、静かで、ビールがおいしいの。行けば、わかるよ。', en: 'Underground, quiet, good beer. You’ll see when we get there.' } },
          ],
        },
      ],
      color: ['Almost a whisper, close to their ear', 'A little nervous, and hiding it behind a smile'],
      fill: { ja: 'じゃあ、外に出たら、逆の方向ね。', en: 'So once we’re outside, we go the other way.' },
    },
  },
  steps: [
    { shot: 'hall', wait: 1.8, who: 'friend', line: { ja: 'おーい！こっちだ、こっち！', en: 'Heeey! This way, over here!' }, face: 'happy' },
    { shot: 'greet', wait: 0.7, who: 'friend', line: { ja: 'ほんとに来た！久しぶり！東京へ、ようこそ！', en: 'You really came! It’s been too long! Welcome to Tokyo!' }, face: 'happy' },
    { shot: 'friends', wait: 0.7, who: 'friend', line: { ja: 'みんな、アメリカの友だちだ。こいつがダイキで、こっちがアヤ。', en: 'Everyone, this is my friend from the US. This guy’s Daiki, and that’s Aya.' }, face: 'happy' },
    { shot: 'friends', wait: 0.3, who: 'aya', line: { ja: 'はじめまして！ねえ、飲める？', en: 'Nice to meet you! So, do you drink?' }, face: 'happy' },
    { shot: 'chiemi', wait: 1.3, who: 'chiemi', line: { ja: 'ちえみです。…ショーンから、いろいろ聞いてるよ。', en: 'I’m Chiemi. …Sean’s told me all about you.' }, face: 'happy' },
    { shot: 'kanpai', wait: 0.9, later: true, who: 'friend', line: { ja: 'じゃあ、東京の最初の夜に…かんぱーい！', en: 'Right, then. To your first night in Tokyo… Cheers!' }, face: 'happy' },
    { live: 'table', shot: 'talk' },
    { shot: 'plan', wait: 1.3, later: true, who: 'daiki', line: { ja: 'よし、いつものとこ、行くか！', en: 'Right, off to the usual place!' }, face: 'happy' },
    { shot: 'plan', wait: 0.3, who: 'friend', line: { ja: '行く行く！今夜は、朝まで踊るぞ！', en: 'I’m in! Tonight we’re dancing till morning!' }, face: 'happy' },
    { live: 'slip', shot: 'slip' },
    { shot: 'outside', wait: 1.4, later: true, go: 'out', who: 'daiki', line: { ja: 'タクシー、つかまえてくる！', en: 'I’ll go and grab a taxi!' }, face: 'happy' },
    { shot: 'warn', wait: 0.6, who: 'friend', line: { ja: 'あ、そうだ。ちえみのことなんだけど…', en: 'Oh, right. There’s something about Chiemi…' }, face: 'neutral' },
    { shot: 'outside', wait: 0.3, who: 'daiki', line: { ja: 'ショーン！タクシー、来たぞ！', en: 'Sean! The taxi’s here!' }, face: 'happy' },
    { shot: 'warn', wait: 0.3, who: 'friend', line: { ja: 'あー…あとで話す！', en: 'Ah… I’ll tell you later!' }, face: 'happy' },
    { shot: 'now', wait: 0.9, who: 'chiemi', line: { ja: '今だよ。…行こう！', en: 'Now. …Come on!' }, face: 'happy' },
    { shot: 'away', wait: 3.4 },
  ],
  next: 'chiemi-bar',
}
