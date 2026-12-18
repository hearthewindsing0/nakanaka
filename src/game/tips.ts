// People on the street point you to places, the way a friendly local does:
// "Just got here? Got a phone yet? There's a shop on the corner." "Want to
// learn Japanese? There's a school over there." "Hungry? Frijoles does a
// great burrito for lunch." Each place you can walk into is listed here with
// what it's good for (needs), when it's open and what a local would say
// about it. A chat picks the few nearby that fit (tipsNear), the person's
// AI weaves one in when it fits and names it (Reply.point), and the game
// marks the way on the map until you get there (useGuide).
//
// Without live AI the same thing works from the script: what you said is
// matched to a need (needOf) and they answer with the place's stock line,
// voiced like the other stock lines (scripts/street-lines.mjs).
import { create } from 'zustand'
import type { ApproachLine } from './life'
import type { InteriorPlace } from './interior'
import type { GameMap } from './map'
import { PHONE_SHOP } from './phone-shop-names'

/** What the player might be after. */
export type Need = 'phone' | 'learn' | 'friends' | 'drinks' | 'hungry' | 'lunch' | 'ramen' | 'coffee' | 'konbini' | 'shopping' | 'dancing' | 'view' | 'pets' | 'sights' | 'help' | 'home'

export interface PlaceTip {
  id: string
  area: string
  ja: string
  /** How a local says it out loud (kana), for names in Latin letters. */
  say?: string
  en: string
  needs: Need[]
  /** What a local would tell you about it, in English, for the AI. */
  pitch: string
  /** Open spans, "HH:MM-HH:MM" (past midnight runs on: "17:00-06:00"). */
  open: string[]
  /** Weekdays it's shut, 0 = Monday. */
  shut?: number[]
  /** Where it is: the walk-in's door id (App.tsx's doors), a curated place
   *  (data/places/<area>.json), then a tested spot by the door. */
  door?: string
  place?: string
  at?: [number, number]
  /** What they say about it without live AI: polite and casual. */
  line: { polite: ApproachLine; casual: ApproachLine }
}

const L = (ja: string, en: string): ApproachLine => ({ ja, en })

export const TIPS: PlaceTip[] = [
  // ---- Roppongi ----
  {
    id: 'phone-shop',
    area: 'roppongi',
    ja: 'ソフトバンク',
    en: 'SoftBank shop (phones)',
    needs: ['phone'],
    pitch: 'a mobile carrier shop on the corner by the crossing; they sell a cheap prepaid phone/SIM, and staff walk you through it. Every newcomer needs a phone to swap numbers with people',
    open: ['10:00-20:00'],
    door: 'softbank',
    at: [1111.8, 930.2],
    line: {
      polite: L('携帯なら、交差点の角にソフトバンクがありますよ。プリペイドも買えます。', 'For a phone, there’s a SoftBank on the corner of the crossing. You can get a prepaid one.'),
      casual: L('スマホ？交差点の角にソフトバンクあるよ。プリペイドも買えるし。', 'A phone? There’s a SoftBank on the corner of the crossing. You can get a prepaid one too.'),
    },
  },
  {
    id: 'ujs',
    area: 'roppongi',
    ja: 'UJS日本語学校',
    say: 'ユージェイエス',
    en: 'UJS Language Institute (Japanese school)',
    needs: ['learn', 'friends'],
    pitch: 'a real Japanese language school a few blocks east, running since 1986; classes from total beginner (N5) up, and visitors can sit in on a class; students from all over the world',
    open: ['09:00-16:50'],
    shut: [5, 6],
    door: 'ujs',
    at: [1400.0, 1167.2],
    line: {
      polite: L('日本語の勉強なら、あっちにUJSっていう日本語学校がありますよ。初級のクラスもあります。', 'If you’re studying Japanese, there’s a school called UJS over there. They have beginner classes too.'),
      casual: L('日本語勉強したいなら、あっちにUJSって学校あるよ。初心者のクラスもあるって。', 'If you want to study Japanese, there’s a school called UJS over there. They’ve got beginner classes, apparently.'),
    },
  },
  {
    id: 'brewdog',
    area: 'roppongi',
    ja: 'ブリュードッグ',
    en: 'BrewDog Roppongi (craft beer bar)',
    needs: ['friends', 'drinks'],
    pitch: 'a brick craft beer bar just off the main street; really lively on Friday nights, great beers on tap, an easygoing after-work crowd, easy to get talking to people',
    open: ['17:00-24:00'],
    door: 'brewdog',
    place: 'brewdog',
    at: [1118.3, 1106.6],
    line: {
      polite: L('人と知り合いたいなら、ブリュードッグがいいですよ。金曜の夜はすごくにぎやかで、ビールもおいしいです。', 'If you want to meet people, BrewDog is good. Friday nights it’s really lively, and the beer is great.'),
      casual: L('友達作りたいならブリュードッグかな。金曜の夜とかめっちゃにぎやかだし、ビールもうまいよ。', 'If you want to make friends, BrewDog, I guess. Friday nights it’s super lively, and the beer’s great.'),
    },
  },
  {
    id: 'antnbee',
    area: 'roppongi',
    ja: 'アントンビー',
    en: 'Ant ’n Bee (basement craft beer bar)',
    needs: ['friends', 'drinks'],
    pitch: 'a tiny basement craft beer bar, 20 Japanese beers on tap; the bartender Tako-san is super warm and the regulars chat with anyone, good for practising Japanese',
    open: ['17:00-06:00'],
    door: 'antnbee',
    place: 'ant-n-bee',
    at: [1118.6, 1035.1],
    line: {
      polite: L('アントンビーっていう地下のビールバー、マスターがすごく優しくて、常連さんとも話せますよ。', 'There’s a basement beer bar called Ant ’n Bee. The bartender is really kind, and you can talk with the regulars.'),
      casual: L('アントンビーって地下のバー、店の人めっちゃいい人で、常連とも話せるよ。', 'That basement bar Ant ’n Bee: the staff are super nice, and you can chat with the regulars.'),
    },
  },
  {
    id: 'shamrock',
    area: 'roppongi',
    ja: 'シャムロック',
    en: 'Shamrock (Irish pub)',
    needs: ['friends', 'drinks'],
    pitch: 'an Irish pub next to Feria with football on TV, lots of foreigners and locals mixing; easy place to start chatting',
    open: ['11:30-06:00'],
    door: 'shamrock',
    at: [993.5, 784.45],
    line: {
      polite: L('シャムロックっていうアイリッシュパブ、外国の人も多くて、話しやすいですよ。', 'There’s an Irish pub called Shamrock. Lots of foreigners too, easy to talk to people.'),
      casual: L('シャムロックってアイリッシュパブ、外国人も多いし、話しかけやすいよ。', 'Shamrock, the Irish pub: lots of foreigners, and easy to strike up a chat.'),
    },
  },
  {
    id: 'frijoles',
    area: 'roppongi',
    ja: 'フリホーレス',
    en: 'Frijoles (burritos)',
    needs: ['hungry', 'lunch'],
    pitch: 'a burrito place in the plaza by Roppongi Hills; great for lunch, you build your burrito down the line; Claire at the register is super friendly and speaks perfect English',
    open: ['11:00-21:00'],
    door: 'frijoles',
    place: 'frijoles',
    at: [934.5, 1055.8],
    line: {
      polite: L('お昼なら、フリホーレスのブリトーが大好きです。ヒルズの近くですよ。', 'For lunch, I love the burritos at Frijoles. It’s near Roppongi Hills.'),
      casual: L('お腹すいた？フリホーレスのブリトー、ランチに最高だよ。ヒルズのとこ。', 'Hungry? The burritos at Frijoles are perfect for lunch. By Roppongi Hills.'),
    },
  },
  {
    id: 'afuri',
    area: 'roppongi',
    ja: 'AFURI',
    say: 'アフリ',
    en: 'AFURI (yuzu ramen)',
    needs: ['ramen', 'hungry', 'lunch'],
    pitch: 'a ramen shop right on the crossing, up a few steps; famous light yuzu shio ramen, buy a ticket from the machine; open till 5 am',
    open: ['11:00-05:00'],
    door: 'afuri',
    at: [1137.37, 929.1],
    line: {
      polite: L('ラーメンなら、交差点のAFURIがおすすめです。ゆずのラーメンがさっぱりしておいしいですよ。', 'For ramen, I recommend AFURI on the crossing. The yuzu ramen is light and delicious.'),
      casual: L('ラーメンならAFURIでしょ。交差点のとこ。ゆず塩、さっぱりしててうまいよ。', 'For ramen, AFURI, obviously. On the crossing. The yuzu shio is light and tasty.'),
    },
  },
  {
    id: 'ichiran',
    area: 'roppongi',
    ja: '一蘭',
    en: 'Ichiran (tonkotsu ramen, solo booths)',
    needs: ['ramen', 'hungry'],
    pitch: 'tonkotsu ramen on the 2nd floor, 24 hours, you eat alone in a little booth and fill in an order sheet, so no need to talk',
    open: ['00:00-24:00'],
    door: 'ichiran',
    at: [1084.0, 822.0],
    line: {
      polite: L('一蘭なら24時間やってますよ。一人用の席だから、気楽です。', 'Ichiran is open 24 hours. The seats are for one, so it’s relaxed.'),
      casual: L('一蘭なら24時間やってるよ。一人席だから楽だし。', 'Ichiran’s open 24 hours. Solo seats, so it’s easy.'),
    },
  },
  {
    id: 'freys',
    area: 'roppongi',
    ja: 'フレイズ',
    en: 'Frey’s Famous Pizzeria',
    needs: ['hungry'],
    pitch: 'a little pizzeria with a wood-fired oven; you sit at the high counter facing the pizzaiolo; closed Mondays',
    open: ['11:30-14:30', '17:30-22:00'],
    shut: [0],
    door: 'freys',
    place: 'freys',
    at: [1220.48, 785.69],
    line: {
      polite: L('ピザが好きなら、フレイズがおいしいですよ。石窯で焼いてくれます。', 'If you like pizza, Frey’s is good. They bake it in a wood-fired oven.'),
      casual: L('ピザならフレイズ！石窯のやつ、マジでうまい。', 'For pizza, Frey’s! The wood-fired ones are seriously good.'),
    },
  },
  {
    id: 'gonpachi',
    area: 'roppongi',
    ja: '権八',
    en: 'Gonpachi Nishi-Azabu (izakaya)',
    needs: ['hungry'],
    pitch: 'the big old-style izakaya down the hill in Nishi-Azabu that inspired the Kill Bill fight scene; yakitori and soba, fun for dinner',
    open: ['11:30-03:30'],
    door: 'gonpachi',
    place: 'gonpachi',
    at: [234.9, 838.0],
    line: {
      polite: L('夜ごはんなら、西麻布の権八が楽しいですよ。キル・ビルのお店です。', 'For dinner, Gonpachi in Nishi-Azabu is fun. It’s the Kill Bill restaurant.'),
      casual: L('夜ごはんなら権八！キル・ビルのとこ。坂下りたら西麻布にあるよ。', 'For dinner, Gonpachi! The Kill Bill place. Down the hill in Nishi-Azabu.'),
    },
  },
  {
    id: 'hardrock',
    area: 'roppongi',
    ja: 'ハードロックカフェ',
    en: 'Hard Rock Cafe',
    needs: ['hungry', 'drinks'],
    pitch: 'the Hard Rock Cafe with the giant neon guitar out front; big American burgers, English menus, music',
    open: ['11:30-02:00'],
    door: 'hardrock',
    at: [1147.2, 1190.2],
    line: {
      polite: L('ハンバーガーなら、ハードロックカフェがありますよ。大きいギターの看板です。', 'For burgers, there’s the Hard Rock Cafe. The one with the big guitar sign.'),
      casual: L('ハンバーガーならハードロックカフェ。でっかいギターのとこ。', 'For burgers, Hard Rock Cafe. The place with the huge guitar.'),
    },
  },
  {
    id: 'starbucks',
    area: 'roppongi',
    ja: 'スターバックス 東京ミッドタウン',
    en: 'Starbucks at Tokyo Midtown',
    needs: ['coffee'],
    pitch: 'the Starbucks at Tokyo Midtown, up the main street to the north; good for a coffee or studying',
    open: ['07:00-22:00'],
    door: 'starbucks',
    place: 'starbucks-midtown',
    at: [1121.5, 685.8],
    line: {
      polite: L('コーヒーなら、ミッドタウンのスタバが落ち着きますよ。', 'For coffee, the Starbucks at Midtown is relaxing.'),
      casual: L('コーヒーならミッドタウンのスタバかな。勉強もできるし。', 'For coffee, the Starbucks at Midtown, I guess. You can study there too.'),
    },
  },
  {
    id: 'konbini',
    area: 'roppongi',
    ja: 'セブン-イレブン',
    en: '7-Eleven (crossing, south side)',
    needs: ['konbini', 'hungry'],
    pitch: 'the 7-Eleven just south of the crossing, 24 hours: onigiri, hot snacks, an ATM that takes foreign cards',
    open: ['00:00-24:00'],
    door: 'konbini',
    at: [1143.7, 1084.9],
    line: {
      polite: L('コンビニなら、すぐそこにセブンがありますよ。ATMもあります。', 'For a convenience store, there’s a 7-Eleven right there. It has an ATM too.'),
      casual: L('コンビニ？すぐそこにセブンあるよ。ATMもある。', 'A konbini? There’s a 7-Eleven right there. ATM too.'),
    },
  },
  {
    id: 'donki',
    area: 'roppongi',
    ja: 'ドン・キホーテ',
    say: 'ドンキ',
    en: 'Don Quijote (discount store)',
    needs: ['shopping'],
    pitch: 'Don Quijote, the packed discount store open 24 hours; snacks, souvenirs, costumes, everything',
    open: ['00:00-24:00'],
    door: 'donki',
    at: [1218.4, 1149.2],
    line: {
      polite: L('買い物なら、ドンキがおもしろいですよ。24時間やってます。', 'For shopping, Don Quijote is fun. It’s open 24 hours.'),
      casual: L('買い物ならドンキ！なんでも売ってるし、24時間だよ。', 'For shopping, Donki! They sell everything, and it’s 24 hours.'),
    },
  },
  {
    id: 'wan',
    area: 'roppongi',
    ja: 'ペットスーパーWAN',
    say: 'ワン',
    en: 'Pet Super WAN (puppies in the window)',
    needs: ['pets'],
    pitch: 'a pet shop on the way to Midtown with puppies in the glass window cases; everyone stops to look',
    open: ['12:00-20:00'],
    door: 'wan',
    place: 'roppongi-wan',
    at: [1068.5, 808],
    line: {
      polite: L('ミッドタウンのほうに行く途中のペットショップ、子犬がかわいいですよ。', 'The pet shop on the way to Midtown has the cutest puppies.'),
      casual: L('ミッドタウン行く途中のペットショップ、子犬めっちゃかわいいよ！', 'The pet shop on the way to Midtown has super cute puppies!'),
    },
  },
  {
    id: 'ritz',
    area: 'roppongi',
    ja: 'ザ・リッツ・カールトン',
    say: 'リッツ',
    en: 'The Ritz-Carlton 45F lounge (views)',
    needs: ['view', 'drinks'],
    pitch: 'the Ritz-Carlton’s 45th-floor lounge and bar in Midtown Tower, pricey but amazing views of Tokyo Tower and the whole city, a great date spot',
    open: ['09:00-24:00'],
    door: 'ritz',
    at: [1218.66, 608.01],
    line: {
      polite: L('景色なら、ミッドタウンのリッツの45階がすごいですよ。ちょっと高いですけど。', 'For a view, the 45th floor of the Ritz at Midtown is amazing. A bit pricey, though.'),
      casual: L('夜景ならリッツの45階！ちょっと高いけど、東京タワー見えるよ。', 'For the night view, the Ritz’s 45th floor! A bit pricey, but you can see Tokyo Tower.'),
    },
  },
  {
    id: 'feria',
    area: 'roppongi',
    ja: 'フェリア',
    en: 'Feria (club)',
    needs: ['dancing', 'friends'],
    pitch: 'a five-floor club on the main street; busiest on Friday and Saturday after midnight; ID checked at the door',
    open: ['21:00-05:00'],
    door: 'feria',
    place: 'feria',
    at: [995.6, 793.9],
    line: {
      polite: L('踊りに行くなら、フェリアが有名ですよ。週末の夜が一番にぎやかです。', 'If you want to go dancing, Feria is famous. Weekend nights are the busiest.'),
      casual: L('クラブならフェリアかな。週末の夜、めっちゃ混んでるよ。', 'For a club, Feria, I guess. Weekend nights it’s packed.'),
    },
  },
  {
    id: 'latino',
    area: 'roppongi',
    ja: 'エル・カフェ・ラティーノ',
    say: 'ラティーノ',
    en: 'El Café Latino (salsa)',
    needs: ['dancing', 'friends'],
    pitch: 'a salsa bar with a dance floor in the basement; beginner lesson early in the evening, then everyone dances; very friendly crowd',
    open: ['18:00-02:00'],
    door: 'latino',
    place: 'el-cafe-latino',
    at: [1298.3, 1165.4],
    line: {
      polite: L('ダンスが好きなら、エル・カフェ・ラティーノでサルサが踊れますよ。初心者のレッスンもあります。', 'If you like dancing, you can dance salsa at El Café Latino. They have beginner lessons too.'),
      casual: L('ダンス好き？ラティーノでサルサ踊れるよ。初心者レッスンもあるし。', 'Like dancing? You can do salsa at Latino. There’s a beginners’ lesson too.'),
    },
  },
  {
    id: 'nact',
    area: 'roppongi',
    ja: '国立新美術館',
    en: 'The National Art Center, Tokyo',
    needs: ['sights'],
    pitch: 'the National Art Center with its glass wave front, a short walk west; worth it just for the building; closed Tuesdays',
    open: ['10:00-18:00'],
    shut: [1],
    door: 'nact',
    at: [733.3, 534.3],
    line: {
      polite: L('国立新美術館は、建物だけでも見る価値がありますよ。', 'The National Art Center is worth seeing just for the building.'),
      casual: L('国立新美術館、建物だけでも見に行く価値あるよ。', 'The National Art Center is worth going just to see the building.'),
    },
  },
  {
    id: 'koban',
    area: 'roppongi',
    ja: '六本木交番',
    en: 'Roppongi Kōban (police box)',
    needs: ['help'],
    pitch: 'the police box right on the crossing; the officers help with directions or anything lost',
    open: ['00:00-24:00'],
    place: 'roppongi-koban',
    at: [1095.6, 918.8],
    line: {
      polite: L('困ったら、交差点の交番で聞いてみてください。親切ですよ。', 'If you’re in trouble, try asking at the police box on the crossing. They’re kind.'),
      casual: L('困ったら交差点の交番行けば大丈夫だよ。', 'If you’re stuck, just go to the police box on the crossing.'),
    },
  },
  {
    id: 'residia',
    area: 'roppongi',
    ja: 'レジディア六本木檜町公園',
    say: 'レジディア',
    en: 'Residia Roppongi Hinokichokoen (apartment for rent)',
    needs: ['home'],
    pitch: 'an apartment building by Hinokicho Park, north-east past Midtown, with a vacant flat; the agent from Hinoki Real Estate shows it most days (not Wednesdays)',
    open: ['10:00-19:00'],
    shut: [2],
    door: 'residia',
    at: [1436.9, 550.5],
    line: {
      polite: L('部屋を探しているなら、檜町公園のそばのレジディアに空き部屋がありますよ。', 'If you’re looking for a place, there’s a vacant flat at the Residia by Hinokicho Park.'),
      casual: L('部屋探してるなら、檜町公園の近くのレジディア、空いてるらしいよ。', 'If you’re looking for a place, the Residia near Hinokicho Park has a flat free, apparently.'),
    },
  },
  // ---- Ebisu, Daikanyama, Naka-Meguro ----
  {
    id: 'yokocho',
    area: 'ebisu',
    ja: '恵比寿横丁',
    en: 'Ebisu Yokocho (alley of tiny bars)',
    needs: ['friends', 'drinks', 'hungry'],
    pitch: 'a lantern-lit alley of tiny counter bars and food stalls; packed and loud every night, you end up talking to whoever is next to you',
    open: ['17:00-05:00'],
    door: 'yokocho',
    at: [1511.6, 1510.1],
    line: {
      polite: L('人と話したいなら、恵比寿横丁がいいですよ。隣の人とすぐ仲良くなれます。', 'If you want to talk to people, Ebisu Yokocho is good. You make friends with whoever’s next to you.'),
      casual: L('友達作るなら恵比寿横丁！隣の人とすぐ話せるよ。', 'To make friends, Ebisu Yokocho! You end up talking to the people next to you.'),
    },
  },
  {
    id: 'yebisu',
    area: 'ebisu',
    ja: 'YEBISU BREWERY TOKYO',
    say: 'エビスブルワリー',
    en: 'YEBISU BREWERY TOKYO (beer museum)',
    needs: ['drinks', 'sights'],
    pitch: 'the Yebisu beer brewery and museum at Yebisu Garden Place; fresh beer brewed right there and tasting sets; closed Tuesdays',
    open: ['12:00-20:00'],
    shut: [1],
    door: 'yebisu',
    at: [1397.0, 2157.6],
    line: {
      polite: L('ビールが好きなら、ガーデンプレイスのエビスのブルワリーがおすすめですよ。', 'If you like beer, I recommend the Yebisu brewery at Garden Place.'),
      casual: L('ビール好きならガーデンプレイスのエビスのブルワリー行ってみて！', 'If you like beer, try the Yebisu brewery at Garden Place!'),
    },
  },
  {
    id: 'grub',
    area: 'ebisu',
    ja: 'グッド・オネスト・グラブ',
    say: 'グッドオネストグラブ',
    en: 'Good Honest Grub (brunch)',
    needs: ['hungry', 'lunch'],
    pitch: 'a cozy brunch and burger place; pancakes and big breakfasts, an easy spot for foreigners',
    open: ['11:30-15:00', '18:00-22:30'],
    door: 'grub',
    at: [1786.6, 991.2],
    line: {
      polite: L('お昼なら、グッド・オネスト・グラブのブランチがおいしいですよ。', 'For lunch, the brunch at Good Honest Grub is delicious.'),
      casual: L('ランチならグッド・オネスト・グラブ！ブランチがうまいよ。', 'For lunch, Good Honest Grub! The brunch is great.'),
    },
  },
  {
    id: 'roastery',
    area: 'ebisu',
    ja: 'スターバックス リザーブ ロースタリー',
    say: 'ロースタリー',
    en: 'Starbucks Reserve Roastery (by the Meguro River)',
    needs: ['coffee', 'sights'],
    pitch: 'the huge Starbucks Reserve Roastery by the Meguro River designed by Kengo Kuma, with a giant copper cask inside',
    open: ['07:00-23:00'],
    door: 'roastery',
    at: [341.7, 334.5],
    line: {
      polite: L('コーヒーなら、目黒川のロースタリーがすごいですよ。建物もきれいです。', 'For coffee, the Roastery by the Meguro River is amazing. The building is beautiful too.'),
      casual: L('コーヒーなら目黒川のロースタリー！建物もかっこいいよ。', 'For coffee, the Roastery on the Meguro River! The building’s cool too.'),
    },
  },
  {
    id: 'onibus',
    area: 'ebisu',
    ja: 'オニバスコーヒー',
    say: 'オニバス',
    en: 'ONIBUS COFFEE Nakameguro',
    needs: ['coffee'],
    pitch: 'a tiny old house turned coffee stand by the train tracks in Naka-Meguro; great pour-over',
    open: ['09:00-18:00'],
    door: 'onibus',
    at: [275.8, 1168.9],
    line: {
      polite: L('中目黒のオニバスコーヒー、小さいですけどおいしいですよ。', 'ONIBUS Coffee in Naka-Meguro is small, but really good.'),
      casual: L('中目黒のオニバス、ちっちゃいけどコーヒーうまいよ。', 'ONIBUS in Naka-Meguro is tiny, but the coffee’s great.'),
    },
  },
  {
    id: 'tsite',
    area: 'ebisu',
    ja: '代官山 蔦屋書店',
    say: 'ツタヤ',
    en: 'Daikanyama Tsutaya Books (T-Site)',
    needs: ['learn', 'coffee', 'sights'],
    pitch: 'the beautiful Tsutaya bookshop at Daikanyama T-Site; magazines from everywhere, armchairs, a lounge bar upstairs; open late',
    open: ['07:00-02:00'],
    door: 'tsite',
    at: [819.2, 771.8],
    line: {
      polite: L('代官山の蔦屋書店、ゆっくりできますよ。日本語の本もいっぱいあります。', 'Tsutaya Books in Daikanyama is relaxing. Lots of Japanese books too.'),
      casual: L('代官山のツタヤ、ゆっくりできるよ。雑誌とかいっぱいある。', 'Tsutaya in Daikanyama is chill. Tons of magazines and stuff.'),
    },
  },
  {
    id: 'unit',
    area: 'ebisu',
    ja: 'UNIT',
    say: 'ユニット',
    en: 'UNIT (live music club, Daikanyama)',
    needs: ['dancing'],
    pitch: 'a basement live music venue and club in Daikanyama; gigs in the evening, club nights on Fridays',
    open: ['18:00-05:00'],
    door: 'unit',
    at: [854.4, 1105.2],
    line: {
      polite: L('音楽が好きなら、代官山のUNITでライブが見られますよ。', 'If you like music, you can see live shows at UNIT in Daikanyama.'),
      casual: L('音楽好きなら代官山のUNIT！ライブやってるよ。', 'If you like music, UNIT in Daikanyama! They have gigs.'),
    },
  },
  {
    id: 'asakura',
    area: 'ebisu',
    ja: '旧朝倉家住宅',
    en: 'Kyu Asakura House (old wooden house and garden)',
    needs: ['sights'],
    pitch: 'a 1919 wooden mansion with a quiet Japanese garden in Daikanyama; ¥100 to get in; closed Mondays',
    open: ['10:00-16:30'],
    shut: [0],
    door: 'asakura',
    at: [742.0, 808.0],
    line: {
      polite: L('静かなところなら、旧朝倉家住宅のお庭がきれいですよ。', 'For somewhere quiet, the garden at Kyu Asakura House is beautiful.'),
      casual: L('静かなとこなら、旧朝倉家住宅の庭、きれいだよ。', 'For somewhere quiet, the garden at Kyu Asakura House is pretty.'),
    },
  },
]

export const tipById = (id: string) => TIPS.find((t) => t.id === id)

// ---- Open now? ----

const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

/** Open at this Tokyo weekday (0 = Monday) and minute, and when it next opens. */
export function openAt(t: PlaceTip, day: number, minute: number): { open: boolean; opens?: string } {
  for (const span of t.open) {
    const [a, b] = span.split('-').map(mins)
    const end = b <= a ? b + 1440 : b
    // Tonight's span, or last night's still running past midnight.
    if (!t.shut?.includes(day) && minute >= a && minute < end) return { open: true }
    const prev = (day + 6) % 7
    if (end > 1440 && !t.shut?.includes(prev) && minute + 1440 >= a && minute + 1440 < end) return { open: true }
  }
  const today = !t.shut?.includes(day) && t.open.map((s) => s.split('-')[0]).find((s) => mins(s) > minute)
  return { open: false, opens: today ? `today at ${today}` : t.shut?.includes((day + 1) % 7) ? 'another day' : `tomorrow at ${t.open[0].split('-')[0]}` }
}

// ---- Where things are (App.tsx keeps this up to date) ----

/** `offset`: the game clock's lead on real time (?time, ?day), in ms. */
export const tipsWorld: { map: GameMap | null; doors: InteriorPlace[]; area: string; offset: number } = { map: null, doors: [], area: 'roppongi', offset: 0 }

/** Where a place is now: its door if loaded, else the map's curated spot,
 *  else the tested spot. Phone shops: the nearest carrier shop the map
 *  has loaded, when there is one. */
export function spotOf(t: PlaceTip, from?: { x: number; y: number }): { x: number; y: number; ja?: string } | null {
  const w = tipsWorld
  if (t.id === 'phone-shop' && w.map && from) {
    let best: { x: number; y: number; ja: string } | null = null
    let bd = 260
    for (const tile of w.map.tiles.values())
      for (const p of tile.pois) {
        if (p.kind !== 'shop' || !PHONE_SHOP.test(`${p.name} ${p.nameEn ?? ''}`)) continue
        const d = Math.hypot(p.x - from.x, p.y - from.y)
        if (d < bd) {
          bd = d
          best = { x: p.x, y: p.y, ja: p.name }
        }
      }
    if (best) return best
  }
  const door = t.door ? w.doors.find((d) => d.id === t.door) : undefined
  if (door) return { x: door.x, y: door.y }
  const place = t.place ? w.map?.places?.find((p) => p.id === t.place) : undefined
  if (place) return { x: place.x, y: place.y }
  return t.at ? { x: t.at[0], y: t.at[1] } : null
}

// ---- Which to bring up ----

/** A place as the person in the chat sees it: how far, which way, open or not. */
export interface TipHere {
  id: string
  ja: string
  en: string
  needs: Need[]
  pitch: string
  /** Meters from where they stand, and the walk in minutes. */
  m: number
  /** Which way, as a compass point on the map (map up = north). */
  way: string
  open: boolean
  opens?: string
  x: number
  y: number
}

const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']

/** The places worth mentioning from here: open ones first, nearest first,
 *  at most `n`, skipping the one you're standing in. Phone and school are
 *  always kept when the player is new, so a local can steer them there. */
export function tipsNear(at: { x: number; y: number }, day: number, minute: number, opts: { n?: number; keep?: Need[] } = {}): TipHere[] {
  const n = opts.n ?? 7
  const all: TipHere[] = []
  for (const t of TIPS) {
    if (t.area !== tipsWorld.area) continue
    const s = spotOf(t, at)
    if (!s) continue
    const dx = s.x - at.x
    const dy = s.y - at.y
    const m = Math.hypot(dx, dy)
    if (m < 14 || m > 2200) continue
    const o = openAt(t, day, minute)
    const bearing = (Math.atan2(dx, -dy) + 2 * Math.PI) % (2 * Math.PI)
    all.push({ id: t.id, ja: s.ja ?? t.ja, en: t.en, needs: t.needs, pitch: t.pitch, m: Math.round(m), way: WAYS[Math.round(bearing / (Math.PI / 4)) % 8], open: o.open, opens: o.opens, x: s.x, y: s.y })
  }
  // Nearby and open beats far or shut; a long walk counts against it.
  const score = (h: TipHere) => h.m + (h.open ? 0 : 600)
  all.sort((a, b) => score(a) - score(b))
  const keep = all.filter((h) => opts.keep?.some((k) => h.needs.includes(k)))
  const out = [...keep.slice(0, 2)]
  for (const h of all) if (out.length < n && !out.includes(h)) out.push(h)
  return out
}

/** "about 120 m north-east, a 2-minute walk", for the AI. */
export function tipDistance(h: Pick<TipHere, 'm' | 'way'>) {
  if (h.m < 60) return `right nearby, ${h.way}`
  const walk = Math.max(1, Math.round(h.m / 80))
  return `about ${Math.round(h.m / 10) * 10} m ${h.way}, a ${walk}-minute walk`
}

// ---- Without live AI: what you said, as a need ----

const NEEDS: [Need, RegExp][] = [
  ['phone', /携帯|けいたい|ケータイ|スマホ|電話|でんわ|シム|SIM|phone|ソフトバンク|ドコモ/i],
  ['learn', /日本語.*(勉強|べんきょう|習|なら|学)|勉強|べんきょう|学校|がっこう|習いたい|ならいたい|study|school|learn/i],
  ['friends', /友達|ともだち|知り合|しりあ|出会|であ|仲間|なかま|人と.*話|meet|friend/i],
  ['dancing', /踊|おど|ダンス|クラブ|サルサ|dance|club|salsa/i],
  ['ramen', /ラーメン|らーめん|ramen/i],
  ['coffee', /コーヒー|こーひー|カフェ|かふぇ|喫茶|coffee|cafe/i],
  ['drinks', /ビール|びーる|飲み|のみ|お酒|おさけ|バー|居酒屋|いざかや|beer|bar|drink/i],
  ['lunch', /昼|ひる|ランチ|lunch/i],
  ['hungry', /お腹|おなか|腹減|はらへ|すいた|空いた|ごはん|ご飯|食べ|たべ|hungry|food|eat/i],
  ['konbini', /コンビニ|ATM|エーティーエム|konbini/i],
  ['shopping', /買い物|かいもの|お土産|おみやげ|shopping|souvenir/i],
  ['pets', /犬|いぬ|子犬|こいぬ|猫|ねこ|ペット|dog|puppy|pet/i],
  ['view', /景色|けしき|夜景|やけい|眺め|ながめ|view/i],
  ['sights', /見どころ|みどころ|観光|かんこう|美術館|びじゅつかん|sightseeing|museum/i],
  ['home', /部屋|へや|アパート|マンション|住む|すむ|住みたい|引っ越|ひっこ|apartment|flat|live/i],
  ['help', /困|こま|なくし|落とし|おとし|警察|けいさつ|交番|こうばん|lost|police/i],
]

/** The need in what they said, if there is one. */
export function needOf(text: string): Need | null {
  const t = text.replace(/\s/g, '')
  for (const [need, re] of NEEDS) if (re.test(t)) return need
  return null
}

/** A place named in what they said ("フリホーレスはどこですか？"). */
export function namedIn(text: string, here: TipHere[]): TipHere | null {
  const t = text.replace(/[\s・]/g, '').toLowerCase()
  return (
    here.find((h) => {
      const tip = tipById(h.id)
      const names = [tip?.ja, tip?.say, tip?.en.split(' (')[0], h.ja].filter(Boolean) as string[]
      return names.some((n) => {
        const k = n.replace(/[\s・’']/g, '').toLowerCase()
        return k.length >= 2 && t.includes(k)
      })
    }) ?? null
  )
}

/** The best place here for a need. */
export function pickFor(need: Need, here: TipHere[]) {
  // A place that's mainly for it (its first need) beats one that also
  // does it: "hungry" gets a lunch spot, not "for ramen, ...".
  const main = (h: TipHere) => h.needs[0] === need || (need === 'hungry' && h.needs[0] === 'lunch')
  return (
    here.find((h) => main(h) && h.open) ??
    here.find((h) => h.needs.includes(need) && h.open) ??
    here.find((h) => main(h)) ??
    here.find((h) => h.needs.includes(need)) ??
    null
  )
}

/** Every stock place line, for the voice scripts. */
export const tipLines = () => TIPS.flatMap((t) => [t.line.polite, t.line.casual])

// ---- The way there ----

export interface Guide {
  id: string
  ja: string
  en: string
  x: number
  y: number
  /** Who pointed the way. */
  by: string
  at: number
}

/** Where someone pointed you, until you get there (or it gets old). */
export const useGuide = create<{ guide: Guide | null }>(() => ({ guide: null }))

/** How close counts as there, and how long a pointer lasts. */
export const GUIDE_REACHED = 16
export const GUIDE_MS = 25 * 60_000

export function pointTo(h: Pick<TipHere, 'id' | 'ja' | 'en' | 'x' | 'y'>, by: string) {
  useGuide.setState({ guide: { id: h.id, ja: h.ja, en: h.en, x: h.x, y: h.y, by, at: Date.now() } })
}

export const clearGuide = () => useGuide.setState({ guide: null })
