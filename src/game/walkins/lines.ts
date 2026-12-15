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

/** Agave's bartenders: unhurried, proud of the shelf. */
export const AGAVE_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ。カウンターへどうぞ。', 'Good evening. Please, have a seat at the counter.'),
    L('いらっしゃいませ。お好きなお席へどうぞ。', 'Good evening. Sit wherever you like.'),
    L('こんばんは。アガヴェへようこそ。', 'Good evening. Welcome to Agave.'),
  ],
  recommend: [
    L('初めてでしたら、レポサドがおすすめです。まろやかですよ。', 'If it’s your first time, I’d recommend a reposado. It’s smooth.'),
    L('飲み比べセットで、ブランコとレポサドとアネホを比べてみませんか？', 'How about a flight, to compare a blanco, a reposado and an añejo?'),
    L('メスカルはスモーキーです。オレンジと一緒にどうぞ。', 'Mezcal is smoky. Have it with orange.'),
    L('葉巻もございます。アネホと合わせるのが一番です。', 'We have cigars too. They go best with an añejo.'),
  ],
  directions: [
    L('お手洗いは奥の右手でございます。', 'The restroom is at the back on the right.'),
    L('葉巻は階段の下のヒュミドールにございます。', 'The cigars are in the humidor at the foot of the stairs.'),
    L('六本木駅は、六本木通りを交差点の方へまっすぐです。', 'For Roppongi Station, go straight along Roppongi-dori toward the crossing.'),
  ],
  topic: [
    L('テキーラとメスカルで、五百種類以上ございます。', 'Between tequila and mezcal, we have over five hundred.'),
    L('テキーラは、ショットじゃなくて、ゆっくり味わうお酒なんです。', 'Tequila isn’t for shots. It’s for sipping slowly.'),
    L('このサングリータと交互に飲むのが、メキシコ流です。', 'Sipping it in turn with this sangrita is the Mexican way.'),
  ],
  bye: [
    L('ありがとうございました。お気をつけて。', 'Thank you very much. Take care.'),
    L('ありがとうございます。階段、お足元にお気をつけください。', 'Thank you. Mind your step on the stairs.'),
    L('またお待ちしております。', 'We hope to see you again.'),
  ],
}

/** El Café Latino's staff: friendly, loud over the music, half Spanish. */
export const LATINO_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ！エントランス、ワンドリンク付きで千五百円です。', 'Welcome! Entry is fifteen hundred yen with a drink.'),
    L('オラ！いらっしゃい！今日は楽しんでってね！', 'Hola! Welcome! Have fun tonight!'),
    L('いらっしゃいませ。ダンスフロアは下ですよ。', 'Welcome. The dance floor is downstairs.'),
  ],
  recommend: [
    L('モヒートが一番人気です！', 'The mojito is the most popular!'),
    L('初めてなら、七時半からのレッスンに出るといいですよ。', 'If it’s your first time, join the lesson from seven thirty.'),
    L('踊ったあとは、クバ・リブレで乾杯しましょう！', 'After dancing, let’s toast with a Cuba libre!'),
  ],
  directions: [
    L('ダンスフロアは、その階段を下りたところです。', 'The dance floor is down those stairs.'),
    L('お手洗いは地下の奥です。', 'The restroom is at the back downstairs.'),
    L('ドリンクチケットは、どちらのバーでも使えます。', 'You can use the drink ticket at either bar.'),
  ],
  topic: [
    L('サルサ、バチャータ、メレンゲ、全部かかりますよ。', 'We play salsa, bachata and merengue, all of it.'),
    L('ここは誰でも誘っていいんです。一曲踊って、ありがとう、で終わり。', 'Here you can ask anyone. One song, a thank-you, and that’s it.'),
    L('金曜と土曜は、朝の五時までやってます！', 'Fridays and Saturdays we’re open until five in the morning!'),
  ],
  bye: [
    L('ありがとう！また踊りに来てね！', 'Thanks! Come dance again!'),
    L('グラシアス！おやすみなさい！', 'Gracias! Good night!'),
    L('ありがとうございました！気をつけて帰ってね。', 'Thank you! Get home safe.'),
  ],
}

/** Customers' tips about the place they're in, by place. */
export const WALKIN_RECOMMEND = {
  tequila: {
    polite: [
      L('ここのテキーラ、本当に種類が多いんですよ。', 'They really have a huge range of tequila here.'),
      L('アネホをストレートで飲むと、ブランデーみたいなんです。', 'An añejo neat tastes almost like brandy.'),
      L('テキーラって、ゆっくり飲むとおいしいんですね。', 'Tequila is actually good when you sip it slowly.'),
    ],
    casual: [
      L('ショットで一気、はここではダサいよ。ちびちび飲むの。', 'Slamming shots is lame here. You sip it.'),
      L('メスカル飲んでみて。燻製みたいな味するから。', 'Try the mezcal. It tastes kind of smoked.'),
      L('葉巻、一本だけ付き合ってよ。', 'Come on, keep me company for one cigar.'),
    ],
  },
  salsa: {
    polite: [
      L('サルサは、レッスンに一回出ればすぐ踊れますよ。', 'With salsa, one lesson and you can dance.'),
      L('ここは初心者にも、みんな優しいんです。', 'Everyone here is kind to beginners.'),
      L('一曲、踊りませんか？', 'Would you like to dance one song?'),
    ],
    casual: [
      L('ワン、ツー、スリー、ファイブ、シックス、セブン！簡単でしょ？', 'One, two, three, five, six, seven! Easy, right?'),
      L('次の曲、バチャータだよ。一緒に踊ろう！', 'The next song’s a bachata. Let’s dance!'),
      L('汗かいたー！モヒート飲みに行こう。', 'I’m all sweaty! Let’s go get a mojito.'),
    ],
  },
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
}

export type WalkinTopic = keyof typeof WALKIN_RECOMMEND

export type WalkinRole = 'gonpachiStaff' | 'gonpachiGuest' | 'ichiranStaff' | 'ichiranGuest' | 'konbiniClerk' | 'konbiniShopper' | 'roasteryStaff' | 'roasteryGuest' | 'yokochoMaster' | 'yokochoGuest' | 'agaveStaff' | 'agaveGuest' | 'latinoStaff' | 'latinoGuest'

/** Staff: their job, stock lines, what they talk about and know. */
export const WALKIN_STAFF: Partial<Record<WalkinRole, { job: string; bank: Bank; topics: string[]; knows: string[]; chatty?: boolean }>> = {
  agaveStaff: {
    job: 'a bartender at Agave (アガヴェ), the tequila and cigar bar in the basement of the DM Building on Roppongi-dori (7-18-11 Roppongi), open since 1998. It is the mid-2010s. Calm, proud of the shelf, you help people choose',
    bank: AGAVE_STAFF,
    chatty: true,
    topics: ['tequila and mezcal', 'cigars', 'Mexico'],
    knows: [
      'the shelf: about 450 tequilas and 120 mezcals; single pours from ¥800 to about ¥9,400; blanco (unaged), reposado (2 to 12 months in oak), añejo (over a year), extra añejo; a tasting flight of three about ¥2,500; each pour comes with sangrita (tomato, orange and chili chaser) and lime; margarita and paloma about ¥1,200; nachos and guacamole',
      'tequila is from blue agave only, mostly from Jalisco; mezcal is any agave spirit, often pit-roasted so it is smoky, drunk with orange and worm salt',
      'cigars from the humidor at the foot of the stairs (Cuban and Mexican, from about ¥2,000), cut and lit for you; smoking is allowed everywhere in the bar',
      'the room: a long wooden counter with an agave plant in the middle, equipal chairs from Mexico, a copy of a Frida Kahlo portrait; about 50 seats',
      'hours: 6:30 pm to 2 am, Fridays and Saturdays to 4 am; closed Sundays and holidays; Roppongi Station is a few minutes east along Roppongi-dori',
    ],
  },
  latinoStaff: {
    job: 'staff at El Café Latino (エル・カフェ・ラティーノ), the salsa bar in WIN Roppongi (3-15-24 Roppongi), a bar at street level and the bigger dance floor in the basement. It is the mid-2010s. Friendly and loud over the music, you mix in a little Spanish',
    bank: LATINO_STAFF,
    chatty: true,
    topics: ['salsa and bachata', 'tonight’s party', 'Latin America'],
    knows: [
      'entry about ¥1,500 with one drink ticket, ¥2,000 with the lesson; the lesson from 7:30 pm (beginners welcome), then social dancing; Fridays and Saturdays a party until 5 am, other nights until midnight',
      'drinks: mojito ¥900, Cuba libre ¥800, Corona ¥800, piña colada ¥900, tequila shot ¥600, soft drinks ¥500; the drink ticket works at either bar',
      'the DJ plays salsa, bachata and merengue; anyone can ask anyone to dance, one song then thank you; no need to bring a partner',
      'the dance floor is downstairs, the restrooms at the back of the basement',
      'the crowd: Japanese salsa fans from beginners to very good, Latin Americans, people from everywhere',
    ],
  },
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
}

/** Customers: what they're doing there, and which tips they give. */
export const WALKIN_GUEST: Partial<Record<WalkinRole, { where: string; about: WalkinTopic }>> = {
  agaveGuest: { where: 'having tequila at Agave, the basement tequila and cigar bar on Roppongi-dori (mid-2010s), sipping slowly, maybe with a cigar, in an unhurried, talkative mood', about: 'tequila' },
  latinoGuest: { where: 'out dancing salsa and bachata at El Café Latino in Roppongi (mid-2010s), warm and sociable, happy to show a beginner the basic step or ask the player to dance one song (nothing more than a dance)', about: 'salsa' },
  gonpachiGuest: { where: 'eating and drinking at Gonpachi Nishi-Azabu (the “Kill Bill” izakaya) with friends', about: 'izakaya' },
  ichiranGuest: { where: 'eating alone at Ichiran Roppongi in a solo ramen booth, not keen on long chats while the noodles go soft', about: 'tonkotsu' },
  konbiniShopper: { where: 'picking something up at the 7-Eleven at Roppongi Crossing', about: 'konbini' },
  roasteryGuest: { where: 'visiting the Starbucks Reserve Roastery Tokyo in Naka-Meguro', about: 'roastery' },
  yokochoGuest: { where: 'drinking at a crowded counter in Ebisu Yokocho, a couple of drinks in and in a sociable mood', about: 'yokocho' },
}

/** Which banks are voiced, and in which voices (see BANKS in passersby). */
export const WALKIN_BANKS: { bank: Bank; older: boolean }[] = [
  { bank: GONPACHI_STAFF, older: false },
  { bank: ICHIRAN_STAFF, older: true },
  { bank: KONBINI_CLERK, older: true },
  { bank: ROASTERY_STAFF, older: false },
  { bank: YOKOCHO_MASTER, older: true },
  { bank: AGAVE_STAFF, older: true },
  { bank: LATINO_STAFF, older: false },
]
