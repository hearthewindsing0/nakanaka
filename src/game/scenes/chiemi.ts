import type { SceneScript } from './types'

// Chapter one, scene 3: just the two of you, 22:00, Ant 'n Bee (story mode
// design doc). You hit it off with Chiemi at dinner, everyone else left for
// the club, and the two of you came here to talk. Tako-san gives you the
// quiet table; you talk (live); her phone lights up, she turns it face down
// and the talk goes on.
//
// Her secret is a long-distance boyfriend in Germany (Henry, 2026-12-29).
// She never brings him up. Asked straight out, she dodges: she neither
// confirms it nor flatly denies it, so finding out later feels fair.

export const CHIEMI_BAR: SceneScript = {
  id: 'chiemi-bar',
  place: 'antnbee',
  where: 'Ant ’n Bee, a small basement craft beer bar in Roppongi, at the quiet table in the back room',
  time: '10 pm on a Friday in April',
  // They met at dinner a few hours ago and it's going well.
  bond: { level: 3, met: 1, ago: 'at dinner earlier tonight', warmth: 6, memories: ['Player is an old friend of a friend of yours, from the US', 'You two talked and laughed all through dinner, then slipped away from the group to come here'], heard: [] },
  goal: 'You are Chiemi, on something like a first date: the others went on to a club and you two came here to get to know each other. You are flirting, curious, close. PRIVATE: you have a long-distance boyfriend in Germany. Never bring him up. Asked if you have a boyfriend or who called, dodge softly, like 「…難しい質問だね」, and turn it back to them: never confirm it, and never deny it or say you are single.',
  parts: {
    before: {
      min: 4,
      open: { ja: '聞いていい？なんで東京に来たの？', en: 'Can I ask you something? Why did you come to Tokyo?' },
      beats: [
        {
          key: 'why',
          todo: 'ask why they came to Tokyo, and really react to the answer',
          // Her opening line asks it.
          done: /./,
          say: { ja: '聞いていい？なんで東京に来たの？', en: 'Can I ask you something? Why did you come to Tokyo?' },
          replies: [
            { ja: '友だちがいるから。', en: 'Because I have a friend here.', react: { ja: '友だちのために？いいね、そういうの。', en: 'For a friend? I like that.' } },
            { ja: '日本語を勉強したくて。', en: 'I wanted to study Japanese.', react: { ja: 'えらい。もうちゃんと話せてるよ。', en: 'Good for you. You’re already talking just fine.' } },
            { ja: '冒険したかったから。', en: 'I wanted an adventure.', react: { ja: '冒険かあ。じゃあ、今夜もその一つ？', en: 'An adventure, huh. So is tonight part of it?' } },
          ],
        },
        {
          key: 'miss',
          todo: 'tell them you once lived in Hamburg and there is something about it you still miss (恋しい), without saying who',
          done: /恋し|寂し|さみし|懐かし|なつかし|忘れられ/,
          say: { ja: '私もね、前にドイツに住んでたの。今もときどき、恋しくなる。', en: 'I lived abroad once too, in Germany. Sometimes I still miss it.' },
          replies: [
            { ja: 'ドイツのどこ？', en: 'Where in Germany?', react: { ja: 'ハンブルク。寒いけど、港がきれいなの。', en: 'Hamburg. It’s cold, but the harbor is beautiful.' } },
            { ja: '何が恋しいの？', en: 'What do you miss?', react: { ja: 'パンと、静かな日曜日。…変かな？', en: 'The bread, and quiet Sundays. …Is that weird?' } },
            { ja: '帰りたい？', en: 'Do you want to go back?', react: { ja: '…どうかな。今夜は、ここがいいな。', en: '…I wonder. Tonight, I like it here.' } },
          ],
        },
        {
          key: 'genau',
          todo: 'order another beer, a German wheat beer (ヴァイツェン), and let the German word 「genau」 slip out in place of 「そう」 without noticing',
          done: /genau|ゲナウ/i,
          say: { ja: 'もう一杯飲もうかな。ドイツのビール、飲んだことある？', en: 'I might have another. Have you ever had a German beer?' },
          replies: [
            { ja: 'ヴァイツェン？', en: 'Weizen?', react: { ja: 'Genau！たこさーん、ヴァイツェン、一つ！', en: 'Genau! Tako-saaan, one Weizen!' } },
            { ja: 'ないよ。おすすめは？', en: 'No. What do you recommend?', react: { ja: 'ヴァイツェン。小麦のビールで…Genau、これ！たこさーん、一つ！', en: 'Weizen. It’s a wheat beer… Genau, this one! Tako-saaan, one please!' } },
            { ja: '同じのを飲むよ。', en: 'I’ll have what you’re having.', react: { ja: 'Genau、それが正解。たこさーん、ヴァイツェン！', en: 'Genau, right answer. Tako-saaan, Weizen!' } },
          ],
        },
      ],
      // Not on the list, just how to play it.
      color: ['Tease them a little, and pick up on what they actually say', 'Let there be some tension: compliments, a pause, a question that is a bit too personal'],
    },
    after: {
      min: 2,
      open: { ja: '…ごめん。何の話だっけ？', en: '…Sorry. What were we talking about?' },
      beats: [
        {
          key: 'back',
          todo: 'you just turned your ringing phone face down; be a beat too quiet, then bring the talk back to the two of you',
          done: /./,
          say: { ja: '…ごめん。何の話だっけ？', en: '…Sorry. What were we talking about?' },
          replies: [
            { ja: '大丈夫？', en: 'Are you OK?', react: { ja: 'うん。…今は、ここにいたいの。', en: 'Yeah. …Right now, I want to be here.' } },
            { ja: 'だれから？', en: 'Who was it?', react: { ja: '…難しい質問だね。', en: '…That’s a hard question.' } },
            { ja: 'ビールの話！', en: 'Beer!', react: { ja: 'ふふ、そうだった。やさしいね。', en: 'Heh, that’s right. You’re kind.' } },
          ],
        },
        {
          key: 'glad',
          todo: 'tell them, and mean it, that you are glad you came here tonight (来てよかった)',
          done: /よかった|良かった/,
          say: { ja: 'ねえ。今日、来てよかった。', en: 'Hey. I’m glad I came tonight.' },
          replies: [
            { ja: '私も。', en: 'Me too.', react: { ja: '…そんな顔で言うの、ずるいよ。', en: '…Saying it with that face is not fair.' } },
            { ja: 'また会いたいな。', en: 'I’d like to see you again.', react: { ja: '…うん。私も、そう思ってた。', en: '…Yeah. I was thinking that too.' } },
            { ja: '乾杯しよう。', en: 'Let’s toast.', react: { ja: 'いいね。静かな夜に、乾杯。', en: 'Sure. To a quiet night. Cheers.' } },
          ],
        },
      ],
      color: ['You are a little shaken by the call and hiding it; you want to stay in this moment'],
    },
  },
  steps: [
    { shot: 'bar', wait: 1.2, who: 'tako', line: { ja: 'いらっしゃい！…あら。奥の静かな席、空いてるよ。', en: 'Welcome! …Oh. The quiet table in the back is free.' }, face: 'happy' },
    { shot: 'pair', wait: 0.5, who: 'chiemi', line: { ja: 'さすが、たこさん。', en: 'Tako-san, you always know.' }, face: 'laughing' },
    { shot: 'table', wait: 1.1, who: 'chiemi', line: { ja: 'やっと、二人で話せるね。', en: 'Finally, just the two of us.' }, face: 'happy' },
    { live: 'before', shot: 'over' },
    { shot: 'phone', call: true, wait: 5.2 },
    { live: 'after', shot: 'close' },
    { shot: 'wide', wait: 0.8, who: 'chiemi', line: { ja: 'もう一杯だけ、飲まない？まだ、時間あるし。', en: 'One more? We’ve still got time.' }, face: 'happy' },
    // It's on you (Henry, 2026-12-30). Four small beers, so a new card's
    // starter yen covers it.
    { shot: 'till', later: true, bill: true, wait: 1.6, who: 'tako', line: { ja: 'お会計、2,800円です。', en: 'That’s 2,800 yen.' }, face: 'happy' },
    { shot: 'pair', wait: 0.6, who: 'chiemi', line: { ja: 'ごちそうさま。…やさしいね。', en: 'Thank you for treating me. …You’re sweet.' }, face: 'happy' },
  ],
  bill: ['antnbee:s', 'antnbee:s', 'antnbee:s', 'antnbee:s'],
}
