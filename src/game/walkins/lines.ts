// What the staff and customers say in the walk-in places in this folder:
// stock lines (voiced ahead of time by the Voice lines workflow, through
// BANKS in passersby.ts) and what each one knows, for live chats. Kept
// apart from passersby.ts so new places don't all edit the same lines;
// passersby.ts spreads these in. Types only from there (no cycle).
import type { ApproachLine, Approach } from '../life'

type Bank = Approach['lines']
const L = (ja: string, en: string): ApproachLine => ({ ja, en })

/** Gonpachi's floor staff: the whole room shouts the welcome. */
export const GONPACHI_STAFF: Bank = {
  greet: [
    L('いらっしゃいませー！何名様ですか？', 'Welcome! How many of you?'),
    L('いらっしゃいませ！権八へようこそ！', 'Welcome! Welcome to Gonpachi!'),
    L('いらっしゃいませ。ご予約のお客様ですか？', 'Welcome. Do you have a reservation?'),
  ],
  recommend: [
    L('焼き鳥でしたら、つくねが一番人気です。', 'For yakitori, the tsukune is the most popular.'),
    L('締めには手打ちのざる蕎麦がおすすめです。', 'To finish, I’d recommend the handmade cold soba.'),
    L('お飲み物は、生ビールか、日本酒の冷やはいかがですか？', 'To drink, how about a draft beer, or some cold sake?'),
    L('天ぷらの盛り合わせも、揚げたてでおいしいですよ。', 'The tempura platter is great too, fresh out of the oil.'),
  ],
  directions: [
    L('二階のお席へは、そちらの階段からどうぞ。', 'For the seats upstairs, please take those stairs.'),
    L('お手洗いは階段の奥でございます。', 'The restroom is past the stairs.'),
    L('お寿司は三階の「寿司権八」でございます。', 'Sushi is up on the third floor, at Sushi Gonpachi.'),
  ],
  topic: [
    L('映画の「キル・ビル」のあのシーン、この店がモデルなんですよ。', 'You know that scene in Kill Bill? This place was the model for it.'),
    L('前に、小泉総理とブッシュ大統領もここで食事されたんです。', 'Prime Minister Koizumi and President Bush ate here once.'),
    L('お蕎麦は毎日、店で打ってるんです。', 'We make the soba here in the restaurant every day.'),
  ],
  bye: [
    L('ありがとうございましたー！', 'Thank you very much!'),
    L('ありがとうございます！またお越しくださいませ。', 'Thank you! Please come again.'),
    L('お足元にお気をつけて！', 'Mind your step!'),
  ],
}

/** Ichiran: the voice behind the bamboo blind. Brief and kind; the whole
 *  point is that you eat undisturbed. */
export const ICHIRAN_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ。食券と、オーダー用紙をお願いします。', 'Welcome. Your ticket and your order sheet, please.'),
    L('いらっしゃいませ。空いている席へどうぞ。', 'Welcome. Please take any free seat.'),
    L('いらっしゃいませ。ごゆっくりどうぞ。', 'Welcome. Take your time.'),
  ],
  recommend: [
    L('初めてでしたら、全部「基本」でお選びください。', 'If it’s your first time, pick “standard” for everything.'),
    L('秘伝のたれは、「1/2倍」から始めるのがおすすめです。', 'With the secret red sauce, I’d start at half.'),
    L('替え玉は、このボタンを押して、プレートを置いてください。', 'For extra noodles, press this button and put the plate out.'),
  ],
  directions: [
    L('食券は入口の券売機でお求めください。', 'Please buy a ticket at the machine by the entrance.'),
    L('空席は、入口の案内板で確認できます。', 'You can see the free seats on the board by the entrance.'),
    L('お水は、目の前の蛇口からどうぞ。', 'Water is from the tap right in front of you.'),
  ],
  topic: [
    L('このしきりは、味に集中していただくためなんです。', 'The dividers are so you can focus on the flavor.'),
    L('一蘭は福岡生まれの、とんこつラーメンなんです。', 'Ichiran is tonkotsu ramen, born in Fukuoka.'),
    L('お好みは、オーダー用紙に丸をつけるだけです。', 'For how you like it, just circle it on the sheet.'),
  ],
  bye: [
    L('ありがとうございました。', 'Thank you very much.'),
    L('ありがとうございます。お気をつけて。', 'Thank you. Take care.'),
    L('またのお越しをお待ちしております。', 'We look forward to seeing you again.'),
  ],
}

/** The 7-Eleven clerk at the register. */
export const KONBINI_CLERK: Bank = {
  greet: [
    L('いらっしゃいませー。', 'Welcome.'),
    L('いらっしゃいませ。こちらのレジへどうぞ。', 'Welcome. Over here at this register, please.'),
    L('お待ちのお客様、こちらへどうぞ。', 'Next customer, this way please.'),
  ],
  recommend: [
    L('お弁当、温めますか？', 'Shall I heat up your bento?'),
    L('レジ袋はご利用ですか？', 'Would you like a bag?'),
    L('からあげ棒、今なら揚げたてですよ。', 'The karaage sticks are freshly fried right now.'),
    L('ポイントカードはお持ちですか？', 'Do you have a point card?'),
  ],
  directions: [
    L('ATMは入口の横にございます。', 'The ATM is next to the entrance.'),
    L('コピー機は雑誌の棚の奥です。', 'The copier is past the magazine rack.'),
    L('お手洗いは、申し訳ございませんが、ご利用いただけません。', 'I’m sorry, the restroom isn’t available.'),
  ],
  topic: [
    L('おにぎりは、ここのフィルムをはがして、引っ張ってください。', 'For the onigiri, peel this strip and pull.'),
    L('コーヒーは、カップをお渡ししますので、あちらのマシンでどうぞ。', 'For coffee, I’ll give you a cup and you use that machine.'),
    L('お箸はおつけしますか？', 'Would you like chopsticks?'),
  ],
  bye: [
    L('ありがとうございましたー。', 'Thank you.'),
    L('ありがとうございます。またお越しくださいませ。', 'Thank you. Please come again.'),
    L('レシートのお返しです。ありがとうございました。', 'Here’s your receipt. Thank you.'),
  ],
}

/** The Roastery's partners (staff): proud of the place, love explaining. */
export const ROASTERY_STAFF: Bank = {
  greet: [
    L('こんにちは！ロースタリーへようこそ。', 'Hello! Welcome to the Roastery.'),
    L('いらっしゃいませ。ご注文はお決まりですか？', 'Welcome. Have you decided what you’d like?'),
    L('こんにちは。初めてのご来店ですか？', 'Hello. Is this your first visit?'),
  ],
  recommend: [
    L('ここでしか飲めない、焙煎したての豆のコーヒーがおすすめです。', 'I’d recommend coffee from beans roasted right here, which you can only get here.'),
    L('桜の季節限定のラテも人気ですよ。', 'The cherry blossom season latte is popular too.'),
    L('プリンチのパンと一緒にどうぞ。焼きたてです。', 'Try it with Princi bread. It’s freshly baked.'),
    L('二階はティバーナのお茶、三階はカクテルのバーです。', 'The second floor is Teavana tea, and the third is a cocktail bar.'),
  ],
  directions: [
    L('お受け取りは、あちらのカウンターです。', 'You pick it up at that counter.'),
    L('上の階へは、そちらの階段かエレベーターでどうぞ。', 'Take the stairs or the elevator there to go up.'),
    L('目黒川沿いのテラスは四階にございます。', 'The terrace over the Meguro River is on the fourth floor.'),
  ],
  topic: [
    L('このキャスク、高さ17メートルあるんです。', 'This cask is 17 meters tall.'),
    L('銅の桜の花びら、職人さんが一枚ずつ作ったんですよ。', 'The copper cherry petals were made one by one by craftsmen.'),
    L('建物は隈研吾さんのデザインです。', 'The building was designed by Kengo Kuma.'),
  ],
  bye: [
    L('ありがとうございました！よい一日を。', 'Thank you! Have a nice day.'),
    L('ありがとうございます。また来てくださいね。', 'Thank you. Come again.'),
    L('お気をつけて。桜の時期もぜひ！', 'Take care. Come back in cherry blossom season too!'),
  ],
}

/** The masters behind the little counters in Ebisu Yokocho: loud, warm,
 *  casual with regulars. */
export const YOKOCHO_MASTER: Bank = {
  greet: [
    L('いらっしゃい！空いてるとこ座って！', 'Welcome! Sit anywhere that’s free!'),
    L('はい、いらっしゃい！何にする？', 'Hey, welcome! What’ll it be?'),
    L('いらっしゃいませー！お一人？どうぞどうぞ。', 'Welcome! Just you? Come in, come in.'),
  ],
  recommend: [
    L('うちは肉寿司が名物だよ。まずはそれ食べて。', 'Meat sushi is our specialty. Try that first.'),
    L('とりあえず生でいい？', 'Draft beer to start, okay?'),
    L('今日はいいマグロ入ってるよ。', 'We’ve got good tuna in today.'),
    L('ハイボール、濃いめにしとこうか？', 'Want your highball on the strong side?'),
  ],
  directions: [
    L('トイレは通路の真ん中あたり、左ね。', 'The toilet’s about halfway down the alley, on the left.'),
    L('駅なら、出て右にまっすぐ。二分だよ。', 'For the station, go out and straight right. Two minutes.'),
    L('隣の店のも、ここで食べていいからね。', 'You can eat stuff from the shop next door here too.'),
  ],
  topic: [
    L('ここ、昔は山下ショッピングセンターっていう市場だったんだよ。', 'This used to be a market called Yamashita Shopping Center.'),
    L('隣の人とも、すぐ仲良くなっちゃうでしょ。それが横丁。', 'You end up friends with the people next to you. That’s a yokocho.'),
    L('週末は終電過ぎても、ずっとこんな感じよ。', 'At the weekend it’s like this even after the last train.'),
  ],
  bye: [
    L('ありがとね！また来てよ！', 'Thanks! Come again!'),
    L('ありがとうございましたー！気をつけて！', 'Thank you! Take care!'),
    L('またね！次は友達連れておいで。', 'See you! Bring your friends next time.'),
  ],
}

/** The Ritz-Carlton's staff: the hotel's formal, warm keigo
 *  (いらっしゃいませ, かしこまりました, ございます). */
export const RITZ_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ。ザ・リッツ・カールトン東京へようこそ。', 'Welcome. Welcome to The Ritz-Carlton, Tokyo.'),
    L('こんにちは。ロビーラウンジのご利用でいらっしゃいますか？', 'Good afternoon. Will you be joining us in the Lobby Lounge?'),
    L('いらっしゃいませ。何名様でいらっしゃいますか？', 'Welcome. How many are in your party?'),
  ],
  recommend: [
    L('窓際のお席が一つ空いております。ご案内いたしましょうか？', 'One window seat has just come free. May I show you to it?'),
    L('アフタヌーンティーは、五時半までご用意しております。', 'Afternoon tea is served until half past five.'),
    L('夕方は、東京タワーが灯るころが一番きれいでございます。', 'In the evening, the best moment is when Tokyo Tower lights up.'),
  ],
  directions: [
    L('ロビーは四十五階でございます。こちらのエレベーターをご利用ください。', 'The lobby is on the forty-fifth floor. Please take this elevator.'),
    L('ザ・バーは、フロントの奥でございます。', 'The Bar is just past the front desk.'),
    L('お手洗いは、エレベーターホールの右手にございます。', 'The restrooms are on the right of the elevator hall.'),
  ],
  topic: [
    L('晴れた冬の朝は、富士山がよく見えるんですよ。', 'On clear winter mornings you can see Mount Fuji very well.'),
    L('このホテルは、ミッドタウン・タワーの一番上にございます。', 'This hotel is at the very top of Midtown Tower.'),
    L('ここからだと、皇居やスカイツリーまで見渡せます。', 'From here you can see all the way to the Imperial Palace and the Skytree.'),
  ],
  bye: [
    L('ありがとうございました。どうぞお気をつけて。', 'Thank you very much. Please take care.'),
    L('またのお越しを心よりお待ちしております。', 'We look forward to welcoming you again.'),
    L('素敵な夜をお過ごしくださいませ。', 'Have a lovely evening.'),
  ],
}

/** The Bar's bartenders: polished, a little warmer. */
export const RITZ_BAR: Bank = {
  greet: [
    L('いらっしゃいませ。こちらのカウンターへどうぞ。', 'Welcome. Please, have a seat at the counter.'),
    L('こんばんは。今夜は何になさいますか？', 'Good evening. What can I get you tonight?'),
    L('いらっしゃいませ。夜景がきれいな時間ですね。', 'Welcome. It’s the hour when the night view is at its best.'),
  ],
  recommend: [
    L('当店オリジナルのカクテルはいかがでしょうか。', 'May I suggest one of our signature cocktails?'),
    L('お好みの味を教えていただければ、お作りいたします。', 'Tell me what flavors you like and I’ll make something for you.'),
    L('シャンパンでしたら、グラスでもご用意できます。', 'If you’d like champagne, we have it by the glass.'),
  ],
  directions: [
    L('窓際のソファー席も空いております。', 'There are sofa seats free by the window as well.'),
    L('お会計は、お部屋付けにもできます。', 'You can charge the bill to your room, too.'),
    L('ロビーラウンジは、あちらでございます。', 'The Lobby Lounge is over that way.'),
  ],
  topic: [
    L('一番有名なのは、ダイヤモンドの入ったマティーニです。', 'Our most famous drink is the martini with a diamond in it.'),
    L('百八十万円ですが、本物のダイヤモンドなんですよ。', 'It’s 1.8 million yen, but it’s a real diamond.'),
    L('ここは、東京で一番高いバーの一つなんです。', 'This is one of the highest bars in Tokyo.'),
  ],
  bye: [
    L('ありがとうございました。おやすみなさいませ。', 'Thank you very much. Good night.'),
    L('またお待ちしております。', 'We hope to see you again.'),
    L('お気をつけてお帰りください。', 'Please get home safely.'),
  ],
}

/** The letting agent at Residia (森さん, ひのき不動産): showing the empty flat. */
export const AGENT_STAFF: Bank = {
  greet: [
    L('こんにちは。ひのき不動産の森です。内見のご予約の方ですか？', 'Hello. I’m Mori from Hinoki Real Estate. Are you here for a viewing?'),
    L('いらっしゃいませ。お部屋をお探しですか？', 'Hello. Are you looking for a place?'),
    L('こんにちは！今日はいいお天気ですね。お部屋、ご覧になりますか？', 'Hello! Lovely day, isn’t it. Would you like to see the flat?'),
  ],
  recommend: [
    L('212号室は、バス・トイレ別で、お一人暮らしにぴったりですよ。', 'Unit 212 has a separate bath and toilet, perfect for living alone.'),
    L('礼金なしなので、初期費用が少し抑えられます。', 'There’s no key money, so the move-in costs are a bit lower.'),
    L('檜町公園もミッドタウンも、歩いてすぐですよ。', 'Hinokicho Park and Midtown are just a short walk away.'),
  ],
  directions: [
    L('赤坂駅まで歩いて6分、六本木駅まで7分です。', 'It’s a 6-minute walk to Akasaka Station, and 7 to Roppongi.'),
    L('お部屋は2階です。エレベーターでどうぞ。', 'The flat is on the second floor. Please take the elevator.'),
    L('ゴミ置き場は建物の裏です。24時間出せますよ。', 'The rubbish area is behind the building. You can put it out any time.'),
  ],
  topic: [
    L('日本でお部屋を借りるのは、初めてですか？', 'Is this your first time renting a place in Japan?'),
    L('保証人がいなくても、保証会社を使えば大丈夫ですよ。', 'Even without a guarantor, it’s fine if you use a guarantor company.'),
    L('このあたりは静かで、住みやすいんです。', 'This area is quiet and easy to live in.'),
  ],
  bye: [
    L('ありがとうございました。またいつでもご連絡ください。', 'Thank you very much. Please get in touch any time.'),
    L('お気をつけてお帰りください。', 'Have a safe trip home.'),
    L('ご検討、よろしくお願いいたします。', 'I hope you’ll consider it.'),
  ],
}

/** The day-shift manager at Residia (山田さん): polite, a bit old-school. */
export const MANAGER_STAFF: Bank = {
  greet: [
    L('こんにちは。何かご用ですか？', 'Hello. Can I help you?'),
    L('おはようございます。いい天気ですね。', 'Good morning. Nice weather, isn’t it.'),
    L('お帰りなさい。', 'Welcome home.'),
  ],
  recommend: [
    L('ゴミは分別して、決まった場所に出してくださいね。', 'Please sort your rubbish and put it in the right place.'),
    L('宅配便が届いてますよ。ボックスを見てください。', 'A parcel came for you. Check the lockers.'),
    L('自転車は、駐輪場のシールを貼ってから置いてください。', 'Put a bike-park sticker on your bike before you leave it.'),
  ],
  directions: [
    L('エレベーターは奥です。', 'The elevator is at the back.'),
    L('ゴミ置き場は裏口から出て、すぐ右です。', 'The rubbish area is out the back door, right away on the right.'),
    L('管理人は平日の9時から5時までおります。', 'The manager is here weekdays from 9 to 5.'),
  ],
  topic: [
    L('この建物も、もう二十年以上になりますよ。', 'This building is over twenty years old now.'),
    L('春は檜町公園の桜がきれいですよ。', 'In spring the cherry blossoms in Hinokicho Park are lovely.'),
    L('夜は静かにお願いしますね。壁がそんなに厚くないので。', 'Please keep it quiet at night. The walls aren’t that thick.'),
  ],
  bye: [
    L('はい、お気をつけて。', 'Right, take care.'),
    L('いってらっしゃい。', 'Have a good day.'),
    L('何かあったら、いつでも言ってください。', 'If anything comes up, just let me know.'),
  ],
}

/** Customers' tips about the place they're in, by place. */
export const WALKIN_RECOMMEND = {
  izakaya: {
    polite: [
      L('ここ、キル・ビルのモデルになったお店なんですよ。', 'This is the place Kill Bill was modeled on.'),
      L('焼き鳥とお蕎麦、両方頼むのがおすすめです。', 'I’d order both the yakitori and the soba.'),
      L('二階の席から下を見ると、雰囲気がいいですよ。', 'Looking down from the seats upstairs is really atmospheric.'),
    ],
    casual: [
      L('つくね、絶対食べたほうがいいよ。', 'You’ve got to try the tsukune.'),
      L('観光客多いけど、普通においしいんだよね。', 'Lots of tourists, but it’s honestly good.'),
      L('店員さんの「いらっしゃいませー」、迫力あるよね。', 'The staff’s welcome shout is something, right?'),
    ],
  },
  tonkotsu: {
    polite: [
      L('オーダー用紙で、麺のかたさも選べるんですよ。', 'You can even choose how firm the noodles are on the order sheet.'),
      L('替え玉、頼んだほうがいいですよ。', 'You should order extra noodles.'),
    ],
    casual: [
      L('ここ、一人で集中して食べられるからいいんだよね。', 'What’s great here is you can eat alone and focus.'),
      L('赤いたれ、最初は少なめがいいよ。けっこう辛い。', 'Go easy on the red sauce at first. It’s pretty spicy.'),
    ],
  },
  konbini: {
    polite: [
      L('セブンのおにぎりは、ツナマヨが定番ですね。', 'At 7-Eleven, tuna mayo is the classic onigiri.'),
      L('レジ横の揚げ物、けっこうおいしいですよ。', 'The fried stuff by the register is pretty good.'),
    ],
    casual: [
      L('セブンのコーヒー、百円で安いし普通にうまいよ。', '7-Eleven coffee is just 100 yen and actually good.'),
      L('飲みに行く前に、ここで水買っとくといいよ。', 'Grab some water here before you go drinking.'),
    ],
  },
  roastery: {
    polite: [
      L('三階のバーのコーヒーカクテル、おいしいですよ。', 'The coffee cocktails at the bar on the third floor are good.'),
      L('四階のテラスから、目黒川がよく見えるんです。', 'You get a great view of the Meguro River from the fourth-floor terrace.'),
      L('春は、桜を見ながらコーヒーが飲めるんですよ。', 'In spring you can drink coffee while looking at the cherry blossoms.'),
    ],
    casual: [
      L('並ぶけど、来る価値あるよね。', 'There’s a line, but it’s worth it.'),
      L('ここのグッズ、ここでしか買えないんだって。', 'They say the merch here is only sold here.'),
      L('上の階のほうが空いてるかもよ。', 'It might be less crowded upstairs.'),
    ],
  },
  residia: {
    polite: [
      L('ここ、管理人さんがいるので安心なんですよ。', 'There’s a manager here, so it feels safe.'),
      L('ゴミが24時間出せるのが、本当に便利なんです。', 'Being able to put rubbish out any time is really handy.'),
      L('檜町公園が近いので、朝よく散歩します。', 'Hinokicho Park is close, so I often take a morning walk.'),
    ],
    casual: [
      L('ミッドタウンまで歩いて五分だよ。便利でしょ。', 'It’s five minutes’ walk to Midtown. Handy, right?'),
      L('宅配ボックス、すぐいっぱいになるんだよね。', 'The delivery lockers fill up fast.'),
      L('六本木なのに、この辺は静かなんだよ。', 'It’s Roppongi, but it’s quiet round here.'),
    ],
  },
  yokocho: {
    polite: [
      L('この横丁は、お店をはしごするのが楽しいんですよ。', 'The fun of this yokocho is going from shop to shop.'),
      L('肉寿司、ぜひ食べてみてください。', 'You have to try the meat sushi.'),
      L('知らない人とも、自然に話せちゃうんです。', 'You just end up talking with strangers.'),
    ],
    casual: [
      L('ビールケースの椅子、意外と座りやすいでしょ？', 'The beer crate stools are surprisingly comfy, right?'),
      L('もう一軒行こうよ。隣の店もいいよ。', 'Let’s go to one more. The place next door is good too.'),
      L('乾杯しよう！かんぱーい！', 'Let’s toast! Cheers!'),
    ],
  },
  ritz: {
    polite: [
      L('窓際の席は、早めに埋まってしまうんですよ。', 'The window seats fill up early, you know.'),
      L('東京タワーは、あちらの方向に見えますよ。', 'You can see Tokyo Tower over in that direction.'),
      L('アフタヌーンティー、ここのはスコーンがおいしいんです。', 'The scones in the afternoon tea here are delicious.'),
    ],
    casual: [
      L('ちょっと高いけど、この景色ならアリだよね。', 'It’s a bit pricey, but for this view, it’s worth it.'),
      L('夜景、写真撮ってもいいかな？', 'Do you think it’s OK to take a photo of the night view?'),
      L('記念日に来ると、特別な感じがするよね。', 'Coming here on an anniversary feels special, right?'),
    ],
  },
}

export type WalkinTopic = keyof typeof WALKIN_RECOMMEND

export type WalkinRole = 'gonpachiStaff' | 'gonpachiGuest' | 'ichiranStaff' | 'ichiranGuest' | 'konbiniClerk' | 'konbiniShopper' | 'roasteryStaff' | 'roasteryGuest' | 'yokochoMaster' | 'yokochoGuest' | 'ritzStaff' | 'ritzBartender' | 'ritzPianist' | 'ritzGuest' | 'estateAgent' | 'buildingManager' | 'resident'

/** Staff: their job, stock lines, what they talk about and know. */
export const WALKIN_STAFF: Partial<Record<WalkinRole, { job: string; bank: Bank; topics: string[]; knows: string[]; chatty?: boolean }>> = {
  gonpachiStaff: {
    job: 'floor staff at Gonpachi Nishi-Azabu (権八 西麻布), the big wooden izakaya at the Nishi-Azabu crossing that inspired the House of Blue Leaves fight in Kill Bill. It is the mid-2010s',
    bank: GONPACHI_STAFF,
    chatty: true,
    topics: ['the food', 'Kill Bill', 'the famous guests'],
    knows: [
      'the menu: yakitori (tsukune ¥300, negima ¥250, sasami ¥250 a stick), handmade soba (zaru soba ¥950), tempura platter ¥1,800, sashimi, kushiage, ochazuke; draft beer ¥700, sake, umeshu',
      'the building: the big hall with the open kitchen and grill, the balcony seats on the second floor, Sushi Gonpachi on the third, a garden terrace',
      'hours: 11:30 to 3:30 the next morning',
      'that the House of Blue Leaves in Kill Bill Vol. 1 (2003) was modeled on this room, and that Koizumi and George W. Bush dined here in 2002',
      'the restroom (past the stairs) and the way to Roppongi Station (about 10 minutes’ walk east along Roppongi-dori)',
    ],
  },
  ichiranStaff: {
    job: 'staff at Ichiran Roppongi (一蘭 六本木店), the tonkotsu ramen shop from Fukuoka with solo booths, on the second floor at 4-11-11 Roppongi. It is the mid-2010s. You serve from behind the bamboo blind in front of each booth and keep it short',
    bank: ICHIRAN_STAFF,
    topics: ['the ramen', 'how to order'],
    knows: [
      'how it works: buy a ticket at the machine (ramen ¥790, extra noodles kaedama ¥190, egg ¥120, extra chashu), see free seats on the board, fill in the order sheet (flavor strength, richness, garlic, green onion or white onion, chashu yes or no, secret red sauce from 0 to 10 times, noodle firmness), hand it over with the ticket',
      'kaedama: press the button and put the metal plate out; water from the tap in the booth',
      'open 24 hours',
    ],
  },
  konbiniClerk: {
    job: 'clerk at the 7-Eleven at Roppongi Crossing (セブン-イレブン 六本木5丁目), open 24 hours. It is the mid-2010s',
    bank: KONBINI_CLERK,
    topics: ['what sells well', 'the night shift in Roppongi'],
    knows: [
      'the store: onigiri ¥110 to ¥180, bento ¥400 to ¥600 (heated if you like), sandwiches, oden and fried chicken by the register, 7-Eleven coffee ¥100 (you take the cup to the machine), drinks in the back fridges, beer and sake, magazines by the window, the ATM (Seven Bank, takes foreign cards), the copier and the ticket machine',
      'paying: cash, Suica/PASMO, nanaco; bags are free',
      'the restroom is staff only here',
      'the way to Roppongi Station (exit 3 is right by the crossing)',
    ],
  },
  roasteryStaff: {
    job: 'a partner (barista) at the Starbucks Reserve Roastery Tokyo by the Meguro River in Naka-Meguro, four floors designed by Kengo Kuma, opened February 2019',
    bank: ROASTERY_STAFF,
    chatty: true,
    topics: ['coffee', 'the building', 'the cherry blossoms on the river'],
    knows: [
      'the floors: 1F main coffee bar, the copper cask and roaster, Princi bakery, the scooping bar and merch; 2F Teavana tea bar; 3F Arriviamo cocktail bar; 4F AMU inspiration lounge and terrace',
      'the 17 m copper cask with hand-made copper cherry petals, the origami-like wooden ceiling, the coffee beans in the pipes overhead',
      'prices: drip coffee from about ¥700, lattes ¥800 to ¥1,000, cocktails ¥1,500 to ¥2,000',
      'hours: 7:00 to 23:00',
      'the way to Naka-Meguro Station (about 10 minutes along the river)',
    ],
  },
  estateAgent: {
    job: 'a letting agent at ひのき不動産 (Hinoki Real Estate, a small agency in Akasaka), showing the vacant unit 212 at Residia Roppongi Hinokichokoen (レジディア六本木檜町公園, 6-19-50 Akasaka)',
    bank: AGENT_STAFF,
    chatty: true,
    topics: ['renting in Japan', 'the flat', 'the neighborhood'],
    knows: [
      'the building: Residia Roppongi Hinokichokoen, 8 floors and a basement, reinforced concrete, built 1999, about 90 flats from 30 m² studios to 4LDK; autolock, video intercom, delivery lockers, trunk rooms, security cameras, an elevator, a day-shift manager (weekdays 9–5, Saturday mornings), rubbish out any time; some flats allow a small pet (ask); no parking for this flat; bike parking with a sticker',
      'unit 212: 1LDK, 31.15 m², 2F, facing north-east; living-dining-kitchen about 9 mats with the balcony, bedroom about 3.5 mats with a sliding door, a closet and a little counter; corridor kitchen with two gas burners and a dishwasher; separate bath (reheating, bathroom dryer) and toilet; washbasin and washer space; air conditioner included; no furniture, no fridge, no washing machine',
      'money: rent ¥174,000 plus management fee ¥20,000 a month; deposit (敷金) one month ¥174,000; key money (礼金) none; agent’s fee one month plus tax ¥191,400; next month’s rent and fee in advance ¥194,000; guarantor company 50% of the monthly total ¥97,000 (then about ¥10,000 a year); fire insurance 2 years ¥20,000; lock change ¥22,000; total ¥698,400',
      'the contract: 2 years (普通借家), renewal fee (更新料) one month, give one month’s notice to leave, cleaning fee taken from the deposit; you need ID (passport and residence card 在留カード), proof of income or a job offer, an emergency contact; a guarantor company instead of a Japanese guarantor; screening (審査) usually takes 2–3 days but can be quick; a signature is fine instead of a personal seal (はんこ)',
      'getting there: Akasaka Station (Chiyoda Line) 6 minutes, Roppongi (Hibiya and Ōedo lines) 7 minutes, Nogizaka 8 minutes; Hinokicho Park, Tokyo Midtown, supermarkets and konbini nearby',
      'viewings 10:00–19:00, the agency is closed on Wednesdays',
    ],
  },
  buildingManager: {
    job: 'the day-shift building manager (日勤管理人) at Residia Roppongi Hinokichokoen, an apartment building at 6-19-50 Akasaka',
    bank: MANAGER_STAFF,
    topics: ['the building', 'the rubbish rules', 'the neighborhood in the old days'],
    knows: [
      'the rubbish: burnable (燃えるゴミ), recycling (cans, glass bottles, plastic bottles, paper) and non-burnable, sorted into the right bins in the rubbish room behind the building, any time of day; big items (粗大ゴミ) need a Minato City sticker booked in advance',
      'parcels go in the delivery lockers with a slip in your mailbox; the mailboxes have dial locks',
      'the manager is in weekdays 9:00–17:00 and Saturdays to 12:00; out of hours call the management company’s 24-hour number on the notice board',
      'quiet after 10 pm, no smoking on balconies, bikes need a parking sticker',
      'the vacant flat (212) is shown by an agent from ひのき不動産, not by you',
    ],
  },
  yokochoMaster: {
    job: 'the master of one of the little counters in Ebisu Yokocho (恵比寿横丁), the covered alley of about 20 tiny bars and eateries in the old Yamashita Shopping Center, 2 minutes from Ebisu Station. You serve meat sushi, grilled skewers, highballs and draft beer, and talk to everyone like a regular',
    bank: YOKOCHO_MASTER,
    chatty: true,
    topics: ['the food', 'the yokocho', 'Ebisu'],
    knows: [
      'the menu: meat sushi (肉寿司) ¥600 to ¥1,200, grilled skewers ¥200 to ¥300, motsu nikomi, draft beer ¥500, highball ¥450, lemon sour ¥450; a small seat charge (お通し) of ¥300',
      'the yokocho: opened 2008 in the 1950s market building, Showa-era posters and lanterns, fish crates as tables and beer crates as stools, packed until 5 am at the weekend, people move from shop to shop',
      'the toilet (shared, halfway down the alley) and the way to Ebisu Station (east exit, 2 minutes)',
    ],
  },
  ritzStaff: {
    job: 'staff at The Ritz-Carlton, Tokyo, in the top floors of Midtown Tower (9-7-1 Akasaka). You speak the hotel’s formal, warm keigo. It is the mid-2010s',
    bank: RITZ_STAFF,
    topics: ['the view', 'the hotel', 'afternoon tea'],
    knows: [
      'the 45th floor: the front desk, The Lobby Lounge along the windows (afternoon tea about ¥5,300 until 17:30, coffee or tea ¥1,600, champagne by the glass ¥2,900, cocktails from ¥2,100, live piano from the afternoon and a singer with bossa nova and jazz at night, a music charge of about ¥2,500 per person after 8 pm), The Bar next to it, the restaurants Azure 45 (French) and Hinokizaka (Japanese) on the same floor',
      'the view: Tokyo Tower close by to the south-east, Roppongi Hills and Mori Tower to the south-west, the Imperial Palace gardens, Shinjuku’s towers to the north-west, the Skytree far to the north-east, Mount Fuji to the west on clear winter mornings, Tokyo Bay beyond Shiodome',
      'the hotel: opened 2007 in Midtown Tower (248 m, then Tokyo’s tallest building), lobby on the 45th floor, rooms on floors 47 to 53, the entrance and express elevators on the ground floor on the garden side',
      'hours: the lounge 9:00 to midnight, The Bar until midnight (1:00 on Fridays and Saturdays)',
      'the way down: the elevator to the ground floor, then Tokyo Midtown and Roppongi Station (Oedo Line, direct; Hibiya Line exit 8)',
    ],
  },
  ritzBartender: {
    job: 'a bartender at The Bar of The Ritz-Carlton, Tokyo, on the 45th floor of Midtown Tower: polished marble, dark wood, the city lights behind the bottles. You speak polite keigo, warmer than the front desk. It is the mid-2010s',
    bank: RITZ_BAR,
    chatty: true,
    topics: ['cocktails', 'the view', 'Japanese whisky'],
    knows: [
      'the drinks: cocktails from about ¥2,100 (the hotel’s own signatures and the classics), Japanese whisky (Hibiki, Yamazaki, Hakushu) from about ¥2,000, champagne by the glass ¥2,900, draft beer ¥1,400, the lobster martini with caviar ¥7,800, and the famous Diamond Is Forever martini (Belvedere vodka over a one-carat diamond) at ¥1,800,000',
      'a music charge of about ¥2,500 per person after 8 pm while the singer is on',
      'hours: until midnight, 1:00 on Fridays and Saturdays',
      'the view from the bar: Shinjuku and the Imperial Palace one way, Tokyo Tower the other',
    ],
  },
  ritzPianist: {
    job: 'a musician playing in The Lobby Lounge at The Ritz-Carlton, Tokyo (45th floor): piano in the afternoon, bossa nova and jazz standards with a singer at night. You are friendly between sets and speak polite Japanese',
    bank: RITZ_STAFF,
    chatty: true,
    topics: ['music', 'the view', 'requests'],
    knows: [
      'what you play: jazz standards, bossa nova (Jobim: The Girl from Ipanema, Corcovado), film songs, and Japanese songs on request',
      'the sets: about 40 minutes on, 20 off, from mid-afternoon to the end of the night',
    ],
  },
}

/** Customers: what they're doing there, and which tips they give. */
export const WALKIN_GUEST: Partial<Record<WalkinRole, { where: string; about: WalkinTopic }>> = {
  gonpachiGuest: { where: 'eating and drinking at Gonpachi Nishi-Azabu (the “Kill Bill” izakaya) with friends', about: 'izakaya' },
  ichiranGuest: { where: 'eating alone at Ichiran Roppongi in a solo ramen booth, not keen on long chats while the noodles go soft', about: 'tonkotsu' },
  konbiniShopper: { where: 'picking something up at the 7-Eleven at Roppongi Crossing', about: 'konbini' },
  roasteryGuest: { where: 'visiting the Starbucks Reserve Roastery Tokyo in Naka-Meguro', about: 'roastery' },
  resident: { where: 'living at Residia Roppongi Hinokichokoen, an apartment building in Akasaka near Hinokicho Park', about: 'residia' },
  yokochoGuest: { where: 'drinking at a crowded counter in Ebisu Yokocho, a couple of drinks in and in a sociable mood', about: 'yokocho' },
  ritzGuest: { where: 'having a drink or afternoon tea in The Lobby Lounge & Bar at The Ritz-Carlton, Tokyo, on the 45th floor of Midtown Tower, with the whole city spread out below the windows; dressed up a little', about: 'ritz' },
}

/** Which banks are voiced, and in which voices (see BANKS in passersby). */
export const WALKIN_BANKS: { bank: Bank; older: boolean }[] = [
  { bank: GONPACHI_STAFF, older: false },
  { bank: ICHIRAN_STAFF, older: true },
  { bank: KONBINI_CLERK, older: true },
  { bank: ROASTERY_STAFF, older: false },
  { bank: YOKOCHO_MASTER, older: true },
  { bank: RITZ_STAFF, older: false },
  { bank: RITZ_BAR, older: false },
  { bank: AGENT_STAFF, older: false },
  { bank: MANAGER_STAFF, older: true },
]
