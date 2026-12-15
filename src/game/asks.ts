// What the player can say in a scripted chat, fitted to who they're talking
// to and what that person is about to say.
//
// Scripted people answer each kind of reply (ask for a recommendation, the
// way, small talk, goodbye) with the next line from their bank for it
// (Approach.tsx lineFor), so the game knows the answer before the player
// picks. The reply shown is the question that line answers: "Where do I
// buy a ticket?" when the ramen cook is about to point at the ticket
// machine, not "Could you tell me the way?". Lines can carry their own `q`;
// the rest are listed here by their Japanese (so the banks, spread over
// several files, stay as they are), then guessed from what the line is
// about, then a default for where you are (the street, a shop you're a
// customer in, a taxi).
//
// When their line asks you something (how many of you, heat the bento,
// first time renting?), ANSWERS gives a couple of answers to it first.
import type { ApproachLine, Approach } from './life'

export type AskStep = 'recommend' | 'directions' | 'topic'
export type AnswerStep = AskStep | 'bye' | 'greet'
export interface Ask {
  ja: string
  en: string
  romaji: string
}
export interface Answer extends Ask {
  /** Which of their lines answers it, in a scripted chat. Unset: after a
   *  greeting, a recommendation (a host seats you, then suggests
   *  something); otherwise the next line of the same kind (the konbini
   *  clerk's next question, the agent's next point). */
  step?: AnswerStep
}

const A = (ja: string, en: string, romaji: string): Ask => ({ ja, en, romaji })

// Questions used for several lines.
const TOILET = A('トイレはどこですか？', 'Where’s the restroom?', 'Toire wa doko desu ka?')
const STATION = A('駅はどこですか？', 'Where’s the station?', 'Eki wa doko desu ka?')
const EXIT = A('出口はどこですか？', 'Where’s the exit?', 'Deguchi wa doko desu ka?')
const PAY = A('お会計はどこですか？', 'Where do I pay?', 'Okaikei wa doko desu ka?')
const RECEPTION = A('受付はどこですか？', 'Where’s reception?', 'Uketsuke wa doko desu ka?')
const SIT = A('どこに座ればいいですか？', 'Where should I sit?', 'Doko ni suwareba ii desu ka?')
const UPSTAIRS = A('上の階はどうやって行きますか？', 'How do I get upstairs?', 'Ue no kai wa dō yatte ikimasu ka?')
const SEATS = A('席はありますか？', 'Are there any seats?', 'Seki wa arimasu ka?')
const LOCKERS = A('ロッカーはありますか？', 'Are there lockers?', 'Rokkā wa arimasu ka?')
const BAR = A('バーはどこですか？', 'Where’s the bar?', 'Bā wa doko desu ka?')
const MIDTOWN = A('ミッドタウンはどこですか？', 'Where’s Midtown?', 'Middotaun wa doko desu ka?')
const FERIA = A('フェリアはどこですか？', 'Where’s Feria?', 'Feria wa doko desu ka?')
const TICKET = A('食券はどこで買いますか？', 'Where do I buy a meal ticket?', 'Shokken wa doko de kaimasu ka?')
const WATER = A('お水はありますか？', 'Is there water?', 'Omizu wa arimasu ka?')
const PICKUP = A('飲み物はどこで受け取りますか？', 'Where do I pick up my drink?', 'Nomimono wa doko de uketorimasu ka?')
const HOW_TODAY = A('今日はどんな感じですか？', 'How’s your day going?', 'Kyō wa donna kanji desu ka?')
const BUSY_TODAY = A('今日は忙しいですか？', 'Busy today?', 'Kyō wa isogashii desu ka?')
const WHEN_BUSY = A('何時ごろ混みますか？', 'When does it get busy?', 'Nanji goro komimasu ka?')
const WEEKENDS = A('週末は混みますか？', 'Is it busy at the weekend?', 'Shūmatsu wa komimasu ka?')
const FOREIGN = A('外国のお客さんは多いですか？', 'Do you get many foreign customers?', 'Gaikoku no okyaku-san wa ōi desu ka?')
const WHAT_PLACE = A('どんなお店ですか？', 'What kind of place is this?', 'Donna omise desu ka?')
const OLD_PLACE = A('このお店は古いんですか？', 'Has this place been here long?', 'Kono omise wa furui n desu ka?')
const NICE_VIBE = A('いい雰囲気ですね。', 'Nice atmosphere.', 'Ii fun’iki desu ne.')
const COLD = A('今日は寒いですね。', 'Cold today, isn’t it?', 'Kyō wa samui desu ne.')
const HOT = A('今日も暑いですね。', 'Hot again today, huh.', 'Kyō mo atsui desu ne.')
const NICE_DAY = A('いいお天気ですね。', 'Nice weather today.', 'Ii otenki desu ne.')
const CROWDED = A('人が多いですね。', 'So many people, huh.', 'Hito ga ōi desu ne.')
const DRINK_WHAT = A('何を飲めばいいですか？', 'What should I drink?', 'Nani o nomeba ii desu ka?')
const CANT_DECIDE = A('迷っちゃいます。', 'I can’t decide.', 'Mayotchaimasu.')
const THIS_PLEASE = A('これ、お願いします。', 'This, please. (at the register)', 'Kore, onegai shimasu.')
const FIRST_TIME = A('初めてです。どうすればいいですか？', 'It’s my first time. What should I get?', 'Hajimete desu. Dō sureba ii desu ka?')
const CAREFUL = A('何か気をつけることはありますか？', 'Anything I should be careful about?', 'Nanika ki o tsukeru koto wa arimasu ka?')
const SINCE_WHEN = A('この学校は古いんですか？', 'Has this school been here long?', 'Kono gakkō wa furui n desu ka?')
const HOW_STUDY = A('どうやって勉強すればいいですか？', 'How should I study?', 'Dō yatte benkyō sureba ii desu ka?')
const CLASSROOMS = A('教室はどこですか？', 'Where are the classrooms?', 'Kyōshitsu wa doko desu ka?')
const LONG_IN_JAPAN = A('日本は長いんですか？', 'Have you been in Japan long?', 'Nihon wa nagai n desu ka?')
const OUTSIDE_SEAT = A('外の席に座ってもいいですか？', 'Can I sit outside?', 'Soto no seki ni suwatte mo ii desu ka?')
const TOPPING = A('トッピングは何がいいですか？', 'What topping is good?', 'Toppingu wa nani ga ii desu ka?')
const SPICY = A('辛いのはありますか？', 'Anything spicy?', 'Karai no wa arimasu ka?')
const HILLS = A('六本木ヒルズはどこですか？', 'Where’s Roppongi Hills?', 'Roppongi Hiruzu wa doko desu ka?')
const BUILDING = A('この建物は古いんですか？', 'Is this building old?', 'Kono tatemono wa furui n desu ka?')

/** By what the person says next: the player's line it answers. */
const BY_LINE: Record<string, Ask> = {
  // AFURI
  'スープは淡麗とまろ味から選べます。まろ味は鶏油が入って、ちょっとこってりです。': A('スープは選べますか？', 'Can I choose the broth?', 'Sūpu wa erabemasu ka?'),
  'チャーシューは注文を受けてから炭火で炙ってます。': A('チャーシューはどんな感じですか？', 'What’s the chashu like?', 'Chāshū wa donna kanji desu ka?'),
  '券売機は入ってすぐ右手です。': TICKET,
  'お水はセルフサービスになってます。': WATER,
  '夜中の二時ぐらいが一番混むんですよ。飲んだ後のお客さんで。': WHEN_BUSY,
  '最後に柚子の皮をのせるんです。香りがいいでしょう？': A('いい香りですね。', 'That smells good.', 'Ii kaori desu ne.'),
  '海外のお客さんも多いですね。英語のメニューもありますよ。': A('英語のメニューはありますか？', 'Is there an English menu?', 'Eigo no menyū wa arimasu ka?'),
  // Agave
  'テキーラとメスカルで、五百種類以上ございます。': A('テキーラは何種類ありますか？', 'How many tequilas do you have?', 'Tekīra wa nan-shurui arimasu ka?'),
  'テキーラは、ショットじゃなくて、ゆっくり味わうお酒なんです。': A('テキーラはショットで飲みますか？', 'Do you drink tequila as a shot?', 'Tekīra wa shotto de nomimasu ka?'),
  'このサングリータと交互に飲むのが、メキシコ流です。': A('これは何ですか？', 'What’s this?', 'Kore wa nan desu ka?'),
  // El Café Latino
  'ドリンクチケットは、どちらのバーでも使えます。': A('チケットはどこで使えますか？', 'Where can I use the ticket?', 'Chiketto wa doko de tsukaemasu ka?'),
  'サルサ、バチャータ、メレンゲ、全部かかりますよ。': A('どんな音楽がかかりますか？', 'What music do they play?', 'Donna ongaku ga kakarimasu ka?'),
  'ここは誰でも誘っていいんです。一曲踊って、ありがとう、で終わり。': A('誰と踊ってもいいですか？', 'Can I dance with anyone?', 'Dare to odotte mo ii desu ka?'),
  '金曜と土曜は、朝の五時までやってます！': A('何時までですか？', 'How late are you open?', 'Nan-ji made desu ka?'),
  // Anjin
  '壁の雑誌は、どれでも自由にお読みいただけます。': A('この雑誌、読んでもいいですか？', 'May I read these magazines?', 'Kono zasshi, yonde mo ii desu ka?'),
  '六十年代の雑誌、デザインがかわいいですよ。': A('古い雑誌がたくさんありますね。', 'Lots of old magazines here.', 'Furui zasshi ga takusan arimasu ne.'),
  '夜になると、照明を少し落とすんです。': NICE_VIBE,
  'ここ、作家さんやデザイナーさんもよくいらっしゃるんですよ。': A('どんなお客さんが多いですか？', 'What kind of people come here?', 'Donna okyaku-san ga ōi desu ka?'),
  // Starbucks
  'ドリップコーヒーなら、すぐお出しできますよ。': A('すぐできるのは何ですか？', 'What can you make quickly?', 'Sugu dekiru no wa nan desu ka?'),
  'お受け取りは、あちらのランプの下でお待ちください。': PICKUP,
  'ミッドタウンのお庭なら、テラスから出てすぐです。': A('ミッドタウンのお庭はどこですか？', 'Where’s the Midtown garden?', 'Middotaun no oniwa wa doko desu ka?'),
  'おかげさまで、お昼はすごく混むんです。': BUSY_TODAY,
  // Ant 'n Bee
  '黒板のビールは全部日本のクラフトビールなんですよ。': A('どんなビールがありますか？', 'What beers do you have?', 'Donna bīru ga arimasu ka?'),
  '迷ったら、ハーフサイズで何種類か飲み比べもできますよ。': CANT_DECIDE,
  'テーブル席は奥にございます。お好きな席へどうぞ。': SIT,
  '最近、新しいタップが入ったんです。楽しみにしててください。': A('何か新しいビールはありますか？', 'Any new beers?', 'Nanika atarashii bīru wa arimasu ka?'),
  // Tsutaya
  'お買い上げ前の本も、スターバックスでお読みいただけますよ。': A('買う前に読んでもいいですか？', 'Can I read before I buy?', 'Kau mae ni yonde mo ii desu ka?'),
  '海外の雑誌でしたら、マガジンストリートの奥にございます。': A('海外の雑誌はありますか？', 'Do you have foreign magazines?', 'Kaigai no zasshi wa arimasu ka?'),
  '建築の本は、こちらの棚の向こう側です。': A('建築の本はどこですか？', 'Where are the architecture books?', 'Kenchiku no hon wa doko desu ka?'),
  '二階のアンジンへは、入口横の階段からどうぞ。': A('アンジンはどこですか？', 'Where’s Anjin?', 'Anjin wa doko desu ka?'),
  '料理と旅の本は三号館になります。': A('料理の本はどこですか？', 'Where are the cookbooks?', 'Ryōri no hon wa doko desu ka?'),
  '朝は七時から開いているので、散歩の途中に寄る方も多いんですよ。': A('朝は何時からですか？', 'What time do you open?', 'Asa wa nanji kara desu ka?'),
  'この建物、外の白い格子はTの字の形なんです。': A('この建物、おもしろいですね。', 'This building is interesting.', 'Kono tatemono, omoshiroi desu ne.'),
  // Club doors
  'サンダルだと入れないので、気をつけてください。': A('入るとき、何か気をつけることはありますか？', 'Anything I should know before I go in?', 'Hairu toki, nanika ki o tsukeru koto wa arimasu ka?'),
  '再入場はできませんので、ご注意ください。': A('一回出て、また入れますか？', 'Can I go out and come back in?', 'Ikkai dete, mata hairemasu ka?'),
  'レディース席は女性専用です。男性はご遠慮ください。': A('あの席に座ってもいいですか？', 'Can I sit over there?', 'Ano seki ni suwatte mo ii desu ka?'),
  '今日は混んでるので、中で押さないでくださいね。': A('今日は混んでいますか？', 'Is it crowded tonight?', 'Kyō wa konde imasu ka?'),
  '飲みすぎの方はお断りしてます。': A('酔っていても入れますか？', 'Can you get in if you’ve been drinking?', 'Yotte ite mo hairemasu ka?'),
  // BrewDog
  '迷ったら、少しだけ味見もできますよ。': CANT_DECIDE,
  '奥のテーブル席も空いてますので、お好きな席へどうぞ。': SIT,
  'このソファ、イギリスから運んできたんですよ。': A('素敵なソファですね。', 'Nice sofa.', 'Suteki na sofa desu ne.'),
  '今日はゲストビールにミッケラーが入ってます。': A('今日は何か特別なビールはありますか？', 'Anything special on today?', 'Kyō wa nanika tokubetsu na bīru wa arimasu ka?'),
  'おかげさまで、週末は外国の方もたくさん来られます。': FOREIGN,
  // Frijoles
  'ワカモレを追加すると、もっとおいしいですよ。': TOPPING,
  '辛いのがお好きなら、赤いサルサをどうぞ。': SPICY,
  'テラス席もご利用いただけますよ。': OUTSIDE_SEAT,
  '六本木ヒルズなら、すぐそこですよ。': HILLS,
  'お昼はいつも行列なんですよ。': BUSY_TODAY,
  '私、上智の学生なんです。授業のあとにここでバイトしてます。': A('学生さんですか？', 'Are you a student?', 'Gakusei-san desu ka?'),
  'アメリカで育ったので、英語でも大丈夫ですよ。': A('どこで育ったんですか？', 'Where did you grow up?', 'Doko de sodatta n desu ka?'),
  // Street: busy, polite, keigo, casual, slang, Kansai, gruff, elders
  'いや、今日はバタバタで…すみません。': BUSY_TODAY,
  '最近、寒くなってきましたね。': COLD,
  'すっかり寒くなったわねえ。': COLD,
  'ほんま寒なってきたなあ。': COLD,
  '本日はよいお天気でございますね。': NICE_DAY,
  'いや〜、今日も暑かったっすね。': HOT,
  'それな〜。六本木、人多すぎ。': CROWDED,
  '東京は人多すぎてしんどいわ〜。': CROWDED,
  'ヒルズ？あんなとこ高いだけだぞ。': A('ヒルズはどうですか？', 'What about Roppongi Hills?', 'Hiruzu wa dō desu ka?'),
  'ジムっすか？ヒルズの近くにあるっすよ。': A('このへんにジムはありますか？', 'Is there a gym around here?', 'Kono hen ni jimu wa arimasu ka?'),
  // Don Quijote
  'お土産なら、入り口のお菓子コーナーが人気です。': A('お土産を探しています。', 'I’m looking for souvenirs.', 'Omiyage o sagashite imasu.'),
  '日本のお菓子のまとめ買い、お得ですよ。': A('何か安いものはありますか？', 'Anything that’s good value?', 'Nanika yasui mono wa arimasu ka?'),
  '化粧品は奥の方にございます。': A('化粧品はどこですか？', 'Where are the cosmetics?', 'Keshōhin wa doko desu ka?'),
  '上の階へは、奥のエスカレーターをご利用ください。': UPSTAIRS,
  'すみません、それは二階の売り場になります。': A('これ、どこにありますか？', 'Where can I find this?', 'Kore, doko ni arimasu ka?'),
  '夜はもっと混みますよ。二十四時間営業なので。': A('夜も開いていますか？', 'Are you open at night?', 'Yoru mo aite imasu ka?'),
  // Kamasutra
  'セット料金は六十分五千円、飲み放題でございます。': A('料金はいくらですか？', 'How much is it?', 'Ryōkin wa ikura desu ka?'),
  '女の子にドリンクをご馳走されますと、喜びますよ。': A('女の子と話してもいいですか？', 'Can I talk to the girls?', 'Onna no ko to hanashite mo ii desu ka?'),
  'VIPルームもございます。三十分一万円になります。': A('VIPルームはありますか？', 'Is there a VIP room?', 'Bui-ai-pī rūmu wa arimasu ka?'),
  '次のショーは十一時からでございます。': A('ショーは何時からですか？', 'What time is the show?', 'Shō wa nanji kara desu ka?'),
  'お帰りはエレベーターで一階までどうぞ。': A('帰りはどうすればいいですか？', 'How do I get out?', 'Kaeri wa dō sureba ii desu ka?'),
  'お席はこちらのボックス席へどうぞ。': SIT,
  'お会計はこちらになります。サービス料と税、それとチャージが入っております。': A('お会計をお願いします。', 'The bill, please.', 'Okaikei o onegai shimasu.'),
  'ご延長なさいますか？三十分三千円でございます。': A('あと何分ですか？', 'How many minutes are left?', 'Ato nanpun desu ka?'),
  '女の子のドリンクは、一杯千五百円になります。': A('女の子のドリンクはいくらですか？', 'How much are the girls’ drinks?', 'Onna no ko no dorinku wa ikura desu ka?'),
  'ねえ、私も一杯飲んでいい？': A('乾杯しましょう！', 'Let’s have a toast!', 'Kanpai shimashō!'),
  'シャンパン開けちゃう？今夜は特別な夜にしよ！': A('今夜は楽しいですね。', 'Tonight’s fun.', 'Kon’ya wa tanoshii desu ne.'),
  'VIPルーム行かない？二人でゆっくり話そうよ。': A('もっと話したいです。', 'I’d like to talk more.', 'Motto hanashitai desu.'),
  'ショー見た？あの子、すごいでしょ。': A('ショー、すごいですね。', 'The show is amazing.', 'Shō, sugoi desu ne.'),
  '駅？まだ帰っちゃダメだよ〜。': A('そろそろ帰ります。駅はどこですか？', 'I should go. Where’s the station?', 'Sorosoro kaerimasu. Eki wa doko desu ka?'),
  '日本語上手だね！誰に習ったの？彼女？': A('日本語、勉強しています。', 'I’m studying Japanese.', 'Nihongo, benkyō shite imasu.'),
  '私、日本に来て三年。六本木はもう庭みたいなもん。': LONG_IN_JAPAN,
  'ここだけの話、あなたが今夜一番タイプ。': A('かわいいですね。', 'You’re cute.', 'Kawaii desu ne.'),
  // ColoR.
  'テキーラ、いかがですか？みんなで乾杯しましょう！': DRINK_WHAT,
  'カップのドリンクは全部700円です。': A('ドリンクはいくらですか？', 'How much are drinks?', 'Dorinku wa ikura desu ka?'),
  'VIP席はボトルのご注文でご案内できますよ。': A('VIP席はありますか？', 'Are there VIP seats?', 'Bui-ai-pī seki wa arimasu ka?'),
  'ロッカーは入口の横です。100円玉が三枚いりますよ。': LOCKERS,
  'バーはフロアの左側、ずっと奥まで続いてます。': BAR,
  '一時過ぎから一気に混みますよ。': WHEN_BUSY,
  '今日のDJ、かなりいいですよ！': A('今日のDJはどうですか？', 'How’s tonight’s DJ?', 'Kyō no dī-jē wa dō desu ka?'),
  '金曜と土曜は朝までパンパンなんです。': WEEKENDS,
  'バーは左だよ。テキーラ飲んできな！': BAR,
  '次の曲、ヤバいよ。前の方で踊って！': A('次の曲は何ですか？', 'What’s the next track?', 'Tsugi no kyoku wa nan desu ka?'),
  'リクエスト？EDMならだいたいあるよ。': A('リクエストしてもいいですか？', 'Can I make a request?', 'Rikuesuto shite mo ii desu ka?'),
  '三時くらいが一番アツいんだよね。': A('何時ごろが一番盛り上がりますか？', 'When does it get wildest?', 'Nanji goro ga ichiban moriagarimasu ka?'),
  '今夜はハウス多めでいくよ。': A('今夜はどんな音楽ですか？', 'What music tonight?', 'Kon’ya wa donna ongaku desu ka?'),
  // Feria
  'モヒートが人気ですよ。ミントたっぷりです。': DRINK_WHAT,
  '踊りたいなら二階です。ヒップホップとR&Bですよ。': A('踊れるところはありますか？', 'Is there somewhere to dance?', 'Odoreru tokoro wa arimasu ka?'),
  'ゆっくり飲むなら、三階のクリスタルラウンジがおすすめです。': A('静かに飲めるところはありますか？', 'Somewhere quiet for a drink?', 'Shizuka ni nomeru tokoro wa arimasu ka?'),
  '階段は奥です。地下と上の階、全部つながってますよ。': UPSTAIRS,
  '週末は一時過ぎから、どのフロアもいっぱいになります。': WEEKENDS,
  'この建物、前の緑の壁、全部本物の植物なんですよ。': A('この緑の壁、すごいですね。', 'That green wall is amazing.', 'Kono midori no kabe, sugoi desu ne.'),
  '外国のお客様、多いですよ。いろんな国の方がいらっしゃいます。': FOREIGN,
  // Frey's
  'ランチはサラダとエスプレッソが付いてます。': A('ランチセットはありますか？', 'Do you have a lunch set?', 'Ranchi setto wa arimasu ka?'),
  'ビールはブルックリンラガーの生がありますよ。ピザに合います。': A('ビールはありますか？', 'Do you have beer?', 'Bīru wa arimasu ka?'),
  'ミッドタウンは、そこの階段を上がってすぐですよ。': MIDTOWN,
  'この窯、薪で焼いてるんです。90秒くらいで焼けますよ。': A('すごい窯ですね！', 'What an oven!', 'Sugoi kama desu ne!'),
  '生地は毎朝ここで仕込んでます。': A('生地は手作りですか？', 'Is the dough made here?', 'Kiji wa tezukuri desu ka?'),
  'ナポリのピザを、ニューヨーク経由で、っていうイメージなんです。': A('どんなピザですか？', 'What kind of pizza is it?', 'Donna piza desu ka?'),
  // National Art Center
  'このアトリウムは、写真を撮っていただいて大丈夫ですよ。': A('ここで写真を撮ってもいいですか？', 'May I take photos here?', 'Koko de shashin o totte mo ii desu ka?'),
  '展示室へは、あちらのエスカレーターからどうぞ。': A('展示室はどこですか？', 'Where are the galleries?', 'Tenjishitsu wa doko desu ka?'),
  'コインロッカーは奥にございます。': LOCKERS,
  // Pet shop
  'この子、すごく人懐っこいんですよ。抱っこしてみますか？': A('この子、かわいいですね！', 'This one’s so cute!', 'Kono ko, kawaii desu ne!'),
  '初めて飼うなら、トイプードルは毛が抜けにくいのでおすすめです。': A('初めてなら、どの犬がいいですか？', 'Which dog is good for a first-timer?', 'Hajimete nara, dono inu ga ii desu ka?'),
  'マンションなら、小さめのチワワやポメラニアンが人気ですね。': A('マンションでも飼えますか？', 'Can I keep one in an apartment?', 'Manshon demo kaemasu ka?'),
  'この子はさっきまで寝てたんですけど、今ちょうど起きたところです。': A('この子、眠そうですね。', 'This one looks sleepy.', 'Kono ko, nemusō desu ne.'),
  'ねこちゃんは奥のケースと、2階のねこマルシェにもいますよ。': A('猫はいますか？', 'Do you have cats?', 'Neko wa imasu ka?'),
  '2階が動物病院になっていて、ワクチンもそこで打てます。': A('二階は何ですか？', 'What’s upstairs?', 'Nikai wa nan desu ka?'),
  'ミッドタウンなら、この道をまっすぐ行って、すぐ右手です。': MIDTOWN,
  'この子たち、まだ生後2か月くらいなんです。': A('この子たちは何か月ですか？', 'How old are they?', 'Kono ko-tachi wa nankagetsu desu ka?'),
  '夜になると、みんなぐっすり寝ちゃうんですよ。': A('夜はどうしていますか？', 'What do they do at night?', 'Yoru wa dō shite imasu ka?'),
  '外国のお客様も、よくガラス越しに見ていかれます。': FOREIGN,
  // R2
  'カクテルなら、マティーニかダイキリがおすすめです。': A('カクテルは何がいいですか？', 'Which cocktail is good?', 'Kakuteru wa nani ga ii desu ka?'),
  '九時を過ぎるとジャズが始まりますよ。': A('音楽はありますか？', 'Is there live music?', 'Ongaku wa arimasu ka?'),
  'お向かいがフェリアです。': FERIA,
  'ニューヨークの古いサパークラブがイメージなんです。': WHAT_PLACE,
  'このバー、真ん中にあるので、どこからでも座れるんですよ。': A('素敵なバーですね。', 'What a nice bar.', 'Suteki na bā desu ne.'),
  '夜遅くなると、だんだんにぎやかになりますよ。': A('夜はにぎやかになりますか？', 'Does it get lively later?', 'Yoru wa nigiyaka ni narimasu ka?'),
  // Hard Rock Cafe
  'こちらの東京のシティTシャツが一番人気です。': A('人気のTシャツはどれですか？', 'Which T-shirt is popular?', 'Ninki no tī-shatsu wa dore desu ka?'),
  'ピンバッジは集めてる方が多いんですよ。こちらは東京限定です。': A('ピンバッジはありますか？', 'Do you have pins?', 'Pinbajji wa arimasu ka?'),
  'ショットグラスはお土産にちょうどいいですよ。': A('お土産にいいものはありますか？', 'Anything good as a souvenir?', 'Omiyage ni ii mono wa arimasu ka?'),
  '試着もできますので、おっしゃってください。': A('試着してもいいですか？', 'Can I try it on?', 'Shichaku shite mo ii desu ka?'),
  '海外のお客様は、だいたい自分の国のと比べに来られるんです。': FOREIGN,
  'このギターの形のケース、ピンが何百個も入ってるんです。': A('このケース、すごいですね。', 'This case is amazing.', 'Kono kēsu, sugoi desu ne.'),
  'ナチョス、かなり大きいので、みんなでシェアするのがおすすめです。': A('ナチョスはどうですか？', 'How are the nachos?', 'Nachosu wa dō desu ka?'),
  'ハリケーンを頼むと、グラスはお持ち帰りいただけますよ。': A('ハリケーンって何ですか？', 'What’s a Hurricane?', 'Harikēn tte nan desu ka?'),
  '焼き加減はいかがなさいますか？ミディアムがおすすめです。': A('ハンバーガーをください。', 'A burger, please.', 'Hanbāgā o kudasai.'),
  '2階にもお席がございます。階段はこちらです。': A('上の階にも席はありますか？', 'Are there seats upstairs?', 'Ue no kai ni mo seki wa arimasu ka?'),
  'このお店、1983年からあるんですよ。世界で4番目のハードロックカフェなんです。': OLD_PLACE,
  '壁のギター、全部本物なんです。': A('このギター、本物ですか？', 'Are these guitars real?', 'Kono gitā, honmono desu ka?'),
  'ロックショップのTシャツ、東京限定のデザインもありますよ。': A('Tシャツはありますか？', 'Do you sell T-shirts?', 'Tī-shatsu wa arimasu ka?'),
  // Language school
  'まずは体験レッスンを受けてみてはいかがですか？': A('日本語を勉強したいです。', 'I’d like to study Japanese.', 'Nihongo o benkyō shitai desu.'),
  '入学は一月、四月、七月、十月です。': A('いつから入学できますか？', 'When can I start?', 'Itsu kara nyūgaku dekimasu ka?'),
  '初級のクラスは二階の201教室です。階段を上がってください。': A('初級のクラスはどこですか？', 'Where’s the beginner class?', 'Shokyū no kurasu wa doko desu ka?'),
  '初中級は三階の301、中級は四階の401、上級は五階の501でございます。': CLASSROOMS,
  'どのクラスかわからなければ、まず初級の201教室がいいと思いますよ。': A('どのクラスに行けばいいですか？', 'Which class should I go to?', 'Dono kurasu ni ikeba ii desu ka?'),
  '階段はあちらです。教室は二階から五階まででございます。': CLASSROOMS,
  '午前クラスは九時から、午後クラスは一時二十分からです。': A('授業は何時からですか？', 'What time do classes start?', 'Jugyō wa nanji kara desu ka?'),
  'おかげさまで、今期も学生さんがたくさん来ています。': A('学生さんは多いですか？', 'Do you have many students?', 'Gakusei-san wa ōi desu ka?'),
  '今年で四十年になるんですよ。': SINCE_WHEN,
  'この学校の先生は、とても優しいですよ。': A('この学校はどうですか？', 'What’s this school like?', 'Kono gakkō wa dō desu ka?'),
  '放課後、ミッドタウンで一緒に勉強しませんか？': A('どこで勉強していますか？', 'Where do you study?', 'Doko de benkyō shite imasu ka?'),
  '漢字はアプリで毎日練習しています。': A('漢字はどうやって勉強していますか？', 'How do you study kanji?', 'Kanji wa dō yatte benkyō shite imasu ka?'),
  '駅は六本木一丁目のほうが近いです。': A('一番近い駅はどこですか？', 'What’s the nearest station?', 'Ichiban chikai eki wa doko desu ka?'),
  '日本に来て、まだ半年です。毎日たいへんですけど、楽しいです。': LONG_IN_JAPAN,
  '来月、日本語能力試験を受けます。N2です！': A('試験を受けますか？', 'Are you taking the JLPT?', 'Shiken o ukemasu ka?'),
  '将来は日本の大学に入りたいです。': A('将来の夢は何ですか？', 'What do you want to do in the future?', 'Shōrai no yume wa nan desu ka?'),
  '毎日少しずつ声に出して読むのが一番ですよ。': HOW_STUDY,
  'わからないときは「もう一度お願いします」と言ってみてください。': A('わからないとき、どうすればいいですか？', 'What should I do when I don’t understand?', 'Wakaranai toki, dō sureba ii desu ka?'),
  '町の看板を読むのも、いい練習になりますよ。': HOW_STUDY,
  '元気です。このクラスはみんなよく頑張っていますよ。': A('このクラスはどうですか？', 'How’s this class?', 'Kono kurasu wa dō desu ka?'),
  '来月、日本語能力試験があるんです。みんな緊張していますね。': A('試験はいつですか？', 'When’s the exam?', 'Shiken wa itsu desu ka?'),
  // Shamrock
  'ギネス、いかがですか？きれいに注ぎますよ。': DRINK_WHAT,
  'ウイスキーは四百種類以上あります。アイラがお好きなら、アードベッグですね。': A('ウイスキーはありますか？', 'Do you have whisky?', 'Uisukī wa arimasu ka?'),
  'フィッシュ&チップス、うちの名物です。': A('何か食べ物はありますか？', 'Do you have food?', 'Nanika tabemono wa arimasu ka?'),
  'お昼は淡路島カレーもやってますよ。': A('ランチはありますか？', 'Do you do lunch?', 'Ranchi wa arimasu ka?'),
  'お隣がフェリアですよ。': FERIA,
  '今日はサッカーの試合、流しますよ。': A('今日はサッカーをやりますか？', 'Is the football on today?', 'Kyō wa sakkā o yarimasu ka?'),
  '朝の六時までやってますから、ゆっくりどうぞ。': A('何時までですか？', 'How late are you open?', 'Nanji made desu ka?'),
  'この店の内装、アイルランドのパブみたいでしょう？': NICE_VIBE,
  // Station
  'ICカードなら、改札をそのまま通れますよ。': A('ICカードは使えますか？', 'Can I use an IC card?', 'Ai-shī kādo wa tsukaemasu ka?'),
  '混雑する時間は、ホームの端の方が空いてますよ。': A('電車は混んでいますか？', 'Are the trains crowded?', 'Densha wa konde imasu ka?'),
  'どちら方面ですか？ のりばは、上の案内をご覧ください。': A('ホームはどこですか？', 'Where’s the platform?', 'Hōmu wa doko desu ka?'),
  '乗り換えは、案内表示に沿ってお進みください。': A('乗り換えはどうすればいいですか？', 'How do I transfer?', 'Norikae wa dō sureba ii desu ka?'),
  '次の電車は、まもなく参ります。': A('次の電車はいつですか？', 'When’s the next train?', 'Tsugi no densha wa itsu desu ka?'),
  'はい、朝は本当に混みますね。': A('朝は混みますね。', 'Mornings are crowded, huh.', 'Asa wa komimasu ne.'),
  // Kyu Asakura House
  '縁側から見るお庭が、いちばんきれいですよ。': A('どこから見るのがいいですか？', 'Where’s the best spot to see it?', 'Doko kara miru no ga ii desu ka?'),
  '秋は紅葉がすばらしいんです。': A('いつ来るのがいいですか？', 'When’s the best time to come?', 'Itsu kuru no ga ii desu ka?'),
  'お庭も、ぜひ歩いてみてください。': A('お庭に出てもいいですか？', 'Can I go into the garden?', 'Oniwa ni dete mo ii desu ka?'),
  '順路はこちらの廊下からです。': A('どちらから回ればいいですか？', 'Which way do I go round?', 'Dochira kara mawareba ii desu ka?'),
  'かばんは前に持ってくださいね。': CAREFUL,
  '畳のへりは踏まないようにお願いします。': CAREFUL,
  'この家は大正八年、1919年に建てられました。': A('この家はいつ建てられましたか？', 'When was this house built?', 'Kono ie wa itsu tateraremashita ka?'),
  '関東大震災にも戦争にも耐えたんですよ。': A('古い家ですね。', 'It’s an old house.', 'Furui ie desu ne.'),
  'この床の間の柱は、とてもいい木なんです。': A('この柱、きれいですね。', 'This pillar is beautiful.', 'Kono hashira, kirei desu ne.'),
  // Gonpachi
  '焼き鳥でしたら、つくねが一番人気です。': A('焼き鳥は何がおすすめですか？', 'Which yakitori do you recommend?', 'Yakitori wa nani ga osusume desu ka?'),
  'お飲み物は、生ビールか、日本酒の冷やはいかがですか？': A('飲み物は何がいいですか？', 'What’s good to drink?', 'Nomimono wa nani ga ii desu ka?'),
  '二階のお席へは、そちらの階段からどうぞ。': A('二階にも席はありますか？', 'Are there seats upstairs?', 'Nikai ni mo seki wa arimasu ka?'),
  'お寿司は三階の「寿司権八」でございます。': A('お寿司はありますか？', 'Do you have sushi?', 'Osushi wa arimasu ka?'),
  '映画の「キル・ビル」のあのシーン、この店がモデルなんですよ。': A('このお店、有名ですか？', 'Is this place famous?', 'Kono omise, yūmei desu ka?'),
  '前に、小泉総理とブッシュ大統領もここで食事されたんです。': A('有名な人も来ますか？', 'Do famous people come here?', 'Yūmei na hito mo kimasu ka?'),
  'お蕎麦は毎日、店で打ってるんです。': A('お蕎麦は手作りですか？', 'Is the soba made here?', 'Osoba wa tezukuri desu ka?'),
  // Good Honest Grub
  'お腹すいてたら、ランバージャックですね。量がすごいですよ。': A('お腹がすいています。', 'I’m starving.', 'Onaka ga suite imasu.'),
  'キャロットケーキ、シェフの自慢なんです。': A('デザートは何がおすすめですか？', 'Which dessert do you recommend?', 'Dezāto wa nani ga osusume desu ka?'),
  '今日の野菜は、富士山のふもとの農場から来てます。': A('野菜はどこから来ていますか？', 'Where are the vegetables from?', 'Yasai wa doko kara kite imasu ka?'),
  'シェフはカナダのニューファンドランド出身なんですよ。': A('シェフはどこの人ですか？', 'Where’s the chef from?', 'Shefu wa doko no hito desu ka?'),
  '週末のブランチは、いつも並ぶんです。': WEEKENDS,
  'コーヒーはおかわり自由です。': A('コーヒーのおかわりはできますか？', 'Can I get a coffee refill?', 'Kōhī no okawari wa dekimasu ka?'),
  // Ichiran
  '初めてでしたら、全部「基本」でお選びください。': FIRST_TIME,
  '秘伝のたれは、「1/2倍」から始めるのがおすすめです。': A('赤いたれは辛いですか？', 'Is the red sauce spicy?', 'Akai tare wa karai desu ka?'),
  '替え玉は、このボタンを押して、プレートを置いてください。': A('替え玉はできますか？', 'Can I get extra noodles?', 'Kaedama wa dekimasu ka?'),
  '食券は入口の券売機でお求めください。': TICKET,
  '空席は、入口の案内板で確認できます。': A('空いている席はありますか？', 'Are there any free seats?', 'Aite iru seki wa arimasu ka?'),
  'お水は、目の前の蛇口からどうぞ。': WATER,
  'このしきりは、味に集中していただくためなんです。': A('この仕切りは何ですか？', 'What are these dividers for?', 'Kono shikiri wa nan desu ka?'),
  '一蘭は福岡生まれの、とんこつラーメンなんです。': A('一蘭はどこのラーメンですか？', 'Where is Ichiran ramen from?', 'Ichiran wa doko no rāmen desu ka?'),
  'お好みは、オーダー用紙に丸をつけるだけです。': A('注文はどうすればいいですか？', 'How do I order?', 'Chūmon wa dō sureba ii desu ka?'),
  // 7-Eleven: the clerk's questions come as you put things down.
  'お弁当、温めますか？': THIS_PLEASE,
  'レジ袋はご利用ですか？': THIS_PLEASE,
  'ポイントカードはお持ちですか？': THIS_PLEASE,
  'お箸はおつけしますか？': THIS_PLEASE,
  'ATMは入口の横にございます。': A('ATMはありますか？', 'Is there an ATM?', 'Ē-tī-emu wa arimasu ka?'),
  'コピー機は雑誌の棚の奥です。': A('コピー機はありますか？', 'Is there a copier?', 'Kopīki wa arimasu ka?'),
  'お手洗いは、申し訳ございませんが、ご利用いただけません。': A('トイレはありますか？', 'Is there a restroom?', 'Toire wa arimasu ka?'),
  'おにぎりは、ここのフィルムをはがして、引っ張ってください。': A('おにぎりはどうやって開けますか？', 'How do I open an onigiri?', 'Onigiri wa dō yatte akemasu ka?'),
  'コーヒーは、カップをお渡ししますので、あちらのマシンでどうぞ。': A('コーヒーをください。', 'A coffee, please.', 'Kōhī o kudasai.'),
  // ONIBUS
  'ラテ、ミルクとの相性がいい豆を使ってます。': A('ラテはどうですか？', 'How’s the latte?', 'Rate wa dō desu ka?'),
  '浅煎りなので、フルーティーですよ。': A('この豆はどんな味ですか？', 'What do these beans taste like?', 'Kono mame wa donna aji desu ka?'),
  '二階の席、空いてますよ。階段が急なので気をつけて。': SEATS,
  'お隣の公園のベンチもいいですよ。': A('外で飲んでもいいですか？', 'Can I drink it outside?', 'Soto de nonde mo ii desu ka?'),
  '二階は電車が通ると、窓がちょっと揺れるんです。': A('二階はどんな感じですか？', 'What’s it like upstairs?', 'Nikai wa donna kanji desu ka?'),
  '奥の焙煎機で、毎日焼いてるんですよ。': A('豆はここで焼いていますか？', 'Do you roast the beans here?', 'Mame wa koko de yaite imasu ka?'),
  'もとは古い民家だったんです。': BUILDING,
  // Ritz-Carlton
  'お好みの味を教えていただければ、お作りいたします。': A('カクテルを飲みたいです。', 'I’d like a cocktail.', 'Kakuteru o nomitai desu.'),
  'シャンパンでしたら、グラスでもご用意できます。': A('シャンパンはありますか？', 'Do you have champagne?', 'Shanpan wa arimasu ka?'),
  '窓際のソファー席も空いております。': SEATS,
  'お会計は、お部屋付けにもできます。': A('お会計はどうすればいいですか？', 'How do I pay?', 'Okaikei wa dō sureba ii desu ka?'),
  'ロビーラウンジは、あちらでございます。': A('ロビーラウンジはどこですか？', 'Where’s the Lobby Lounge?', 'Robī raunji wa doko desu ka?'),
  '一番有名なのは、ダイヤモンドの入ったマティーニです。': A('有名なカクテルは何ですか？', 'What’s your most famous drink?', 'Yūmei na kakuteru wa nan desu ka?'),
  '百八十万円ですが、本物のダイヤモンドなんですよ。': A('そのマティーニ、いくらですか？', 'How much is that martini?', 'Sono matīni, ikura desu ka?'),
  'ここは、東京で一番高いバーの一つなんです。': A('高いところですね！', 'We’re so high up!', 'Takai tokoro desu ne!'),
  '窓際のお席が一つ空いております。ご案内いたしましょうか？': A('窓の近くに座りたいです。', 'I’d like to sit by the window.', 'Mado no chikaku ni suwaritai desu.'),
  'アフタヌーンティーは、五時半までご用意しております。': A('アフタヌーンティーはありますか？', 'Do you serve afternoon tea?', 'Afutanūn tī wa arimasu ka?'),
  '夕方は、東京タワーが灯るころが一番きれいでございます。': A('何時ごろがきれいですか？', 'When’s the view prettiest?', 'Nanji goro ga kirei desu ka?'),
  'ロビーは四十五階でございます。こちらのエレベーターをご利用ください。': A('ロビーはどこですか？', 'Where’s the lobby?', 'Robī wa doko desu ka?'),
  'ザ・バーは、フロントの奥でございます。': BAR,
  '晴れた冬の朝は、富士山がよく見えるんですよ。': A('富士山は見えますか？', 'Can you see Mt Fuji?', 'Fujisan wa miemasu ka?'),
  'このホテルは、ミッドタウン・タワーの一番上にございます。': A('ここは何階ですか？', 'What floor is this?', 'Koko wa nankai desu ka?'),
  'ここからだと、皇居やスカイツリーまで見渡せます。': A('ここから何が見えますか？', 'What can you see from here?', 'Koko kara nani ga miemasu ka?'),
  // Starbucks Reserve Roastery
  'プリンチのパンと一緒にどうぞ。焼きたてです。': A('パンもありますか？', 'Do you have bread too?', 'Pan mo arimasu ka?'),
  '二階はティバーナのお茶、三階はカクテルのバーです。': A('上の階には何がありますか？', 'What’s upstairs?', 'Ue no kai ni wa nani ga arimasu ka?'),
  'お受け取りは、あちらのカウンターです。': PICKUP,
  '上の階へは、そちらの階段かエレベーターでどうぞ。': UPSTAIRS,
  '目黒川沿いのテラスは四階にございます。': A('テラスはありますか？', 'Is there a terrace?', 'Terasu wa arimasu ka?'),
  'このキャスク、高さ17メートルあるんです。': A('この大きいのは何ですか？', 'What’s this huge thing?', 'Kono ōkii no wa nan desu ka?'),
  '銅の桜の花びら、職人さんが一枚ずつ作ったんですよ。': A('天井の花、きれいですね。', 'The flowers on the ceiling are pretty.', 'Tenjō no hana, kirei desu ne.'),
  '建物は隈研吾さんのデザインです。': A('素敵な建物ですね。', 'What a lovely building.', 'Suteki na tatemono desu ne.'),
  // UNIT
  '三曲目、新曲なんで聴いてください。': A('次は何の曲ですか？', 'What’s the next song?', 'Tsugi wa nan no kyoku desu ka?'),
  '物販でTシャツ売ってるんで、よかったら！': A('Tシャツはありますか？', 'Do you sell T-shirts?', 'Tī-shatsu wa arimasu ka?'),
  '物販は入口の横です。': A('物販はどこですか？', 'Where’s the merch?', 'Buppan wa doko desu ka?'),
  '終わったら、ちょっと話しましょう！': A('あとで話せますか？', 'Can we talk later?', 'Ato de hanasemasu ka?'),
  'UNITでやるの、ずっと夢だったんです。': A('UNITはどうですか？', 'How is it playing UNIT?', 'Yunitto wa dō desu ka?'),
  '次は大阪と名古屋を回ります。': A('次のライブはどこですか？', 'Where’s your next show?', 'Tsugi no raibu wa doko desu ka?'),
  'ドリンクチケットなら、ビールかハイボールですね。': A('ドリンクチケットで何が飲めますか？', 'What can I get with a drink ticket?', 'Dorinku chiketto de nani ga nomemasu ka?'),
  '今日のトリ、めっちゃいいですよ。': A('今日のバンドはどうですか？', 'How are tonight’s bands?', 'Kyō no bando wa dō desu ka?'),
  '前の方、まだ空いてますよ。': A('前の方に行ってもいいですか？', 'Can I go up front?', 'Mae no hō ni itte mo ii desu ka?'),
  'ロッカーは入ってすぐ右です。': LOCKERS,
  '再入場は、手のスタンプ見せてください。': A('一回出て、また入れますか？', 'Can I go out and come back in?', 'Ikkai dete, mata hairemasu ka?'),
  'ここ、音がいいって有名なんですよ。': A('ここ、音がいいですね。', 'The sound is great here.', 'Koko, oto ga ii desu ne.'),
  '上のカフェと、下のバーもあるんです。': A('カフェやバーもありますか？', 'Is there a café or a bar?', 'Kafe ya bā mo arimasu ka?'),
  '週末はライブのあと、朝までクラブです。': A('週末は何をやっていますか？', 'What’s on at the weekend?', 'Shūmatsu wa nani o yatte imasu ka?'),
  // YEBISU BREWERY
  'ここで造ったビールが飲めるのは、ここだけなんです。': A('ここだけのビールはありますか？', 'Is there a beer you only get here?', 'Koko dake no bīru wa arimasu ka?'),
  '飲み比べセットで、いろいろ試してみてください。': A('いろいろ飲んでみたいです。', 'I’d like to try a few.', 'Iroiro nonde mitai desu.'),
  '黒ビールがお好きなら、プレミアムブラックをどうぞ。': A('黒ビールはありますか？', 'Do you have dark beer?', 'Kuro bīru wa arimasu ka?'),
  'ショップは入口の横でございます。': A('ショップはどこですか？', 'Where’s the shop?', 'Shoppu wa doko desu ka?'),
  'ヱビスビールは、1890年にここで生まれたんです。': A('ヱビスビールは古いんですか？', 'Is Yebisu beer old?', 'Ebisu bīru wa furui n desu ka?'),
  '恵比寿という駅の名前も、このビールから来ているんですよ。': A('恵比寿という名前は、どこから来ましたか？', 'Where does the name Ebisu come from?', 'Ebisu to iu namae wa, doko kara kimashita ka?'),
  'この仕込釜で、麦汁を煮るんです。': A('これは何ですか？', 'What’s this?', 'Kore wa nan desu ka?'),
  // Ebisu Yokocho
  'とりあえず生でいい？': A('飲み物、お願いします。', 'Something to drink, please.', 'Nomimono, onegai shimasu.'),
  '今日はいいマグロ入ってるよ。': A('今日は何がおいしいですか？', 'What’s good today?', 'Kyō wa nani ga oishii desu ka?'),
  'ハイボール、濃いめにしとこうか？': A('ハイボールをください。', 'A highball, please.', 'Haibōru o kudasai.'),
  '隣の店のも、ここで食べていいからね。': A('隣の店のものを食べてもいいですか？', 'Can I eat food from next door here?', 'Tonari no mise no mono o tabete mo ii desu ka?'),
  'ここ、昔は山下ショッピングセンターっていう市場だったんだよ。': A('ここは昔、何でしたか？', 'What was this place before?', 'Koko wa mukashi, nan deshita ka?'),
  '隣の人とも、すぐ仲良くなっちゃうでしょ。それが横丁。': A('みんな仲がいいですね。', 'Everyone’s so friendly.', 'Minna naka ga ii desu ne.'),
  '週末は終電過ぎても、ずっとこんな感じよ。': A('いつもこんなに混んでいますか？', 'Is it always this busy?', 'Itsumo konna ni konde imasu ka?'),
  // Agave
  '飲み比べセットで、ブランコとレポサドとアネホを比べてみませんか？': A('いろいろ飲んでみたいです。', 'I’d like to try a few.', 'Iroiro nonde mitai desu.'),
  'メスカルはスモーキーです。オレンジと一緒にどうぞ。': A('メスカルって何ですか？', 'What’s mezcal?', 'Mesukaru tte nan desu ka?'),
  '葉巻もございます。アネホと合わせるのが一番です。': A('葉巻はありますか？', 'Do you have cigars?', 'Hamaki wa arimasu ka?'),
  '葉巻は階段の下のヒュミドールにございます。': A('葉巻はどこですか？', 'Where are the cigars?', 'Hamaki wa doko desu ka?'),
  'テキーラとメスカルで、五百種類以上ございます。': A('テキーラは何種類ありますか？', 'How many tequilas do you have?', 'Tekīra wa nanshurui arimasu ka?'),
  'テキーラは、ショットじゃなくて、ゆっくり味わうお酒なんです。': A('テキーラはショットで飲みますか？', 'Do you drink tequila as shots?', 'Tekīra wa shotto de nomimasu ka?'),
  'このサングリータと交互に飲むのが、メキシコ流です。': A('これは何ですか？', 'What’s this?', 'Kore wa nan desu ka?'),
  // El Café Latino
  '初めてなら、七時半からのレッスンに出るといいですよ。': A('サルサは初めてです。', 'I’ve never danced salsa.', 'Sarusa wa hajimete desu.'),
  '踊ったあとは、クバ・リブレで乾杯しましょう！': DRINK_WHAT,
  'ダンスフロアは、その階段を下りたところです。': A('ダンスフロアはどこですか？', 'Where’s the dance floor?', 'Dansu furoa wa doko desu ka?'),
  'ドリンクチケットは、どちらのバーでも使えます。': A('ドリンクチケットはどこで使えますか？', 'Where can I use my drink ticket?', 'Dorinku chiketto wa doko de tsukaemasu ka?'),
  'サルサ、バチャータ、メレンゲ、全部かかりますよ。': A('どんな音楽がかかりますか？', 'What music do you play?', 'Donna ongaku ga kakarimasu ka?'),
  'ここは誰でも誘っていいんです。一曲踊って、ありがとう、で終わり。': A('誰と踊ればいいですか？', 'Who should I dance with?', 'Dare to odoreba ii desu ka?'),
  '金曜と土曜は、朝の五時までやってます！': A('何時までですか？', 'How late are you open?', 'Nanji made desu ka?'),
  // Taxi
  'もうすぐ着きますよ。': A('あと、どのくらいですか？', 'How much longer?', 'Ato, dono kurai desu ka?'),
  'この道をまっすぐ行って、次の信号を曲がります。': A('どうやって行きますか？', 'Which way are we going?', 'Dō yatte ikimasu ka?'),
  'ええ、この仕事は長いですから、道ならだいたい分かりますよ。': A('このお仕事は長いんですか？', 'Have you been driving long?', 'Kono oshigoto wa nagai n desu ka?'),
  '夜の六本木は、お客様が多いんですよ。': A('夜は忙しいですか？', 'Are nights busy?', 'Yoru wa isogashii desu ka?'),
  // Residia: the letting agent and the building manager
  '212号室は、バス・トイレ別で、お一人暮らしにぴったりですよ。': A('どんなお部屋ですか？', 'What’s the flat like?', 'Donna oheya desu ka?'),
  '礼金なしなので、初期費用が少し抑えられます。': A('初期費用はいくらですか？', 'How much does it cost to move in?', 'Shoki hiyō wa ikura desu ka?'),
  '檜町公園もミッドタウンも、歩いてすぐですよ。': A('近くに何がありますか？', 'What’s nearby?', 'Chikaku ni nani ga arimasu ka?'),
  '赤坂駅まで歩いて6分、六本木駅まで7分です。': A('駅から近いですか？', 'Is it close to the station?', 'Eki kara chikai desu ka?'),
  'お部屋は2階です。エレベーターでどうぞ。': A('お部屋は何階ですか？', 'Which floor is the flat on?', 'Oheya wa nankai desu ka?'),
  'ゴミ置き場は建物の裏です。24時間出せますよ。': A('ゴミはどこに出しますか？', 'Where does the rubbish go?', 'Gomi wa doko ni dashimasu ka?'),
  '日本でお部屋を借りるのは、初めてですか？': A('日本で部屋を借りたいです。', 'I’d like to rent a place in Japan.', 'Nihon de heya o karitai desu.'),
  '保証人がいなくても、保証会社を使えば大丈夫ですよ。': A('保証人がいないんですが…。', 'I don’t have a guarantor…', 'Hoshōnin ga inai n desu ga….'),
  'このあたりは静かで、住みやすいんです。': A('このへんはどんなところですか？', 'What’s this area like?', 'Kono hen wa donna tokoro desu ka?'),
  'ゴミは分別して、決まった場所に出してくださいね。': A('ゴミはどうすればいいですか？', 'What do I do with rubbish?', 'Gomi wa dō sureba ii desu ka?'),
  '宅配便が届いてますよ。ボックスを見てください。': A('荷物は届いていますか？', 'Has a parcel come for me?', 'Nimotsu wa todoite imasu ka?'),
  '自転車は、駐輪場のシールを貼ってから置いてください。': A('自転車はどこに置けますか？', 'Where can I leave a bike?', 'Jitensha wa doko ni okemasu ka?'),
  'エレベーターは奥です。': A('エレベーターはどこですか？', 'Where’s the elevator?', 'Erebētā wa doko desu ka?'),
  'ゴミ置き場は裏口から出て、すぐ右です。': A('ゴミ置き場はどこですか？', 'Where’s the rubbish area?', 'Gomi okiba wa doko desu ka?'),
  '管理人は平日の9時から5時までおります。': A('管理人さんはいつもいますか？', 'Are you here every day?', 'Kanrinin-san wa itsumo imasu ka?'),
  'この建物も、もう二十年以上になりますよ。': BUILDING,
  '春は檜町公園の桜がきれいですよ。': A('檜町公園はどうですか？', 'What’s Hinokicho Park like?', 'Hinokichō kōen wa dō desu ka?'),
  '夜は静かにお願いしますね。壁がそんなに厚くないので。': CAREFUL,
}

/** Only for their greeting; greet-live: and only in live chats. */
type When = 'greet' | 'greet-live'

const yes = (ja: string, en: string, romaji: string, step?: AnswerStep): Answer => ({ ja, en, romaji, ...(step && { step }) })

/** Answers to something they asked you, by what's in their line. The
 *  first that matches wins. */
const ANSWERS: [RegExp, Answer[], When?][] = [
  [/何名様|何名さま/, [yes('一人です。', 'Just me.', 'Hitori desu.'), yes('二人です。', 'Two of us.', 'Futari desu.')]],
  [/ご予約/, [yes('いいえ、予約はしていません。', 'No, I don’t have a reservation.', 'Iie, yoyaku wa shite imasen.'), yes('はい、予約しました。', 'Yes, I booked.', 'Hai, yoyaku shimashita.')]],
  [/内見/, [yes('はい、内見をお願いします。', 'Yes, I’m here for the viewing.', 'Hai, naiken o onegai shimasu.')]],
  [/お部屋をお探し|お部屋、ご覧になりますか/, [yes('はい、お願いします。', 'Yes, please.', 'Hai, onegai shimasu.'), yes('はい、一人暮らしの部屋を探しています。', 'Yes, I’m looking for a place for one.', 'Hai, hitorigurashi no heya o sagashite imasu.')]],
  [/お部屋を借りるのは、初めて/, [yes('はい、初めてです。', 'Yes, it’s my first time.', 'Hai, hajimete desu.'), yes('いいえ、二回目です。', 'No, it’s my second time.', 'Iie, nikaime desu.')]],
  [/ドリンクチケット.*お持ち/, [yes('はい、あります。', 'Yes, I have one.', 'Hai, arimasu.'), yes('いいえ、ないです。', 'No, I don’t.', 'Iie, nai desu.')]],
  [/食券と、オーダー用紙をお願い/, [yes('はい、どうぞ。', 'Here you go.', 'Hai, dōzo.')]],
  [/温めますか/, [yes('はい、お願いします。', 'Yes, please.', 'Hai, onegai shimasu.'), yes('いいえ、大丈夫です。', 'No, I’m fine.', 'Iie, daijōbu desu.')]],
  [/袋はご利用|袋いりますか|袋はおつけ/, [yes('いいえ、大丈夫です。', 'No, I’m fine.', 'Iie, daijōbu desu.'), yes('はい、お願いします。', 'Yes, please.', 'Hai, onegai shimasu.')]],
  [/ポイントカードはお持ち/, [yes('いいえ、ないです。', 'No, I don’t.', 'Iie, nai desu.'), yes('はい、あります。', 'Yes, I do.', 'Hai, arimasu.')]],
  [/お箸はおつけ/, [yes('はい、お願いします。', 'Yes, please.', 'Hai, onegai shimasu.'), yes('いいえ、大丈夫です。', 'No, I’m fine.', 'Iie, daijōbu desu.')]],
  [/焼き加減/, [yes('ミディアムでお願いします。', 'Medium, please.', 'Midiamu de onegai shimasu.', 'topic'), yes('よく焼きでお願いします。', 'Well done, please.', 'Yoku yaki de onegai shimasu.', 'topic')]],
  [/生でいい/, [yes('はい、生ビールで！', 'Yes, a draft beer!', 'Hai, nama bīru de!'), yes('ウーロン茶にします。', 'I’ll have oolong tea.', 'Ūroncha ni shimasu.')]],
  [/濃いめ/, [yes('はい、濃いめで！', 'Yes, strong!', 'Hai, koime de!'), yes('普通でお願いします。', 'Normal, please.', 'Futsū de onegai shimasu.')]],
  [/テキーラ、いかが/, [yes('はい、乾杯しましょう！', 'Yes, let’s toast!', 'Hai, kanpai shimashō!'), yes('テキーラはちょっと…。', 'Tequila’s not for me…', 'Tekīra wa chotto….')]],
  [/ギネス、いかが/, [yes('はい、ギネスをください。', 'Yes, a Guinness please.', 'Hai, ginesu o kudasai.'), yes('ほかに何がありますか？', 'What else is there?', 'Hoka ni nani ga arimasu ka?')]],
  [/私も一杯飲んでいい/, [yes('いいですよ。どうぞ。', 'Sure, go ahead.', 'Ii desu yo. Dōzo.'), yes('すみません、今日はちょっと…。', 'Sorry, not tonight…', 'Sumimasen, kyō wa chotto….')]],
  [/シャンパン開け/, [yes('いいですね！', 'Sounds good!', 'Ii desu ne!'), yes('シャンパンはいいです。', 'No champagne, thanks.', 'Shanpan wa ii desu.')]],
  [/VIPルーム行かない/, [yes('ここでいいです。', 'Here’s fine.', 'Koko de ii desu.'), yes('VIPルームはいくらですか？', 'How much is the VIP room?', 'Bui-ai-pī rūmu wa ikura desu ka?')]],
  [/誰に習ったの/, [yes('独学です！', 'I taught myself!', 'Dokugaku desu!'), yes('学校で習いました。', 'I learned at school.', 'Gakkō de naraimashita.')]],
  [/ご延長なさいますか/, [yes('いいえ、大丈夫です。', 'No, I’m fine.', 'Iie, daijōbu desu.'), yes('はい、延長します。', 'Yes, I’ll extend.', 'Hai, enchō shimasu.')]],
  [/抱っこしてみますか/, [yes('はい、いいですか？', 'Yes, can I?', 'Hai, ii desu ka?'), yes('見るだけで大丈夫です。', 'Just looking, thanks.', 'Miru dake de daijōbu desu.')]],
  [/ご案内いたしましょうか/, [yes('はい、お願いします。', 'Yes, please.', 'Hai, onegai shimasu.')]],
  [/一緒に勉強しませんか/, [yes('いいですね！', 'Sounds good!', 'Ii desu ne!'), yes('すみません、今日はちょっと…。', 'Sorry, not today…', 'Sumimasen, kyō wa chotto….')]],
  // Greetings: in a live chat only, where they answer whatever you say
  // (a scripted person would just go on to a recommendation).
  [/上手|じょうず|すごい|話せる|はなせる/, [yes('ありがとうございます！まだ勉強中です。', 'Thank you! I’m still learning.', 'Arigatō gozaimasu! Mada benkyō-chū desu.')], 'greet-live'],
  [/観光|かんこう/, [yes('はい、観光です！', 'Yes, I’m sightseeing!', 'Hai, kankō desu!')], 'greet'],
  [/困|こま|どうし|何か|なにか|何でしょう|探し|さがし|どうした|ご用/, [yes('ちょっと聞いてもいいですか？', 'Can I ask you something?', 'Chotto kiite mo ii desu ka?')], 'greet-live'],
]

/** Answers to their line, when it asks you something: `greeting` when
 *  it's how they opened, `live` when the AI answers. */
export function answersTo(line: ApproachLine, { greeting = false, live = false } = {}): Answer[] {
  const hit = ANSWERS.find(([re, , when]) => re.test(line.ja) && (!when || (greeting && (when === 'greet' || live))))
  return hit?.[1] ?? []
}

/** Guessed from what the line is about, for lines nobody wrote a question
 *  for (people written by the life generator, new places). */
function guess(step: AskStep, ja: string): Ask | null {
  if (step === 'directions') {
    if (/トイレ|お手洗い/.test(ja)) return TOILET
    if (/駅/.test(ja)) return STATION
    if (/出口/.test(ja)) return EXIT
    if (/お会計|レジ/.test(ja)) return PAY
    if (/受付/.test(ja)) return RECEPTION
    if (/階段|エレベーター|エスカレーター/.test(ja)) return UPSTAIRS
    if (/席/.test(ja)) return SIT
  }
  if (step === 'topic') {
    if (/^(元気|おかげさまで|はい、おかげさまで|まあまあ|まあ、ぼちぼち|いい感じ)/.test(ja)) return HOW_TODAY
    if (/寒/.test(ja)) return COLD
    if (/暑/.test(ja)) return HOT
  }
  return null
}

/** Where you meet them, for the default questions. */
type At = NonNullable<Approach['at']> | 'street'

const DEFAULTS: Record<At, Record<AskStep, Ask>> = {
  street: {
    recommend: A('このへんで、おすすめはありますか？', 'Anything around here you’d recommend?', 'Kono hen de, osusume wa arimasu ka?'),
    directions: STATION,
    topic: HOW_TODAY,
  },
  work: {
    recommend: A('おすすめは何ですか？', 'What do you recommend?', 'Osusume wa nan desu ka?'),
    directions: A('ちょっと聞いてもいいですか？', 'Can I ask you something?', 'Chotto kiite mo ii desu ka?'),
    topic: WHAT_PLACE,
  },
  guest: {
    recommend: A('ここのおすすめは何ですか？', 'What’s good here?', 'Koko no osusume wa nan desu ka?'),
    directions: STATION,
    topic: HOW_TODAY,
  },
  ride: {
    recommend: A('このへんで、おすすめはありますか？', 'Anything around here you’d recommend?', 'Kono hen de, osusume wa arimasu ka?'),
    directions: A('あと、どのくらいですか？', 'How much longer?', 'Ato, dono kurai desu ka?'),
    topic: A('このお仕事は長いんですか？', 'Have you been driving long?', 'Kono oshigoto wa nagai n desu ka?'),
  },
}

const HOW_LATELY = A('最近どうですか？', 'How have you been?', 'Saikin dō desu ka?')

/** What the player would say to get `answer` (their next line of that
 *  kind): its own question, the one written for it, a guess from what it's
 *  about, or a default for where you are. Small talk with someone you've
 *  met before is "how have you been"; with a stranger it isn't. */
export function askFor(step: AskStep, answer: ApproachLine | undefined, at: At = 'street', known = false): Ask {
  if (answer?.q) return { ja: answer.q.ja, en: answer.q.en, romaji: answer.q.romaji ?? '' }
  const written = answer && BY_LINE[answer.ja]
  if (written) return written
  const guessed = answer && guess(step, answer.ja)
  if (guessed) return guessed === HOW_TODAY && known ? HOW_LATELY : guessed
  if (step === 'topic' && known && at !== 'work' && at !== 'ride') return HOW_LATELY
  return DEFAULTS[at][step]
}

/** Whether a line has a question of its own (not a default), for the
 *  checks (worker/asks.test.ts). */
export const hasAsk = (step: AskStep, line: ApproachLine) => !!(line.q || BY_LINE[line.ja] || guess(step, line.ja))

/** Every line written here, for the checks. */
export const WRITTEN = BY_LINE
