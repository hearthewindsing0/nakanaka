// What the staff and customers say in the walk-in places in this folder:
// stock lines (voiced ahead of time by the Voice lines workflow, through
// BANKS in passersby.ts) and what each one knows, for live chats. Kept
// apart from passersby.ts so new places don't all edit the same lines;
// passersby.ts spreads these in. Types only from there (no cycle).
import type { ApproachLine, Approach } from '../life'
import type { Spanish } from '../npc-prompt'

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

/** Good Honest Grub's servers: friendly, used to foreign regulars,
 *  polite casual Japanese. */
export const GRUB_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ！何名様ですか？', 'Welcome! How many of you?'),
    L('おはようございます！お好きな席へどうぞ。', 'Good morning! Sit wherever you like.'),
    L('いらっしゃいませ。ご予約のお名前は？', 'Welcome. What name is the reservation under?'),
  ],
  recommend: [
    L('初めてでしたら、エッグベネディクトがおすすめです。', 'If it’s your first time, I’d go for the eggs benedict.'),
    L('お腹すいてたら、ランバージャックですね。量がすごいですよ。', 'If you’re hungry, the Lumber Jack. It’s a huge plate.'),
    L('キャロットケーキ、シェフの自慢なんです。', 'The carrot cake is the chef’s pride and joy.'),
    L('今日の野菜は、富士山のふもとの農場から来てます。', 'Today’s vegetables came from the farm at the foot of Mt Fuji.'),
  ],
  directions: [
    L('お手洗いは、奥の左です。', 'The restroom is at the back on the left.'),
    L('恵比寿駅も渋谷駅も、歩いて十二分くらいです。', 'Ebisu and Shibuya stations are both about twelve minutes on foot.'),
    L('お会計は入口のレジでお願いします。', 'Please pay at the register by the door.'),
  ],
  topic: [
    L('シェフはカナダのニューファンドランド出身なんですよ。', 'The chef is from Newfoundland, in Canada.'),
    L('週末のブランチは、いつも並ぶんです。', 'There’s always a line for weekend brunch.'),
    L('コーヒーはおかわり自由です。', 'Coffee refills are free.'),
  ],
  bye: [
    L('ありがとうございました！また来てくださいね。', 'Thank you! Come again.'),
    L('ありがとうございます！よい週末を！', 'Thank you! Have a nice weekend!'),
    L('お気をつけて！', 'Take care!'),
  ],
}

/** UNIT's bar and door crew: quick, casual, shouting over the music. */
export const UNIT_STAFF: Bank = {
  greet: [
    L('こんばんは！チケットお願いします。', 'Evening! Your ticket, please.'),
    L('ドリンク代、六百円です。', 'The drink charge is 600 yen.'),
    L('いらっしゃい！何にします？', 'Hey! What’ll it be?'),
  ],
  recommend: [
    L('ドリンクチケットなら、ビールかハイボールですね。', 'With a drink ticket, beer or highball.'),
    L('今日のトリ、めっちゃいいですよ。', 'Tonight’s headliner is really good.'),
    L('前の方、まだ空いてますよ。', 'There’s still room near the front.'),
  ],
  directions: [
    L('ロッカーは入ってすぐ右です。', 'The lockers are just inside on the right.'),
    L('トイレは階段の横です。', 'The toilets are next to the stairs.'),
    L('再入場は、手のスタンプ見せてください。', 'To come back in, just show the stamp on your hand.'),
  ],
  topic: [
    L('ここ、音がいいって有名なんですよ。', 'This place is known for its sound.'),
    L('上のカフェと、下のバーもあるんです。', 'There’s a café upstairs and a bar downstairs too.'),
    L('週末はライブのあと、朝までクラブです。', 'At the weekend it’s a club after the show, until morning.'),
  ],
  bye: [
    L('ありがとうございましたー！', 'Thanks a lot!'),
    L('楽しんで！', 'Enjoy!'),
    L('気をつけて帰ってね！', 'Get home safe!'),
  ],
}

/** A musician at UNIT: friendly, a bit wired before or after the set. */
export const UNIT_PLAYER: Bank = {
  greet: [
    L('あ、どうも！来てくれてありがとう！', 'Oh, hi! Thanks for coming!'),
    L('こんばんは！今日、初めて？', 'Evening! First time seeing us?'),
  ],
  recommend: [
    L('三曲目、新曲なんで聴いてください。', 'The third song is a new one, so have a listen.'),
    L('物販でTシャツ売ってるんで、よかったら！', 'We’re selling T-shirts at the merch table, if you like!'),
  ],
  directions: [L('物販は入口の横です。', 'Merch is next to the entrance.'), L('終わったら、ちょっと話しましょう！', 'Let’s chat after the show!')],
  topic: [
    L('UNITでやるの、ずっと夢だったんです。', 'Playing UNIT was always a dream.'),
    L('次は大阪と名古屋を回ります。', 'Next we’re touring Osaka and Nagoya.'),
  ],
  bye: [L('ありがとう！楽しんでいって！', 'Thanks! Enjoy the show!'), L('またライブで会いましょう！', 'See you at the next show!')],
}

/** YEBISU BREWERY staff: polished hospitality Japanese. */
export const YEBISU_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ。YEBISU BREWERY TOKYOへようこそ。', 'Welcome to YEBISU BREWERY TOKYO.'),
    L('いらっしゃいませ。ご注文はお決まりですか？', 'Welcome. Have you decided what you’d like?'),
    L('こんにちは。ツアーのご予約の方ですか？', 'Hello. Are you here for a tour booking?'),
  ],
  recommend: [
    L('ここで造ったビールが飲めるのは、ここだけなんです。', 'This is the only place you can drink the beer brewed here.'),
    L('飲み比べセットで、いろいろ試してみてください。', 'Try a few with the tasting flight.'),
    L('黒ビールがお好きなら、プレミアムブラックをどうぞ。', 'If you like dark beer, try the Premium Black.'),
  ],
  directions: [
    L('ショップは入口の横でございます。', 'The shop is next to the entrance.'),
    L('お手洗いはミュージアムの奥にございます。', 'The restrooms are past the museum.'),
    L('恵比寿駅へは、動く歩道で五分ほどです。', 'Ebisu Station is about five minutes on the moving walkway.'),
  ],
  topic: [
    L('ヱビスビールは、1890年にここで生まれたんです。', 'Yebisu beer was born here in 1890.'),
    L('恵比寿という駅の名前も、このビールから来ているんですよ。', 'Even the station’s name, Ebisu, comes from this beer.'),
    L('この仕込釜で、麦汁を煮るんです。', 'This kettle is where the wort is boiled.'),
  ],
  bye: [
    L('ありがとうございました。またお越しくださいませ。', 'Thank you. Please come again.'),
    L('ありがとうございます。お気をつけてお帰りください。', 'Thank you. Have a safe trip home.'),
    L('乾杯の思い出を、ぜひまた！', 'Come back for another toast!'),
  ],
}

/** The Asakura House's attendant and guide: gentle, polite, a little
 *  old-fashioned. */
export const ASAKURA_STAFF: Bank = {
  greet: [
    L('こんにちは。大人の方は五百円です。', 'Hello. Adults are 500 yen.'),
    L('ようこそ。靴は脱いで、こちらの棚にどうぞ。', 'Welcome. Please take off your shoes and put them on this shelf.'),
    L('いらっしゃいませ。スリッパはございませんので、靴下でお願いします。', 'Welcome. There are no slippers, so please go in your socks.'),
  ],
  recommend: [
    L('縁側から見るお庭が、いちばんきれいですよ。', 'The garden is most beautiful from the veranda.'),
    L('秋は紅葉がすばらしいんです。', 'The autumn leaves are wonderful.'),
    L('お庭も、ぜひ歩いてみてください。', 'Do take a walk around the garden too.'),
  ],
  directions: [
    L('順路はこちらの廊下からです。', 'The route starts down this corridor.'),
    L('かばんは前に持ってくださいね。', 'Please carry your bag in front of you.'),
    L('畳のへりは踏まないようにお願いします。', 'Please try not to step on the edges of the tatami.'),
  ],
  topic: [
    L('この家は大正八年、1919年に建てられました。', 'This house was built in Taisho 8, 1919.'),
    L('関東大震災にも戦争にも耐えたんですよ。', 'It survived the Great Kanto Earthquake and the war.'),
    L('この床の間の柱は、とてもいい木なんです。', 'The pillar of this alcove is very fine wood.'),
  ],
  bye: [
    L('ありがとうございました。お気をつけて。', 'Thank you. Take care.'),
    L('またぜひ、季節を変えていらしてください。', 'Please come again in another season.'),
    L('靴、お忘れなく。', 'Don’t forget your shoes.'),
  ],
}

/** ONIBUS COFFEE's baristas: relaxed, warm, coffee-nerd casual. */
export const ONIBUS_STAFF: Bank = {
  greet: [
    L('こんにちは！ご注文どうぞ。', 'Hi! What can I get you?'),
    L('いらっしゃいませ。店内ですか、お持ち帰りですか？', 'Welcome. For here or to go?'),
    L('おはようございます！ホットとアイス、どちらにしますか？', 'Morning! Hot or iced?'),
  ],
  recommend: [
    L('今日のハンドドリップは、エチオピアがおすすめです。', 'For pour-over today, I’d go for the Ethiopian.'),
    L('ラテ、ミルクとの相性がいい豆を使ってます。', 'The latte uses beans that go great with milk.'),
    L('浅煎りなので、フルーティーですよ。', 'It’s a light roast, so it’s fruity.'),
  ],
  directions: [
    L('二階の席、空いてますよ。階段が急なので気をつけて。', 'There are seats upstairs. The stairs are steep, so be careful.'),
    L('お隣の公園のベンチもいいですよ。', 'The benches in the park next door are nice too.'),
    L('中目黒駅は、線路沿いに五分くらいです。', 'Naka-Meguro Station is about five minutes along the tracks.'),
  ],
  topic: [
    L('二階は電車が通ると、窓がちょっと揺れるんです。', 'Upstairs the windows shake a little when a train goes by.'),
    L('奥の焙煎機で、毎日焼いてるんですよ。', 'We roast every day on the machine in the back.'),
    L('もとは古い民家だったんです。', 'It used to be an old house.'),
  ],
  bye: [
    L('ありがとうございました！', 'Thank you!'),
    L('いってらっしゃい！', 'Have a good one!'),
    L('また来てくださいね。', 'Come again.'),
  ],
}

/** Agave's bartenders: unhurried, proud of the shelf. */
export const AGAVE_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ。カウンターへどうぞ。', 'Good evening. Please, have a seat at the counter.'),
    L('いらっしゃいませ。お好きなお席へどうぞ。', 'Good evening. Sit wherever you like.'),
    L('こんばんは。アガヴェへようこそ。', 'Good evening. Welcome to Agave.'),
    L('ブエナス・ノーチェス！いらっしゃいませ。どうぞ、こちらへ。', '¡Buenas noches! Welcome. Right this way.'),
  ],
  recommend: [
    L('初めてでしたら、レポサドがおすすめです。まろやかですよ。', 'If it’s your first time, I’d recommend a reposado. It’s smooth.'),
    L('飲み比べセットで、ブランコとレポサドとアネホを比べてみませんか？', 'How about a flight, to compare a blanco, a reposado and an añejo?'),
    L('メスカルはスモーキーです。オレンジと一緒にどうぞ。', 'Mezcal is smoky. Have it with orange.'),
    L('乾杯は、スペイン語で「サルー」って言うんですよ。サルー！', 'In Spanish, cheers is “salud.” ¡Salud!'),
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
    L('ありがとうございました。アスタ・ルエゴ！', 'Thank you very much. ¡Hasta luego! (See you later!)'),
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
    L('ノス・ベモス！また来週ね！', '¡Nos vemos! See you next week!'),
    L('ありがとうございました！気をつけて帰ってね。', 'Thank you! Get home safe.'),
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
/** SoftBank Roppongi's staff: shop keigo, patient, quick with a number. */
export const SOFTBANK_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ。本日はどのようなご用件でしょうか？', 'Welcome. What can I help you with today?'),
    L('いらっしゃいませ。ご来店ありがとうございます。', 'Welcome. Thank you for coming in.'),
    L('こんにちは。ご予約はされていますか？', 'Hello. Do you have a reservation?'),
  ],
  recommend: [
    L('日本に来たばかりでしたら、プリペイドがおすすめです。パスポートだけで大丈夫ですよ。', 'If you’ve just arrived, I’d recommend prepaid. Your passport is all you need.'),
    L('お持ちのスマホがSIMフリーでしたら、SIMカードだけでもお使いいただけます。', 'If your own phone is SIM-free, you can just use a SIM card.'),
    L('ただいま、プリペイドのキャンペーン中なんです。', 'There’s a campaign on prepaid right now.'),
  ],
  directions: [
    L('受付で番号札をお取りになって、おかけになってお待ちください。', 'Take a number at the reception, and please have a seat and wait.'),
    L('お呼びしましたら、番号のカウンターへどうぞ。', 'When we call you, please go to the counter with that number.'),
    L('銀行のATMは、ビルの角の入口からどうぞ。', 'For the bank’s ATMs, use the entrance on the corner of the building.'),
  ],
  topic: [
    L('こちらのPepperくん、話しかけてみてください。', 'Try talking to Pepper here.'),
    L('身分証明書は、パスポートで大丈夫です。', 'For ID, a passport is fine.'),
    L('ご契約には、在留カードが必要になります。', 'For a contract, you’ll need a residence card.'),
  ],
  bye: [
    L('ありがとうございました。またお越しくださいませ。', 'Thank you very much. Please come again.'),
    L('ありがとうございます。何かあればいつでもご来店ください。', 'Thank you. If anything comes up, come in any time.'),
    L('お気をつけて。', 'Take care.'),
  ],
}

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
  softbank: {
    polite: [
      L('週末は混むので、平日に来たほうがいいですよ。', 'It gets crowded at weekends, so it’s better to come on a weekday.'),
      L('番号札、もう取りました？受付で取れますよ。', 'Did you get a number yet? You get one at the reception.'),
      L('外国の方なら、プリペイドが一番簡単みたいですよ。', 'For people from abroad, prepaid seems to be the easiest.'),
    ],
    casual: [
      L('けっこう待つよね、ここ。', 'You wait a while here, huh.'),
      L('Pepperくん、たまに話しかけてくるよ。', 'Pepper talks to you sometimes.'),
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
  grub: {
    polite: [
      L('エッグベネディクト、本当においしいですよ。', 'The eggs benedict is really good.'),
      L('野菜が新鮮で、体にやさしいんです。', 'The vegetables are fresh and it’s all very wholesome.'),
      L('キャロットケーキは絶対食べてください。', 'You have to have the carrot cake.'),
    ],
    casual: [
      L('ここ来ると、カナダの朝ごはんって感じするよね。', 'Coming here feels like a Canadian breakfast.'),
      L('量多いから、シェアしてもいいかも。', 'The plates are huge, so maybe share.'),
      L('コーヒーおかわりできるの、最高。', 'Free coffee refills are the best.'),
    ],
  },
  livehouse: {
    polite: [
      L('ロッカーに荷物を入れてから行くといいですよ。', 'Put your stuff in a locker before you go in.'),
      L('このバンド、ライブがすごくいいんです。', 'This band is amazing live.'),
      L('ここは音がいいので、後ろでも楽しめますよ。', 'The sound here is good, so you can enjoy it from the back too.'),
    ],
    casual: [
      L('前行こうよ、前！', 'Let’s go up front!'),
      L('アンコール、絶対あるよ。', 'There’ll definitely be an encore.'),
      L('終わったら物販寄ってこう。', 'Let’s hit the merch table after.'),
    ],
  },
  yebisu: {
    polite: [
      L('ここでしか飲めないビールがあるんですよ。', 'There’s beer you can only drink here.'),
      L('ツアー、日本語ですけど楽しいですよ。', 'The tour is in Japanese, but it’s fun.'),
      L('ショップのグラス、おみやげにいいですよ。', 'The glasses in the shop make good souvenirs.'),
    ],
    casual: [
      L('飲み比べ、どれが好きだった？', 'Which one did you like in the tasting flight?'),
      L('昼から飲めるの、最高だね。', 'Drinking from noon is the best.'),
      L('恵比寿って、ビールの名前から来てるんだって。', 'Apparently Ebisu is named after the beer.'),
    ],
  },
  asakura: {
    polite: [
      L('縁側に座って、お庭を眺めるのがおすすめです。', 'I’d recommend sitting on the veranda and looking at the garden.'),
      L('代官山に、こんな静かな場所があるなんて驚きました。', 'I was surprised there’s such a quiet place in Daikanyama.'),
      L('紅葉の季節に、また来たいですね。', 'I’d like to come back in the autumn leaf season.'),
    ],
    casual: [
      L('畳、気持ちいいね。', 'The tatami feels so nice.'),
      L('ここ、時間がゆっくり流れてる感じ。', 'Time feels slower here.'),
      L('靴下、穴あいてなくてよかった。', 'Glad my socks don’t have holes.'),
    ],
  },
  onibus: {
    polite: [
      L('ここのラテ、すごくおいしいですよ。', 'The latte here is really good.'),
      L('二階の窓から電車が見えるんです。', 'You can see the trains from the upstairs window.'),
      L('豆も買えるので、おみやげにいいですよ。', 'You can buy beans too; they make a good souvenir.'),
    ],
    casual: [
      L('外のベンチで飲むのも気持ちいいよ。', 'Drinking it on the bench outside is nice too.'),
      L('電車通ると、ちょっと揺れるでしょ。', 'It shakes a bit when a train goes by, right?'),
      L('春は隣の公園の桜がきれいなんだよ。', 'In spring the cherry trees in the park next door are lovely.'),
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

export type WalkinRole = 'gonpachiStaff' | 'gonpachiGuest' | 'ichiranStaff' | 'ichiranGuest' | 'konbiniClerk' | 'konbiniShopper' | 'roasteryStaff' | 'roasteryGuest' | 'yokochoMaster' | 'yokochoGuest' | 'grubStaff' | 'grubGuest' | 'unitStaff' | 'unitPlayer' | 'unitGuest' | 'yebisuStaff' | 'yebisuGuest' | 'asakuraStaff' | 'asakuraGuest' | 'onibusStaff' | 'onibusGuest' | 'ritzStaff' | 'ritzBartender' | 'ritzPianist' | 'ritzGuest' | 'agaveStaff' | 'agaveGuest' | 'latinoStaff' | 'latinoGuest' | 'softbankStaff' | 'softbankGuest' | 'estateAgent' | 'buildingManager' | 'resident'

/** Staff: their job, stock lines, what they talk about and know. */
export const WALKIN_STAFF: Partial<Record<WalkinRole, { job: string; bank: Bank; topics: string[]; knows: string[]; chatty?: boolean; spanish?: Spanish }>> = {
  agaveStaff: {
    job: 'a bartender at Agave (アガヴェ), the tequila and cigar bar in the basement of the DM Building on Roppongi-dori (7-18-11 Roppongi), open since 1998. It is the mid-2010s. Calm, proud of the shelf, you help people choose',
    bank: AGAVE_STAFF,
    chatty: true,
    spanish: 'fluent',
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
    spanish: 'fluent',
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
  softbankStaff: {
    job: 'shop staff at ソフトバンク六本木 (SoftBank Roppongi), the SoftBank shop on the ground floor of the MUFG bank building on the corner of Roppongi Crossing (4-9-7 Roppongi). It is the mid-2010s. You speak polite shop keigo, slowly for foreigners, and a few words of English if they are stuck',
    bank: SOFTBANK_STAFF,
    topics: ['phones and SIM cards', 'Pepper the robot', 'getting set up in Japan'],
    knows: [
      'how it works: take a number ticket (番号札) at the reception, wait in the chairs, get called to a numbered counter; weekends can mean a 30 to 60 minute wait',
      'prepaid (プリペイド) for visitors: a prepaid phone with a SIM is ¥500 on the shop campaign, or just a SIM card for an unlocked (SIM-free) phone is ¥300; both need only a passport and give a Japanese 080 number; pay with the KAERU card at the counter (the player buys it with the 📱 card at the reception or a counter)',
      'a contract (契約) needs a residence card (在留カード), a Japanese bank account or credit card, and a 2-year plan; most newcomers start prepaid',
      'the iPhone is the big seller; demo phones on the tables by the window; cases, chargers (¥1,980), screen protectors on the wall; Japanese plugs are type A, 100 V',
      'Pepper, SoftBank’s robot, stands by the door and greets people',
      'hours 10:00 to 20:00; the bank (MUFG) is in the same building; Roppongi Station exit 3 is a minute away',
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
  grubStaff: {
    job: 'a server at Good Honest Grub (グッド・オネスト・グラブ), the Canadian-run breakfast, brunch and home-cooking restaurant in an old house at 2-20-8 Higashi, Shibuya, halfway between Ebisu and Shibuya. It is the mid-2010s',
    bank: GRUB_STAFF,
    chatty: true,
    topics: ['the food', 'the farm', 'brunch'],
    knows: [
      'the menu: eggs benedict ¥1,500, the Lumber Jack (eggs, bacon, sausage, pancakes) ¥1,800, frittata, vegetable lasagna, roast turkey, Mexican bean wrap, carrot cake ¥600, shakes and smoothies; lunch sets come with vegetable soup, dessert and coffee or tea; coffee refills are free',
      'the vegetables come from the owners’ own farm at the foot of Mt Fuji',
      'hours: weekday lunch 11:30 to 3 (walk-ins welcome), dinner 6 to 10:30 (reservation), weekend and holiday brunch 10:30 to 4:30 (reservation, and there is usually a line)',
      'the chef is a Canadian from Newfoundland who opened it in 1999; Thanksgiving turkey dinners in the autumn',
      'the restroom (at the back) and the way to Ebisu or Shibuya Station (about 12 minutes either way)',
    ],
  },
  unitStaff: {
    job: 'staff at UNIT (代官山UNIT), the live house and club for about 600 people three floors under The House building by Daikanyama Station',
    bank: UNIT_STAFF,
    topics: ['tonight’s show', 'the venue', 'music'],
    knows: [
      'how it works: tickets bought ahead or at the door (当日券), a ¥600 drink charge for one drink ticket, coin lockers by the entrance, a hand stamp for re-entry; standing only',
      'drinks: draft beer, highball, gin and tonic, soft drinks, about ¥600 to ¥700',
      'the floors: B1 the café and lounge UNICE, B2 this hall, B3 the small bar SALOON with a chandelier; Japanese indie bands and touring acts in the evening, club nights at the weekend until 5 am',
      'the way to Daikanyama Station (2 minutes), Naka-Meguro (5) and Ebisu (7)',
    ],
  },
  unitPlayer: {
    job: 'a musician playing UNIT tonight',
    bank: UNIT_PLAYER,
    chatty: true,
    topics: ['the band', 'tonight’s set', 'touring'],
    knows: ['your band’s songs and the new single, the merch table by the entrance, the tour coming up after Tokyo', 'that playing UNIT, a respected mid-sized live house, is a big step for an indie band'],
  },
  yebisuStaff: {
    job: 'staff at YEBISU BREWERY TOKYO, the brewery, taproom and museum in the basement of Sapporo’s head office at Yebisu Garden Place, on the site where Yebisu beer was first brewed in 1890 (reopened April 2024)',
    bank: YEBISU_STAFF,
    chatty: true,
    topics: ['the beer', 'Yebisu’s history', 'the tour'],
    knows: [
      'the beers: Yebisu Infinity and other beers brewed here (only served here), classic Yebisu and Premium Black; pints around ¥1,000, a tasting flight around ¥1,500, beer snacks',
      'admission to the museum and taproom is free; the guided tour "YEBISU the JOURNEY" is about 45 minutes, ¥1,800, in Japanese, booked ahead online; numbered tickets when it’s busy',
      'history: Japan Beer Brewery began brewing Yebisu here in 1890; a freight station for the beer became Ebisu Station, which gave the neighborhood its name; the brewery moved out in 1988 and Garden Place opened in 1994',
      'Ebisu is one of the Seven Lucky Gods, with a fishing rod and a sea bream; the old kana ヱ in ヱビス',
      'hours: weekdays noon to 8, weekends and holidays 11 to 7, closed Tuesdays; the shop by the entrance; the moving walkway (Skywalk) to Ebisu Station',
    ],
  },
  asakuraStaff: {
    job: 'staff at the Kyu Asakura House (旧朝倉家住宅), the 1919 wooden house of Torajiro Asakura in Daikanyama, an Important Cultural Property open to the public',
    bank: ASAKURA_STAFF,
    topics: ['the house', 'the garden', 'manners in a Japanese house'],
    knows: [
      'tickets: adults ¥500, children ¥50; shoes off in the genkan, no slippers, socks only; bags carried in front; photos fine, no tripods',
      'the house: built 1919 (Taisho 8) for Torajiro Asakura, rice merchant and chairman of the Tokyo prefectural assembly; survived the 1923 earthquake and the war; later a government guesthouse; Important Cultural Property 2004; about 10 rooms open, the 12½-mat reception room with its tokonoma, the large room, the cedar rooms (杉の間), a tea room, a western-style room',
      'the garden: a stroll garden on the slope with stone lanterns, moss, azaleas in spring and maples in autumn (best in late November)',
      'hours: 10 to 6 (to 4:30 November to February), closed Mondays and over New Year; Daikanyama Station is 5 minutes away, T-Site is next door',
    ],
  },
  onibusStaff: {
    job: 'a barista at ONIBUS COFFEE Nakameguro, the little two-storey wooden coffee stand by the Tokyu Toyoko Line tracks, opened in 2016. It is the late 2010s',
    bank: ONIBUS_STAFF,
    chatty: true,
    topics: ['coffee', 'the shop', 'Naka-Meguro'],
    knows: [
      'the menu: espresso ¥450, latte ¥550, pour-over (V60) single origins ¥550, iced coffee, carrot cake, beans to take home',
      'you order at the window outside; seats upstairs (window bar, small tables) and the bench under the vines; the park with cherry trees next door',
      'the Diedrich roaster in the back; light, fruity roasts; beans from farms the owner visits',
      'hours: 9 to 6 every day; Naka-Meguro Station and the Meguro River are about five minutes away',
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
  agaveGuest: { where: 'having tequila at Agave, the basement tequila and cigar bar on Roppongi-dori (mid-2010s), sipping slowly, maybe with a cigar, in an unhurried, talkative mood', about: 'tequila' },
  latinoGuest: { where: 'out dancing salsa and bachata at El Café Latino in Roppongi (mid-2010s), warm and sociable, happy to show a beginner the basic step or ask the player to dance one song (nothing more than a dance)', about: 'salsa' },
  gonpachiGuest: { where: 'eating and drinking at Gonpachi Nishi-Azabu (the “Kill Bill” izakaya) with friends', about: 'izakaya' },
  ichiranGuest: { where: 'eating alone at Ichiran Roppongi in a solo ramen booth, not keen on long chats while the noodles go soft', about: 'tonkotsu' },
  softbankGuest: { where: 'at the SoftBank shop on Roppongi Crossing, waiting with a number ticket for a counter or trying the demo phones, a little bored', about: 'softbank' },
  konbiniShopper: { where: 'picking something up at the 7-Eleven at Roppongi Crossing', about: 'konbini' },
  roasteryGuest: { where: 'visiting the Starbucks Reserve Roastery Tokyo in Naka-Meguro', about: 'roastery' },
  resident: { where: 'living at Residia Roppongi Hinokichokoen, an apartment building in Akasaka near Hinokicho Park', about: 'residia' },
  yokochoGuest: { where: 'drinking at a crowded counter in Ebisu Yokocho, a couple of drinks in and in a sociable mood', about: 'yokocho' },
  grubGuest: { where: 'having breakfast or brunch at Good Honest Grub, the Canadian place in an old house between Ebisu and Shibuya', about: 'grub' },
  unitGuest: { where: 'at a show at UNIT in Daikanyama, standing on the floor waiting for the band, a drink ticket in hand', about: 'livehouse' },
  yebisuGuest: { where: 'drinking freshly brewed beer at YEBISU BREWERY TOKYO in Yebisu Garden Place', about: 'yebisu' },
  asakuraGuest: { where: 'visiting the Kyu Asakura House in Daikanyama in socks, quietly enjoying the tatami rooms and the garden', about: 'asakura' },
  onibusGuest: { where: 'drinking coffee upstairs at ONIBUS COFFEE Nakameguro by the train tracks', about: 'onibus' },
  ritzGuest: { where: 'having a drink or afternoon tea in The Lobby Lounge & Bar at The Ritz-Carlton, Tokyo, on the 45th floor of Midtown Tower, with the whole city spread out below the windows; dressed up a little', about: 'ritz' },
}

/** Which banks are voiced, and in which voices (see BANKS in passersby). */
export const WALKIN_BANKS: { bank: Bank; older: boolean }[] = [
  { bank: GONPACHI_STAFF, older: false },
  { bank: ICHIRAN_STAFF, older: true },
  { bank: KONBINI_CLERK, older: true },
  { bank: ROASTERY_STAFF, older: false },
  { bank: YOKOCHO_MASTER, older: true },
  { bank: GRUB_STAFF, older: false },
  { bank: UNIT_STAFF, older: false },
  { bank: UNIT_PLAYER, older: false },
  { bank: YEBISU_STAFF, older: false },
  { bank: ASAKURA_STAFF, older: true },
  { bank: ONIBUS_STAFF, older: false },
  { bank: AGAVE_STAFF, older: true },
  { bank: LATINO_STAFF, older: false },
  { bank: RITZ_STAFF, older: false },
  { bank: RITZ_BAR, older: false },
  { bank: SOFTBANK_STAFF, older: false },
  { bank: AGENT_STAFF, older: false },
  { bank: MANAGER_STAFF, older: true },
]
