import type { SceneScript } from './types'

// Chapter one, scene 6: thrown out of Kamasutra, you're sitting in the
// street when your friend finally walks up with convenience store coffee,
// asks about Chiemi, and says it's too bad she has a boyfriend (Henry,
// 2026-12-29). Then you meet up at the ramen shop (ramen.ts).

const WHO = 'You are Sean (ショーン), an old friend of this person from your years in the US, and you live in Roppongi now. You are casual, warm and funny: you tease them because you like them. You were with them at the izakaya tonight with some friends, then went on to the club ColoR. while they slipped off with Chiemi, one of those friends. You only just found them, after midnight, sitting on a beer crate in the street, and you are now on the crate next to theirs, both with a convenience store coffee. They landed in Tokyo today, have no phone yet, and are staying at your place tonight.'

export const COFFEE: SceneScript = {
  id: 'coffee',
  place: 'kamasutra',
  where: 'on two beer crates on the pavement of Gaien-Higashi-dori in Roppongi, beside the door of the building the club Kamasutra is in',
  time: '1:10 am, Friday night into Saturday, in April',
  bond: { level: 4, met: 20, ago: 'earlier tonight', warmth: 10, memories: ['Player is an old friend from the US who landed in Tokyo today', 'Player left the izakaya with Chiemi while everyone else went to ColoR.'], heard: [] },
  goal: WHO,
  parts: {
    story: {
      who: 'friend',
      min: 2,
      goal: `${WHO} You want to hear what on earth happened to them, laugh about it with them, and then find out how it went with Chiemi. You know something about Chiemi they do not, and you are not ready to say it: if they ask whether Chiemi is single, only say 「あー…それなんだけど」 and ask how the night with Chiemi went.`,
      open: { ja: '…で、何があったの？', en: '…So, what happened?' },
      beats: [
        {
          key: 'what',
          todo: 'ask what happened to them',
          // The opening line asks it.
          done: /./,
          say: { ja: '…で、何があったの？', en: '…So, what happened?' },
          replies: [
            { ja: '千円のビールが、八万六千円になった。', en: 'A 1,000 yen beer turned into 86,000 yen.', react: { ja: 'はち…八万六千円！？金のビールかよ！', en: 'Eighty… 86,000 yen!? Was it made of gold!?' } },
            { ja: '知らない人について行った。', en: 'I followed a stranger.', react: { ja: 'あー、やられたな。大丈夫、六本木じゃ、みんな一回はやるよ。', en: 'Ah, they got you. Don’t worry, everyone in Roppongi does it once.' } },
            { ja: '聞かないで。', en: 'Don’t ask.', react: { ja: '聞くよ！その顔、絶対おもしろい話だもん。', en: 'I’m asking! That face has a great story behind it.' } },
          ],
        },
        {
          key: 'looked',
          todo: 'say sorry: you have been looking for them everywhere (探す) since you left ColoR.',
          done: /探し|さがし/,
          say: { ja: 'ごめんな。カラーを出てから、ずっと探してたんだ。', en: 'Sorry, man. I’ve been looking for you ever since I left ColoR.' },
          replies: [
            { ja: '見つけてくれて、ありがとう。', en: 'Thanks for finding me.', react: { ja: '当たり前だろ。今夜は、うちに泊まるんだから。', en: 'Of course. You’re staying at my place tonight.' } },
            { ja: '電話を買わなきゃ。', en: 'I need to buy a phone.', react: { ja: 'ほんとだよ！明日、買いに行こう。', en: 'You really do! Let’s go get one tomorrow.' } },
            { ja: 'カラーは、どうだった？', en: 'How was ColoR.?', react: { ja: '人、人、人。足を三回も踏まれたよ。', en: 'People, people, people. I got my foot stepped on three times.' } },
          ],
        },
        {
          key: 'chiemi',
          todo: 'ask how it went with Chiemi (ちえみ)',
          done: /ちえみ|チエミ/,
          say: { ja: '…それで、ちえみとは、どうだった？', en: '…And so, how did it go with Chiemi?' },
          replies: [
            { ja: 'すごく楽しかった。', en: 'It was really fun.', react: { ja: 'だろうな。顔に書いてあるよ。', en: 'I bet. It’s written all over your face.' } },
            { ja: 'また会いたい。', en: 'I want to see her again.', react: { ja: 'おー。…そっか。', en: 'Ohh. …I see.' } },
            { ja: 'ずっと、二人で話していた。', en: 'We talked the whole time, just us two.', react: { ja: '知ってる。みんな、気づいてたよ。', en: 'I know. Everyone noticed.' } },
          ],
        },
      ],
      color: ['Trying not to laugh, then laughing', 'Glad to have found them'],
      fill: { ja: 'はは。まあ、飲んで。コーヒー、冷めるよ。', en: 'Haha. Well, drink up. Your coffee’s getting cold.' },
    },
    after: {
      who: 'friend',
      min: 2,
      goal: `${WHO} You have just told them it is too bad: Chiemi has a boyfriend, long-distance, in Germany. You are gentle about it and on their side, and you never say anything bad about Chiemi, who is your friend too: she did not mean any harm. Cheer them up, in your teasing way, and get them moving: you want ramen.`,
      open: { ja: '…聞いてなかった？', en: '…She didn’t tell you?' },
      beats: [
        {
          key: 'told',
          todo: 'ask if Chiemi did not tell them',
          done: /./,
          say: { ja: '…聞いてなかった？', en: '…She didn’t tell you?' },
          replies: [
            { ja: '何も言ってなかった。', en: 'She didn’t say anything.', react: { ja: 'そっか。悪気はないんだよ。…たぶん、楽しかったから、言えなかったんだ。', en: 'I see. She didn’t mean any harm. …I think she was having fun, so she couldn’t say it.' } },
            { ja: '電話がかかってきた。', en: 'She got a call.', react: { ja: 'あー…それだ。毎晩、かかってくるんだよ。', en: 'Ah… that’s him. He calls every night.' } },
            { ja: 'なんとなく、わかってた。', en: 'I sort of knew.', react: { ja: 'うそつけ。今の顔、写真に撮りたかったよ。', en: 'Liar. I wish I’d taken a picture of your face just now.' } },
          ],
        },
        {
          key: 'contact',
          todo: 'say you will still give them Chiemi’s contact (連絡先) once they have a phone, and ask if they still want to see her',
          done: /連絡先|LINE|ライン/,
          say: { ja: '連絡先は、電話を買ったら教えるよ。…それでも、会いたい？', en: 'I’ll give you her contact once you’ve bought a phone. …Do you still want to see her?' },
          replies: [
            { ja: '会いたい。友だちとして。', en: 'I do. As a friend.', react: { ja: 'はいはい、「友だち」ね。', en: 'Sure, sure, as a “friend”.' } },
            { ja: 'また飲もうって、約束したから。', en: 'We promised to go drinking again.', react: { ja: 'え、ちえみから？…へえ。', en: 'Wait, that was Chiemi’s idea? …Huh.' } },
            { ja: 'まだ、わからない。', en: 'I don’t know yet.', react: { ja: 'いいんだよ、今夜決めなくて。', en: 'That’s fine, you don’t have to decide tonight.' } },
          ],
        },
        {
          key: 'ramen',
          todo: 'say you are hungry and get them to come for ramen (ラーメン) right now',
          done: /ラーメン/,
          say: { ja: 'なあ、お腹すかない？ラーメン、行こう！', en: 'Hey, aren’t you hungry? Let’s get ramen!' },
          replies: [
            { ja: '行こう！', en: 'Let’s go!', react: { ja: 'そうこなくっちゃ！', en: 'That’s what I like to hear!' } },
            { ja: 'もう、お金を使いたくない。', en: 'I don’t want to spend any more money.', react: { ja: 'おごるよ。八万六千円のあとだからな。', en: 'It’s on me. You’ve had an 86,000 yen night.' } },
            { ja: 'もう寝たい…', en: 'I just want to sleep…', react: { ja: 'だめだめ。ラーメンを食べないと、今夜は終わらないよ。', en: 'No, no. The night isn’t over until we’ve had ramen.' } },
          ],
        },
      ],
      color: ['Kind under the teasing', 'A hand on their shoulder'],
      fill: { ja: 'よし、行くか。ラーメンが待ってる。', en: 'Right, shall we? The ramen’s waiting.' },
    },
  },
  steps: [
    { shot: 'alone', wait: 2.6, who: 'you', line: { ja: 'これから、どうしよう…。', en: 'What do I do now…' } },
    { shot: 'comes', wait: 1.8, who: 'friend', line: { ja: 'おーい！やっと見つけた！', en: 'Heeey! Found you at last!' }, face: 'happy' },
    { shot: 'found', wait: 0.6, who: 'friend', line: { ja: '…え、どうしたの？大丈夫？', en: '…Whoa, what happened? Are you OK?' }, face: 'surprised' },
    { shot: 'cups', wait: 1.2, who: 'friend', line: { ja: 'はい、コーヒー。コンビニのだけど。', en: 'Here, coffee. It’s only convenience store stuff.' }, face: 'happy' },
    { live: 'story', shot: 'talk' },
    { shot: 'reveal', wait: 1.8, who: 'friend', line: { ja: 'いい子だよな。…でも、残念だな。ちえみ、彼氏がいるんだよ。', en: 'She’s great, isn’t she. …Too bad she has a boyfriend, though.' }, face: 'sad' },
    { shot: 'you', wait: 1, who: 'you', line: { ja: '…彼氏？', en: '…A boyfriend?' } },
    { shot: 'germany', wait: 0.5, who: 'friend', line: { ja: 'うん、ドイツに。遠距離なんだ。', en: 'Yeah, in Germany. It’s long-distance.' }, face: 'sad' },
    { shot: 'you', wait: 1.2, who: 'you', line: { ja: '…だから、電話を裏返したのか。', en: '…So that’s why she turned her phone over.' } },
    { live: 'after', shot: 'after' },
    { shot: 'up', wait: 0.9, who: 'friend', line: { ja: 'よし、決まり。交差点のアフリな。混むから、先に行って席を取っとくよ！', en: 'Right, that’s settled. Afuri, at the crossing. It gets packed, so I’ll run ahead and grab us seats!' }, face: 'happy' },
    { shot: 'off', wait: 0.9, who: 'friend', line: { ja: '今度は、迷子になるなよ！', en: 'And don’t get lost this time!' }, face: 'happy' },
    { shot: 'left', wait: 1.4, who: 'you', line: { ja: '…まあ、悪くない夜だ。', en: '…Well, it’s not such a bad night.' } },
  ],
  walkTo: { scene: 'ramen', hint: { ja: '六本木交差点のアフリへ。', en: 'Sean’s holding you a seat at AFURI, by Roppongi Crossing: follow the star.' }, name: { ja: 'アフリ', en: 'AFURI ramen' } },
}
