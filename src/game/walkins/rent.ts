// Renting unit 212 at Residia (residia.ts), as it goes in Tokyo: the
// letting agent meets you at the door, lets you through the autolock and
// shows you the flat, answers questions, and if you take it, the
// application (申込書), the move-in costs (初期費用), the guarantor
// company's screening (審査) on the phone, the explanation of important
// matters (重要事項説明), signing, and the keys. In the game it all
// happens in one visit, and the money is shown but not charged (Henry,
// 2026-12-15). RentPanel.tsx plays it; the agent's lines are voiced ahead
// of time (rentLines, for scripts/street-lines.mjs).

import type { TourStop } from './residia'

export interface Line {
  ja: string
  en: string
  /** On the viewing: the room she shows you with this line (you both
   *  walk there first). */
  stop?: TourStop
}

export interface Choice extends Line {
  /** What the agent says back. */
  then?: Line[]
  /** The beat after (default: the beat's own `next`). */
  go?: BeatId | 'end'
  /** Kept on the lease (the job you wrote down). */
  job?: string
}

export type BeatId =
  | 'hello'
  | 'unitInfo'
  | 'up'
  | 'tour'
  | 'questions'
  | 'decide'
  | 'apply'
  | 'job'
  | 'income'
  | 'contact'
  | 'card'
  | 'costs'
  | 'screening'
  | 'explain'
  | 'sign'
  | 'pay'
  | 'keys'

export interface Beat {
  /** Where you need to be for it to play (the flat, for the tour). */
  where?: 'unit'
  say: Line[]
  /** Said instead when you come back to this beat (after an answer). */
  again?: Line[]
  ask?: Choice[]
  /** Shown with it. */
  card?: 'costs' | 'free' | 'phone'
  /** Done once it's said. */
  act?: 'view' | 'lease'
  /** Ask a question of your own (a live chat with the agent). */
  live?: boolean
  next?: BeatId | 'end'
}

const L = (ja: string, en: string): Line => ({ ja, en })

export const AGENT_VOICE = '九州そら'

export const SCRIPT: Record<BeatId, Beat> = {
  hello: {
    say: [L('こんにちは。ひのき不動産の森です。内見のご予約の方ですか？', 'Hello. I’m Mori from Hinoki Real Estate. Are you here for a viewing?')],
    ask: [
      { ...L('はい、お願いします。', 'Yes, please.'), go: 'unitInfo' },
      { ...L('予約していないんですが、見られますか？', 'I didn’t book. Can I still see it?'), then: [L('大丈夫ですよ。ちょうど今、空いてますので。', 'That’s fine. I’m free right now.')], go: 'unitInfo' },
    ],
  },
  unitInfo: {
    say: [
      L('本日ご案内するのは、212号室です。1LDK、31平米で、北東向きのお部屋です。', 'Today I’m showing you unit 212. A one-bedroom with a living-dining-kitchen, 31 square meters, facing north-east.'),
      L('家賃は17万4千円、管理費が2万円です。敷金は1ヶ月、礼金はなしです。', 'Rent is 174,000 yen, plus a 20,000 yen management fee. Deposit one month, no key money.'),
    ],
    ask: [
      { ...L('見せてください。', 'Please show me.'), go: 'up' },
      { ...L('ちょっと高いですね…', 'That’s a bit expensive…'), then: [L('六本木と赤坂の間で、駅から7分なら、相場どおりなんですよ。', 'Between Roppongi and Akasaka, 7 minutes from the station, that’s the going rate.')], go: 'up' },
      { ...L('やっぱり、今日はやめておきます。', 'Actually, I’ll leave it for today.'), then: [L('承知しました。またいつでもどうぞ。', 'Of course. Come back any time.')], go: 'end' },
    ],
  },
  up: {
    say: [
      L('では、オートロックを開けますね。', 'Right, I’ll open the autolock.'),
      L('エレベーターで2階へどうぞ。私は階段で先に上がって、お部屋を開けておきますね。', 'Take the elevator to the second floor. I’ll go up the stairs ahead and open the flat.'),
    ],
    act: 'view',
    next: 'tour',
  },
  tour: {
    where: 'unit',
    say: [
      { ...L('どうぞ、お上がりください。靴はここで脱いでくださいね。', 'Come on in. Please take your shoes off here.'), stop: 'genkan' },
      { ...L('こちらがリビングです。約9畳で、北東向きなので、朝は明るいですよ。', 'This is the living room. About 9 mats, and it faces north-east, so it’s bright in the morning.'), stop: 'ldk' },
      { ...L('キッチンは二口コンロで、食洗機も付いています。', 'The kitchen has two burners, and a dishwasher too.'), stop: 'kitchen' },
      { ...L('お風呂とトイレは別々です。追い焚きと浴室乾燥もありますよ。', 'The bath and toilet are separate. There’s reheating and a bathroom dryer.'), stop: 'bath' },
      { ...L('寝室は約3.5畳です。少し狭いですが、クローゼットがあります。', 'The bedroom is about 3.5 mats. A little small, but there’s a closet.'), stop: 'bedroom' },
      { ...L('エアコンは付いていますが、冷蔵庫と洗濯機はご自分でご用意ください。', 'The air conditioner comes with it, but you’ll need your own fridge and washing machine.'), stop: 'window' },
    ],
    next: 'questions',
  },
  questions: {
    where: 'unit',
    say: [L('何かご質問はありますか？', 'Do you have any questions?')],
    again: [L('他に何かありますか？', 'Anything else?')],
    ask: [
      { ...L('ペットは飼えますか？', 'Can I keep a pet?'), then: [L('小型のペットなら、一匹まで相談できますよ。', 'One small pet is negotiable.')], go: 'questions' },
      { ...L('駅まで何分ですか？', 'How many minutes to the station?'), then: [L('赤坂駅まで歩いて6分、六本木駅まで7分です。', 'Six minutes’ walk to Akasaka Station, seven to Roppongi.')], go: 'questions' },
      { ...L('ゴミはいつ出せますか？', 'When can I put out rubbish?'), then: [L('このマンションは、24時間いつでも出せますよ。便利ですよね。', 'In this building, any time, 24 hours. Handy, isn’t it.')], go: 'questions' },
      { ...L('周りは静かですか？', 'Is it quiet around here?'), then: [L('はい。六本木から少し離れているので、夜も静かですよ。檜町公園も近いです。', 'Yes. It’s a little way from Roppongi, so it’s quiet at night. Hinokicho Park is close too.')], go: 'questions' },
      { ...L('特にありません。', 'Nothing in particular.'), go: 'decide' },
    ],
    live: true,
  },
  decide: {
    where: 'unit',
    say: [L('いかがでしょうか？', 'What do you think?')],
    ask: [
      { ...L('ここに決めます！申し込みたいです。', 'I’ll take it! I’d like to apply.'), go: 'apply' },
      { ...L('もう少し考えます。', 'I’ll think about it a little more.'), then: [L('承知しました。人気のお部屋なので、お早めにご連絡くださいね。', 'Of course. It’s a popular flat, so let me know soon.')], go: 'end' },
    ],
  },
  apply: {
    say: [L('ありがとうございます！では、申込書にご記入をお願いします。いくつか伺いますね。', 'Thank you! Then please fill in the application. I’ll ask you a few things.')],
    next: 'job',
  },
  job: {
    say: [L('ご職業は何ですか？', 'What’s your occupation?')],
    ask: [
      { ...L('会社員です。', 'I’m an office worker.'), job: '会社員' },
      { ...L('学生です。', 'I’m a student.'), job: '学生', then: [L('学生さんですね。では、ご両親を緊急連絡先にしていただくことが多いです。', 'A student. Then usually your parents are your emergency contact.')] },
      { ...L('フリーランスです。', 'I’m a freelancer.'), job: '自営業', then: [L('フリーランスの方は、確定申告の書類をお願いすることになります。', 'For freelancers, we’ll need your tax return papers.')] },
      { ...L('今は働いていません。', 'I’m not working right now.'), job: '無職', then: [L('その場合は、預金残高の証明があれば大丈夫ですよ。', 'In that case, proof of your savings balance is fine.')] },
    ],
    next: 'income',
  },
  income: {
    say: [L('年収は、だいたいどのくらいですか？', 'Roughly how much is your annual income?')],
    ask: [
      { ...L('300万円ぐらいです。', 'About 3 million yen.'), then: [L('家賃の目安は年収の3分の1なので、少し厳しいかもしれませんが、審査に出してみましょう。', 'The rule of thumb is rent under a third of your income, so it may be tight, but let’s try the screening.')] },
      { ...L('600万円ぐらいです。', 'About 6 million yen.') },
      { ...L('1000万円以上です。', 'Over 10 million yen.'), then: [L('それなら、まったく問題ありません。', 'Then there’s no problem at all.')] },
    ],
    next: 'contact',
  },
  contact: {
    say: [L('緊急連絡先は、どなたになりますか？', 'Who will be your emergency contact?')],
    ask: [
      { ...L('家族です。', 'My family.') },
      { ...L('日本にいる友達です。', 'A friend in Japan.') },
      { ...L('日本には、知り合いがいないんです。', 'I don’t know anyone in Japan.'), then: [L('大丈夫です。保証会社に、外国の方向けのプランがありますから。', 'That’s fine. The guarantor company has a plan for people from abroad.')] },
    ],
    next: 'card',
  },
  card: {
    say: [L('在留カードはお持ちですか？', 'Do you have your residence card?')],
    ask: [
      { ...L('はい、持っています。', 'Yes, I have it.'), then: [L('では、コピーを取らせていただきますね。', 'Then I’ll take a copy.')] },
      { ...L('まだありません。', 'Not yet.'), then: [L('今日はパスポートで大丈夫です。カードができたら、コピーをお願いします。', 'Your passport is fine for today. Bring a copy of the card once you have it.')] },
    ],
    next: 'costs',
  },
  costs: {
    say: [
      L('こちらが、初期費用のお見積もりです。', 'Here’s the estimate of the move-in costs.'),
      L('敷金が1ヶ月、礼金はなし、仲介手数料が1ヶ月と消費税、来月分の家賃と管理費、保証会社、火災保険、鍵の交換で、合計69万8,400円になります。', 'One month’s deposit, no key money, one month plus tax for our fee, next month’s rent and fee, the guarantor company, fire insurance and the lock change: 698,400 yen in all.'),
    ],
    card: 'costs',
    ask: [
      { ...L('わかりました。', 'Understood.') },
      { ...L('高いですね…', 'That’s a lot…'), then: [L('東京は、どうしても初期費用がかかるんです。礼金がないだけ、いい方ですよ。', 'Move-in costs in Tokyo are just high. With no key money, this one’s on the better side.')] },
    ],
    next: 'screening',
  },
  screening: {
    say: [
      L('では、保証会社に審査をお願いしますね。少々お待ちください。', 'Right, I’ll ask the guarantor company to screen you. One moment, please.'),
      L('もしもし、ひのき不動産の森です。いつもお世話になっております。', 'Hello, this is Mori at Hinoki Real Estate. Thank you as always.'),
      L('レジディア六本木檜町公園の212号室で、審査をお願いしたいのですが…はい…はい。', 'I’d like a screening for unit 212 at Residia Roppongi Hinokichokoen… yes… yes.'),
      L('本日中に、ですか？ありがとうございます！失礼いたします。', 'Today? Thank you so much! Goodbye.'),
      L('お待たせしました。審査、通りました！おめでとうございます。', 'Sorry to keep you waiting. You passed the screening! Congratulations.'),
    ],
    card: 'phone',
    next: 'explain',
  },
  explain: {
    say: [
      L('ご契約の前に、重要事項説明をさせていただきます。', 'Before the contract, I’ll go through the important matters.'),
      L('契約期間は2年間です。更新のときは、更新料が家賃1ヶ月分かかります。', 'The contract is for two years. When you renew, the renewal fee is one month’s rent.'),
      L('退去されるときは、1ヶ月前までにご連絡ください。お部屋の中は禁煙です。', 'When you move out, let us know a month ahead. No smoking inside the flat.'),
    ],
    ask: [
      { ...L('わかりました。', 'Understood.') },
      { ...L('更新料って何ですか？', 'What’s a renewal fee?'), then: [L('2年ごとに、契約を続けるためにお支払いいただく費用です。東京ではよくあるんですよ。', 'It’s a fee you pay every two years to keep the contract going. It’s common in Tokyo.')] },
    ],
    next: 'sign',
  },
  sign: {
    say: [L('では、こちらにご署名と、ご捺印をお願いします。', 'Then please sign here, and stamp your seal.')],
    ask: [
      { ...L('はんこを持っていないんですが…', 'I don’t have a seal…'), then: [L('サインで大丈夫ですよ。', 'A signature is fine.')] },
      { ...L('はい。（サインする）', 'Sure. (sign)') },
    ],
    next: 'pay',
  },
  pay: {
    say: [L('初期費用のお支払いも、確認できました。', 'I’ve confirmed the move-in payment too.')],
    card: 'free',
    next: 'keys',
  },
  keys: {
    say: [
      L('お待たせしました。こちらが鍵です。2本お渡ししますね。', 'Here you are: your keys. I’m giving you two.'),
      L('オートロックも、この鍵で開きます。', 'This key opens the autolock too.'),
      L('ゴミの出し方は、1階の掲示板を見てください。管理人の山田さんにも、ご挨拶しておくといいですよ。', 'For rubbish, see the notice board on the ground floor. It’s good to say hello to Mr. Yamada, the manager.'),
      L('ようこそ、レジディア六本木檜町公園へ！', 'Welcome to Residia Roppongi Hinokichokoen!'),
    ],
    act: 'lease',
    next: 'end',
  },
}

/** The agent's lines, to voice ahead of time: [voice, text]. */
export function rentLines(): [string, string][] {
  const out: [string, string][] = []
  for (const b of Object.values(SCRIPT)) {
    for (const l of [...b.say, ...(b.again ?? [])]) out.push([AGENT_VOICE, l.ja])
    for (const c of b.ask ?? []) for (const l of c.then ?? []) out.push([AGENT_VOICE, l.ja])
  }
  return out
}
