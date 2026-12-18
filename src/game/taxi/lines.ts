// What's said in a taxi: the drivers, where they'll take you, and the
// little scenes of a ride (どちらまで？, the weather, where you're from, a
// shortcut, the fare, the receipt), each a beat of the driver's lines and,
// sometimes, a choice of what you say back. All scripted and pre-voiced
// (scripts/street-lines.mjs → Voice lines), so a ride costs nothing; ask
// the driver anything else and it's a live chat (TaxiPanel).
//
// How Tokyo taxi drivers talk: polite です/ます with customers and a lot of
// set phrases (かしこまりました, ご乗車ありがとうございます, 〜でよろしいですか),
// softened with ねえ/ね when they chat. Most rides are near silent; the
// chatty drivers talk more. Facts: rear left door opened for you by the
// driver (on the JPN Taxi it slides), a payment screen on the back of the
// passenger seat, IC cards accepted, 2割増 from 22:00 to 5:00.
import type { ApproachLine } from '../life'

export interface Line {
  ja: string
  en: string
}
/** Something the player can say, and what the driver says to it. */
export interface Reply extends Line {
  then?: Line[]
  /** Something it changes (the route, after a shortcut question). */
  does?: 'backstreets' | 'main'
}
/** The driver says `say`, in turn; then, if there's `ask`, the player
 *  picks a reply. */
export interface Beat {
  say: Line[]
  ask?: Reply[]
}

export type DriverId = 'tanaka' | 'sasaki' | 'yamaguchi' | 'kobayashi'

export interface Driver {
  id: DriverId
  family: string
  given: string
  /** Reading, for the ID card on the dashboard. */
  kana: string
  nameEn: string
  age: number
  female: boolean
  /** One of the game's voices (voices.ts). */
  voice: string
  /** 0 hardly says a word, 1 talks the whole way. */
  chatty: number
  /** Uses the car navigation's voice directions. */
  navi: boolean
  /** For the live chat (npc-prompt): who they are. */
  personality: string
  occupation: string
  topics: string[]
  look: { skin: string; hair: string; hairColor: string; glasses: 'none' | 'round' | 'square'; build: 'slim' | 'average' | 'sturdy' }
}

export const DRIVERS: Driver[] = [
  {
    id: 'tanaka',
    family: '田中',
    given: '茂',
    kana: 'たなか しげる',
    nameEn: 'Shigeru Tanaka',
    age: 63,
    female: false,
    voice: '麒ヶ島宗麟',
    chatty: 0.9,
    navi: false,
    personality: 'warm, talkative old-school Tokyo taxi driver with 30+ years on the road; grew up in Sumida (shitamachi), loves the Yomiuri Giants and enka, remembers Roppongi in the bubble years; proud he never needs the navigation',
    occupation: 'taxi driver for かえる交通 (Kaeru Kotsu), driving in central Tokyo for over thirty years',
    topics: ['how Roppongi has changed since the bubble era', 'baseball (the Giants)', 'the best routes through Minato', 'old Tokyo'],
    look: { skin: '#e8b98e', hair: 'side', hairColor: '#b8b2a8', glasses: 'square', build: 'sturdy' },
  },
  {
    id: 'sasaki',
    family: '佐々木',
    given: '恵子',
    kana: 'ささき けいこ',
    nameEn: 'Keiko Sasaki',
    age: 48,
    female: true,
    voice: '東北イタコ',
    chatty: 0.65,
    navi: false,
    personality: 'kind, careful driver; worked at a department store for years before becoming a taxi driver eight years ago because she loves driving; mother of a high-school son who is studying English; knows every good noodle shop in the area',
    occupation: 'taxi driver for かえる交通 (Kaeru Kotsu), formerly department store staff',
    topics: ['good places to eat around Roppongi and Azabu-Juban', 'being a woman taxi driver', 'her son studying English'],
    look: { skin: '#f2c9a0', hair: 'bob', hairColor: '#2a211c', glasses: 'none', build: 'average' },
  },
  {
    id: 'yamaguchi',
    family: '山口',
    given: '健二',
    kana: 'やまぐち けんじ',
    nameEn: 'Kenji Yamaguchi',
    age: 41,
    female: false,
    voice: '青山龍星',
    chatty: 0.45,
    navi: true,
    personality: 'calm, efficient professional who knows every back street (裏道) and traffic pattern; curious about foreign passengers and quietly studying English himself',
    occupation: 'taxi driver for かえる交通 (Kaeru Kotsu), twelve years on the job',
    topics: ['shortcuts and traffic', 'foreign visitors to Tokyo', 'learning English'],
    look: { skin: '#eec19a', hair: 'short', hairColor: '#1a1412', glasses: 'none', build: 'slim' },
  },
  {
    id: 'kobayashi',
    family: '小林',
    given: '翔太',
    kana: 'こばやし しょうた',
    nameEn: 'Shota Kobayashi',
    age: 27,
    female: false,
    voice: '雀松朱司',
    chatty: 0.2,
    navi: true,
    personality: 'quiet, polite and a little nervous; only a year into the job after working at a convenience store in Saitama; follows the car navigation closely and apologises a lot',
    occupation: 'taxi driver for かえる交通 (Kaeru Kotsu), in his first year',
    topics: ['being new to the job', 'Saitama', 'the car navigation'],
    look: { skin: '#f6d3b3', hair: 'short', hairColor: '#2a211c', glasses: 'round', build: 'slim' },
  },
]

/** The car navigation's voice (カーナビ): one of the game's voices. */
export const NAVI_VOICE = '九州そら'

/** The taxi company, on the roof lamp (行灯), the doors and the receipt:
 *  made up (帰る, "go home", and the KAERU card's frog). */
export const COMPANY = { ja: 'かえる交通', en: 'Kaeru Kotsu' }

export interface Dest {
  id: string
  /** What it's called, as a driver would hear it. */
  ja: string
  en: string
  /** Where to pull up (map meters, roppongi): beside the road the car
   *  stops on. */
  at: [number, number]
  /** You: "…までお願いします。" */
  ask: Line
  /** The driver's answer. */
  ok: Line[]
  /** A follow-up question or remark, sometimes. */
  extra?: Beat
  /** Off this map: `at` is where the cab drives out of it, and the ride
   *  goes on in another area, pulling up at its destination `to`. The
   *  stretch in between isn't drawn: it's `meters` on the meter, `crawl`
   *  seconds stuck at lights, and about `minutes` of the player's time
   *  (shown as a caption). */
  away?: { area: string; to: string; meters: number; crawl: number; minutes: number }
}

const L = (ja: string, en: string): Line => ({ ja, en })
const R = (ja: string, en: string, then?: Line[], does?: Reply['does']): Reply => ({ ja, en, then, does })

export const DESTS: Dest[] = [
  {
    id: 'crossing',
    ja: '六本木交差点',
    en: 'Roppongi Crossing',
    at: [1070.5, 971.5],
    ask: L('六本木の交差点までお願いします。', 'To Roppongi Crossing, please.'),
    ok: [L('六本木の交差点ですね。かしこまりました。', 'Roppongi Crossing. Certainly.')],
    extra: { say: [L('アマンドの前あたりでよろしいですか？', 'Is around the front of ALMOND all right?')], ask: [R('はい、お願いします。', 'Yes, please.', [L('かしこまりました。', 'Certainly.')])] },
  },
  {
    id: 'hills',
    ja: '六本木ヒルズ',
    en: 'Roppongi Hills',
    at: [690, 1226],
    ask: L('六本木ヒルズまでお願いします。', 'To Roppongi Hills, please.'),
    ok: [L('六本木ヒルズですね。かしこまりました。', 'Roppongi Hills. Certainly.')],
    extra: { say: [L('ヒルズは、けやき坂の方でよろしいですか？', 'For Hills, is the Keyakizaka side all right?')], ask: [R('はい、お願いします。', 'Yes, please.', [L('かしこまりました。', 'Certainly.')]), R('どこでも大丈夫です。', 'Anywhere is fine.', [L('では、けやき坂の方に着けますね。', 'Then I’ll pull up on the Keyakizaka side.')])] },
  },
  {
    id: 'midtown',
    ja: '東京ミッドタウン',
    en: 'Tokyo Midtown',
    at: [1030, 676],
    ask: L('東京ミッドタウンまでお願いします。', 'To Tokyo Midtown, please.'),
    ok: [L('ミッドタウンですね。かしこまりました。', 'Midtown. Certainly.')],
    extra: { say: [L('外苑東通りの、正面の方に着けますね。', 'I’ll pull up at the front, on Gaien-Higashi-dori.')] },
  },
  {
    id: 'nact',
    ja: '国立新美術館',
    en: 'The National Art Center, Tokyo',
    at: [725, 380],
    ask: L('国立新美術館までお願いします。', 'To the National Art Center, please.'),
    ok: [L('新美術館ですね。かしこまりました。', 'The National Art Center. Certainly.')],
    extra: {
      say: [L('展覧会ですか？', 'Going to an exhibition?')],
      ask: [R('はい、見に行きます。', 'Yes, I’m going to see one.', [L('いいですねえ。あの建物、中もすてきですよ。', 'Lovely. That building is beautiful inside, too.')]), R('いえ、友達と待ち合わせです。', 'No, I’m meeting a friend.', [L('そうですか。乃木坂の駅からも近いですからね。', 'I see. It’s close to Nogizaka Station, too.')])],
    },
  },
  {
    id: 'park',
    ja: '檜町公園',
    en: 'Hinokicho Park',
    at: [1300, 640],
    ask: L('檜町公園までお願いします。', 'To Hinokicho Park, please.'),
    ok: [L('檜町公園ですね。ミッドタウンの裏の。かしこまりました。', 'Hinokicho Park, behind Midtown. Certainly.')],
  },
  {
    id: 'hikawa',
    ja: '氷川神社',
    en: 'Akasaka Hikawa Shrine',
    at: [1588, 640],
    ask: L('赤坂の氷川神社までお願いします。', 'To Hikawa Shrine in Akasaka, please.'),
    ok: [L('氷川神社ですね。かしこまりました。', 'Hikawa Shrine. Certainly.')],
    extra: { say: [L('あそこは静かで、いいところですよね。', 'It’s a nice, quiet place, isn’t it.')] },
  },
  {
    id: 'itchome',
    ja: '六本木一丁目駅',
    en: 'Roppongi-itchome Station',
    at: [1700, 1088],
    ask: L('六本木一丁目の駅までお願いします。', 'To Roppongi-itchome Station, please.'),
    ok: [L('六本木一丁目の駅ですね。かしこまりました。', 'Roppongi-itchome Station. Certainly.')],
  },
  {
    id: 'azabudai',
    ja: '麻布台ヒルズ',
    en: 'Azabudai Hills',
    at: [1604, 1478],
    ask: L('麻布台ヒルズまでお願いします。', 'To Azabudai Hills, please.'),
    ok: [L('麻布台ヒルズですね。かしこまりました。', 'Azabudai Hills. Certainly.')],
    extra: { say: [L('あそこは、できてからずいぶん人が増えましたよ。', 'It’s got a lot busier since it opened.')] },
  },
  {
    id: 'nishiazabu',
    ja: '西麻布交差点',
    en: 'Nishi-Azabu Crossing',
    at: [222, 845],
    ask: L('西麻布の交差点までお願いします。', 'To Nishi-Azabu Crossing, please.'),
    ok: [L('西麻布の交差点ですね。かしこまりました。', 'Nishi-Azabu Crossing. Certainly.')],
    extra: { say: [L('権八さんの方ですか？', 'Going to Gonpachi?')], ask: [R('はい、そうです。', 'Yes, that’s right.', [L('いいですねえ。あそこは外国のお客様にも人気ですよ。', 'Nice. It’s popular with visitors from abroad, too.')]), R('いえ、ちょっと散歩です。', 'No, just going for a walk.', [L('そうですか。あの辺は、おしゃれなお店が多いですよ。', 'I see. There are lots of stylish shops around there.')])] },
  },
  {
    id: 'nogizaka',
    ja: '乃木坂駅',
    en: 'Nogizaka Station',
    at: [800, 357],
    ask: L('乃木坂の駅までお願いします。', 'To Nogizaka Station, please.'),
    ok: [L('乃木坂の駅ですね。かしこまりました。', 'Nogizaka Station. Certainly.')],
  },
]

/** Places on another map, for a ride from Roppongi. The cab heads out
 *  west along Roppongi-dori past Nishi-Azabu (as drivers do for Ebisu and
 *  Naka-meguro: on via Gaien-nishi-dori and Hiro-o, or Shibuya); the rest
 *  of the way is skipped, and the ride picks up near the place on the
 *  Ebisu map. About 4.8 km to Naka-meguro, 3.6 km to Ebisu. */
const FROM_ROPPONGI: Dest[] = [
  {
    id: 'nakameguro',
    ja: '中目黒駅',
    en: 'Naka-meguro Station',
    at: [48, 818],
    ask: L('中目黒の駅までお願いします。', 'To Naka-meguro Station, please.'),
    ok: [L('中目黒の駅ですね。かしこまりました。', 'Naka-meguro Station. Certainly.')],
    extra: {
      say: [L('中目黒ですと、十五分くらいですね。', 'To Naka-meguro, that’s about fifteen minutes.')],
      ask: [
        R('お願いします。', 'Thank you.', [L('かしこまりました。', 'Certainly.')]),
        R('目黒川を見に行くんです。', 'I’m going to see the Meguro River.', [L('いいですねえ。春は桜がすごいですけど、川沿いは一年中いい雰囲気ですよ。', 'Lovely. The cherry blossoms are amazing in spring, but the riverside is nice all year round.')]),
      ],
    },
    away: { area: 'ebisu', to: 'nakameguro', meters: 3400, crawl: 100, minutes: 15 },
  },
  {
    id: 'ebisu',
    ja: '恵比寿駅',
    en: 'Ebisu Station',
    at: [48, 818],
    ask: L('恵比寿の駅までお願いします。', 'To Ebisu Station, please.'),
    ok: [L('恵比寿の駅ですね。かしこまりました。', 'Ebisu Station. Certainly.')],
    extra: { say: [L('西口の方でよろしいですか？', 'Is the west exit all right?')], ask: [R('はい、お願いします。', 'Yes, please.', [L('かしこまりました。', 'Certainly.')])] },
    away: { area: 'ebisu', to: 'ebisu-station', meters: 2300, crawl: 80, minutes: 12 },
  },
]

/** Where a taxi goes from the Ebisu map (map meters, ebisu). Roppongi is
 *  off the map: out along Roppongi-dori toward Shibuya's end, and the ride
 *  picks up again near Roppongi Crossing. */
export const EBISU_DESTS: Dest[] = [
  {
    id: 'nakameguro',
    ja: '中目黒駅',
    en: 'Naka-meguro Station',
    at: [444, 1150],
    ask: L('中目黒の駅までお願いします。', 'To Naka-meguro Station, please.'),
    ok: [L('中目黒の駅ですね。かしこまりました。', 'Naka-meguro Station. Certainly.')],
    extra: { say: [L('山手通り側の、正面口の前に着けますね。', 'I’ll pull up at the main entrance, on the Yamate-dori side.')] },
  },
  {
    id: 'ebisu-station',
    ja: '恵比寿駅',
    en: 'Ebisu Station',
    at: [1307, 1555],
    ask: L('恵比寿の駅までお願いします。', 'To Ebisu Station, please.'),
    ok: [L('恵比寿の駅ですね。かしこまりました。', 'Ebisu Station. Certainly.')],
    extra: { say: [L('西口のロータリーに着けますね。', 'I’ll pull into the west exit rotary.')] },
  },
  {
    id: 'tsite',
    ja: '代官山T-SITE',
    en: 'Daikanyama T-Site',
    at: [845, 790],
    ask: L('代官山のT-SITEまでお願いします。', 'To Daikanyama T-Site, please.'),
    ok: [L('代官山の蔦屋さんですね。かしこまりました。', 'The Tsutaya in Daikanyama. Certainly.')],
  },
  {
    id: 'garden',
    ja: '恵比寿ガーデンプレイス',
    en: 'Yebisu Garden Place',
    at: [1254, 2150],
    ask: L('恵比寿ガーデンプレイスまでお願いします。', 'To Yebisu Garden Place, please.'),
    ok: [L('ガーデンプレイスですね。かしこまりました。', 'Garden Place. Certainly.')],
  },
  {
    id: 'yokocho',
    ja: '恵比寿横丁',
    en: 'Ebisu Yokocho',
    at: [1505, 1510],
    ask: L('恵比寿横丁までお願いします。', 'To Ebisu Yokocho, please.'),
    ok: [L('横丁ですね。駅のすぐそばですね。かしこまりました。', 'The yokocho. Right by the station. Certainly.')],
  },
  {
    id: 'grub',
    ja: 'グッド・オネスト・グラブ',
    en: 'Good Honest Grub',
    at: [1787, 991],
    ask: L('恵比寿東のグッド・オネスト・グラブまでお願いします。', 'To Good Honest Grub in Ebisu-higashi, please.'),
    ok: [L('住宅街の方ですね。かしこまりました。', 'Over in the residential streets. Certainly.')],
  },
  {
    id: 'unit',
    ja: '代官山UNIT',
    en: 'UNIT Daikanyama',
    at: [854, 1105],
    ask: L('代官山のUNITまでお願いします。', 'To UNIT in Daikanyama, please.'),
    ok: [L('ライブハウスのUNITですね。かしこまりました。', 'UNIT, the live house. Certainly.')],
  },
  {
    id: 'asakura',
    ja: '旧朝倉家住宅',
    en: 'Kyu Asakura House',
    at: [742, 808],
    ask: L('旧朝倉家住宅までお願いします。', 'To the Kyu Asakura House, please.'),
    ok: [L('旧山手通りの、古いお屋敷ですね。かしこまりました。', 'The old mansion on Kyu-Yamate-dori. Certainly.')],
  },
  {
    id: 'roastery',
    ja: 'スターバックス リザーブ ロースタリー',
    en: 'Starbucks Reserve Roastery',
    at: [347, 351],
    ask: L('目黒川のスターバックスのロースタリーまでお願いします。', 'To the Starbucks Roastery on the Meguro River, please.'),
    ok: [L('川沿いの大きいスタバですね。かしこまりました。', 'The big Starbucks by the river. Certainly.')],
  },
  {
    id: 'onibus',
    ja: 'オニバスコーヒー',
    en: 'ONIBUS COFFEE Nakameguro',
    at: [276, 1169],
    ask: L('中目黒のオニバスコーヒーまでお願いします。', 'To ONIBUS COFFEE in Naka-meguro, please.'),
    ok: [L('中目黒の駅の裏の方ですね。かしこまりました。', 'Behind Naka-meguro Station. Certainly.')],
  },
  {
    id: 'crossing',
    ja: '六本木交差点',
    en: 'Roppongi Crossing',
    at: [1985, 422],
    ask: L('六本木の交差点までお願いします。', 'To Roppongi Crossing, please.'),
    ok: [L('六本木の交差点ですね。かしこまりました。', 'Roppongi Crossing. Certainly.')],
    extra: { say: [L('六本木通りで、二十分くらいですね。', 'Along Roppongi-dori, about twenty minutes.')] },
    away: { area: 'roppongi', to: 'crossing', meters: 2700, crawl: 120, minutes: 20 },
  },
]

DESTS.unshift(...FROM_ROPPONGI)

/** The places a driver knows, by map. */
export const DESTS_BY_AREA: Record<string, Dest[]> = { roppongi: DESTS, ebisu: EBISU_DESTS }

/** Off the map: the long middle of the ride, as a caption. */
export const AWAY_CAPTION = (minutes: number) => ({ ja: `${minutes}分後…`, en: `${minutes} minutes later…` })

/** The set lines of every ride, in every driver's voice. */
export const SET = {
  door: [L('どうぞ。', 'Please, get in.')],
  greet: [L('ご乗車ありがとうございます。どちらまで行かれますか？', 'Thank you for riding with us. Where are you headed?'), L('ありがとうございます。どちらまでですか？', 'Thank you. Where to?')],
  belt: [L('シートベルトのご着用をお願いいたします。', 'Please fasten your seat belt.')],
  short: {
    say: [] as Line[],
    ask: [R('近くてすみません。', 'Sorry it’s so close.', [L('いえいえ、とんでもないです。', 'Oh no, not at all.')]), R('お願いします。', 'Thank you.')],
  } as Beat,
  route: {
    say: [L('道順のご希望はございますか？', 'Do you have a preferred route?')],
    ask: [R('お任せします。', 'I’ll leave it to you.', [L('かしこまりました。', 'Certainly.')]), R('大通りでお願いします。', 'The main roads, please.', [L('かしこまりました。大通りで行きますね。', 'Certainly. I’ll take the main roads.')], 'main')],
  } as Beat,
  nearly: [L('このあたりでよろしいですか？', 'Is around here all right?')],
  stopHere: [R('はい、ここで大丈夫です。', 'Yes, here is fine.', [L('かしこまりました。', 'Certainly.')]), R('もう少し先までお願いします。', 'A little further, please.', [L('はい。', 'Sure.')])],
  stopping: [L('はい、こちらで止めますね。', 'Sure, I’ll stop here.')],
  howPay: [L('お支払いはどうなさいますか？', 'How would you like to pay?')],
  payWith: [R('ICカードでお願いします。', 'By IC card, please.'), R('カードで。', 'Card.')],
  tap: [L('はい、そちらの画面にタッチをお願いします。', 'Sure, please touch your card to that screen.')],
  paid: [L('はい、ありがとうございます。', 'Thank you very much.')],
  low: [L('あ、残高が足りないみたいですね。', 'Ah, it looks like there isn’t enough on the card.')],
  receipt: {
    say: [L('領収書はご入用ですか？', 'Would you like a receipt?')],
    ask: [R('お願いします。', 'Yes, please.', [L('はい、こちらです。', 'Here you are.')]), R('大丈夫です。', 'I’m fine, thanks.')],
  } as Beat,
  /** Back on the map after the long middle of a ride. */
  almost: [L('お待たせしました。もうすぐ着きますよ。', 'Thanks for waiting. We’re nearly there.')],
  bye: [L('お忘れ物のないよう、お気をつけて。ありがとうございました。', 'Mind you don’t leave anything behind. Thank you very much.'), L('ありがとうございました。お気をつけて。', 'Thank you very much. Take care.')],
}

/** You, partway through a ride: let me out here. */
export const LET_ME_OUT = L('すみません、ここで止めてください。', 'Excuse me, please stop here.')

/** "¥1,200 please": the fare, as the driver says it. Voiced for every fare
 *  up to FARE_LINES_UP_TO; past that the browser's voice says it. */
export const fareLine = (yen: number): Line => ({ ja: `${yen.toLocaleString('ja-JP')}円になります。`, en: `That’ll be ¥${yen.toLocaleString('en-US')}.` })
export const FARE_LINES_UP_TO = 3000

/** The car navigation. */
export const NAVI = {
  start: L('ルート案内を開始します。', 'Starting route guidance.'),
  right: L('まもなく、右方向です。', 'Turn right soon.'),
  left: L('まもなく、左方向です。', 'Turn left soon.'),
  end: L('目的地周辺です。音声案内を終了します。', 'You are near your destination. Ending voice guidance.'),
}

/** What the ride is like, for picking its scenes. */
export interface RideCtx {
  hour: number
  month: number
  rain: boolean
  driver: DriverId
  /** Route length, meters. */
  meters: number
}

export interface Scene {
  id: string
  /** Only this driver says it (their own story), else anyone. */
  who?: DriverId
  fits: (c: RideCtx) => boolean
  beats: Beat[]
}

const busy = (h: number) => (h >= 7.5 && h < 10) || (h >= 16.5 && h < 20)
const night = (h: number) => h >= 21 || h < 4

/** The scenes a ride can have, between setting off and arriving. */
export const SCENES: Scene[] = [
  {
    id: 'rain',
    fits: (c) => c.rain,
    beats: [{ say: [L('雨、なかなか止みませんね。', 'This rain just won’t stop, will it.')], ask: [R('本当ですね。', 'It really won’t.', [L('こういう日は、タクシーがよく使われるんですよ。', 'Days like this, a lot of people take taxis.')]), R('傘を忘れちゃいました。', 'I forgot my umbrella.', [L('あらら。コンビニで買えますけど、もったいないですよねえ。', 'Oh dear. You can buy one at a konbini, but it feels like a waste, doesn’t it.')])] }],
  },
  {
    id: 'hot',
    fits: (c) => !c.rain && c.month >= 6 && c.month <= 9,
    beats: [{ say: [L('今日も暑いですねえ。', 'Another hot one today, isn’t it.')], ask: [R('暑いですね。', 'It’s hot.', [L('車の中は涼しいので、ゆっくりしてください。', 'It’s cool in the car, so relax.')]), R('日本の夏は大変です。', 'Japanese summers are tough.', [L('湿気がすごいですからね。慣れるまで大変でしょう。', 'It’s the humidity. Must be hard until you get used to it.')])] }],
  },
  {
    id: 'cold',
    fits: (c) => !c.rain && (c.month === 12 || c.month <= 2),
    beats: [{ say: [L('今日は冷えますねえ。', 'It’s cold today, isn’t it.')], ask: [R('寒いですね。', 'It’s cold.', [L('寒かったら、おっしゃってください。暖房、強くしますので。', 'If you’re cold, just say. I’ll turn the heater up.')]), R('でも、車の中はあったかいです。', 'But it’s warm in the car.', [L('よかったです。外は風が冷たいですからね。', 'Good. The wind’s cold out there.')])] }],
  },
  {
    id: 'fine',
    fits: (c) => !c.rain && c.month >= 3 && c.month <= 5,
    beats: [{ say: [L('今日はいいお天気ですね。', 'Lovely weather today.')], ask: [R('そうですね。', 'Yes, it is.', [L('こういう日は、運転してても気持ちいいんですよ。', 'On days like this, even driving feels nice.')]), R('散歩日和ですね。', 'Perfect weather for a walk.', [L('本当ですね。歩いて回るのにちょうどいいですよ。', 'It really is. Just right for walking around.')])] }],
  },
  {
    id: 'autumn',
    fits: (c) => !c.rain && c.month >= 10 && c.month <= 11,
    beats: [{ say: [L('だいぶ涼しくなりましたね。', 'It’s got a lot cooler, hasn’t it.')], ask: [R('そうですね。', 'Yes, it has.', [L('今ぐらいの季節が、一番過ごしやすいですよね。', 'This time of year is the most comfortable.')]), R('紅葉はもう見られますか？', 'Can you see the autumn leaves yet?', [L('そろそろですね。神宮外苑のいちょう並木がきれいですよ。', 'Almost. The ginkgo avenue at Jingu Gaien is beautiful.')])] }],
  },
  {
    id: 'from',
    fits: () => true,
    beats: [
      { say: [L('日本語、お上手ですね。', 'Your Japanese is very good.')], ask: [R('ありがとうございます。まだまだです。', 'Thank you. I’ve still got a long way to go.', [L('いやいや、十分お上手ですよ。', 'No, no, it’s plenty good.')]), R('いえいえ、勉強中です。', 'Oh no, I’m still learning.', [L('いやいや、十分お上手ですよ。', 'No, no, it’s plenty good.')])] },
      {
        say: [L('どちらからいらしたんですか？', 'Where are you from?')],
        ask: [
          R('アメリカです。', 'America.', [L('アメリカですか。いいですねえ。一度行ってみたいんですよ。', 'America! How nice. I’d love to go once.')]),
          R('ヨーロッパです。', 'Europe.', [L('ヨーロッパですか。遠いところから、ようこそ。', 'Europe! Welcome, all that way.')]),
          R('アジアの国です。', 'A country in Asia.', [L('そうですか。じゃあ、日本の食べ物も口に合いますかね。', 'I see. Then I guess Japanese food suits you.')]),
          R('東京に住んでいます。', 'I live in Tokyo.', [L('あ、そうなんですか。じゃあ、六本木にはよく来られるんですか？', 'Oh, really? Then do you come to Roppongi often?')]),
        ],
      },
      {
        say: [L('日本は、もう長いんですか？', 'Have you been in Japan long?')],
        ask: [
          R('まだ一週間です。', 'Only a week.', [L('じゃあ、まだまだこれからですね。楽しんでください。', 'Then it’s all still ahead of you. Enjoy it.')]),
          R('もう三年になります。', 'It’s been three years now.', [L('三年ですか。どうりでお上手なわけですね。', 'Three years! No wonder you’re so good.')]),
          R('今日来たばかりです。', 'I only got here today.', [L('え、今日ですか！ それはお疲れでしょう。', 'What, today? You must be tired.')]),
        ],
      },
    ],
  },
  {
    id: 'why',
    fits: (c) => !night(c.hour),
    beats: [
      {
        say: [L('今日はお仕事ですか？ ご旅行ですか？', 'Are you here for work today? Or travelling?')],
        ask: [
          R('観光です。', 'Sightseeing.', [L('いいですねえ。東京タワーは、もう行かれました？ この近くなんですよ。', 'Lovely. Have you been to Tokyo Tower yet? It’s near here.')]),
          R('仕事です。', 'Work.', [L('お仕事ですか。お疲れさまです。', 'For work. Good work today.')]),
          R('日本語を勉強しています。', 'I’m studying Japanese.', [L('そうなんですか！ えらいですねえ。がんばってください。', 'Is that right! Good for you. Keep at it.')]),
        ],
      },
    ],
  },
  {
    id: 'night',
    fits: (c) => night(c.hour),
    beats: [
      {
        say: [L('今日はお仕事帰りですか？', 'On your way home from work?')],
        ask: [
          R('はい、やっと終わりました。', 'Yes, I’ve finally finished.', [L('遅くまでお疲れさまです。', 'Thank you for your hard work, so late.')]),
          R('いえ、ちょっと飲んでいました。', 'No, I’ve been having a few drinks.', [L('いいですねえ。六本木は、朝までやってるお店が多いですからね。', 'Nice. Lots of places in Roppongi stay open till morning.')]),
          R('これから飲みに行きます。', 'I’m going out for drinks now.', [L('いいですね。楽しんできてください。', 'Sounds good. Have fun.')]),
        ],
      },
      {
        say: [L('この時間は深夜割増で、料金が二割増しになりますので、ご了承ください。', 'Just so you know, at this hour there’s a late-night surcharge: fares are 20% higher.')],
        ask: [R('はい、大丈夫です。', 'Yes, that’s fine.', [L('ありがとうございます。', 'Thank you.')]), R('二割増しって何ですか？', 'What does 二割増し mean?', [L('夜十時から朝五時までは、料金がいつもより二割高くなるんですよ。', 'From ten at night till five in the morning, fares are 20% higher than usual.')])],
      },
    ],
  },
  {
    id: 'shortcut',
    fits: (c) => busy(c.hour) && c.meters > 600,
    beats: [
      {
        say: [L('この先、ちょっと混んでますね。裏道から行ってもよろしいですか？', 'It’s a bit jammed up ahead. Is it all right if I take the back streets?')],
        ask: [R('はい、お任せします。', 'Yes, I’ll leave it to you.', [L('かしこまりました。ちょっと細い道ですけど、こっちの方が早いんですよ。', 'Certainly. The streets are a bit narrow, but it’s quicker this way.')], 'backstreets'), R('大通りのままでお願いします。', 'Please stay on the main road.', [L('かしこまりました。', 'Certainly.')], 'main')],
      },
    ],
  },
  {
    id: 'food',
    fits: () => true,
    beats: [
      {
        say: [L('このへんで、何かおいしいもの食べました？', 'Have you had anything good to eat around here?')],
        ask: [
          R('まだです。おすすめはありますか？', 'Not yet. Do you have a recommendation?', [L('西麻布の方に、夜遅くまでやってるラーメン屋さんがあるんですよ。', 'Over in Nishi-Azabu there’s a ramen shop that stays open late.'), L('あと、お蕎麦なら、麻布十番ですね。', 'And for soba, Azabu-Juban.')]),
          R('ラーメンを食べました。', 'I had ramen.', [L('いいですねえ。この辺は、ラーメン屋さんが多いですからね。', 'Nice. There are lots of ramen shops around here.')]),
        ],
      },
    ],
  },
  // Each driver's own.
  {
    id: 'tanaka-then',
    who: 'tanaka',
    fits: () => true,
    beats: [
      {
        say: [L('六本木は、私がこの仕事を始めた頃とは、もう全然違いますよ。', 'Roppongi is nothing like it was when I started this job.')],
        ask: [
          R('昔はどうでしたか？', 'What was it like back then?', [L('バブルの頃はね、夜中でも人がすごくて。タクシーがなかなかつかまらなかったんですよ。', 'In the bubble years, it was packed even in the middle of the night. You could hardly get a taxi.'), L('今は、ヒルズもミッドタウンもできて、すっかりきれいになりました。', 'Now there’s Hills and Midtown, and it’s all so clean and smart.')]),
          R('そうなんですか。', 'Is that so.', [L('ええ。もう三十年以上、この辺を走ってますから。', 'Yes. I’ve been driving round here for over thirty years.')]),
        ],
      },
    ],
  },
  {
    id: 'tanaka-giants',
    who: 'tanaka',
    fits: () => true,
    beats: [
      {
        say: [L('野球はお好きですか？ 私、ジャイアンツファンでしてね。', 'Do you like baseball? I’m a Giants fan, you see.')],
        ask: [R('好きです！', 'I love it!', [L('そうですか！ 今度ぜひ、東京ドームに行ってみてください。', 'Really! You should go to Tokyo Dome sometime.')]), R('あまり見ません。', 'I don’t watch it much.', [L('そうですか。まあ、球場の雰囲気だけでも楽しいですよ。', 'I see. Well, even just the atmosphere at the ballpark is fun.')])],
      },
    ],
  },
  {
    id: 'sasaki-driver',
    who: 'sasaki',
    fits: () => true,
    beats: [
      {
        say: [L('女性の運転手は、珍しいでしょう？', 'Bet you don’t see many women drivers, do you?')],
        ask: [R('そうですね。初めてです。', 'True. You’re my first.', [L('最近は、少しずつ増えてきてるんですよ。', 'There are a few more of us these days.')]), R('かっこいいですね。', 'That’s cool.', [L('ありがとうございます。前はデパートで働いてたんですけど、運転が好きで、この仕事に。', 'Thank you. I used to work at a department store, but I love driving, so I took this job.')])],
      },
    ],
  },
  {
    id: 'sasaki-son',
    who: 'sasaki',
    fits: () => true,
    beats: [
      {
        say: [L('うちの子も、今、英語を勉強してるんですよ。高校生なんですけど。', 'My son’s studying English right now, too. He’s in high school.')],
        ask: [R('そうなんですか。', 'Is that right.', [L('お互い、語学は大変ですよね。', 'Languages are hard work for all of us, aren’t they.')]), R('英語は難しいですか？', 'Is English hard?', [L('本人は、文法が難しいって言ってますね。', 'He says the grammar is the hard part.')])],
      },
    ],
  },
  {
    id: 'yamaguchi-visitors',
    who: 'yamaguchi',
    fits: () => true,
    beats: [
      {
        say: [L('最近は、外国のお客様が本当に増えましたね。', 'We really get a lot more passengers from abroad these days.')],
        ask: [R('そうなんですか。', 'Is that so.', [L('ええ。日によっては、半分ぐらいは外国の方ですよ。', 'Yes. Some days, about half are from abroad.')]), R('英語で話しますか？', 'Do you speak English with them?', [L('少しだけですね。今、勉強中なんですよ。お客さんと一緒です。', 'Just a little. I’m studying it now. Same as you.')])],
      },
    ],
  },
  {
    id: 'kobayashi-new',
    who: 'kobayashi',
    fits: () => true,
    beats: [
      {
        say: [L('すみません、まだこの仕事を始めて一年でして。', 'Sorry, I’ve only been doing this job for a year.')],
        ask: [R('大丈夫ですよ。', 'That’s all right.', [L('ありがとうございます。安全運転で行きますので。', 'Thank you. I’ll drive safely.')]), R('前は何をしていましたか？', 'What did you do before?', [L('コンビニで働いてました。埼玉の方なんですけど。', 'I worked at a convenience store. Out in Saitama.')])],
      },
    ],
  },
]

/** What a driver says when you ask them something in a live chat, before
 *  the AI takes over (life.ts Approach lines). */
export const DRIVER_BANK: Record<'greet' | 'recommend' | 'directions' | 'topic' | 'bye', ApproachLine[]> = {
  greet: [L('はい、何でしょう？', 'Yes, what is it?')],
  recommend: [L('この辺なら、ヒルズの展望台がおすすめですよ。夜景がきれいです。', 'Around here, I’d recommend the observation deck at Hills. The night view is beautiful.'), L('麻布十番まで行けば、おいしいお蕎麦屋さんがありますよ。', 'If you go as far as Azabu-Juban, there are some great soba shops.')],
  directions: [L('もうすぐ着きますよ。', 'We’re almost there.'), L('この道をまっすぐ行って、次の信号を曲がります。', 'We go straight down this road and turn at the next light.')],
  topic: [L('ええ、この仕事は長いですから、道ならだいたい分かりますよ。', 'Yes, I’ve been at this a while, so I know most of the roads.'), L('夜の六本木は、お客様が多いんですよ。', 'Roppongi at night, we get lots of passengers.')],
  bye: [L('はい、どうぞごゆっくり。', 'All right, sit back and relax.')],
}

/** What the driver says when you can't pay (short on the card, or the
 *  reader's down): they let it go rather than keep you in the cab. */
export const WAIVE = {
  low: L('あ、足りないですか…。今回はいいですよ。お気をつけて。', 'Oh, not enough? Never mind this time. Take care.'),
  offline: L('機械の調子が悪いみたいですね…。今回は結構です。', 'The machine seems to be acting up… No charge this time.'),
}

/** Everything a driver can say, as [voice, text] pairs, for voicing ahead
 *  of time (scripts/street-lines.mjs): the set lines, the destinations and
 *  the shared scenes in every driver's voice, each driver's own scenes in
 *  theirs, the fares, and the car navigation. */
export function taxiLines(): [string, string][] {
  const out: [string, string][] = []
  const beat = (b: Beat | undefined, add: (l: Line) => void) => {
    if (!b) return
    b.say.forEach(add)
    for (const r of b.ask ?? []) r.then?.forEach(add)
  }
  for (const d of DRIVERS) {
    const add = (l: Line) => out.push([d.voice, l.ja])
    for (const v of Object.values(SET)) {
      if (Array.isArray(v)) (v as Line[]).forEach((l) => ('then' in l ? (l as Reply).then?.forEach(add) : add(l)))
      else beat(v as Beat, add)
    }
    for (const dest of Object.values(DESTS_BY_AREA).flat()) {
      dest.ok.forEach(add)
      beat(dest.extra, add)
    }
    for (const s of SCENES) if (!s.who || s.who === d.id) s.beats.forEach((b) => beat(b, add))
    for (const l of Object.values(DRIVER_BANK).flat()) add(l)
    for (const l of Object.values(WAIVE)) add(l)
    for (let y = 500; y <= FARE_LINES_UP_TO; y += 100) add(fareLine(y))
  }
  for (const l of Object.values(NAVI)) out.push([NAVI_VOICE, l.ja])
  return out
}
