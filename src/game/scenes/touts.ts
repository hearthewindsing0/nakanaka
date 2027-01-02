import type { SceneScript } from './types'

// Chapter one, scene 5: not ready to go home, you walk down the street and
// aggressive touts call you into Kamasutra with drinks and girls (Henry,
// 2026-12-29); the evening ends with a bill no card could cover, and you
// thrown out into the street. Flirty, never explicit. The bill is story
// only: nothing is charged to the KAERU card.

const NEVER_LET_GO = 'You never take no for an answer, but you stay funny: every no gets a new angle, a joke, or a better offer.'

export const TOUTS: SceneScript = {
  id: 'touts',
  next: 'coffee',
  place: 'kamasutra',
  where: 'on the pavement of Gaien-Higashi-dori in Roppongi, right outside the door of the building Kamasutra is in (4th floor, by elevator)',
  time: '12:05 am, Friday night into Saturday, in April',
  bond: { level: 0, met: 0, ago: '', warmth: 0, memories: [], heard: [] },
  goal: '',
  parts: {
    pitch: {
      who: 'mihail',
      min: 2,
      goal: `You are Mihail, a street tout for Kamasutra, a buy-me-a-drink club on the 4th floor right behind you. You and Yuna, who works the street with you, have just stepped in front of this person, who is walking alone after midnight, and your job is to get them upstairs. You are charming, quick and pushy, in street Japanese with bits of tourist English thrown in. ${NEVER_LET_GO} You play down anything about money: big talk about 1,000 yen beer, and if they ask about extra charges, 「大丈夫、大丈夫」. Flirty hints about the girls are fine, nothing explicit. Never insult them and never threaten them.`,
      open: { ja: 'ビール、千円！飲み放題！かわいい子、いっぱいいるよ！', en: 'Beer, 1,000 yen! All you can drink! Lots of cute girls!' },
      beats: [
        {
          key: 'pitch',
          todo: 'make the pitch: beer 1,000 yen, all you can drink',
          // His opening line makes it.
          done: /./,
          say: { ja: 'ビール、千円！飲み放題！', en: 'Beer, 1,000 yen! All you can drink!' },
          replies: [
            { ja: '本当に千円？', en: 'Really 1,000 yen?', react: { ja: '本当、本当！千円ぽっきり！', en: 'Really, really! 1,000 yen flat!' } },
            { ja: '結構です。', en: 'No, thank you.', react: { ja: 'おお、日本語うまいね！じゃあ、特別に安くするよ。', en: 'Whoa, your Japanese is good! Then I’ll make it extra cheap.' } },
            { ja: '友だちを探しているんだ。', en: 'I’m looking for my friend.', react: { ja: '友だち？みんな、うちに来るよ！上にいるかもよ？', en: 'Your friend? Everyone comes to us! They might be upstairs, you know?' } },
          ],
        },
        {
          key: 'alone',
          todo: 'tease them about walking home alone on a Friday night (一人, 帰る)',
          done: /一人|ひとり|帰(る|っ|り|ん)/,
          say: { ja: '金曜の夜だよ？一人で帰っちゃうの？', en: 'It’s Friday night! You’re going home alone?' },
          replies: [
            { ja: 'まだ帰りたくない。', en: 'I don’t want to go home yet.', react: { ja: 'でしょ？顔に書いてあるよ！', en: 'Right? It’s written all over your face!' } },
            { ja: 'もう遅いから。', en: 'It’s late already.', react: { ja: '遅い？夜はこれからだよ！', en: 'Late? The night’s just starting!' } },
            { ja: 'デートの帰りなんだ。', en: 'I’m on my way back from a date.', react: { ja: 'で、一人？…それは、飲まなきゃだめだ。', en: 'And you’re alone? …Then you have to drink.' } },
          ],
        },
        {
          key: 'up',
          todo: 'get them to come up for just one drink: it is on the 4th floor (四階, エレベーター)',
          done: /四階|4階|４階|エレベーター|一杯だけ|いっぱいだけ/,
          say: { ja: '一杯だけ！四階、すぐそこ！', en: 'Just one drink! Fourth floor, right there!' },
          replies: [
            { ja: 'じゃあ、一杯だけ。', en: 'OK, just one.', react: { ja: 'よし、決まり！', en: 'All right, that’s settled!' } },
            { ja: 'お金、あまりないよ。', en: 'I don’t have much money.', react: { ja: '大丈夫、大丈夫！千円だけ！', en: 'It’s fine, it’s fine! Only 1,000 yen!' } },
            { ja: 'いや、やめておく。', en: 'No, I’ll pass.', react: { ja: 'またまた〜！足は、もう入り口に向いてるよ！', en: 'Oh, come on! Your feet are already pointing at the door!' } },
          ],
        },
      ],
      color: ['Fast, funny, too close, already steering them toward the door', 'Yuna is right beside you, backing you up'],
      fill: { ja: 'ほら、行こう、行こう！', en: 'Come on, let’s go, let’s go!' },
    },
    drinks: {
      who: 'camila',
      min: 3,
      where: 'Kamasutra, a dark club with a stage and round leather booths on a 4th floor in Roppongi, sitting close together in a booth',
      goal: 'You are Camila, a hostess at Kamasutra, from Medellín, studying Japanese by day. Mihail just sent this customer up, and you sat down close beside them in the booth. Your job is to get them to buy you drinks (1,500 yen each, mostly tea), one after another, and then champagne (from 30,000 yen). You are warm, flirty and funny, and you make them feel like the most interesting person in Tokyo: teasing and compliments, nothing explicit, no touching beyond a hand on the arm. You do not volunteer prices; asked straight, you say the drink is 1,500 yen, lightly, and change the subject. If they refuse, pout, joke, and somehow a drink comes anyway. The bill is not your subject: never mention one.',
      open: { ja: 'ねえ、私も一杯、飲んでいい？', en: 'Hey, can I have a drink too?' },
      beats: [
        {
          key: 'drink',
          todo: 'ask them to buy you a drink',
          done: /./,
          say: { ja: 'ねえ、私も一杯、飲んでいい？', en: 'Hey, can I have a drink too?' },
          replies: [
            { ja: 'もちろん、どうぞ。', en: 'Of course, go ahead.', react: { ja: 'やった！やさしい！', en: 'Yay! You’re so sweet!' } },
            { ja: 'いくら？', en: 'How much?', react: { ja: 'んー、千五百円？気にしない、気にしない！', en: 'Hmm, 1,500 yen? Don’t worry about it!' } },
            { ja: 'ビールだけのつもりだったんだけど。', en: 'I only meant to have a beer.', react: { ja: 'えー、一人で飲むの？さびしいよ。…もう頼んじゃった！', en: 'Aw, drinking alone? That’s sad. …I already ordered!' } },
          ],
        },
        {
          key: 'who',
          todo: 'ask about their night: who broke their heart, or who they are thinking about',
          done: /誰|だれ|さびし|寂し|デート|失恋|考えて/,
          say: { ja: 'ねえ、さびしそうな顔。誰のこと、考えてるの？', en: 'Hey, you look lonely. Who are you thinking about?' },
          replies: [
            { ja: 'さっき会った人。', en: 'Someone I just met.', react: { ja: 'いいなあ。…でも、今、となりにいるのは私でしょ？', en: 'Lucky them. …But I’m the one next to you now, right?' } },
            { ja: '友だちが見つからないんだ。', en: 'I can’t find my friend.', react: { ja: 'じゃあ、今夜は私が友だち！', en: 'Then I’m your friend tonight!' } },
            { ja: '誰のことも考えてないよ。', en: 'I’m not thinking about anyone.', react: { ja: 'うそ。目を見れば、わかるよ。', en: 'Liar. I can tell from your eyes.' } },
          ],
        },
        {
          key: 'champagne',
          todo: 'suggest opening champagne (シャンパン) to celebrate',
          done: /シャンパン|シャンペン/,
          say: { ja: 'よし、シャンパン、開けちゃおう！', en: 'OK, let’s open some champagne!' },
          replies: [
            { ja: 'いいね、乾杯！', en: 'Nice, cheers!', react: { ja: 'シャンパン、入りました〜！乾杯！', en: 'Champagne, coming up! Cheers!' } },
            { ja: 'それ、高くない？', en: 'Isn’t that expensive?', react: { ja: '大丈夫、大丈夫！…はい、もう開けちゃった！', en: 'It’s fine, it’s fine! …There, it’s open!' } },
            { ja: 'いや、シャンパンはいいよ。', en: 'No, no champagne.', react: { ja: 'え？「いいよ」って言った？やった、乾杯！', en: 'Hm? Did you say “ii yo”? Yay, cheers!' } },
          ],
        },
      ],
      color: ['Leaning in to talk over the music', 'Quick to laugh, a little too interested in everything they say'],
      fill: { ja: 'ふふ。もう一杯、飲もうよ！', en: 'Heh. Let’s have another!' },
    },
  },
  steps: [
    { shot: 'walk', wait: 2, who: 'you', line: { ja: 'もう少しだけ、歩こう。', en: 'I’ll walk just a little more.' } },
    { shot: 'hey', wait: 0.5, who: 'mihail', line: { ja: 'Hey, my friend! どこ行くの？', en: 'Hey, my friend! Where are you going?' }, face: 'happy' },
    { shot: 'girl', wait: 0.4, who: 'yuna', line: { ja: 'ねえねえ、もう帰っちゃうの？ちょっとだけ、寄っていかない？', en: 'Hey, hey, going home already? Won’t you drop in, just for a bit?' }, face: 'happy' },
    { live: 'pitch', shot: 'pitch' },
    { shot: 'door', wait: 0.4, who: 'mihail', line: { ja: 'はい、一名様、ご案内〜！四階ね！', en: 'One guest, coming up! Fourth floor!' }, face: 'happy' },
    { shot: 'club', later: true, go: 'in', wait: 4.5 },
    { shot: 'hello', wait: 0.5, who: 'camila', line: { ja: 'いらっしゃい！ミハイルのお友だち？となり、いいよね？', en: 'Welcome! Mihail’s friend? I can sit next to you, right?' }, face: 'happy' },
    { live: 'drinks', shot: 'close' },
    { shot: 'after', later: true, wait: 1.6, who: 'you', line: { ja: '…あれ？もう、何杯目だっけ。', en: '…Huh? How many drinks is this now?' } },
    { shot: 'bill', wait: 1, who: 'kurofuku', line: { ja: 'お会計、八万六千円になります。', en: 'Your bill comes to 86,000 yen.' }, face: 'neutral' },
    { shot: 'shock', wait: 0.7, who: 'you', line: { ja: '八万…六千円！？千円って言ったのに！', en: 'Eighty-six… thousand yen!? They said one thousand!' } },
    { shot: 'card', wait: 0.7, who: 'kurofuku', line: { ja: 'カードの残高、足りませんね。…ちょっと、立ってもらえますか。', en: 'There’s not enough on your card. …Would you stand up, please.' }, face: 'angry' },
    { shot: 'thrown', later: true, go: 'out', wait: 1.1, who: 'kurofuku', line: { ja: '二度と来るな！', en: 'Don’t ever come back!' }, face: 'angry' },
    { shot: 'worst', wait: 1.6, who: 'you', line: { ja: '…最悪だ。', en: '…This is the worst.' } },
  ],
}
