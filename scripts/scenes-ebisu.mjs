// The talking spots and scenes for the Ebisu map (Ebisu, Daikanyama and
// Naka-Meguro), for scripts/fetch-conversations.mjs with AREA=ebisu. Same
// shape and rules as scripts/scenes.mjs (Roppongi): every spot has scenes
// for every time of day and one for rain, and the cast ranges over ages,
// jobs, dialects and registers.
import { S } from './scenes.mjs'

/** Where people stop and talk on the Ebisu map. Positions are spots the
 *  game already stands people on (map meters turned into lat/lon). */
export const SPOT_DEFS = [
  {
    id: 'statue',
    name: '恵比寿像',
    nameEn: 'The Ebisu statue',
    find: (p) => /恵比寿像|えびす像|Ebisu Statue/i.test(`${p.name} ${p.nameEn ?? ''}`),
    at: { lat: 35.646799, lon: 139.70958 },
    about:
      'Outside Ebisu Station\'s west exit (JR Yamanote Line, Saikyo Line and the Hibiya Line underneath), by the small bronze statue of Ebisu, the god of fishermen and good fortune, with his rod and sea bream: the classic Ebisu meeting point (恵比寿像前で待ち合わせ). Taxis queue at the rotary, Atré department store is in the station building, Ebisu Yokocho\'s lantern-lit alley of tiny bars is a minute away, and the streets around are full of restaurants, bars and offices. Yebisu beer was brewed here; the station and the area are named after it.',
  },
  {
    id: 'nakameguro',
    name: '中目黒駅前',
    nameEn: 'Outside Naka-meguro Station',
    find: null,
    at: { lat: 35.6441, lon: 139.699155 },
    about:
      'Outside Naka-meguro Station\'s main gate on Yamate-dori (Tokyu Toyoko Line overhead, Hibiya Line starts here). The Meguro River, lined with cherry trees, is a block away: cafés, boutiques, Starbucks Reserve Roastery and ONIBUS COFFEE along it, izakaya and small bars under the tracks (中目黒高架下). Young creative types, families from the flats around, couples on dates; in early April the riverside is packed for cherry blossoms and lanterns.',
  },
  {
    id: 'tsite',
    name: '代官山T-SITE',
    nameEn: 'Daikanyama T-Site',
    find: (p) => /T-SITE|蔦屋書店/.test(p.name ?? ''),
    at: { lat: 35.649184, lon: 139.69976 },
    about:
      'The plaza among the white lattice pavilions of Daikanyama T-Site on Kyu-Yamate-dori: Tsutaya Books (the famous bookstore with Magazine Street and the Anjin lounge upstairs), a Starbucks, a camera shop, a pet salon and a garden. Daikanyama is a calm, stylish neighbourhood of boutiques, embassies, galleries and quiet residential streets; people walk dogs, browse, meet for brunch and sit outside with coffee. Kyu Asakura House, a 1919 wooden mansion with a garden, is next door.',
  },
  {
    id: 'garden',
    name: '恵比寿ガーデンプレイス',
    nameEn: 'Yebisu Garden Place',
    find: (p) => /ガーデンプレイス|Garden Place/.test(`${p.name} ${p.nameEn ?? ''}`),
    at: { lat: 35.643088, lon: 139.714541 },
    about:
      'Yebisu Garden Place, the brick-paved square built where the Yebisu beer brewery stood: the château-style restaurant building, the clock square, the Westin Hotel, Garden Place Tower offices, the Tokyo Photographic Art Museum and YEBISU BREWERY TOKYO (brewing and tasting) in the Sapporo building. Reached from Ebisu Station by the long Skywalk moving walkway. Office workers on lunch, couples, wedding photos, tourists, and in winter the big Baccarat chandelier and Christmas lights.',
  },
]

export const SCENES = [
  // ---- The Ebisu statue (station west exit) ----
  {
    id: 'ebisu-meetup-late', spot: 'statue', when: ['evening'], weather: 'any',
    seed: 'Two university friends meet at the Ebisu statue to go to an izakaya. One is late because the Yamanote Line was crowded; they argue cheerfully about Ebisu Yokocho (packed) or somewhere quieter.',
    cast: [
      { about: 'man, 21, university student, laid-back', to: 'friend', style: S('casual', { slang: 2, endings: ['〜じゃん', '〜っしょ'], fillers: ['てか', 'まじで'], self: '俺', aizuchi: ['うん', 'あー', 'まじか'], pace: 'fast', quirks: 'Says 悪い悪い to apologise and moves straight on.' }) },
      { about: 'man, 21, university student, organised, a bit fussy', to: 'friend', style: S('casual', { slang: 1, endings: ['〜だろ', '〜よ'], fillers: ['いや', 'だから'], self: '俺', aizuchi: ['うん', 'はいはい'], quirks: 'Checks his phone for the reservation he already made.' }) },
    ],
  },
  {
    id: 'ebisu-commute', spot: 'statue', when: ['morning'], weather: 'any',
    seed: 'Two colleagues from the same ad agency run into each other coming out of the station before work. The junior is nervous about a client presentation at ten; the senior calms her down and suggests a coffee on the way.',
    cast: [
      { about: 'woman, 38, creative director at an ad agency, brisk and kind', to: 'junior', style: S('polite', { slang: 0, endings: ['〜ね', '〜でしょ'], fillers: ['まあ', 'ほら'], aizuchi: ['うん', 'そうそう'], quirks: 'Gives advice as short instructions.' }) },
      { about: 'woman, 25, junior copywriter, nervous', to: 'senior', style: S('polite', { endings: ['〜ですかね', '〜ですよね'], fillers: ['あの', 'えっと'], aizuchi: ['はい', 'そうですね'], quirks: 'Rehearses her opening line under her breath.' }) },
    ],
  },
  {
    id: 'ebisu-directions', spot: 'statue', when: ['lunch', 'afternoon'], weather: 'any',
    seed: 'A tourist from Osaka asks a local office worker how to get to Yebisu Garden Place. The office worker explains the Skywalk moving walkway from the east exit, and they chat briefly about Yebisu beer.',
    cast: [
      { about: 'woman, 52, tourist from Osaka, chatty', to: 'stranger', style: S('polite', { dialect: 'kansai', endings: ['〜やろか', '〜ねん'], fillers: ['ほな', 'あのな'], self: 'うち', aizuchi: ['へえ', 'ほんまに'], quirks: 'Slips into Kansai casual mid-sentence, then remembers to be polite.' }) },
      { about: 'man, 30, office worker in Ebisu, polite and helpful', to: 'stranger', style: S('polite', { endings: ['〜ですね', '〜ですよ'], fillers: ['えっと', 'あ'], self: '僕', aizuchi: ['はい', 'そうなんです'], quirks: 'Points the way with his whole arm.' }) },
    ],
  },
  {
    id: 'ebisu-second-bar', spot: 'statue', when: ['night'], weather: 'any',
    seed: 'Two coworkers come out of Ebisu Yokocho after a farewell party. One wants a second bar; the other worries about the last train home to Saitama.',
    cast: [
      { about: 'man, 29, IT engineer, tipsy and cheerful', to: 'peer', style: S('casual', { slang: 2, endings: ['〜っしょ', '〜じゃん'], fillers: ['いやー', 'なんか'], self: '俺', aizuchi: ['うんうん', 'だよな'], pace: 'fast', quirks: 'Repeats もう一軒だけ.' }) },
      { about: 'woman, 31, IT engineer, sensible, lives in Saitama', to: 'peer', style: S('casual', { slang: 1, endings: ['〜よ', '〜って'], fillers: ['ちょっと', 'えー'], self: '私', aizuchi: ['うん', 'はいはい'], quirks: 'Checks the train app between sentences.' }) },
    ],
  },
  {
    id: 'ebisu-rain-umbrella', spot: 'statue', when: ['evening', 'night'], weather: 'rain',
    seed: 'It starts raining at the west exit. A grandmother and her grandson wait for the rain to ease; he offers to buy a plastic umbrella at the convenience store across the rotary.',
    cast: [
      { about: 'woman, 76, retired, lives in Ebisu since the 1970s, gentle', to: 'family', style: S('casual', { endings: ['〜ねえ', '〜わよ'], fillers: ['あらまあ', 'そうねえ'], self: '私', aizuchi: ['うんうん', 'そう'], pace: 'slow', quirks: 'Remembers how the station used to look before Atré.' }) },
      { about: 'man, 19, university student, her grandson, considerate', to: 'family', style: S('casual', { slang: 1, endings: ['〜よ', '〜って'], fillers: ['いや', 'じゃあ'], self: '俺', aizuchi: ['うん', 'へえ'], quirks: 'Calls her ばあちゃん.' }) },
    ],
  },

  // ---- Naka-meguro Station ----
  {
    id: 'nakameguro-sakura', spot: 'nakameguro', when: ['afternoon', 'evening'], weather: 'any',
    seed: 'Two friends who just moved to Tokyo from Fukuoka plan to see the Meguro River cherry blossoms next spring, and complain about rent in Naka-meguro.',
    cast: [
      { about: 'woman, 24, hair stylist from Fukuoka', to: 'friend', style: S('casual', { dialect: 'hakata', slang: 1, endings: ['〜と？', '〜ばい', '〜けん'], fillers: ['なんか', 'ばってん'], aizuchi: ['うんうん', 'やろ？'], quirks: 'Hakata endings come out more when she is excited.' }) },
      { about: 'woman, 24, apparel shop staff from Fukuoka, trying to sound like Tokyo', to: 'friend', style: S('casual', { slang: 1, endings: ['〜じゃん', '〜よね'], fillers: ['え', 'てか'], aizuchi: ['わかる', 'うん'], quirks: 'Teases her friend for the Hakata-ben, then slips into it herself.' }) },
    ],
  },
  {
    id: 'nakameguro-cafe-owner', spot: 'nakameguro', when: ['morning'], weather: 'any',
    seed: 'A young café owner by the river meets his regular coffee-bean supplier outside the station; they talk about a new light-roast from Ethiopia and how quiet weekday mornings are.',
    cast: [
      { about: 'man, 33, owns a small coffee stand by the Meguro River, earnest', to: 'acquaintance', style: S('polite', { slang: 1, endings: ['〜っすね', '〜ですよ'], fillers: ['なんか', 'いや'], self: '僕', aizuchi: ['ですね', 'なるほど'], quirks: 'Uses っす with people he likes.' }) },
      { about: 'man, 45, coffee roaster and bean supplier, relaxed', to: 'acquaintance', style: S('polite', { endings: ['〜ですね', '〜かな'], fillers: ['まあ', 'うーん'], self: '僕', aizuchi: ['うん', 'そうそう'], pace: 'slow', quirks: 'Describes taste like wine.' }) },
    ],
  },
  {
    id: 'nakameguro-lunch-mom', spot: 'nakameguro', when: ['lunch'], weather: 'any',
    seed: 'Two mothers with toddlers in strollers meet outside the station and decide where to have lunch that is OK with small children; one suggests a bakery café by the river.',
    cast: [
      { about: 'woman, 35, mother on parental leave, practical', to: 'friend', style: S('casual', { endings: ['〜よね', '〜かな'], fillers: ['えっと', 'あ'], aizuchi: ['そうそう', 'わかる'], quirks: 'Talks to her toddler in between (ちょっと待ってね).' }) },
      { about: 'woman, 37, mother, part-time designer, easygoing', to: 'friend', style: S('casual', { endings: ['〜じゃない？', '〜よ'], fillers: ['なんか', 'まあ'], aizuchi: ['うんうん', 'いいね'], quirks: 'Already knows every child-friendly place nearby.' }) },
    ],
  },
  {
    id: 'nakameguro-izakaya', spot: 'nakameguro', when: ['night'], weather: 'any',
    seed: 'A section chief and his younger subordinate leave an izakaya under the elevated tracks. The chief, from Hiroshima, gets nostalgic about his hometown; the subordinate politely tries to get him into a taxi.',
    cast: [
      { about: 'man, 54, section chief at a trading company, from Hiroshima, warm when drunk', to: 'junior', style: S('casual', { dialect: 'hiroshima', endings: ['〜じゃけえ', '〜のう'], fillers: ['まあ', 'おう'], self: 'わし', aizuchi: ['おう', 'うん'], pace: 'slow', quirks: 'Calls the junior by surname without さん.' }) },
      { about: 'man, 27, his subordinate, patient and polite', to: 'senior', style: S('polite', { endings: ['〜ですよ', '〜ですね'], fillers: ['あの', 'いや'], self: '僕', aizuchi: ['はい', 'そうですね'], quirks: 'Keeps saying 部長、タクシー来ましたよ.' }) },
    ],
  },
  {
    id: 'nakameguro-rain-date', spot: 'nakameguro', when: ['afternoon', 'evening'], weather: 'rain',
    seed: 'A couple on their third date wait out a sudden shower under the station roof. They were going to walk along the river; they decide to go to the big Starbucks instead.',
    cast: [
      { about: 'man, 28, architect, shy', to: 'partner', style: S('polite', { slang: 0, endings: ['〜ですね', '〜かも'], fillers: ['あ', 'えっと'], self: '僕', aizuchi: ['うん', 'そうだね'], quirks: 'Switches between polite and casual, unsure which to use.' }) },
      { about: 'woman, 27, nurse, cheerful and direct', to: 'partner', style: S('casual', { endings: ['〜よ', '〜じゃん'], fillers: ['ねえ', 'え'], aizuchi: ['うん', 'ほんとに？'], quirks: 'Teases him for still using です.' }) },
    ],
  },

  // ---- Daikanyama T-Site ----
  {
    id: 'tsite-dog-walk', spot: 'tsite', when: ['morning'], weather: 'any',
    seed: 'Two neighbours walking their dogs meet on the T-Site plaza; their dogs know each other better than they do. They talk about the pet salon and the weather getting colder.',
    cast: [
      { about: 'woman, 63, retired piano teacher, elegant and talkative', to: 'acquaintance', style: S('polite', { endings: ['〜ですわね', '〜でしょう'], fillers: ['まあ', 'あら'], aizuchi: ['ええ', 'そうなのよ'], pace: 'slow', quirks: 'Speaks to her dog as ちゃん in the middle of sentences.' }) },
      { about: 'man, 40, works from home as a translator, friendly', to: 'acquaintance', style: S('polite', { endings: ['〜ですね', '〜ですよ'], fillers: ['あ', 'いや'], self: '僕', aizuchi: ['ええ', 'そうですね'], quirks: 'Knows all the dogs\' names, not the owners\'.' }) },
    ],
  },
  {
    id: 'tsite-brunch', spot: 'tsite', when: ['lunch'], weather: 'any',
    seed: 'Two old school friends meet for brunch in Daikanyama. One has just quit her job at a bank to open a flower shop; the other is impressed and a little worried.',
    cast: [
      { about: 'woman, 32, just quit banking to open a flower shop, excited', to: 'friend', style: S('casual', { slang: 1, endings: ['〜んだよね', '〜じゃん'], fillers: ['なんか', 'てか'], aizuchi: ['うん', 'でしょ？'], pace: 'fast', quirks: 'Shows photos of flowers on her phone.' }) },
      { about: 'woman, 32, pharmacist, cautious', to: 'friend', style: S('casual', { endings: ['〜の？', '〜よね'], fillers: ['え', 'でも'], aizuchi: ['へえ', 'すごい'], quirks: 'Asks practical questions about money.' }) },
    ],
  },
  {
    id: 'tsite-books', spot: 'tsite', when: ['afternoon'], weather: 'any',
    seed: 'A university professor and his former student run into each other coming out of Tsutaya Books. The student, now a magazine editor, is embarrassed to admit she reads her own magazine there.',
    cast: [
      { about: 'man, 68, retired literature professor, dry humour', to: 'junior', style: S('casual', { endings: ['〜かね', '〜だよ'], fillers: ['ほう', 'まあ'], self: '私', aizuchi: ['うん', 'なるほど'], pace: 'slow', quirks: 'Quotes a novel title instead of answering.' }) },
      { about: 'woman, 34, magazine editor, his former student', to: 'senior', style: S('keigo', { endings: ['〜でございます', '〜ですね'], fillers: ['あ', 'いえ'], aizuchi: ['はい', 'おっしゃる通りです'], quirks: 'Calls him 先生 every other sentence.' }) },
    ],
  },
  {
    id: 'tsite-evening-anjin', spot: 'tsite', when: ['evening', 'night'], weather: 'any',
    seed: 'Two freelance photographers come out of the Anjin lounge upstairs after a meeting with a client. They talk about the job, the fee and whether to take it.',
    cast: [
      { about: 'man, 36, freelance photographer, from Tohoku, blunt', to: 'peer', style: S('casual', { dialect: 'tohoku', endings: ['〜べ', '〜だべ'], fillers: ['んだ', 'まず'], self: 'おれ', aizuchi: ['んだんだ', 'うん'], pace: 'slow', quirks: 'Turns quiet before saying no.' }) },
      { about: 'woman, 30, freelance photographer, ambitious', to: 'peer', style: S('casual', { slang: 1, endings: ['〜よ', '〜でしょ'], fillers: ['いや', 'でもさ'], aizuchi: ['うん', 'だよね'], quirks: 'Talks money frankly.' }) },
    ],
  },
  {
    id: 'tsite-rain-shelter', spot: 'tsite', when: ['lunch', 'afternoon'], weather: 'rain',
    seed: 'A delivery rider and a security guard shelter from the rain under a T-Site pavilion. The guard tells him where he can park his bike; they chat about the rain and hot canned coffee.',
    cast: [
      { about: 'man, 58, security guard at T-Site, kind, a bit formal', to: 'stranger', style: S('polite', { endings: ['〜ですよ', '〜ですね'], fillers: ['ええ', 'まあ'], aizuchi: ['ええ', 'そうですか'], pace: 'slow', quirks: 'Ends advice with どうぞ.' }) },
      { about: 'man, 24, food delivery rider, polite but tired', to: 'stranger', style: S('polite', { slang: 1, endings: ['〜っす', '〜ですか'], fillers: ['あ', 'いや'], self: '自分', aizuchi: ['はい', 'っすね'], quirks: 'Glances at his phone for the next order.' }) },
    ],
  },

  // ---- Yebisu Garden Place ----
  {
    id: 'garden-lunch-break', spot: 'garden', when: ['lunch'], weather: 'any',
    seed: 'Two office workers from Garden Place Tower eat lunch on a bench in the square. One has been asked to transfer to the Osaka office; the other tries to cheer him up.',
    cast: [
      { about: 'man, 31, insurance company employee, worried', to: 'peer', style: S('casual', { endings: ['〜んだよ', '〜かな'], fillers: ['いや', 'なんか'], self: '俺', aizuchi: ['うん', 'まあね'], quirks: 'Sighs before answering.' }) },
      { about: 'woman, 30, same company, upbeat', to: 'peer', style: S('casual', { slang: 1, endings: ['〜じゃん', '〜よ'], fillers: ['え', 'だって'], aizuchi: ['うんうん', 'いいじゃん'], quirks: 'Lists good things about Osaka food.' }) },
    ],
  },
  {
    id: 'garden-wedding-photo', spot: 'garden', when: ['morning', 'afternoon'], weather: 'any',
    seed: 'A wedding photographer and her assistant set up a shoot in front of the château. The couple is late; they discuss the light and where to stand.',
    cast: [
      { about: 'woman, 41, wedding photographer, decisive', to: 'junior', style: S('casual', { endings: ['〜ね', '〜よ'], fillers: ['はい', 'よし'], aizuchi: ['うん', 'オッケー'], pace: 'fast', quirks: 'Gives orders in short bursts.' }) },
      { about: 'man, 23, her assistant, eager', to: 'senior', style: S('polite', { slang: 1, endings: ['〜っす', '〜ですか'], fillers: ['あ', 'えっと'], self: '自分', aizuchi: ['はい', 'っす'], quirks: 'Repeats every instruction back.' }) },
    ],
  },
  {
    id: 'garden-beer-tour', spot: 'garden', when: ['afternoon', 'evening'], weather: 'any',
    seed: 'A father and his adult daughter come out of the Yebisu brewery tasting. He explains the history of Yebisu beer and the old brewery; she teases him for knowing everything.',
    cast: [
      { about: 'man, 62, retired engineer, beer lover, likes explaining', to: 'family', style: S('casual', { endings: ['〜んだよ', '〜だろう'], fillers: ['いいか', 'まあ'], self: '父さん', aizuchi: ['うん', 'そうだ'], pace: 'slow', quirks: 'Starts sentences with 昔はな.' }) },
      { about: 'woman, 29, his daughter, nurse, affectionate', to: 'family', style: S('casual', { slang: 1, endings: ['〜でしょ', '〜じゃん'], fillers: ['もう', 'はいはい'], aizuchi: ['へー', 'はいはい'], quirks: 'Calls him お父さん and rolls her eyes.' }) },
    ],
  },
  {
    id: 'garden-christmas', spot: 'garden', when: ['evening', 'night'], weather: 'any',
    seed: 'A couple in their fifties stop under the lights in the clock square. It was where they had their first date twenty-five years ago; they argue happily about which restaurant it was.',
    cast: [
      { about: 'man, 55, bank manager, sentimental', to: 'partner', style: S('casual', { endings: ['〜だったな', '〜よな'], fillers: ['ほら', 'いや'], self: '俺', aizuchi: ['うん', 'そうそう'], pace: 'slow', quirks: 'Gets the details wrong on purpose.' }) },
      { about: 'woman, 53, school teacher, sharp memory', to: 'partner', style: S('casual', { endings: ['〜でしょ', '〜わよ'], fillers: ['違うわよ', 'もう'], aizuchi: ['うん', 'ふふ'], quirks: 'Corrects him and laughs.' }) },
    ],
  },
  {
    id: 'garden-rain-museum', spot: 'garden', when: ['afternoon'], weather: 'rain',
    seed: 'Two art students shelter under the Skywalk exit and decide to go to the Tokyo Photographic Art Museum instead of sketching outside.',
    cast: [
      { about: 'woman, 20, art student, dreamy', to: 'friend', style: S('casual', { slang: 2, endings: ['〜じゃない？', '〜かも'], fillers: ['なんか', 'えー'], aizuchi: ['うん', 'たしかに'], quirks: 'Describes the rain like a painting.' }) },
      { about: 'man, 21, art student from Osaka, practical', to: 'friend', style: S('casual', { dialect: 'kansai', slang: 1, endings: ['〜やん', '〜やろ'], fillers: ['ほな', 'いや'], self: '俺', aizuchi: ['せやな', 'うん'], quirks: 'Checks the museum ticket price twice.' }) },
    ],
  },
]
