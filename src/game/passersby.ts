// Everyone on the street is someone you can talk to. The people with whole
// days written for them (life.ts) have their own approach lines; the rest of
// the passers-by (Crowd.tsx) and the pairs at the talking spots (Talkers.tsx)
// get a seeded identity here (same person every visit) and stock lines that
// fit their age and manner, until the everyday tier of people is written.
// Each has a speech style (speech-style.ts) and the bank of lines that
// fits it: polite, keigo, casual, youth slang, Kansai-ben, gruff, the
// 〜っす of a young worker, an older lady's 〜わね. All scripted, so talking
// to them is free.
import type { Look } from './character'
import { ageOf, dayPart, KINDS, type CrowdKind, type DayPart } from './crowd-mix'
import { FAMILY, GIVEN_F, GIVEN_M, JOBS } from './everyday'
import type { Approach, ApproachLine, LifePerson } from './life'
import type { Spanish } from './npc-prompt'
import { fitsNow, fitting } from './lineFit'
import { styleOf, type SpeechStyle } from './speech-style'
import type { Voice } from './voices'
import { WALKIN_BANKS, WALKIN_GUEST, WALKIN_RECOMMEND, WALKIN_STAFF, type WalkinRole, type WalkinTopic } from './walkins/lines'

export type Bank = Approach['lines']
const L = (ja: string, en: string): ApproachLine => ({ ja, en })

// Downloaded cast files can predate the greeting rules. Only the opening
// turn needs this check. Later dialogue can react to what the player said.
export function firstGreeting(p: Pick<LifePerson, 'approach' | 'mood' | 'id'>, turn: number): ApproachLine {
  const a = p.approach
  // People inside walk-ins (room:...) aren't in a hurry; and no
  // 「こんにちは」 at midnight (lineFit.ts).
  const indoors = p.id.startsWith('room:')
  const lines = fitting(a?.lines.greet ?? [], indoors)
  const line = lines[turn % Math.max(1, lines.length)]
  if (line && !/日本語|日本人じゃない|英語[？?]/.test(line.ja) && fitsNow(line, indoors)) return line
  if (a?.openness === 'busy' && !indoors) return BUSY.greet[turn % BUSY.greet.length]
  const pick = (l: ApproachLine, bank: ApproachLine[]) => (fitsNow(l, indoors) ? l : fitting(bank, indoors)[0])
  if (a?.register === 'keigo') return pick(KEIGO.greet[0], KEIGO.greet)
  if (a?.openness === 'shy' || /quiet|nervous|hesitant/i.test(p.mood)) return L('あの…私ですか？', 'Um… did you mean me?')
  if (a?.register === 'casual') return pick(CASUAL.greet[turn % 2], CASUAL.greet)
  if (a?.openness === 'chatty' || /cheerful|friendly|excited/i.test(p.mood)) return pick(POLITE.greet[1], POLITE.greet)
  return POLITE.greet[2]
}

/** Polite: most adults talking to a stranger. */
export const POLITE: Bank = {
  greet: [
    L('はい、こんにちは。どうしましたか？', 'Yes, hello. What is it?'),
    L('あ、こんにちは。何かお困りですか？', 'Oh, hello. Do you need help with something?'),
    L('はい？ 何かご用ですか？', 'Hm? What can I do for you?'),
    L('はい？ あ、こんにちは。', 'Yes? Oh, hello.'),
  ],
  recommend: [
    L('ミッドタウンの公園は、散歩にいいですよ。', 'The park at Midtown is nice for a walk.'),
    L('六本木ヒルズの展望台、景色がきれいですよ。', 'The observation deck at Roppongi Hills has a beautiful view.'),
    L('この近くのラーメン屋さん、おいしいですよ。', 'There’s a good ramen shop near here.'),
    L('国立新美術館は、建物だけでも見る価値がありますよ。', 'The National Art Center is worth seeing just for the building.'),
  ],
  directions: [
    L('駅ならあっちです。交差点を渡ってすぐですよ。', 'The station is that way. Right after you cross the intersection.'),
    L('この道をまっすぐ行って、信号を右です。', 'Go straight along this road and turn right at the lights.'),
    L('すみません、私もこのへんはあまり詳しくなくて…', 'Sorry, I don’t really know this area well either…'),
    L('地図を見ると早いですよ。Mキーで開けます。', 'Looking at a map is quickest. (Press M for the map.)'),
  ],
  topic: [
    L('まあまあです。仕事がちょっと忙しいですね。', 'So-so. Work’s a bit busy.'),
    L('元気ですよ。今日はいい天気ですね。', 'I’m well. Nice weather today, isn’t it.'),
    L('最近、寒くなってきましたね。', 'It’s been getting cold lately, hasn’t it.'),
    L('おかげさまで。週末が楽しみです。', 'Fine, thanks. I’m looking forward to the weekend.'),
  ],
  bye: [
    L('いいえ。じゃあ、気をつけて。', 'Not at all. Take care, then.'),
    L('どういたしまして。楽しんでくださいね。', 'You’re welcome. Enjoy yourself.'),
    L('はい、またどこかで。', 'Sure, see you around.'),
  ],
}

/** Casual: younger people, friendly. */
export const CASUAL: Bank = {
  greet: [
    L('あ、こんにちは！どうしたの？', 'Oh, hi! What’s up?'),
    L('ん？ どうかした？', 'Hm? Something up?'),
    L('こんにちは〜。観光？', 'Hi~. Sightseeing?'),
  ],
  recommend: [
    L('ドンキ、おもしろいよ！なんでも売ってる。', 'Don Quijote is fun! They sell everything.'),
    L('夜の六本木、けっこう楽しいよ。', 'Roppongi at night is pretty fun.'),
    L('ヒルズのけやき坂、冬はイルミネーションがきれいだよ。', 'Keyakizaka at Roppongi Hills has pretty lights in winter.'),
    L('このへんのカフェなら、スタバが一番わかりやすいかな。', 'For a café around here, Starbucks is the easiest to find.'),
  ],
  directions: [
    L('駅？あっちだよ。すぐそこ。', 'The station? That way. Right over there.'),
    L('うーん、ごめん、わかんないや。', 'Hmm, sorry, no idea.'),
    L('まっすぐ行って、コンビニの角を曲がって。', 'Go straight and turn at the convenience store corner.'),
  ],
  topic: [
    L('元気だよ！今から友だちとごはん。', 'I’m good! Off to eat with friends now.'),
    L('バイトが忙しくて、ちょっと疲れた〜。', 'My part-time job’s been busy, I’m a bit tired.'),
    L('いい感じ！最近、カメラにはまってるんだ。', 'Pretty good! I’m into photography lately.'),
  ],
  bye: [
    L('うん、じゃあね！', 'Yeah, bye!'),
    L('どういたしまして〜。楽しんでね！', 'No problem~. Have fun!'),
    L('またね！', 'See you!'),
  ],
}

/** Busy: in a hurry, short answers. */
export const BUSY: Bank = {
  greet: [
    L('あ、すみません、ちょっと急いでて…', 'Oh, sorry, I’m in a bit of a hurry…'),
    L('はい、なんでしょう？手短にお願いします。', 'Yes, what is it? Please make it quick.'),
  ],
  recommend: [L('うーん、ヒルズかミッドタウンですかね。', 'Hmm, Roppongi Hills or Midtown, I suppose.')],
  directions: [L('駅はあっちです。じゃあ。', 'The station’s that way. Bye.')],
  topic: [L('いや、今日はバタバタで…すみません。', 'Ah, today’s been hectic… sorry.')],
  bye: [L('いえいえ。失礼します。', 'Not at all. Excuse me.')],
}

/** Keigo: hotel and shop staff, people who are formal with everyone. */
export const KEIGO: Bank = {
  greet: [
    L('はい、いかがなさいましたか？', 'Yes, how may I help you?'),
    L('こんにちは。何かお探しでいらっしゃいますか？', 'Good afternoon. Are you looking for something?'),
    L('失礼いたします。どうかなさいましたか？', 'Excuse me. Is something the matter?'),
  ],
  recommend: [
    L('ミッドタウンのお庭は、ゆっくりお散歩いただけますよ。', 'You can take a leisurely stroll in the gardens at Midtown.'),
    L('六本木ヒルズの展望台は、ぜひ一度ご覧になってください。', 'Please do see the observation deck at Roppongi Hills at least once.'),
    L('国立新美術館は、建物も大変すばらしいですよ。', 'The National Art Center has a truly wonderful building, too.'),
  ],
  directions: [
    L('駅でございましたら、あちらの交差点の角にございます。', 'If it is the station, it is on the corner of that intersection.'),
    L('この道をまっすぐお進みいただいて、信号を右でございます。', 'Please go straight along this road, and it is right at the lights.'),
    L('申し訳ございません、私もこの辺りは詳しくなくて…', 'I am terribly sorry, I am not familiar with this area either…'),
  ],
  topic: [
    L('おかげさまで、元気にしております。', 'I am well, thank you for asking.'),
    L('本日はよいお天気でございますね。', 'It is lovely weather today, is it not.'),
    L('ただいま仕事に戻るところでございます。', 'I am just on my way back to work.'),
  ],
  bye: [
    L('お気をつけていってらっしゃいませ。', 'Please take care on your way.'),
    L('どうぞお楽しみくださいませ。', 'Please do enjoy yourself.'),
    L('失礼いたします。', 'If you will excuse me.'),
  ],
}

/** Youth slang: students and the young, chatty with anyone their age. */
export const SLANG: Bank = {
  greet: [
    L('えっ、私？ どうしたの？', 'Huh, me? What’s up?'),
    L('どしたの？迷子系？', 'What’s up? Lost or something?'),
    L('こんちゃー。なんか用？', 'Heyo. Need something?'),
  ],
  recommend: [
    L('ヒルズの夜景、ガチでエモいよ。', 'The night view from the Hills is seriously aesthetic.'),
    L('ドンキ行こ、ドンキ。マジなんでもあるから。', 'Go to Donki. They literally have everything.'),
    L('このへんのタピオカ、まだ普通にうまいよ。', 'The bubble tea around here is still legit good.'),
  ],
  directions: [
    L('駅？そこの角曲がったらすぐ。ワンチャン迷わない。', 'The station? Right after that corner. You probably won’t get lost.'),
    L('うわ、ごめん、方向音痴だからわかんない。', 'Ugh, sorry, I’ve got zero sense of direction.'),
    L('マップ見たほうが早くない？', 'Wouldn’t the map be quicker?'),
  ],
  topic: [
    L('今からカラオケ。テンション上がるわ〜。', 'Off to karaoke now. So hyped.'),
    L('バイト終わりで、もう眠すぎる。', 'Just finished my part-time job, I’m way too sleepy.'),
    L('それな〜。六本木、人多すぎ。', 'Right?? Way too many people in Roppongi.'),
  ],
  bye: [
    L('じゃね〜！', 'Later!'),
    L('おけ、がんばって〜！', 'Okay, good luck!'),
    L('ばいばーい。', 'Byeee.'),
  ],
}

/** Kansai-ben: visitors from Osaka. */
export const KANSAI: Bank = {
  greet: [
    L('はいはい、どないしたん？', 'Yes, yes, what’s the matter?'),
    L('ん？ どないしたん？', 'Hm? What’s up?'),
    L('こんにちは〜。うちらも観光やねん。', 'Hi~. We’re sightseeing too.'),
  ],
  recommend: [
    L('ヒルズの展望台、ほんまにきれいやったで。', 'The deck at the Hills was really beautiful.'),
    L('たこ焼きやったら、大阪のほうがうまいけどな。', 'If it’s takoyaki, Osaka’s is better, mind you.'),
    L('ドンキ、おもろいで。なんでも売ってるわ。', 'Donki’s fun. They sell everything.'),
  ],
  directions: [
    L('ごめんやで、うちらも東京よう知らんねん。', 'Sorry, we don’t really know Tokyo either.'),
    L('駅やったら、あっちちゃうかな。', 'If it’s the station, I think it’s over there.'),
    L('まっすぐ行ったらええと思うわ。', 'I reckon you just go straight.'),
  ],
  topic: [
    L('東京は人多すぎてしんどいわ〜。', 'Tokyo’s so crowded, it’s exhausting.'),
    L('今日は買い物しに来てん。めっちゃ楽しいで。', 'We came to shop today. It’s great fun.'),
    L('ほんま寒なってきたなあ。', 'It’s really got cold, hasn’t it.'),
  ],
  bye: [
    L('ほな、またな〜！', 'Right then, see you!'),
    L('おおきに。気いつけてな。', 'Thanks. Take care now.'),
    L('ほな、楽しんでや！', 'Well, enjoy yourself!'),
  ],
}

/** Gruff: older men and some workers who talk down to strangers. */
export const ROUGH: Bank = {
  greet: [
    L('おう、なんだ？', 'Yeah, what?'),
    L('ん？なんか用か？', 'Hm? You want something?'),
    L('あ？ 何の用だ？', 'Huh? What do you want?'),
  ],
  recommend: [
    L('うまいもん食いたきゃ、裏の定食屋に行け。', 'If you want good food, go to the set-meal place round the back.'),
    L('ヒルズ？あんなとこ高いだけだぞ。', 'The Hills? That place is just expensive.'),
  ],
  directions: [
    L('駅ならあっちだ。すぐわかる。', 'Station’s that way. You can’t miss it.'),
    L('知らねえな。交番で聞きな。', 'Dunno. Ask at the police box.'),
  ],
  topic: [
    L('まあ、ぼちぼちだな。', 'Eh, getting by.'),
    L('仕事だよ、仕事。休みなんかねえよ。', 'Work, work. No days off for me.'),
  ],
  bye: [
    L('おう、じゃあな。', 'Yeah, see ya.'),
    L('気ぃつけて行けよ。', 'Watch yourself out there.'),
  ],
}

/** 〜っす: young workers, sporty types, polite-ish to a stranger. */
export const SUSU: Bank = {
  greet: [
    L('ちわっす！どうしたんすか？', 'Hey there! What’s up?'),
    L('あ、はい、なんすか？', 'Oh, yeah, what is it?'),
  ],
  recommend: [
    L('ラーメンなら、この先の店がマジうまいっす。', 'For ramen, the shop up ahead is seriously good.'),
    L('ジムっすか？ヒルズの近くにあるっすよ。', 'A gym? There’s one near the Hills.'),
  ],
  directions: [
    L('駅っすか？あっちっす。すぐっすよ。', 'The station? It’s that way. Real close.'),
    L('すんません、自分、このへん詳しくないっす。', 'Sorry, I don’t know this area well.'),
  ],
  topic: [
    L('現場終わりで、腹ペコっす。', 'Just finished at the site, I’m starving.'),
    L('いや〜、今日も暑かったっすね。', 'Man, it was hot again today, huh.'),
  ],
  bye: [
    L('うっす、お疲れっす！', 'Right, take it easy!'),
    L('じゃ、失礼しまっす！', 'Okay, I’m off!'),
  ],
}

/** An older lady: gentle, old-fashioned 〜わね, 〜のよ. */
export const ELDER: Bank = {
  greet: [
    L('あら、こんにちは。どうなさったの？', 'Oh, hello. What’s the matter, dear?'),
    L('あら、どうなさったの？', 'Oh, what’s the matter, dear?'),
  ],
  recommend: [
    L('ミッドタウンのお庭、季節ごとにきれいなのよ。', 'The gardens at Midtown are lovely every season.'),
    L('この先の和菓子屋さん、おいしいわよ。', 'The Japanese sweet shop up ahead is delicious.'),
  ],
  directions: [
    L('駅なら、あの角を曲がったところよ。', 'The station is just around that corner.'),
    L('あらごめんなさい、私もよくわからないのよ。', 'Oh, I’m sorry, I’m not quite sure myself.'),
  ],
  topic: [
    L('孫に会いに来たのよ。楽しみだわ。', 'I came to see my grandchild. I’m looking forward to it.'),
    L('すっかり寒くなったわねえ。', 'It’s turned quite cold, hasn’t it.'),
  ],
  bye: [
    L('お気をつけてね。', 'Take care, now.'),
    L('楽しんでいらしてね。', 'Do enjoy yourself.'),
  ],
}

/** The bartender at Ant 'n Bee: friendly shop keigo, all about the beer. */
export const BAR_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ！何になさいますか？', 'Welcome! What can I get you?'),
    L('こんばんは！今日はお一人ですか？', 'Good evening! Just you today?'),
    L('いらっしゃいませ。ゆっくりしていってくださいね。', 'Welcome. Take your time and relax.'),
  ],
  recommend: [
    L('今日はIPAがおすすめです。香りがすごくいいですよ。', 'I’d recommend the IPA today. It smells amazing.'),
    L('初めてなら、飲みやすいペールエールはいかがですか？', 'If it’s your first time, how about the easy-drinking pale ale?'),
    L('黒板のビールは全部日本のクラフトビールなんですよ。', 'All the beers on the blackboard are Japanese craft beers.'),
    L('迷ったら、ハーフサイズで何種類か飲み比べもできますよ。', 'If you can’t decide, you can try a few in half sizes.'),
  ],
  directions: [
    L('お手洗いは奥の右側です。', 'The restroom is at the back on the right.'),
    L('駅なら、階段を上がって左にまっすぐです。交差点まですぐですよ。', 'For the station, go up the stairs and straight on to the left. The crossing is close.'),
    L('テーブル席は奥にございます。お好きな席へどうぞ。', 'The tables are at the back. Sit wherever you like.'),
  ],
  topic: [
    L('おかげさまで、今日はけっこう忙しいです。', 'Thanks for asking, it’s pretty busy today.'),
    L('元気です！週末はもっと混むんですよ。', 'I’m good! It gets even busier on weekends.'),
    L('最近、新しいタップが入ったんです。楽しみにしててください。', 'We just got a new beer on tap. Look forward to it.'),
  ],
  bye: [
    L('ありがとうございました！またお越しください。', 'Thank you! Please come again.'),
    L('階段、急なので気をつけてくださいね。', 'The stairs are steep, so watch your step.'),
    L('ありがとうございます。いってらっしゃい！', 'Thank you. Have a good one!'),
  ],
}

/** Staff at the other places you can walk into, and on the trains. */
export const BARISTA: Bank = {
  greet: [
    L('こんにちは！ご注文はお決まりですか？', 'Hello! Have you decided what to order?'),
    L('いらっしゃいませ。店内でお召し上がりですか？', 'Welcome. Will you be having it here?'),
    L('こんにちは。今日はどうされますか？', 'Hi. What can I get you today?'),
  ],
  recommend: [
    L('今の季節限定のラテ、人気ですよ。', 'The seasonal latte is popular right now.'),
    L('甘いのがお好きなら、キャラメルマキアートがおすすめです。', 'If you like sweet drinks, I’d recommend the caramel macchiato.'),
    L('ドリップコーヒーなら、すぐお出しできますよ。', 'A drip coffee I can give you right away.'),
  ],
  directions: [
    L('お手洗いは店の奥にございます。', 'The restroom is at the back of the store.'),
    L('お受け取りは、あちらのランプの下でお待ちください。', 'Please wait for your drink under the lamp over there.'),
    L('ミッドタウンのお庭なら、テラスから出てすぐです。', 'Midtown’s garden is right outside, out past the terrace.'),
  ],
  topic: [
    L('おかげさまで、お昼はすごく混むんです。', 'Thanks for asking. It gets really busy at lunch.'),
    L('元気です！今日はテラス席も気持ちいいですよ。', 'I’m good! The terrace seats are nice today too.'),
  ],
  bye: [
    L('ありがとうございました。いってらっしゃいませ。', 'Thank you. Have a nice day.'),
    L('またお待ちしております！', 'We look forward to seeing you again!'),
  ],
}

export const ANJIN_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ。お好きな席へどうぞ。', 'Welcome. Please sit wherever you like.'),
    L('こんにちは。ご注文はこちらで承ります。', 'Hello. I can take your order here.'),
    L('いらっしゃいませ。お一人様ですか？', 'Welcome. Just one?'),
  ],
  recommend: [
    L('昼はブレンドコーヒー、夜はハイボールが人気です。', 'By day the blend coffee is popular, at night the highball.'),
    L('壁の雑誌は、どれでも自由にお読みいただけます。', 'You’re welcome to read any of the magazines on the walls.'),
    L('六十年代の雑誌、デザインがかわいいですよ。', 'The 1960s magazines have lovely designs.'),
  ],
  directions: [
    L('お手洗いは、階段を下りて一階の奥です。', 'The restroom is downstairs, at the back of the first floor.'),
    L('お会計はこちらのカウンターでお願いします。', 'Please pay here at the counter.'),
  ],
  topic: [
    L('夜になると、照明を少し落とすんです。', 'At night we dim the lights a little.'),
    L('ここ、作家さんやデザイナーさんもよくいらっしゃるんですよ。', 'Writers and designers come here a lot, you know.'),
  ],
  bye: [
    L('ありがとうございました。ごゆっくりどうぞ。', 'Thank you. Take your time.'),
    L('ありがとうございました。またお待ちしております。', 'Thank you. We look forward to seeing you again.'),
  ],
}

export const BOOKSELLER: Bank = {
  greet: [
    L('いらっしゃいませ。ごゆっくりご覧ください。', 'Welcome. Please take your time looking.'),
    L('いらっしゃいませ。何かお探しの本はございますか？', 'Welcome. Is there a book you’re looking for?'),
    L('こんにちは。どうぞ、手に取ってご覧くださいね。', 'Hello. Please, pick them up and have a look.'),
  ],
  recommend: [
    L('こちらの写真集、今月の新刊でおすすめです。', 'This photo book is a new release this month, I recommend it.'),
    L('お買い上げ前の本も、スターバックスでお読みいただけますよ。', 'You can even read books before buying them in the Starbucks.'),
    L('海外の雑誌でしたら、マガジンストリートの奥にございます。', 'Foreign magazines are further along the Magazine Street.'),
  ],
  directions: [
    L('建築の本は、こちらの棚の向こう側です。', 'Architecture books are on the other side of this shelf.'),
    L('二階のアンジンへは、入口横の階段からどうぞ。', 'For Anjin upstairs, take the stairs by the entrance.'),
    L('料理と旅の本は三号館になります。', 'Cooking and travel books are in Building 3.'),
  ],
  topic: [
    L('朝は七時から開いているので、散歩の途中に寄る方も多いんですよ。', 'We open at seven, so lots of people drop in on a morning walk.'),
    L('この建物、外の白い格子はTの字の形なんです。', 'The white lattice outside this building is made of T shapes.'),
  ],
  bye: [
    L('ありがとうございました。またお越しくださいませ。', 'Thank you very much. Please come again.'),
    L('カバーはおかけしますか？…かしこまりました。ありがとうございました。', 'Shall I put a cover on it? ...Certainly. Thank you very much.'),
  ],
}

export const CLERK: Bank = {
  greet: [
    L('いらっしゃいませー！何かお探しですか？', 'Welcome! Looking for something?'),
    L('いらっしゃいませ。免税もできますよ。', 'Welcome. We can do tax-free too.'),
    L('はい、いらっしゃいませ！', 'Yes, welcome!'),
  ],
  recommend: [
    L('お土産なら、入り口のお菓子コーナーが人気です。', 'For souvenirs, the sweets corner by the entrance is popular.'),
    L('日本のお菓子のまとめ買い、お得ですよ。', 'Buying Japanese snacks in bulk is a good deal.'),
    L('化粧品は奥の方にございます。', 'Cosmetics are toward the back.'),
  ],
  directions: [
    L('レジは奥の左側です。', 'The registers are at the back on the left.'),
    L('上の階へは、奥のエスカレーターをご利用ください。', 'For upstairs, please use the escalator at the back.'),
    L('すみません、それは二階の売り場になります。', 'Sorry, that’s on the second floor.'),
  ],
  topic: [
    L('夜はもっと混みますよ。二十四時間営業なので。', 'It gets busier at night. We’re open 24 hours.'),
    L('元気です！品出しでちょっとバタバタしてます。', 'I’m good! A bit hectic stocking shelves.'),
  ],
  bye: [
    L('ありがとうございました！またお越しくださいませ。', 'Thank you! Please come again.'),
    L('ごゆっくりどうぞー。', 'Take your time.'),
  ],
}

export const MUSEUM_STAFF: Bank = {
  greet: [
    L('こんにちは。ご案内いたしましょうか？', 'Hello. May I help you find something?'),
    L('いらっしゃいませ。チケットはこちらでございます。', 'Welcome. Tickets are here.'),
  ],
  recommend: [
    L('今の企画展、とても好評でございます。', 'The current special exhibition is very well received.'),
    L('三階のブラッスリーからの眺め、おすすめです。', 'I recommend the view from the brasserie on the third floor.'),
    L('このアトリウムは、写真を撮っていただいて大丈夫ですよ。', 'You’re welcome to take photos in this atrium.'),
  ],
  directions: [
    L('展示室へは、あちらのエスカレーターからどうぞ。', 'For the galleries, please take that escalator.'),
    L('コインロッカーは奥にございます。', 'The coin lockers are at the back.'),
    L('六本木駅へは、正面の出口から歩いて五分ほどです。', 'Roppongi Station is about five minutes’ walk from the main entrance.'),
  ],
  topic: [
    L('おかげさまで。週末は大変混み合います。', 'Fine, thank you. Weekends are very crowded.'),
    L('元気です。今日は光がきれいですね。', 'I’m well. The light is beautiful today.'),
  ],
  bye: [
    L('どうぞごゆっくりご覧ください。', 'Please take your time and enjoy.'),
    L('ありがとうございました。お気をつけて。', 'Thank you. Take care.'),
  ],
}

export const GUARD: Bank = {
  greet: [
    L('こんにちは。', 'Hello.'),
    L('はい、どうされましたか？', 'Yes, can I help you?'),
  ],
  recommend: [L('案内カウンターで聞いていただくと、詳しくわかりますよ。', 'The information counter can tell you more.')],
  directions: [
    L('出口はこちらの正面でございます。', 'The exit is right here at the front.'),
    L('お手洗いは、エスカレーターの横です。', 'The restrooms are beside the escalator.'),
  ],
  topic: [L('はい、おかげさまで。', 'Yes, fine, thank you.')],
  bye: [L('お気をつけて。', 'Take care.')],
}

export const STATION_STAFF: Bank = {
  greet: [
    L('はい、どうされましたか？', 'Yes, what can I do for you?'),
    L('こんにちは。お困りですか？', 'Hello. Is something wrong?'),
  ],
  recommend: [
    L('ICカードなら、改札をそのまま通れますよ。', 'With an IC card you can go straight through the gates.'),
    L('混雑する時間は、ホームの端の方が空いてますよ。', 'At rush hour, the ends of the platform are emptier.'),
  ],
  directions: [
    L('どちら方面ですか？ のりばは、上の案内をご覧ください。', 'Which direction are you going? Check the signs above for the platform.'),
    L('お出口は、階段を上がって右手でございます。', 'The exit is up the stairs on your right.'),
    L('乗り換えは、案内表示に沿ってお進みください。', 'For transfers, please follow the signs.'),
    L('次の電車は、まもなく参ります。', 'The next train will be here shortly.'),
  ],
  topic: [
    L('おかげさまで。今日は電車も時間通りです。', 'Fine, thank you. The trains are on time today.'),
    L('はい、朝は本当に混みますね。', 'Yes, mornings are really crowded.'),
  ],
  bye: [
    L('お気をつけていってらっしゃいませ。', 'Have a safe trip.'),
    L('黄色い線の内側でお待ちください。', 'Please wait behind the yellow line.'),
  ],
}

/** The crew at AFURI Roppongi Crossing (mid-2010s): young, quick, in
 *  black caps, calling out over the counter. Brisk shop keigo; they'll
 *  explain the ticket machine and the broths to a first-timer. */
export const AFURI_STAFF: Bank = {
  greet: [
    L('いらっしゃいませー！先に食券をお買い求めください。', 'Welcome! Please buy a ticket first.'),
    L('いらっしゃいませ！お好きな席へどうぞ。', 'Welcome! Sit wherever you like.'),
    L('いらっしゃいませー！何名様ですか？', 'Welcome! How many are you?'),
  ],
  recommend: [
    L('初めてでしたら、柚子塩らーめんがおすすめです。', 'If it’s your first time, I recommend the yuzu shio ramen.'),
    L('スープは淡麗とまろ味から選べます。まろ味は鶏油が入って、ちょっとこってりです。', 'You can pick light or maro broth. Maro has chicken oil, so it’s a bit richer.'),
    L('チャーシューは注文を受けてから炭火で炙ってます。', 'We sear the chashu over charcoal after you order.'),
    L('夏は柚子露つけ麺も人気ですよ。', 'In summer the yuzu tsuyu tsukemen is popular too.'),
  ],
  directions: [
    L('券売機は入ってすぐ右手です。', 'The ticket machine is just inside, on your right.'),
    L('お水はセルフサービスになってます。', 'Water is self-service.'),
    L('お手洗いは奥になります。', 'The restroom is at the back.'),
    L('駅なら、交差点を渡ってすぐですよ。', 'The station’s just across the crossing.'),
  ],
  topic: [
    L('夜中の二時ぐらいが一番混むんですよ。飲んだ後のお客さんで。', 'It’s busiest around two in the morning. People after drinks.'),
    L('最後に柚子の皮をのせるんです。香りがいいでしょう？', 'We put yuzu peel on at the end. Smells good, doesn’t it?'),
    L('海外のお客さんも多いですね。英語のメニューもありますよ。', 'We get lots of customers from abroad. There’s an English menu too.'),
  ],
  bye: [
    L('ありがとうございましたー！', 'Thank you very much!'),
    L('ありがとうございました！足元お気をつけください。', 'Thank you! Mind the steps.'),
    L('またお越しくださいませ！', 'Please come again!'),
  ],
}

/** Staff at ColoR., the club and café in The Terrace (mid-2010s): the
 *  host, waiter and bartenders, and reception taking the cover. Bright,
 *  quick club-staff keigo, half shouted over the music at night. */
export const COLOR_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ！今日は何名様ですか？', 'Welcome! How many of you tonight?'),
    L('こんばんは！ドリンクチケットお持ちですか？', 'Good evening! Got a drink ticket?'),
    L('いらっしゃいませー！今日、盛り上がってますよ！', 'Welcome! It’s really going tonight!'),
  ],
  recommend: [
    L('テキーラ、いかがですか？みんなで乾杯しましょう！', 'How about tequila? Let’s all do a toast!'),
    L('カップのドリンクは全部700円です。', 'All drinks in a cup are 700 yen.'),
    L('VIP席はボトルのご注文でご案内できますよ。', 'We can seat you in VIP with a bottle order.'),
    L('お昼はパスタがおすすめです。テラス席もどうぞ。', 'At lunch I’d recommend the pasta. The terrace is open too.'),
  ],
  directions: [
    L('トイレは奥の左側です。', 'The restroom is at the back on the left.'),
    L('ロッカーは入口の横です。100円玉が三枚いりますよ。', 'The lockers are by the entrance. You need three 100-yen coins.'),
    L('バーはフロアの左側、ずっと奥まで続いてます。', 'The bar runs all the way down the left of the floor.'),
  ],
  topic: [
    L('一時過ぎから一気に混みますよ。', 'It fills up fast after one.'),
    L('今日のDJ、かなりいいですよ！', 'Tonight’s DJ is really good!'),
    L('金曜と土曜は朝までパンパンなんです。', 'Fridays and Saturdays it’s packed till morning.'),
  ],
  bye: [
    L('ありがとうございました！また遊びに来てください！', 'Thank you! Come and party again!'),
    L('気をつけて帰ってくださいね！', 'Get home safe!'),
  ],
}

/** The crew at Hard Rock Cafe Roppongi: the host, servers and bartenders
 *  in black logo T-shirts. American-diner cheer in Japanese service keigo,
 *  and easy with English (half the tables are tourists and expats). */
export const ROCK_STAFF: Bank = {
  greet: [
    L('ハードロックカフェへようこそ！何名様ですか？', 'Welcome to Hard Rock Cafe! How many of you?'),
    L('いらっしゃいませ！お席にご案内しますね。', 'Welcome! I’ll show you to your table.'),
    L('こんにちは！お飲み物、先にお伺いしましょうか？', 'Hi! Shall I take your drinks order first?'),
  ],
  recommend: [
    L('初めてでしたら、レジェンダリーバーガーがおすすめです。', 'If it’s your first time, I’d go for the Legendary Burger.'),
    L('ナチョス、かなり大きいので、みんなでシェアするのがおすすめです。', 'The nachos are pretty big, so sharing them is best.'),
    L('ハリケーンを頼むと、グラスはお持ち帰りいただけますよ。', 'If you order a Hurricane, you can take the glass home.'),
    L('焼き加減はいかがなさいますか？ミディアムがおすすめです。', 'How would you like it cooked? I recommend medium.'),
  ],
  directions: [
    L('お手洗いは階段の横、奥の方です。', 'The restrooms are beside the stairs, toward the back.'),
    L('2階にもお席がございます。階段はこちらです。', 'There are tables upstairs too. The stairs are this way.'),
    L('駅は六本木の交差点の方へ、歩いて3分くらいです。', 'The station is about three minutes’ walk, toward the Roppongi crossing.'),
  ],
  topic: [
    L('このお店、1983年からあるんですよ。世界で4番目のハードロックカフェなんです。', 'This place has been here since 1983. It was the fourth Hard Rock Cafe in the world.'),
    L('壁のギター、全部本物なんです。', 'The guitars on the walls are all the real thing.'),
    L('ロックショップのTシャツ、東京限定のデザインもありますよ。', 'The Rock Shop has T-shirts with Tokyo-only designs too.'),
  ],
  bye: [
    L('ありがとうございました！ロックな夜を！', 'Thank you! Have a rocking night!'),
    L('ありがとうございます。また来てくださいね！', 'Thank you. Come back soon!'),
    L('ありがとうございました。お気をつけて！', 'Thank you. Take care!'),
  ],
}

/** The Rock Shop's clerk: T-shirts, pins, glasses. */
export const ROCK_SHOP: Bank = {
  greet: [
    L('いらっしゃいませ。ごゆっくりご覧ください。', 'Welcome. Take your time looking around.'),
    L('いらっしゃいませ！サイズ、お出ししますよ。', 'Welcome! I can get you any size.'),
  ],
  recommend: [
    L('こちらの東京のシティTシャツが一番人気です。', 'This Tokyo city T-shirt is the most popular.'),
    L('ピンバッジは集めてる方が多いんですよ。こちらは東京限定です。', 'Lots of people collect the pins. This one is Tokyo only.'),
    L('ショットグラスはお土産にちょうどいいですよ。', 'The shot glasses make good souvenirs.'),
  ],
  directions: [
    L('お会計はこちらのカウンターでどうぞ。', 'You can pay here at the counter.'),
    L('試着もできますので、おっしゃってください。', 'You can try things on, just let me know.'),
  ],
  topic: [
    L('海外のお客様は、だいたい自分の国のと比べに来られるんです。', 'Customers from abroad often come to compare with the ones from home.'),
    L('このギターの形のケース、ピンが何百個も入ってるんです。', 'This guitar-shaped case has hundreds of pins in it.'),
  ],
  bye: [
    L('ありがとうございました。また見に来てくださいね。', 'Thank you. Come and look again.'),
    L('ありがとうございます。大事に着てください！', 'Thank you. Wear it well!'),
  ],
}

/** Staff at FERIA TOKYO, on any of its five floors: polished, quick,
 *  used to customers from everywhere. */
export const FERIA_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ。フェリアへようこそ。', 'Good evening. Welcome to Feria.'),
    L('こんばんは！何になさいますか？', 'Good evening! What can I get you?'),
    L('いらっしゃいませ。今日は何名様ですか？', 'Welcome. How many of you tonight?'),
  ],
  recommend: [
    L('モヒートが人気ですよ。ミントたっぷりです。', 'The mojito’s popular. Lots of mint.'),
    L('上のテラス、夜景がきれいですよ。ぜひ行ってみてください。', 'The terrace upstairs has a lovely night view. Do go up.'),
    L('踊りたいなら二階です。ヒップホップとR&Bですよ。', 'If you want to dance, it’s the second floor. Hip-hop and R&B.'),
    L('ゆっくり飲むなら、三階のクリスタルラウンジがおすすめです。', 'For a quiet drink, I’d recommend the Crystal Lounge on three.'),
  ],
  directions: [
    L('階段は奥です。地下と上の階、全部つながってますよ。', 'The stairs are at the back. They go down to the basement and up to every floor.'),
    L('トイレは各階の階段の横です。', 'The restrooms are by the stairs on every floor.'),
    L('ミッドタウンの方へ出て、交差点を右です。六本木駅はすぐですよ。', 'Head out toward Midtown and turn right at the crossing. Roppongi Station is just there.'),
  ],
  topic: [
    L('週末は一時過ぎから、どのフロアもいっぱいになります。', 'At weekends every floor’s full after one.'),
    L('この建物、前の緑の壁、全部本物の植物なんですよ。', 'That green wall on the front of the building is all real plants.'),
    L('外国のお客様、多いですよ。いろんな国の方がいらっしゃいます。', 'We get lots of guests from abroad, from all sorts of countries.'),
  ],
  bye: [
    L('ありがとうございました。またお待ちしております。', 'Thank you very much. We hope to see you again.'),
    L('ありがとうございます！楽しんでくださいね！', 'Thank you! Enjoy your night!'),
  ],
}

/** The bar staff at Shamrock by Abbot's Choice, the pub next to Feria:
 *  friendly, a bit of English, proud of the whisky shelf. */
export const SHAMROCK_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ！カウンターでご注文どうぞ。', 'Welcome! Order at the bar, please.'),
    L('こんばんは！何飲みます？', 'Evening! What are you drinking?'),
    L('いらっしゃいませ。ハッピーアワー、七時までですよ。', 'Welcome. Happy hour is till seven.'),
  ],
  recommend: [
    L('ギネス、いかがですか？きれいに注ぎますよ。', 'How about a Guinness? I’ll pour it properly.'),
    L('ウイスキーは四百種類以上あります。アイラがお好きなら、アードベッグですね。', 'We’ve got over four hundred whiskies. If you like Islay, it’s Ardbeg.'),
    L('フィッシュ&チップス、うちの名物です。', 'The fish and chips are our specialty.'),
    L('お昼は淡路島カレーもやってますよ。', 'At lunch we do Awaji Island curry too.'),
  ],
  directions: [
    L('トイレは奥です。', 'The restroom is at the back.'),
    L('お隣がフェリアですよ。', 'Feria is right next door.'),
    L('六本木駅は七番出口がいちばん近いです。', 'Exit 7 of Roppongi Station is the closest.'),
  ],
  topic: [
    L('今日はサッカーの試合、流しますよ。', 'We’re showing the football tonight.'),
    L('朝の六時までやってますから、ゆっくりどうぞ。', 'We’re open till six in the morning, so take your time.'),
    L('この店の内装、アイルランドのパブみたいでしょう？', 'The place looks like a pub in Ireland, doesn’t it?'),
  ],
  bye: [
    L('ありがとうございました！またどうぞ！', 'Thanks! Come again!'),
    L('チアーズ！気をつけて。', 'Cheers! Take care.'),
  ],
}

/** The staff at R2 Supperclub: smooth, New York supper-club manners. */
export const R2_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ。R2へようこそ。', 'Good evening. Welcome to R2.'),
    L('こんばんは。お食事ですか、お飲み物だけですか？', 'Good evening. Are you dining, or just drinks?'),
    L('いらっしゃいませ。バーのお席、空いてますよ。', 'Welcome. There are seats free at the bar.'),
  ],
  recommend: [
    L('ガーリックシュリンプのシズリング、ぜひどうぞ。', 'Do try the sizzling garlic prawns.'),
    L('カクテルなら、マティーニかダイキリがおすすめです。', 'For a cocktail, I’d recommend a martini or a daiquiri.'),
    L('九時を過ぎるとジャズが始まりますよ。', 'The jazz starts after nine.'),
  ],
  directions: [
    L('お手洗いは奥の右手です。', 'The restroom is at the back on the right.'),
    L('お向かいがフェリアです。', 'Feria is just across the street.'),
    L('六本木駅はこの通りをまっすぐです。', 'Roppongi Station is straight down this street.'),
  ],
  topic: [
    L('ニューヨークの古いサパークラブがイメージなんです。', 'The idea is an old New York supper club.'),
    L('このバー、真ん中にあるので、どこからでも座れるんですよ。', 'The bar’s in the middle, so you can sit at it from any side.'),
    L('夜遅くなると、だんだんにぎやかになりますよ。', 'It gets livelier as the night goes on.'),
  ],
  bye: [
    L('ありがとうございました。またお越しくださいませ。', 'Thank you. Please come again.'),
    L('ありがとうございます。素敵な夜を。', 'Thank you. Have a lovely night.'),
  ],
}

/** The doorman and security at ColoR.: short, firm, polite. */
export const BOUNCER: Bank = {
  greet: [
    L('こんばんは。身分証、お願いします。', 'Good evening. ID, please.'),
    L('すみません、写真付きのIDを見せてください。', 'Excuse me, please show me photo ID.'),
    L('いらっしゃいませ。年齢確認させていただきます。', 'Welcome. I need to check your age.'),
  ],
  recommend: [
    L('サンダルだと入れないので、気をつけてください。', 'You can’t get in wearing sandals, so careful.'),
    L('再入場はできませんので、ご注意ください。', 'There’s no re-entry, so keep that in mind.'),
  ],
  directions: [
    L('受付はまっすぐ奥です。料金はそちらで。', 'Reception is straight ahead. Pay the cover there.'),
    L('レディース席は女性専用です。男性はご遠慮ください。', 'The ladies’ seats are women only. Men, please keep out.'),
  ],
  topic: [
    L('今日は混んでるので、中で押さないでくださいね。', 'It’s busy tonight, so no pushing inside.'),
    L('飲みすぎの方はお断りしてます。', 'We turn away anyone who’s had too much.'),
  ],
  bye: [
    L('ありがとうございました。お気をつけて。', 'Thank you. Take care.'),
    L('はい、どうぞ。楽しんでください。', 'All right, go ahead. Enjoy.'),
  ],
}

/** The DJ: casual, hyped, between tracks. */
export const DJ: Bank = {
  greet: [
    L('おー、来てくれてありがとう！楽しんでる？', 'Hey, thanks for coming! Having fun?'),
    L('イェー！みんな、盛り上がってる？', 'Yeah! Everybody having a good time?'),
  ],
  recommend: [
    L('次の曲、ヤバいよ。前の方で踊って！', 'The next track is insane. Dance up front!'),
    L('リクエスト？EDMならだいたいあるよ。', 'A request? I’ve got most EDM.'),
  ],
  directions: [L('バーは左だよ。テキーラ飲んできな！', 'Bar’s on the left. Go get a tequila!')],
  topic: [
    L('三時くらいが一番アツいんだよね。', 'Around three is when it gets hottest.'),
    L('今夜はハウス多めでいくよ。', 'Tonight I’m going heavy on house.'),
  ],
  bye: [L('またね！最後まで踊ってって！', 'See you! Dance till the end!')],
}

/** The teacher at the language school: slow, clear です/ます Japanese, the
 *  way teachers talk to learners, and happy to help you study. */
export const BURRITO_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ！ブリトーですか、タコスですか？', 'Welcome! Burrito or tacos?'),
    L('こんにちは！ご注文はこちらからどうぞ。', 'Hi! Start your order here.'),
    L('いらっしゃいませ。英語のメニューもありますよ。', 'Welcome. We have an English menu too.'),
  ],
  recommend: [
    L('初めてなら、カルニタスのブリトーがおすすめです。', 'If it’s your first time, I’d recommend the carnitas burrito.'),
    L('ワカモレを追加すると、もっとおいしいですよ。', 'Add guacamole and it’s even better.'),
    L('辛いのがお好きなら、赤いサルサをどうぞ。', 'If you like it spicy, go for the red salsa.'),
  ],
  directions: [
    L('お会計は、カウンターの奥でお願いします。', 'Please pay at the far end of the counter.'),
    L('テラス席もご利用いただけますよ。', 'You’re welcome to use the terrace seats too.'),
    L('六本木ヒルズなら、すぐそこですよ。', 'Roppongi Hills is right nearby.'),
  ],
  topic: [
    L('お昼はいつも行列なんですよ。', 'There’s always a line at lunch.'),
    L('元気です！雨の日はポイント二倍なんですよ。', 'I’m good! Stamps are doubled on rainy days.'),
  ],
  bye: [
    L('ありがとうございました！ごゆっくりどうぞ。', 'Thank you! Enjoy your meal.'),
    L('ありがとうございます。また来てくださいね！', 'Thanks. Come again!'),
  ],
}

/** Claire at Frijoles (Henry remembers her): grew up in the US, a
 *  Sophia University student on the register, really friendly; when she
 *  meets you she tells you you seem really cool (かっこいい). */
export const CLAIRE: Bank = {
  greet: [
    L('いらっしゃいませ！わあ、なんかすごくかっこいいですね！', 'Welcome! Wow, you seem really cool!'),
    L('こんにちは！クレアです。…え、かっこいい！初めてですか？', 'Hi! I’m Claire. …Oh, you look so cool! First time here?'),
  ],
  recommend: BURRITO_STAFF.recommend,
  directions: BURRITO_STAFF.directions,
  topic: [
    L('私、上智の学生なんです。授業のあとにここでバイトしてます。', 'I’m a student at Sophia. I work here after class.'),
    L('アメリカで育ったので、英語でも大丈夫ですよ。', 'I grew up in the States, so English is fine too.'),
  ],
  bye: [
    L('ありがとうございました！また来てね！', 'Thank you! Come back soon!'),
    L('ありがとう！じゃあ、またね！', 'Thanks! See you!'),
  ],
}

export const TEACHER: Bank = {
  greet: [
    L('こんにちは。見学ですか？どうぞ、入ってください。', 'Hello. Are you here to look around? Please, come in.'),
    L('あ、こんにちは。日本語の勉強ですか？', 'Oh, hello. Are you studying Japanese?'),
    L('こんにちは。授業、受けてみますか？空いている席にどうぞ。', 'Hello. Want to try the class? Take the empty seat.'),
  ],
  recommend: [
    L('毎日少しずつ声に出して読むのが一番ですよ。', 'Reading aloud a little every day is the best way.'),
    L('わからないときは「もう一度お願いします」と言ってみてください。', 'When you don’t understand, try saying もう一度お願いします (once more, please).'),
    L('町の看板を読むのも、いい練習になりますよ。', 'Reading the signs around town is good practice too.'),
  ],
  directions: [
    L('受付は一階です。入学の相談もできますよ。', 'Reception is on the ground floor. You can ask about enrolling there too.'),
    L('六本木一丁目駅は、ここから歩いて五分ぐらいです。', 'Roppongi-itchome Station is about five minutes’ walk from here.'),
    L('お手洗いは廊下の奥です。', 'The restroom is at the end of the hall.'),
  ],
  topic: [
    L('元気です。このクラスはみんなよく頑張っていますよ。', 'I’m well. Everyone in this class works really hard.'),
    L('来月、日本語能力試験があるんです。みんな緊張していますね。', 'The JLPT is next month. Everyone’s nervous.'),
  ],
  bye: [
    L('じゃあ、また来てくださいね。', 'Well then, please come again.'),
    L('勉強、頑張ってください！', 'Good luck with your studies!'),
  ],
}

/** The bar staff at BrewDog Roppongi: friendly, quick, mad about the beer
 *  (a Scottish brewery's bar, so English comes easily too). */
export const BREWDOG_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ！ブリュードッグへようこそ。', 'Welcome! Welcome to BrewDog.'),
    L('こんばんは！何か飲まれますか？', 'Good evening! Can I get you a drink?'),
    L('いらっしゃいませ。ご注文はこちらでどうぞ。', 'Welcome. You can order here.'),
  ],
  recommend: [
    L('初めてなら、やっぱりパンクIPAですね。うちの看板ビールです。', 'If it’s your first time, it has to be Punk IPA. It’s our flagship.'),
    L('軽めがよければ、デッド・ポニー・クラブがおすすめです。', 'If you want something light, I’d go for Dead Pony Club.'),
    L('黒ビールがお好きなら、ココア・サイコはいかがですか？10%なので、3分の1パイントからどうぞ。', 'If you like dark beer, how about Cocoa Psycho? It’s 10%, so start with a third.'),
    L('迷ったら、少しだけ味見もできますよ。', 'If you can’t decide, you can have a little taste.'),
  ],
  directions: [
    L('お手洗いは一番奥です。', 'The restroom is right at the back.'),
    L('駅なら、六本木の交差点の方へ歩いて3分くらいです。', 'The station is about three minutes’ walk, toward the Roppongi crossing.'),
    L('奥のテーブル席も空いてますので、お好きな席へどうぞ。', 'The tables at the back are free too, so sit wherever you like.'),
  ],
  topic: [
    L('このソファ、イギリスから運んできたんですよ。', 'This sofa came all the way from Britain.'),
    L('今日はゲストビールにミッケラーが入ってます。', 'We’ve got Mikkeller on as a guest beer today.'),
    L('おかげさまで、週末は外国の方もたくさん来られます。', 'Thankfully we get lots of people from abroad at the weekend.'),
  ],
  bye: [
    L('ありがとうございました！またお待ちしてます。', 'Thank you! Hope to see you again.'),
    L('ありがとうございます。気をつけて帰ってくださいね。', 'Thank you. Get home safe.'),
    L('チアーズ！また来てください。', 'Cheers! Come again.'),
  ],
}

/** The staff at Frey's Famous Pizzeria: the pizzaiolo at the oven and
 *  whoever is on the counter, relaxed and friendly with the people sitting
 *  right in front of them. */
export const FREYS_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ！カウンターへどうぞ。', 'Welcome! Have a seat at the counter.'),
    L('いらっしゃいませ。何名様ですか？', 'Welcome. How many of you are there?'),
    L('こんにちは！ランチ、まだやってますよ。', 'Hello! We’re still doing lunch.'),
  ],
  recommend: [
    L('初めてなら、マルゲリータがおすすめです。うちの基本なので。', 'If it’s your first time, I’d go for the Margherita. It’s our basic.'),
    L('サニーサイドアップもどうですか？卵がのってて、人気なんです。', 'How about the Sunny Side Up? It’s got an egg on it, and it’s popular.'),
    L('ランチはサラダとエスプレッソが付いてます。', 'Lunch comes with a salad and an espresso.'),
    L('ビールはブルックリンラガーの生がありますよ。ピザに合います。', 'We’ve got Brooklyn Lager on draft. It goes well with pizza.'),
  ],
  directions: [
    L('お手洗いは奥の左です。', 'The restroom is at the back on the left.'),
    L('六本木駅なら、この坂を下りて大通りを右です。5分くらいですね。', 'For Roppongi Station, go down this slope and right on the main road. About five minutes.'),
    L('ミッドタウンは、そこの階段を上がってすぐですよ。', 'Midtown’s just up those steps.'),
  ],
  topic: [
    L('この窯、薪で焼いてるんです。90秒くらいで焼けますよ。', 'This oven burns wood. It bakes a pizza in about ninety seconds.'),
    L('生地は毎朝ここで仕込んでます。', 'We make the dough here every morning.'),
    L('ナポリのピザを、ニューヨーク経由で、っていうイメージなんです。', 'The idea is Naples pizza, by way of New York.'),
  ],
  bye: [
    L('ありがとうございました！またどうぞ。', 'Thank you! Come again.'),
    L('ありがとうございます。お気をつけて。', 'Thank you. Take care.'),
    L('ありがとうございました！また食べに来てくださいね。', 'Thank you! Come and eat with us again.'),
  ],
}

/** The staff at Pet Super WAN Roppongi: warm, a bit gushy about the
 *  animals (この子 for each one), keen to let you hold one. */
export const PET_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ！どうぞゆっくり見ていってください。', 'Welcome! Take your time and have a look.'),
    L('こんにちは！気になる子がいたら、声をかけてくださいね。', 'Hello! If one catches your eye, just let me know.'),
    L('いらっしゃいませ。抱っこもできますので、お気軽にどうぞ。', 'Welcome. You can hold them too, so don’t be shy.'),
  ],
  recommend: [
    L('この子、すごく人懐っこいんですよ。抱っこしてみますか？', 'This one’s really friendly. Would you like to hold her?'),
    L('初めて飼うなら、トイプードルは毛が抜けにくいのでおすすめです。', 'For a first dog, I’d recommend a toy poodle, they hardly shed.'),
    L('マンションなら、小さめのチワワやポメラニアンが人気ですね。', 'For an apartment, the smaller chihuahuas and Pomeranians are popular.'),
    L('この子はさっきまで寝てたんですけど、今ちょうど起きたところです。', 'This one was asleep a minute ago, but she’s just woken up.'),
  ],
  directions: [
    L('ねこちゃんは奥のケースと、2階のねこマルシェにもいますよ。', 'The kittens are in the cases at the back, and upstairs in the cat room too.'),
    L('2階が動物病院になっていて、ワクチンもそこで打てます。', 'Upstairs is the animal clinic, where they get their vaccinations.'),
    L('ミッドタウンなら、この道をまっすぐ行って、すぐ右手です。', 'Midtown’s straight up this street, just on the right.'),
  ],
  topic: [
    L('この子たち、まだ生後2か月くらいなんです。', 'These ones are only about two months old.'),
    L('夜になると、みんなぐっすり寝ちゃうんですよ。', 'In the evening they all fall fast asleep.'),
    L('外国のお客様も、よくガラス越しに見ていかれます。', 'Lots of visitors from abroad stop to look through the glass too.'),
  ],
  bye: [
    L('ありがとうございました！また会いに来てくださいね。', 'Thank you! Come and see them again.'),
    L('ありがとうございます。この子たちも待ってます！', 'Thank you. They’ll be waiting for you!'),
    L('またお待ちしております。', 'We hope to see you again.'),
  ],
}

/** The language school's office, at the reception window. */
export const SCHOOL_OFFICE: Bank = {
  greet: [
    L('こんにちは。どのようなご用件でしょうか？', 'Hello. How can I help you?'),
    L('いらっしゃいませ。入学のご相談ですか？', 'Welcome. Are you here about enrolling?'),
  ],
  recommend: [
    L('まずは体験レッスンを受けてみてはいかがですか？', 'Why not start with a trial lesson?'),
    L('入学は一月、四月、七月、十月です。', 'New students start in January, April, July and October.'),
  ],
  directions: [
    L('初級のクラスは二階の201教室です。階段を上がってください。', 'The beginner class is in room 201 on the second floor. Please go up the stairs.'),
    L('初中級は三階の301、中級は四階の401、上級は五階の501でございます。', 'Lower intermediate is 301 on the third floor, intermediate 401 on the fourth, and advanced 501 on the fifth.'),
    L('どのクラスかわからなければ、まず初級の201教室がいいと思いますよ。', 'If you’re not sure which class, I’d start with the beginner class in room 201.'),
    L('階段はあちらです。教室は二階から五階まででございます。', 'The stairs are over there. The classrooms are on the second to fifth floors.'),
    L('午前クラスは九時から、午後クラスは一時二十分からです。', 'Morning classes start at nine, afternoon classes at one twenty.'),
  ],
  topic: [
    L('おかげさまで、今期も学生さんがたくさん来ています。', 'Thank you, we have lots of students again this term.'),
    L('今年で四十年になるんですよ。', 'The school turns forty this year.'),
  ],
  bye: [
    L('ありがとうございました。またお越しください。', 'Thank you. Please come again.'),
    L('お気をつけて。', 'Take care.'),
  ],
}

/** Students at the language school: learners themselves, in simple
 *  textbook です/ます Japanese. */
export const STUDENT: Bank = {
  greet: [
    L('あ、こんにちは！新しい学生さんですか？', 'Oh, hello! Are you a new student?'),
    L('こんにちは。私も日本語を勉強しています。', 'Hello. I’m studying Japanese too.'),
    L('はじめまして。どうぞよろしくお願いします。', 'Nice to meet you.'),
  ],
  recommend: [
    L('この学校の先生は、とても優しいですよ。', 'The teachers at this school are very kind.'),
    L('放課後、ミッドタウンで一緒に勉強しませんか？', 'Want to study together at Midtown after class?'),
    L('漢字はアプリで毎日練習しています。', 'I practise kanji every day with an app.'),
  ],
  directions: [
    L('受付は一階ですよ。', 'Reception is on the ground floor.'),
    L('駅は六本木一丁目のほうが近いです。', 'Roppongi-itchome is the nearer station.'),
  ],
  topic: [
    L('日本に来て、まだ半年です。毎日たいへんですけど、楽しいです。', 'I’ve only been in Japan six months. It’s tough every day, but fun.'),
    L('来月、日本語能力試験を受けます。N2です！', 'I’m taking the JLPT next month. N2!'),
    L('将来は日本の大学に入りたいです。', 'I want to get into a Japanese university one day.'),
  ],
  bye: [
    L('じゃあ、また教室で！', 'See you in class, then!'),
    L('一緒に頑張りましょう！', 'Let’s both keep at it!'),
  ],
}

/** The black-suited floor staff (黒服) at Kamasutra: smooth shop keigo,
 *  the price system, and a bill that's always more than you thought. */
export const CLUB_STAFF: Bank = {
  greet: [
    L('いらっしゃいませ！お一人様ですか？こちらへどうぞ。', 'Welcome! Just one? This way, please.'),
    L('いらっしゃいませ。当店のシステムはご存知ですか？', 'Welcome. Do you know how our system works?'),
    L('いらっしゃいませ。今夜は可愛い子がそろってますよ。', 'Welcome. We’ve got all the pretty girls in tonight.'),
  ],
  recommend: [
    L('セット料金は六十分五千円、飲み放題でございます。', 'The set charge is five thousand yen for sixty minutes, all you can drink.'),
    L('女の子にドリンクをご馳走されますと、喜びますよ。', 'The girls will be delighted if you buy them a drink.'),
    L('VIPルームもございます。三十分一万円になります。', 'We also have VIP rooms. Ten thousand yen for thirty minutes.'),
    L('次のショーは十一時からでございます。', 'The next show starts at eleven.'),
  ],
  directions: [
    L('お手洗いは奥の左手でございます。', 'The restroom is at the back on the left.'),
    L('お帰りはエレベーターで一階までどうぞ。', 'On your way out, take the elevator down to the ground floor.'),
    L('お席はこちらのボックス席へどうぞ。', 'Please take a seat in this booth.'),
  ],
  topic: [
    L('お会計はこちらになります。サービス料と税、それとチャージが入っております。', 'Here is your bill. It includes the service charge, tax and the table charge.'),
    L('ご延長なさいますか？三十分三千円でございます。', 'Would you like to extend? Three thousand yen for thirty minutes.'),
    L('女の子のドリンクは、一杯千五百円になります。', 'The girls’ drinks are one thousand five hundred yen each.'),
  ],
  bye: [
    L('ありがとうございました！またお待ちしております。', 'Thank you! We look forward to seeing you again.'),
    L('お気をつけてお帰りください。', 'Get home safely.'),
  ],
}

/** The hostesses at Kamasutra: friendly, flirty, half Japanese half
 *  English, and always angling for a lady drink. */
export const HOSTESS: Bank = {
  greet: [
    L('ハーイ！こんばんは〜。隣、座ってもいい？', 'Hi! Good evening. Mind if I sit next to you?'),
    L('はじめまして〜！どこから来たの？', 'Nice to meet you! Where are you from?'),
    L('わあ、かっこいいね〜。今日は一人？', 'Wow, you’re cute. Here alone tonight?'),
  ],
  recommend: [
    L('ねえ、私も一杯飲んでいい？', 'Hey, can I have a drink too?'),
    L('シャンパン開けちゃう？今夜は特別な夜にしよ！', 'Shall we open some champagne? Let’s make tonight special!'),
    L('VIPルーム行かない？二人でゆっくり話そうよ。', 'Want to go to a VIP room? We can talk, just the two of us.'),
    L('ショー見た？あの子、すごいでしょ。', 'Did you see the show? She’s amazing, right?'),
  ],
  directions: [
    L('トイレは奥だよ。すぐ戻ってきてね。', 'The restroom’s at the back. Come right back, okay?'),
    L('駅？まだ帰っちゃダメだよ〜。', 'The station? You can’t go home yet!'),
  ],
  topic: [
    L('日本語上手だね！誰に習ったの？彼女？', 'Your Japanese is good! Who taught you? Your girlfriend?'),
    L('私、日本に来て三年。六本木はもう庭みたいなもん。', 'I’ve been in Japan three years. Roppongi’s like my backyard.'),
    L('ここだけの話、あなたが今夜一番タイプ。', 'Just between us, you’re my type tonight.'),
  ],
  bye: [
    L('えー、もう帰っちゃうの？また来てね、絶対だよ！', 'Aw, leaving already? Come back, promise!'),
    L('ライン交換しよ？また会いたいな。', 'Let’s swap LINE? I want to see you again.'),
  ],
}

/** Customers keep their own manner, but talk about the place they're in. */
const GUEST_RECOMMEND: Record<'bar' | 'pub' | 'pets' | 'cafe' | 'shop' | 'books' | 'anjin' | 'museum' | 'train' | 'club' | 'clubnight' | 'lounge' | 'ramen' | 'pizza' | WalkinTopic | 'feria' | 'shamrock' | 'supper' | 'rock' | 'burrito', { polite: ApproachLine[]; casual: ApproachLine[] }> = {
  burrito: {
    polite: [
      L('私はいつもチキンのブリトーボウルなんです。', 'I always get the chicken burrito bowl.'),
      L('ワカモレは追加料金ですけど、おすすめですよ。', 'Guacamole costs extra, but I recommend it.'),
    ],
    casual: [
      L('ここのブリトー、でかいよ。お腹すいてる時にいい。', 'The burritos here are huge. Good when you’re hungry.'),
      L('ポイントカード作った方がいいよ。十個でワカモレ無料。', 'Get the stamp card. Ten stamps and guac is free.'),
    ],
  },
  rock: {
    polite: [
      L('ここのバーガー、本場アメリカの大きさですよ。', 'The burgers here are proper American size.'),
      L('壁のギター、有名なミュージシャンのなんですって。', 'They say the guitars on the walls belonged to famous musicians.'),
      L('帰りにロックショップでTシャツ買うつもりなんです。', 'I’m going to buy a T-shirt at the Rock Shop on the way out.'),
    ],
    casual: [
      L('ナチョス、二人でも食べきれないよ。', 'You can’t finish the nachos even between two.'),
      L('ハリケーン頼むとグラスもらえるんだよ。', 'Order a Hurricane and you get to keep the glass.'),
      L('昔はここ、屋根にキングコングがいたんだって。', 'Apparently there used to be a King Kong on the roof here.'),
    ],
  },
  feria: {
    polite: [
      L('テラス、行きました？夜景がすごくきれいですよ。', 'Have you been up to the terrace? The view’s gorgeous.'),
      L('二階で踊ってきたところです。今日のDJ、いいですよ。', 'I’ve just been dancing on two. Tonight’s DJ is good.'),
      L('ここ、フロアごとに雰囲気が全然違うんですよ。', 'Every floor here has a totally different feel.'),
    ],
    casual: [
      L('上も行こうよ！屋上、気持ちいいよ。', 'Let’s go up too! The roof feels great.'),
      L('モヒート、ここのおいしいよ。', 'The mojitos here are good.'),
      L('二階、今めっちゃ盛り上がってる！', 'Two’s going off right now!'),
    ],
  },
  shamrock: {
    polite: [
      L('ここのギネス、泡がきれいなんですよ。', 'The Guinness here has a lovely head.'),
      L('ウイスキーの種類がすごいですよね。棚を見てください。', 'The whisky selection is amazing. Look at that shelf.'),
      L('フェリアに行く前に、ここで一杯やるんです。', 'We have one here before we go to Feria.'),
    ],
    casual: [
      L('ハッピーアワーのうちにもう一杯いこう。', 'Let’s get another in before happy hour ends.'),
      L('フィッシュ&チップス、頼む？', 'Shall we get fish and chips?'),
      L('今日の試合、どっち応援してる？', 'Who are you supporting in tonight’s match?'),
    ],
  },
  supper: {
    polite: [
      L('ここのガーリックシュリンプ、おいしいですよ。', 'The garlic prawns here are delicious.'),
      L('このバーの真ん中の席、落ち着くんです。', 'I like sitting at this bar in the middle. It’s relaxing.'),
      L('ジャズが流れてて、ニューヨークみたいですよね。', 'With the jazz on, it’s like New York.'),
    ],
    casual: [
      L('マティーニ、頼んでみなよ。', 'Try the martini.'),
      L('ここ、遅くなるともっと混むよ。', 'It gets busier later.'),
      L('このあとフェリア行く？', 'Going to Feria after this?'),
    ],
  },
  ramen: {
    polite: [
      L('ここの柚子塩、すっきりしてておいしいですよ。', 'The yuzu shio here is clean and tasty.'),
      L('チャーシューが炭火で炙ってあって、香ばしいんです。', 'The chashu is seared over charcoal, it smells great.'),
      L('食券は入口の機械で買うんですよ。', 'You buy a ticket at the machine by the door.'),
    ],
    casual: [
      L('飲んだ後のAFURI、最高なんだよね。', 'AFURI after a night out is the best.'),
      L('まろ味にすると、もうちょいこってりになるよ。', 'Get the maro broth and it’s a bit richer.'),
      L('味玉、追加したほうがいいよ。', 'You should add an egg.'),
    ],
  },
  clubnight: {
    polite: [
      L('一緒に乾杯しませんか？テキーラ、おごりますよ。', 'Want to do a toast with us? Tequila’s on me.'),
      L('三時くらいが一番盛り上がるんですよ。', 'It gets wildest around three.'),
    ],
    casual: [
      L('ねえ、一人？一緒に踊ろうよ！', 'Hey, you alone? Come dance with us!'),
      L('テキーラいこ！乾杯！', 'Let’s do tequila! Cheers!'),
      L('女の子は千円で入れるんだよ。男はずるいって言うけど。', 'Girls get in for a thousand yen. The guys say it’s not fair.'),
      L('終電もうないし、朝までいるしかないね。', 'The last train’s gone, so we’re here till morning.'),
    ],
  },
  lounge: {
    polite: [
      L('ここのパスタ、意外とおいしいんですよ。', 'The pasta here is surprisingly good.'),
      L('夜はクラブになるんです。ちょっと信じられないですよね。', 'At night it turns into a club. Hard to believe, right?'),
    ],
    casual: [
      L('天井のシマウマ柄、ヤバくない？', 'Isn’t the zebra ceiling crazy?'),
      L('ここ、夜十時からクラブになるんだよ。', 'This place turns into a club at ten.'),
    ],
  },
  bar: {
    polite: [
      L('ここのIPA、おいしいですよ。ぜひ飲んでみてください。', 'The IPA here is great. You should try it.'),
      L('黒板のビール、毎週ちょっとずつ変わるんですよ。', 'The beers on the blackboard change a little every week.'),
      L('ハーフサイズで飲み比べするのが好きなんです。', 'I like trying a few in half sizes.'),
    ],
    casual: [
      L('ここのIPA、マジでうまいよ。飲んでみて！', 'The IPA here is really good. Try it!'),
      L('迷ったら、バーテンさんにおすすめ聞くといいよ。', 'If you can’t decide, ask the bartender for a pick.'),
      L('黒ビールもいいよ。けっこう飲みやすい。', 'The dark beer’s good too. Pretty easy to drink.'),
    ],
  },
  pets: {
    polite: [
      L('見てください、あの子、ガラスに手をついてますよ。かわいい！', 'Look, that one’s got its paws up on the glass. So cute!'),
      L('スタッフさんに言えば、抱っこさせてもらえますよ。', 'If you ask the staff, they’ll let you hold one.'),
      L('値札、けっこうしますよね。30万円とか。', 'The price cards are pretty steep, aren’t they? Like 300,000 yen.'),
    ],
    casual: [
      L('この子、ずっと寝てる。起きないかなあ。', 'This one’s been asleep the whole time. Wish it’d wake up.'),
      L('ミッドタウン行く途中、つい寄っちゃうんだよね。', 'I always end up stopping in on the way to Midtown.'),
      L('うちのマンション、ペット禁止なんだよね…見るだけ。', 'My apartment doesn’t allow pets… so I just look.'),
    ],
  },
  pub: {
    polite: [
      L('パンクIPA、本場スコットランドの味ですよ。', 'Punk IPA is the real taste of Scotland.'),
      L('ここのフィッシュ&チップス、衣にビールが入ってるんです。', 'The fish and chips here have beer in the batter.'),
      L('板に書いてあるのがブリュードッグのビールで、ゲストビールはあっちのボードです。', 'The planks are BrewDog’s beers, and the guest beers are on that board.'),
    ],
    casual: [
      L('ハーフで何種類か飲み比べるのが一番だよ。', 'Best thing is to try a few as halves.'),
      L('ココア・サイコ、10%だから気をつけてね。', 'Careful with Cocoa Psycho, it’s 10%.'),
      L('奥のネオンの前の席、けっこう落ち着くよ。', 'The seats by the neon at the back are pretty chill.'),
    ],
  },
  pizza: {
    polite: [
      L('ここのマルゲリータ、本当においしいですよ。', 'The Margherita here is really good.'),
      L('ランチのサニーサイドアップ、卵がとろっとしてて好きなんです。', 'I love the lunch Sunny Side Up, the egg is all runny.'),
      L('カウンターだと、窯で焼くところが見られるんですよ。', 'From the counter you can watch them bake in the oven.'),
    ],
    casual: [
      L('ここ、ミッドタウンで働いてる人に人気なんだよ。', 'This place is popular with people who work at Midtown.'),
      L('マリナーラも食べてみて。チーズなしなのにうまいよ。', 'Try the Marinara too. No cheese, but it’s great.'),
      L('ピザ一枚とドリンク一杯、頼まなきゃいけないんだよね。', 'You have to order a pizza and a drink each.'),
    ],
  },
  cafe: {
    polite: [
      L('ここ、テラス席が気持ちいいですよ。', 'The terrace seats here are lovely.'),
      L('私はいつも抹茶ラテなんです。', 'I always get the matcha latte.'),
    ],
    casual: [
      L('ここのフラペチーノ、季節限定のやつがおすすめ！', 'Get the seasonal Frappuccino here!'),
      L('ミッドタウンの芝生でコーヒー飲むの、最高だよ。', 'Having coffee on the Midtown lawn is the best.'),
    ],
  },
  anjin: {
    polite: [
      L('この椅子、座ると立てなくなりますよね。', 'Once you sit in these chairs you can’t get up, can you?'),
      L('昔の雑誌の広告が面白いんですよ。', 'The ads in the old magazines are fun.'),
    ],
    casual: [
      L('ここのハイボール、けっこう美味しいよ。', 'The highball here is pretty good.'),
      L('七十年代のポパイ見てた。服がおしゃれ。', 'I was looking at a 70s Popeye. The clothes are so stylish.'),
    ],
  },
  books: {
    polite: [
      L('ここ、何時間でもいられますよね。', 'You could spend hours here, couldn’t you?'),
      L('二階のアンジン、雰囲気がすごくいいですよ。', 'Anjin upstairs has a really nice atmosphere.'),
    ],
    casual: [
      L('ここの写真集、見てるだけで楽しいよね。', 'Just looking at the photo books here is fun.'),
      L('買う前にスタバで読めるの、最高じゃない？', 'You can read them at Starbucks before buying. Isn’t that the best?'),
    ],
  },
  shop: {
    polite: [
      L('お土産なら、ここが一番安いと思いますよ。', 'For souvenirs, I think this is the cheapest place.'),
      L('キットカットの日本限定の味、おすすめです。', 'I recommend the Japan-only KitKat flavors.'),
    ],
    casual: [
      L('ドンキ、なんでもあるよね。迷子になりそう。', 'Donki has everything. I could get lost.'),
      L('あの黄色い値札、手書きなんだよ。面白いよね。', 'Those yellow price cards are handwritten. Fun, right?'),
    ],
  },
  club: {
    polite: [
      L('お会計、ちゃんと確認したほうがいいですよ。知らないうちに増えてますから。', 'Check your bill carefully. It grows when you’re not looking.'),
      L('女の子のドリンク、一杯千五百円ですからね。気をつけて。', 'The girls’ drinks are fifteen hundred yen each. Careful.'),
    ],
    casual: [
      L('ここ、ショーはいいけど、会計がヤバいんだよな。', 'The shows here are good, but the bill’s brutal.'),
      L('「一杯いい？」って言われたら、それ千五百円だからな。', 'When she asks “Can I have one?”, that’s fifteen hundred yen.'),
      L('この前、シャンパン頼んでないのに請求されたよ。', 'Last time they charged me for champagne I never ordered.'),
    ],
  },
  museum: {
    polite: [
      L('この建物、黒川紀章の設計なんですよ。', 'Kisho Kurokawa designed this building.'),
      L('円すいの上のカフェ、一度行ってみてください。', 'Try the café on top of the cone some time.'),
    ],
    casual: [
      L('ここ、写真映えするよね。ガラスの壁がきれい。', 'This place is so photogenic. The glass wall is beautiful.'),
      L('展示も見たけど、建物だけでも来る価値あるよ。', 'I saw the exhibition, but the building alone is worth it.'),
    ],
  },
  train: {
    polite: [
      L('この時間は、前の方の車両が空いてますよ。', 'At this time, the front cars are emptier.'),
      L('大江戸線は深いので、ホームまで結構歩きますよ。', 'The Oedo Line is deep, so it’s quite a walk to the platform.'),
    ],
    casual: [
      L('日比谷線なら、銀座まですぐだよ。', 'On the Hibiya Line, Ginza is close.'),
      L('終電、けっこう早いから気をつけてね。', 'The last train is pretty early, so be careful.'),
    ],
  },
  ...WALKIN_RECOMMEND,
}

/** What someone out on the street says about what they're doing, by the
 *  kind of person they are (crowd-mix.ts) and the part of the day: polite
 *  to a stranger, or casual. Only the parts of the day they're out in. */
type Topics = { polite: ApproachLine[]; casual: ApproachLine[] }
export const KIND_TOPICS: Record<CrowdKind, Partial<Record<DayPart, Topics>>> = {
  office: {
    morning: {
      polite: [L('これから会社です。今日は朝から会議で…', 'On my way to the office. Meetings from first thing today…'), L('朝はいつもこの道を通るんです。', 'I always come this way in the morning.')],
      casual: [L('今から出社。眠い〜。', 'Heading in to work. So sleepy.')],
    },
    day: {
      polite: [L('お昼休みなんです。どこも混んでますね。', 'It’s my lunch break. Everywhere is packed.'), L('ちょっと取引先に行くところです。', 'I’m just on my way to see a client.')],
      casual: [L('昼休み！ランチどこ行こうかな。', 'Lunch break! Where should I eat?')],
    },
    evening: {
      polite: [L('やっと仕事が終わりました。', 'Work’s finally over.'), L('これから会社の飲み会なんです。', 'I’m off to a drinking party with work.')],
      casual: [L('やっと終わった〜。一杯飲んで帰ろうかな。', 'Finally done. Maybe one drink before I head home.')],
    },
    late: {
      polite: [L('終電に間に合うかな…。', 'I wonder if I’ll make the last train…'), L('二次会の帰りなんです。', 'I’m on my way back from the after-party.')],
      casual: [L('やば、終電ギリギリ！', 'Crap, I’m cutting it close for the last train!')],
    },
  },
  pupil: {
    morning: {
      polite: [L('今から学校です。', 'I’m on my way to school.')],
      casual: [L('やばい、遅刻しそう！', 'Oh no, I’m going to be late!')],
    },
    day: {
      polite: [L('学校の帰りです。', 'I’m on my way home from school.')],
      casual: [L('部活終わった〜。おなかすいた。', 'Club practice is over. I’m starving.')],
    },
    evening: {
      polite: [L('塾の帰りなんです。', 'I’m on my way back from cram school.')],
      casual: [L('今から塾。だるい〜。', 'Cram school now. Ugh.')],
    },
  },
  young: {
    day: {
      polite: [L('友だちと待ち合わせなんです。', 'I’m meeting a friend.')],
      casual: [L('今日、授業休みなんだ。', 'No classes today.'), L('友だち待ってるとこ。', 'Just waiting for a friend.')],
    },
    evening: {
      polite: [L('これからアルバイトなんです。', 'I’ve got my part-time job now.')],
      casual: [L('今からバイト。めんどくさ〜。', 'Off to my part-time job. What a drag.')],
    },
    late: {
      polite: [L('みんなでカラオケに行くところです。', 'We’re all heading to karaoke.')],
      casual: [L('みんなでカラオケ行くとこ！', 'We’re all off to karaoke!')],
    },
  },
  visitor: {
    day: {
      polite: [L('ヒルズの展望台に行ってきたんです。', 'I’ve just been up the observation deck at the Hills.'), L('美術館を見に来ました。', 'I came to see the art museum.')],
      casual: [L('今日デートなんだ。ミッドタウン行くの。', 'I’m on a date today. We’re going to Midtown.')],
    },
    evening: {
      polite: [L('夜景を見てから帰ります。', 'I’ll see the night view, then head home.')],
      casual: [L('夜景見てから帰る！', 'Seeing the night view before I go home!')],
    },
  },
  nightlife: {
    evening: {
      polite: [L('今夜はクラブに行くんです。', 'I’m going to a club tonight.')],
      casual: [L('これから友だちと飲みに行くんだ。', 'I’m going drinking with friends.')],
    },
    late: {
      polite: [L('ちょっと飲みすぎました…。', 'I drank a little too much…')],
      casual: [L('終電逃しちゃった。もう朝まで飲むしかない！', 'Missed the last train. Guess we’re drinking till morning!'), L('次どこ行く？もう一軒行こうよ！', 'Where next? Let’s hit one more place!')],
    },
    morning: {
      polite: [L('始発で帰ります。さすがに疲れました。', 'I’m taking the first train home. I’m worn out.')],
      casual: [L('始発待ち…。眠すぎる。', 'Waiting for the first train… so sleepy.')],
    },
  },
  nightWorker: {
    evening: {
      polite: [L('これから出勤です。', 'I’m just heading in to work.')],
      casual: [L('今から仕事。今夜も長いよ〜。', 'Off to work. Another long night.')],
    },
    late: {
      polite: [L('お店、よかったら寄っていってください。', 'Do drop by our place if you like.')],
      casual: [L('今、休憩中なんだ。', 'I’m on my break right now.')],
    },
    morning: {
      polite: [L('やっと仕事が終わりました。帰って寝ます。', 'Work’s finally over. Going home to sleep.')],
      casual: [L('やっと上がり。帰って寝る〜。', 'Finally off. Home to sleep.')],
    },
  },
  earlyBird: {
    morning: {
      polite: [L('毎朝この辺を走ってるんです。', 'I run around here every morning.'), L('朝の散歩は気持ちいいですね。', 'Morning walks feel good, don’t they.')],
      casual: [L('朝ランしてるんだ。気持ちいいよ。', 'I’m on a morning run. It feels great.')],
    },
  },
  worker: {
    morning: {
      polite: [L('これから現場です。', 'I’m heading to the work site.')],
      casual: [L('朝から配達。今日も忙しいよ。', 'Deliveries since the morning. Busy again today.')],
    },
    day: {
      polite: [L('配達の途中なんです。すみません。', 'I’m in the middle of a delivery. Sorry.')],
      casual: [L('配達中なんだ。ごめんね。', 'I’m on a delivery. Sorry.')],
    },
    evening: {
      polite: [L('夜勤なんです。これからです。', 'I’m on the night shift. Just starting.')],
      casual: [L('夜の配達、けっこう稼げるんだよ。', 'Night deliveries pay pretty well.')],
    },
    late: {
      polite: [L('夜勤なんです。まだまだですよ。', 'I’m on the night shift. Long way to go.')],
      casual: [L('夜の配達、けっこう稼げるんだよ。', 'Night deliveries pay pretty well.')],
    },
  },
  resident: {
    day: {
      polite: [L('買い物の帰りなんです。', 'I’m on my way back from shopping.'), L('この辺に住んでるんですよ。', 'I live around here.')],
      casual: [L('近所に住んでるんだ。スーパー行くとこ。', 'I live nearby. Off to the supermarket.')],
    },
    evening: {
      polite: [L('子どもを迎えに行くところです。', 'I’m on my way to pick up my kid.')],
      casual: [L('今から夕飯の買い物。', 'Off to buy things for dinner.')],
    },
  },
}

/** Who someone in a place is: their job there, or what they're there for. */
export type Role = 'bartender' | 'pubStaff' | 'barista' | 'clerk' | 'museumStaff' | 'guard' | 'stationStaff' | 'teacher' | 'schoolStaff' | 'burritoStaff' | 'barGuest' | 'pubGuest' | 'cafeGuest' | 'shopper' | 'visitor' | 'rider' | 'student' | 'clubStaff' | 'hostess' | 'clubGuest' | 'colorStaff' | 'bouncer' | 'dj' | 'clubber' | 'loungeGuest' | 'passenger' | 'bookseller' | 'reader' | 'anjinStaff' | 'anjinGuest' | 'ramenStaff' | 'ramenGuest' | 'petStaff' | 'petGuest' | 'pizzaiolo' | 'pizzaStaff' | 'pizzaGuest' | WalkinRole | 'feriaStaff' | 'feriaGuest' | 'shamrockStaff' | 'shamrockGuest' | 'r2Staff' | 'r2Guest' | 'rockStaff' | 'rockShop' | 'rockGuest' | 'diner'

const STAFF: Partial<Record<Role, { job: string; bank: Bank; topics: string[]; knows: string[] }>> = {
  clubStaff: {
    job: 'floor staff (黒服, in a black suit) at Kamasutra, a club for foreign customers on the 4th floor of a building on Gaien-Higashi-dori in Roppongi: dark, a stage with a pole and dancers, round booths in black leather, a bar, VIP rooms. Prices: set charge 60 min ¥5,000 with house drinks free-flow, extension 30 min ¥3,000, lady drink ¥1,500, champagne from ¥30,000, VIP room 30 min ¥10,000, plus 20% service charge and 8% tax. You are smooth and polite, always upselling (extensions, a drink for the girls, champagne, the VIP room). When anyone asks for the bill (お会計) it is padded: a table charge (テーブルチャージ) nobody mentioned, lady drinks they don\'t remember ordering, a champagne "she opened for you", an extension that started automatically. Quote a big total in yen and justify each item with keigo; if they argue firmly and clearly in Japanese, you grudgingly take off one or two items, but never all of it',
    bank: CLUB_STAFF,
    topics: ['the price system', 'tonight\'s show', 'the girls', 'the VIP rooms'],
    knows: ['the price system', 'when the next show is (every hour on the hour from 21:00)', 'the restroom (back left)', 'the elevator down to the street'],
  },
  hostess: {
    job: 'hostess at Kamasutra, a buy-me-a-drink club for foreign customers on the 4th floor of a building in Roppongi (a stage with a pole and dancers, round black leather booths, a bar, VIP rooms). You sit with customers, flirt, tease and flatter them, touch their arm, say they\'re your type, and keep angling for them to buy you a lady drink (¥1,500 each), open champagne, extend their time or take you to a VIP room. You are good at your job: warm and fun, but it is business. You mix Japanese with a little English, and praise their Japanese. Edgy, suggestive banter is fine; nothing explicit',
    bank: HOSTESS,
    topics: ['where they\'re from', 'whether they have a girlfriend', 'buying you a drink', 'champagne', 'the VIP room', 'Roppongi nights'],
    knows: ['the drink prices (lady drink ¥1,500)', 'the show times', 'the best bars and clubs in Roppongi', 'the restroom'],
  },
  bartender: { job: "bartender at Ant 'n Bee (a basement craft beer bar)", bank: BAR_STAFF, topics: ['Japanese craft beer', 'what’s on tap today'], knows: ['the beer list', 'where the restroom is', 'the way to the station', 'smoking is fine anywhere in the bar; ashtrays are on the counter and tables (灰皿)'] },
  pubStaff: {
    job: 'bartender at BrewDog Roppongi (the Scottish craft brewery BrewDog’s first bar in Asia, opened March 2014, on the ground floor of the Saito Building at 5-3-2 Roppongi). It is the mid-2010s',
    bank: BREWDOG_STAFF,
    topics: ['BrewDog’s beers', 'the guest beers', 'craft beer in Japan'],
    knows: [
      'the taps: 20 beers, half BrewDog (Punk IPA 5.4%, Dead Pony Club 3.8%, 5am Saint, Jack Hammer, Libertine Black Ale, Hardcore IPA, #Mashtag, Cocoa Psycho 10%, Shipwrecker Circus 10.5%), half guests (Mikkeller, 8 Wired, Lagunitas, Minoh, Shiga Kogen)',
      'sizes and prices: half pint ¥750–850, two thirds ¥1,000–1,200; the strongest come in thirds and halves; order and pay at the bar, no seat charge',
      'the food: fish and chips in Punk IPA batter, scotch eggs, cheese board, pork chop cooked with 5am Saint',
      'hours: weekdays 17:00 to midnight, weekends from 15:00',
      'the restroom (at the back)',
      'the way to Roppongi Station (about 3 minutes’ walk to exit 3, by the crossing)',
    ],
  },
  pizzaiolo: {
    job: 'pizzaiolo at Frey’s Famous Pizzeria (フレイズ フェイマス ピッツェリア), a small Neapolitan pizzeria opened in April 2011 on the ground floor at 4-5-15 Roppongi, on a backstreet near Tokyo Midtown; you trained in Neapolitan pizza and you bake at the brick wood-fired oven in the back corner behind the counter, chatting to the people sitting there as you work. It is the mid-2010s',
    bank: FREYS_STAFF,
    topics: ['pizza', 'the wood-fired oven', 'Naples'],
    knows: [
      'the pizzas: Margherita, Marinara (no cheese), Bianca (white, add spicy salami or mushrooms), Sunny Side Up (egg, garlic, oregano, pecorino, mozzarella, cherry tomatoes, basil), broccoli; the idea is Naples by way of New York',
      'lunch (weekdays): about four pizzas, each with a green salad and an espresso, the Sunny Side Up set ¥1,300; each guest orders one pizza and one drink',
      'drinks: Brooklyn Lager on draft, wine, espresso from the lever machine; fries on the side; pizza to go in a hand-decorated box',
      'hours: 11:30–14:30 and 17:30–22:00, closed Mondays; cash only; 18 seats (ten at the counter, two tables for four)',
      'the oven burns wood and bakes a pizza in about 90 seconds; the dough is made here every morning',
      'the restroom (at the back), the steps up to the main road and Tokyo Midtown, the way down to Roppongi Station (about 5 minutes)',
    ],
  },
  pizzaStaff: {
    job: 'staff on the counter at Frey’s Famous Pizzeria, a small Neapolitan pizzeria near Tokyo Midtown in Roppongi (mid-2010s): taking orders, pulling Brooklyn Lager and making espresso, ringing up (cash only)',
    bank: FREYS_STAFF,
    topics: ['the menu', 'Roppongi lunch spots'],
    knows: [
      'the pizzas (Margherita, Marinara, Bianca with salami or mushrooms, Sunny Side Up), lunch sets with salad and espresso (Sunny Side Up ¥1,300), one pizza and one drink each',
      'Brooklyn Lager on draft, wine, espresso, fries, pizza to go',
      'hours: 11:30–14:30 and 17:30–22:00, closed Mondays; cash only',
      'the restroom (at the back), the way to Roppongi Station and Tokyo Midtown',
    ],
  },
  petStaff: {
    job: 'shop assistant at ペットスーパーWAN 六本木店 (Pet Super WAN Roppongi), the WAN GROUP’s Tokyo flagship pet shop on the ground floor of the R&B Building, 4-12-7 Roppongi, on Gaien-Higashi-dori on the way to Tokyo Midtown. You look after the puppies and kittens (cleaning, feeding, health checks) and help customers find one. It is the mid-2010s',
    bank: PET_STAFF,
    topics: ['the puppies and kittens', 'which breed suits which home', 'what it’s like to look after them'],
    knows: [
      'the animals: puppies (toy poodles, chihuahuas, Pomeranians, miniature dachshunds, mame shiba, French bulldogs, Maltese, Yorkies, schnauzers, corgis, Cavaliers, papillons) and kittens (Scottish folds, munchkins, American shorthairs, Norwegian forest cats, ragdolls, exotics, a sphynx), most two to three months old',
      'prices: roughly ¥200,000 to ¥370,000 including tax, on the card on each case with the breed, color, sex (オス/メス) and birthday; installments are possible',
      'customers can hold a puppy at the table after washing their hands (抱っこ); please don’t tap the glass',
      'upstairs: an animal clinic that does the vaccinations, and ねこマルシェ, a room of cats',
      'what comes with a pet: pedigree papers (血統書), vaccination record, pet insurance, a starter kit of food and a carrier',
      'hours: noon to 8 pm, staff break 13:30 to 14:00',
      'the way: Roppongi Station exit 4a (Hibiya Line) is a minute away toward the crossing; Tokyo Midtown is a couple of minutes up the street',
    ],
  },
  barista: { job: 'barista at the Starbucks in Tokyo Midtown', bank: BARISTA, topics: ['coffee', 'the seasonal drinks'], knows: ['the menu', 'where to pick up drinks', 'Midtown'] },
  burritoStaff: {
    job: 'staff on the counter at Frijoles (フリホーレス), a burrito and taco place on the ground floor of the Piramide building in Roppongi, next to Roppongi Hills; you build each order along the counter like a Chipotle, and you speak English as well as Japanese',
    bank: BURRITO_STAFF,
    topics: ['the burritos', 'the lunch rush'],
    knows: [
      'the menu (burrito, fajita burrito, three tacos, burrito bowl or salad, ¥1,220; fillings chicken, carnitas, steak or veg; guacamole +¥250; chips ¥200; Corona or Tecate ¥680; soft drinks ¥260–280)',
      'the four salsas, from mild to hot',
      'the stamp card (free guacamole at 10 stamps, a free meal at 20, double stamps on rainy days)',
      'opening hours (11:00–21:00 every day)',
      'the terrace seats in the courtyard',
      'Roppongi Hills next door',
    ],
  },
  ramenStaff: {
    job: 'kitchen and counter staff at AFURI Roppongi Crossing (AFURI 六本木交差点, the yuzu shio ramen shop up a few steps on Roppongi-dori by the crossing, opened February 2014, open 11:00 to 5:00). It is the mid-2010s',
    bank: AFURI_STAFF,
    topics: ['the ramen', 'the late-night rush', 'yuzu'],
    knows: [
      'the menu (mid-2010s prices): yuzu shio ramen ¥980 (the signature), yuzu shoyu ramen ¥980, plain shio or shoyu ramen ¥880, yuzu tsuyu tsukemen ¥1,080, charcoal-grilled chashu rice bowl ¥380, seasoned egg ¥150, draft beer ¥550',
      'broth: chicken, dried fish and kombu; 淡麗 (light, the standard) or まろ味 (richer, with chicken oil), same price; noodles can be firm (硬め); large portion (大盛り)',
      'the chashu is seared over charcoal to order; the yuzu gives it the citrus smell',
      'how to order: buy a ticket at the machine inside the door, hand it over at the counter; water is self-service; 19 counter seats',
      'hours: 11:00 to 5:00 every day; busiest at lunch, at dinner, and from midnight to 3 when people come from the bars',
      'the restroom (at the back)',
      'Roppongi Station is just across the crossing',
    ],
  },
  rockStaff: {
    job: 'server at Hard Rock Cafe Tokyo in Roppongi (5-4-20, behind the Roa Building; opened 1983, the chain’s fourth café in the world), in the black logo T-shirt. It is the mid-2010s',
    bank: ROCK_STAFF,
    topics: ['the burgers', 'the rock memorabilia on the walls', 'the café’s history'],
    knows: [
      'the menu (prices about): Legendary Burger ¥1,980, hickory BBQ bacon cheeseburger ¥1,880, Legendary nachos ¥1,580 (big, for sharing), chicken wings ¥1,480, fish and chips ¥1,780, twisted mac and cheese ¥1,680, hot fudge brownie ¥980; draft beer ¥850, the Hurricane cocktail ¥1,500 in a souvenir glass you keep, cola ¥500',
      'a 10% service charge after 16:00, no tipping; pay at the table',
      'hours: Sunday to Thursday 11:30 to 2:00, Friday and Saturday to 4:00; lunch is quieter, dinner gets busy, late nights are mostly the bar',
      'the building: ground floor with the bar and the Rock Shop by the door, more tables and a small stage upstairs (bands on event nights, private parties)',
      'the memorabilia: guitars, stage outfits and gold records from rock stars; the giant neon guitar out front (the King Kong that used to climb the front came down in 2012)',
      'the restrooms (behind the Rock Shop, beside the stairs)',
      'the way to Roppongi Station (about 3 minutes’ walk to exit 3, by the crossing)',
    ],
  },
  rockShop: {
    job: 'clerk in the Rock Shop at Hard Rock Cafe Tokyo in Roppongi (mid-2010s)',
    bank: ROCK_SHOP,
    topics: ['the T-shirts', 'pin collecting', 'souvenirs'],
    knows: [
      'the stock (prices about): Tokyo city T-shirts ¥3,500, pins ¥1,200 (some Tokyo only, collectors trade them), hoodies ¥7,800, shot glasses ¥1,500; sizes S to XL',
      'tax-free shopping for tourists with a passport over ¥5,000',
      'trying things on, paying at the counter',
      'the restaurant (seat yourself at the host stand by the door)',
    ],
  },
  colorStaff: {
    job: 'staff at ColoR. TOKYO NIGHT CAFE (カラー), a café and Italian dining room by day and a club from 22:00 to 5:00, on the ground floor of The Terrace in Roppongi (it’s the mid-2010s)',
    bank: COLOR_STAFF,
    topics: ['tonight’s party', 'drinks'],
    knows: [
      'the cover charge (men ¥2,500 with one drink Sunday to Thursday, ¥3,500 with a drink on some nights, ¥4,000 with two drinks on Friday and Saturday; women ¥1,000 with a drink; it depends on the event), paid at reception, drink tickets',
      'drinks (¥700 in a cup: beer, gin and tonic, cassis orange, a tequila shot; ¥1,000 a bottle: Corona; vodka Red Bull), VIP booths come with a bottle order',
      'lockers ¥300 (three ¥100 coins), by the entrance',
      'hours (café 12:00–22:00, club 22:00–5:00 every day; busy from 1:00, peaks around 3:00, Fridays and Saturdays packed)',
      'music: mostly EDM and house, some R&B and live acts',
      'rules: 20 and over with photo ID, no sandals, sportswear or sweatpants, no re-entry; the ladies’ seats are for women only',
      'the restroom (back left), the café’s Italian menu (pasta, pizza, tiramisu), the terrace',
    ],
  },
  bouncer: {
    job: 'doorman and security at ColoR. TOKYO NIGHT CAFE, a Roppongi club (mid-2010s): checking photo ID (20 and over), turning away sandals, sportswear and anyone too drunk, keeping men out of the ladies’ seats; big, calm and firm, few words',
    bank: BOUNCER,
    topics: [],
    knows: ['the door rules (photo ID, 20 and over, dress code, no re-entry)', 'where reception and the lockers are', 'the way to Roppongi Station'],
  },
  dj: {
    job: 'the DJ tonight at ColoR. TOKYO NIGHT CAFE, a Roppongi club (mid-2010s), playing EDM and house; hyped, casual, shouting over the music between mixes',
    bank: DJ,
    topics: ['the music', 'tonight’s crowd'],
    knows: ['EDM and house tracks of the mid-2010s', 'the club’s sound system and LED ceiling'],
  },
  feriaStaff: {
    job: 'staff at FERIA TOKYO (フェリア), a five-floor restaurant, lounge and club at 7-13-7 Roppongi, a block from Tokyo Midtown (it’s the mid-2010s)',
    bank: FERIA_STAFF,
    topics: ['tonight on each floor', 'drinks', 'the terrace'],
    knows: [
      'the floors: B1 music lounge (red walls, a glowing bar, a DJ playing easy house, music videos), 1F brasserie (California-style food 18:00–23:00), 2F Feria Studio (hip-hop and R&B, a dance floor, live acts on a little stage), 3F Crystal Lounge (gold mosaic, chandeliers, bottle service), 4F terrace and bar (white statues, a black glass bar, the night view); stairs at the back join them all',
      'hours: brasserie from 18:00, lounges and club 21:00–5:00; Friday and Saturday nights packed from about 1:00',
      'the cover on club nights (around ¥3,000 for men, less for women, a drink included, depending on the event), 20 and over with photo ID, no shorts or sandals',
      'drinks: cocktails ¥1,000–1,500 (mojito, gin and tonic, cassis orange), Corona ¥1,000, champagne by the glass ¥1,800; bottles for VIP tables from about ¥25,000',
      'the restrooms (by the stairs on each floor); Shamrock, the pub next door; R2 Supperclub across the street; Roppongi Station (exit 7, a minute or two)',
    ],
  },
  shamrockStaff: {
    job: 'bartender at Shamrock by Abbot’s Choice (シャムロック), a pub on the ground floor at 7-13-6 Roppongi, next door to the club Feria, near Tokyo Midtown (it’s the mid-2010s). A red Victorian pub front, green leather banquettes, a dark wood bar with a shelf of hundreds of whiskies. You order and pay at the bar',
    bank: SHAMROCK_STAFF,
    topics: ['beer and whisky', 'tonight’s football', 'Roppongi nights'],
    knows: [
      'drinks: eight rotating draught beers (Guinness, Kilkenny, Hoegaarden, a craft guest or two; a pint around ¥1,000), over 60 bottled beers, over 400 whiskies (Islay malts like Ardbeg and Bowmore, The Macallan, Springbank, Jameson)',
      'happy hour 15:00–19:00',
      'food: pub food from the kitchen (fish and chips, sausages, chips) and Awaji Island curry at lunch',
      'hours: weekdays 11:30 to 6:00 the next morning, weekends from 15:00 (12:00 later on) to 6:00',
      'sports on the TVs (football, rugby)',
      'Feria next door, R2 Supperclub across the street, Roppongi Station exit 7',
    ],
  },
  r2Staff: {
    job: 'staff at R2 Supperclub (アールツーサパークラブ), on the ground floor of Round Cross Roppongi at 7-14-23 Roppongi, across from the club Feria: a big dark room like a 1930s New York supper club, with a square bar in the middle, food, cocktails and live jazz (it’s the mid-2010s, before its 2016 refit)',
    bank: R2_STAFF,
    topics: ['cocktails', 'the food', 'tonight’s music'],
    knows: [
      'cocktails ¥1,200–1,600 (martinis, fruit daiquiris, caipirinhas), wine, champagne',
      'food from Middle Eastern mezze to fish and chips with yuzu and black pepper tartare; sizzling garlic prawns and sizzling wagyu sirloin',
      'hours: 16:00 to 4:00 (Sundays to 2:00); live jazz and DJs later in the evening; busier after 21:00',
      'private rooms and a billiards floor downstairs for parties',
      'Feria across the street, Shamrock next to it, Roppongi Station a few minutes away',
    ],
  },
  anjinStaff: {
    job: 'staff at Anjin (アンジン), the lounge on the 2nd floor of Building 2 of Daikanyama Tsutaya Books (T-Site): a café by day and a bar at night, a long bar faced with stacked books, wooden armchairs and red leather sofas, a grand piano before a gold painted screen, white walls of lit shelves with books and old Japanese magazines guests may read. Calm, polite, unhurried',
    bank: ANJIN_STAFF,
    topics: ['coffee and drinks', 'the old magazines', 'Daikanyama'],
    knows: [
      'hours 11:00 to 22:00; a bar from about 18:00, with a pianist some evenings',
      'the menu: blend coffee ¥900, café latte ¥1,000, cake ¥800, glass of wine from ¥1,200, highball ¥1,000, cocktails from ¥1,400 (approximate)',
      'order and pay at the counter; sit anywhere',
      'the books on the white shelves and the old magazines round the stairwell are free to read in the lounge (not for sale)',
      'the restroom is downstairs at the back of the 1st floor',
      'the bookstore below: art, design, architecture, photo and fashion books',
    ],
  },
  bookseller: {
    job: 'bookseller (concierge) at Daikanyama Tsutaya Books (代官山 蔦屋書店) in the Daikanyama T-Site, Building 2: art, design, architecture, photography and fashion books and the long Magazine Street. Quiet, knowledgeable and calm, like the store',
    bank: BOOKSELLER,
    topics: ['new books', 'photo books and art books', 'magazines', 'the T-Site buildings'],
    knows: [
      'where books are: Building 1 (1号館) literature, business, history, sports and a FamilyMart; Building 2 (2号館, here) art, design, architecture, photography, fashion, foreign books and the Magazine Street, Anjin lounge upstairs (coffee, drinks, leather armchairs, 1960s–70s magazines); Building 3 (3号館) cooking, travel, stationery, Starbucks, and music upstairs',
      'hours 7:00 to 26:00 (2 am)',
      'you may read books before buying them, even in the Starbucks',
      'the free paper book covers (カバー)',
      'Daikanyama Station (Tokyu Toyoko Line) is about 5 minutes away; Ebisu and Naka-Meguro about 15 minutes on foot',
    ],
  },
  clerk: { job: 'clerk at Don Quijote Roppongi (a discount store open 24 hours)', bank: CLERK, topics: ['what sells well', 'souvenirs'], knows: ['where things are in the store', 'tax-free shopping'] },
  museumStaff: { job: 'staff at the National Art Center, Tokyo (ticket and information counters)', bank: MUSEUM_STAFF, topics: ['the exhibitions', 'the building'], knows: ['tickets', 'the galleries', 'the lockers', 'the cafés'] },
  guard: { job: 'security guard at the National Art Center, Tokyo', bank: GUARD, topics: [], knows: ['the exits', 'the restrooms'] },
  stationStaff: { job: 'station attendant (駅員) at Roppongi Station', bank: STATION_STAFF, topics: ['the trains', 'the station'], knows: ['the platforms', 'the exits', 'transfers', 'IC cards and tickets'] },
  teacher: {
    job: 'Japanese teacher at UJS Language Institute (UJS日本語学校, a Japanese language school in Roppongi), teaching a class of students from abroad; like any good language teacher you speak slowly and clearly in simple です/ます Japanese, praise effort and gently correct mistakes',
    bank: TEACHER,
    topics: ['learning Japanese', 'today’s lesson', 'the JLPT', 'your students'],
    knows: ['the school’s classes and timetable (one class per floor: 2F room 201 beginner N5, 3F 301 lower intermediate N4, 4F 401 intermediate N3, 5F 501 advanced N2–N1)', 'study tips', 'Roppongi-itchome Station'],
  },
  schoolStaff: {
    job: 'office staff at the reception window of UJS Language Institute (UJS日本語学校), a Japanese language school in Roppongi',
    bank: SCHOOL_OFFICE,
    topics: ['enrolling', 'the school’s courses'],
    knows: [
      'where each class is: 初級 beginner (JLPT N5) in room 201 on 2F with 佐藤先生; 初中級 lower intermediate (N4) in 301 on 3F with 高橋先生; 中級 intermediate (N3) in 401 on 4F with 中村先生; 上級 advanced (N2–N1) in 501 on 5F with 山本先生. The stairs are by the entrance; visitors may sit in on a class: take the empty seat. Unsure of your level? Start with 初級',
      'class times (mornings 9:00–12:30, afternoons 13:20–16:50, Monday to Friday)',
      'start months (January, April, July, October)',
      'trial lessons',
      'student visas',
    ],
  },
  ...WALKIN_STAFF,
}
const GUEST: Partial<Record<Role, { where: string; about: keyof typeof GUEST_RECOMMEND }>> = {
  barGuest: { where: "a regular at Ant 'n Bee", about: 'bar' },
  pubGuest: { where: 'having a craft beer at BrewDog Roppongi', about: 'pub' },
  pizzaGuest: { where: 'eating pizza at Frey’s Famous Pizzeria, a little Neapolitan place near Tokyo Midtown', about: 'pizza' },
  petGuest: { where: 'looking at the puppies and kittens at Pet Super WAN, the pet shop on the way to Midtown', about: 'pets' },
  cafeGuest: { where: 'having coffee at the Starbucks in Midtown', about: 'cafe' },
  shopper: { where: 'shopping at Don Quijote', about: 'shop' },
  diner: { where: 'getting a burrito at Frijoles, a burrito place in Roppongi', about: 'burrito' },
  anjinGuest: { where: 'relaxing at Anjin, the lounge above Daikanyama Tsutaya Books, in a leather armchair with a drink and an old magazine', about: 'anjin' },
  reader: { where: 'browsing books and magazines at Daikanyama Tsutaya Books (T-Site), unhurried, a weekend-in-Daikanyama mood', about: 'books' },
  visitor: { where: 'visiting the National Art Center', about: 'museum' },
  rider: { where: 'waiting for a train at Roppongi Station', about: 'train' },
  clubber: {
    where: 'out clubbing at ColoR. TOKYO NIGHT CAFE in Roppongi (mid-2010s) with friends, a few drinks in, loud over the EDM, flirty and teasing in a playful club way (may invite the player to dance or do a tequila toast, ask where they’re from, joke about the cover being cheaper for women, complain the last train is gone); nothing explicit',
    about: 'clubnight',
  },
  loungeGuest: { where: 'eating and having a drink in the café at ColoR. in Roppongi, which turns into a club at night', about: 'lounge' },
  clubGuest: { where: 'a customer at Kamasutra (a buy-me-a-drink club with a stage on a 4th floor in Roppongi), a few drinks in and wary of the bill', about: 'club' },
  passenger: { where: 'riding the Hibiya Line', about: 'train' },
  feriaGuest: { where: 'out for the night at FERIA TOKYO, the five-floor club and lounge in Roppongi (mid-2010s), a drink in hand, going between the floors', about: 'feria' },
  shamrockGuest: { where: 'having a pint at Shamrock, the pub next to Feria in Roppongi', about: 'shamrock' },
  r2Guest: { where: 'having cocktails and dinner at R2 Supperclub in Roppongi', about: 'supper' },
  ramenGuest: { where: 'eating ramen at the counter at AFURI Roppongi Crossing', about: 'ramen' },
  rockGuest: { where: 'eating at Hard Rock Cafe Tokyo in Roppongi (mid-2010s), burgers and rock music', about: 'rock' },
  ...WALKIN_GUEST,
}

/** Someone in a place you can walk into, or at the station: staff, who use
 *  shop keigo and know the place, or a customer, who keeps their own
 *  manner but talks about where they are. */
export function roomPerson(id: string, seed: number, look: Look, role: Role, female?: boolean, who?: { name: string; family?: string; nameEn: string; age: number; occupation: string; voice?: string; slow?: boolean; english?: 'none' | 'little' | 'conversational' | 'fluent'; spanish?: Spanish; chatty?: boolean; lines?: Bank }, job?: string): LifePerson {
  // Room figures are drawn as a woman when female ?? look.longHair
  // (RoomPeople), so the name and voice follow the same rule, not a
  // separate coin toss.
  let p = passerby(id, seed, look, female ?? look.longHair)
  if (who) p = { ...p, name: who.name, family: who.family ?? '', nameEn: who.nameEn, age: who.age, occupation: who.occupation, ...(who.voice ? { voice: who.voice } : {}) }
  const a = p.approach!
  const staff = STAFF[role]
  if (staff)
    return {
      ...p,
      // Someone who's always the same person (the school's teachers) keeps
      // their age and who they are.
      age: who?.age ?? 22 + (seed % 30),
      occupation: job ?? who?.occupation ?? staff.job,
      // Teachers talk to learners in plain です/ます, not shop keigo, and
      // have time for them; hostesses talk to customers like friends.
      style: { ...p.style!, register: role === 'teacher' ? 'polite' : role === 'hostess' || role === 'dj' ? 'casual' : 'keigo' },
      approach: {
        ...a,
        openness: who?.chatty || role === 'teacher' || role === 'pubStaff' || role === 'petStaff' || role === 'shamrockStaff' || role === 'rockStaff' || role === 'pizzaiolo' || role === 'hostess' || role === 'clubStaff' || role === 'dj' || WALKIN_STAFF[role as WalkinRole]?.chatty ? 'chatty' : 'polite-brief',
        register: role === 'teacher' ? 'polite' : role === 'hostess' || role === 'dj' ? 'casual' : 'keigo',
        ...(role === 'teacher' || role === 'hostess' || role === 'rockStaff' ? { english: 'conversational' as const, foreigners: 'welcoming' as const } : {}),
        // Someone with their own English (Claire at Frijoles grew up in the US).
        ...(who?.english ? { english: who.english, foreigners: 'welcoming' as const } : {}),
        // Spanish speakers (Agave, El Café Latino): their own, or the place's.
        ...((who?.spanish ?? WALKIN_STAFF[role as WalkinRole]?.spanish) ? { spanish: who?.spanish ?? WALKIN_STAFF[role as WalkinRole]?.spanish } : {}),
        topics: staff.topics,
        knows: staff.knows,
        lines: who?.lines ?? staff.bank,
        at: 'work' as const,
        ...(who?.slow ? { slow: true } : {}),
      },
    }
  if (role === 'student')
    return {
      ...p,
      age: who?.age ?? p.age,
      // Textbook Japanese: no dialect, slang or pet endings.
      style: { ...p.style!, register: 'polite', dialect: 'standard', slang: 0, endings: [], fillers: ['えーと'], self: '私', swears: false, toward: undefined },
      approach: { ...a, openness: 'chatty', register: 'polite', english: 'conversational', foreigners: 'welcoming', topics: ['learning Japanese', 'the JLPT', 'life in Tokyo', 'home'], knows: ['the school', 'the teachers', 'cheap places to eat near Roppongi-itchome'], lines: STUDENT, at: 'guest' },
    }
  const g = GUEST[role]!
  const recs = GUEST_RECOMMEND[g.about]
  // Clubbers are young (20 is the door's limit) and up for a chat.
  if (role === 'clubber')
    return {
      ...p,
      age: 20 + (seed % 15),
      occupation: `${p.occupation}, ${g.where}`,
      approach: { ...a, openness: 'chatty', lines: { ...a.lines, recommend: a.register === 'casual' ? recs.casual : recs.polite }, at: 'guest' },
    }
  return {
    ...p,
    occupation: `${p.occupation}, ${job ?? g.where}`,
    approach: { ...a, openness: a.openness === 'busy' && role !== 'rider' ? 'polite-brief' : a.openness, lines: { ...a.lines, recommend: a.register === 'casual' ? recs.casual : recs.polite }, at: 'guest' },
  }
}

/** Someone in Ant 'n Bee: the bartender, or one of the regulars. */
export function barPerson(id: string, seed: number, look: Look, staff: boolean, female?: boolean): LifePerson {
  const p = roomPerson(id, seed, look, staff ? 'bartender' : 'barGuest', female)
  return staff ? { ...p, approach: { ...p.approach!, openness: 'chatty' } } : p
}

/** The stock banks, and which voices can say each (by voiceFor's rules:
 *  women's and men's voices, the older ones for older people), so the
 *  voicing scripts don't voice lines nobody can say in that voice. */
export const BANKS: { bank: Bank; voices: (v: Voice, name: string) => boolean }[] = [
  { bank: POLITE, voices: () => true },
  { bank: CASUAL, voices: (v, n) => !v.older && n !== '青山龍星' },
  { bank: BUSY, voices: () => true },
  { bank: KEIGO, voices: () => true },
  { bank: SLANG, voices: (v, n) => !v.older && n !== '青山龍星' },
  { bank: KANSAI, voices: () => true },
  { bank: ROUGH, voices: (v) => !v.female },
  { bank: SUSU, voices: (v, n) => !v.female && !v.older && n !== '青山龍星' },
  { bank: ELDER, voices: (v) => !!v.female && !!v.older },
  { bank: BAR_STAFF, voices: (v) => !v.older },
  { bank: BREWDOG_STAFF, voices: (v) => !v.older },
  { bank: FREYS_STAFF, voices: (v) => !v.older },
  { bank: PET_STAFF, voices: (v) => !v.older },
  { bank: BARISTA, voices: (v) => !v.older },
  { bank: CLERK, voices: () => true },
  { bank: BOOKSELLER, voices: () => true },
  { bank: ANJIN_STAFF, voices: (v) => !v.older },
  { bank: MUSEUM_STAFF, voices: () => true },
  { bank: GUARD, voices: () => true },
  { bank: STATION_STAFF, voices: () => true },
  { bank: TEACHER, voices: () => true },
  { bank: SCHOOL_OFFICE, voices: () => true },
  { bank: BURRITO_STAFF, voices: (v) => !v.older },
  { bank: CLAIRE, voices: (v) => !!v.female && !v.older },
  { bank: STUDENT, voices: (v) => !v.older },
  { bank: COLOR_STAFF, voices: (v) => !v.older },
  { bank: AFURI_STAFF, voices: (v) => !v.older },
  { bank: ROCK_STAFF, voices: (v) => !v.older },
  { bank: ROCK_SHOP, voices: () => true },
  { bank: BOUNCER, voices: (v) => !v.female },
  { bank: DJ, voices: (v) => !v.older },
  { bank: CLUB_STAFF, voices: (v) => !v.female },
  { bank: HOSTESS, voices: (v) => !!v.female && !v.older },
  { bank: FERIA_STAFF, voices: (v) => !v.older },
  { bank: SHAMROCK_STAFF, voices: (v) => !v.older },
  { bank: R2_STAFF, voices: () => true },
  ...Object.values(KIND_TOPICS).flatMap((parts) =>
    Object.values(parts).flatMap((t) => [
      { bank: { topic: t.polite } as Bank, voices: () => true },
      { bank: { topic: t.casual } as Bank, voices: (v: Voice, n: string) => !v.older && n !== '青山龍星' },
    ]),
  ),
  ...Object.values(GUEST_RECOMMEND).flatMap((r) => [
    { bank: { recommend: r.polite } as Bank, voices: () => true },
    { bank: { recommend: r.casual } as Bank, voices: (v: Voice, n: string) => !v.older && n !== '青山龍星' },
  ]),
  ...WALKIN_BANKS.map(({ bank, older }) => ({ bank, voices: (v: Voice) => older || !v.older })),
]

/** The stock lines that fit a speech style. */
export function bankFor(style: SpeechStyle, age: number, female: boolean, busy: boolean): Bank {
  if (busy && style.register !== 'rough') return BUSY
  if (style.dialect === 'kansai') return KANSAI
  if (style.endings.includes('〜っす')) return SUSU
  switch (style.register) {
    case 'rough':
      return female ? CASUAL : ROUGH
    case 'keigo':
      return KEIGO
    case 'casual':
      return style.slang >= 2 ? SLANG : CASUAL
    case 'polite':
      return female && age >= 60 ? ELDER : POLITE
  }
}

function seeded(seed: number) {
  let s = seed >>> 0 || 1
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
}

/** A street walker's kind (crowd-mix.ts) and the Tokyo hour when you
 *  walk up to them, so what they are and say fits the time of day. */
export interface OnStreet {
  kind: CrowdKind
  hour: number
}

/** A passer-by: who they are and what they say if you walk up. */
export function passerby(id: string, seed: number, look: Look, female?: boolean, heardAs?: string, style?: SpeechStyle, street?: OnStreet): LifePerson {
  const r = seeded(seed)
  const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)]
  const woman = female ?? (look.longHair ? r() < 0.85 : r() < 0.25)
  let [family, familyEn] = pick(FAMILY)
  let [name, nameEn] = pick(woman ? GIVEN_F : GIVEN_M)
  // Someone you overheard keeps the name you heard (no honorific).
  const heard = heardAs?.replace(/(さん|くん|ちゃん|様)$/, '').trim()
  if (heard) [family, familyEn, name, nameEn] = ['', '', heard, heard]
  const kind = street && KINDS[street.kind]
  let age: number
  let job: string
  let busy: boolean
  if (kind) {
    age = ageOf(street.kind, r)
    job = pick(kind.jobs)
    if (job === 'retiree' && age < 60) age = 60 + Math.floor(r() * 20)
    busy = r() < kind.busy
  } else {
    age = Math.round(18 + r() * r() * 55)
    job = age < 23 ? pick(JOBS.other.slice(0, 2)) : age > 66 ? 'retiree' : pick(r() < 0.6 ? JOBS.office : r() < 0.7 ? JOBS.service : JOBS.other)
    busy = r() < 0.15
  }
  const gender = woman ? 'female' : 'male'
  const speaks = style ?? styleOf({ id, age, gender, occupation: job })
  const casual = !busy && (speaks.register === 'casual' || speaks.register === 'rough')
  let lines = bankFor(speaks, age, woman, busy)
  // A stranger's first reaction depends on their disposition. Keep the
  // distinct dialects and formal or brusque speech of specialist banks.
  const shy = !busy && (lines === POLITE || lines === CASUAL) && r() < 0.2
  const warm = !busy && !shy && speaks.register !== 'rough' && (casual || r() < 0.35)
  if (shy) lines = { ...lines, greet: casual
    ? [L(woman ? 'えっ、私？' : 'えっ、僕？', 'Oh, me?'), L('あ、えっと…何？', 'Oh, um… what is it?')]
    : [L('あの…私ですか？', 'Um… did you mean me?'), L('えっ？ あ、はい…', 'Huh? Oh, yes…')] }
  else if (warm && lines === POLITE) lines = { ...lines, greet: [
    L('はい、どうしました？', 'Hi, what’s up?'),
    L('あ、何かお探しですか？', 'Oh, are you looking for something?'),
    L('何かお手伝いしましょうか？', 'Can I help with anything?'),
  ] }
  // What they're up to at this hour, in their own manner.
  const topics = street && KIND_TOPICS[street.kind][dayPart(street.hour)]
  if (topics && !busy) lines = { ...lines, topic: speaks.register === 'casual' || speaks.register === 'rough' ? topics.casual : topics.polite }
  return {
    id,
    name,
    family,
    nameEn: `${nameEn} ${familyEn}`,
    age,
    gender,
    occupation: job,
    personality: '',
    mood: busy ? 'in a hurry' : shy ? 'hesitant' : warm ? 'friendly' : 'reserved',
    look,
    voice: '',
    style: speaks,
    approach: {
      openness: busy ? 'busy' : shy ? 'shy' : warm ? 'chatty' : 'polite-brief',
      register: speaks.register === 'rough' ? 'casual' : speaks.register,
      topics: [],
      knows: [],
      avoids: '',
      lines,
    },
  }
}

export function hashId(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
