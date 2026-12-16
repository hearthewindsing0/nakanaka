// The Tokyo Metro Hibiya Line, for riding it: its 22 stations in order,
// how far apart they are, which side the doors open on, the lines you can
// change to, and the train's automatic announcements in Japanese and
// English.
//
// Sources: station order and distances, Wikipedia "Hibiya Line" (20.3 km,
// H01 Naka-meguro to H22 Kita-senju; 7 cars of 20 m with 4 doors a side since
// the platform doors came in 2020). Door sides and the lines named in each
// announcement: the Hibiya Line in-car announcements as transcribed at
// denden-lab.com (the same both ways except at the ends). The wording
// follows Tokyo Metro's automatic announcements: 次は〇〇です / The next
// station is 〇〇 (H05), まもなく〇〇です。お出口は左側です / Arriving at 〇〇.
// The doors on the left side will open.

export interface HibiyaStation {
  ref: string
  ja: string
  kana: string
  en: string
  /** From the station before it (toward Naka-meguro), km. */
  km: number
  /** Which side the doors open on, facing the way the train goes. */
  doors: 'L' | 'R'
  /** Lines to change to, as the announcements name them. */
  change?: { ja: string; en: string }
}

export const HIBIYA_COLOUR = '#9ca7b1'

export const HIBIYA: HibiyaStation[] = [
  { ref: 'H01', ja: '中目黒', kana: 'なかめぐろ', en: 'Naka-meguro', km: 0, doors: 'L', change: { ja: '東急東横線', en: 'the Tokyu Toyoko Line' } },
  { ref: 'H02', ja: '恵比寿', kana: 'えびす', en: 'Ebisu', km: 1.0, doors: 'L', change: { ja: 'JR線', en: 'the JR lines' } },
  { ref: 'H03', ja: '広尾', kana: 'ひろお', en: 'Hiro-o', km: 1.5, doors: 'L' },
  { ref: 'H04', ja: '六本木', kana: 'ろっぽんぎ', en: 'Roppongi', km: 1.7, doors: 'L', change: { ja: '都営大江戸線', en: 'the Toei Oedo Line' } },
  { ref: 'H05', ja: '神谷町', kana: 'かみやちょう', en: 'Kamiyacho', km: 1.5, doors: 'L' },
  { ref: 'H06', ja: '虎ノ門ヒルズ', kana: 'とらのもんひるず', en: 'Toranomon Hills', km: 0.8, doors: 'L', change: { ja: '銀座線', en: 'the Ginza Line' } },
  { ref: 'H07', ja: '霞ケ関', kana: 'かすみがせき', en: 'Kasumigaseki', km: 0.5, doors: 'R', change: { ja: '丸ノ内線、千代田線', en: 'the Marunouchi Line and the Chiyoda Line' } },
  { ref: 'H08', ja: '日比谷', kana: 'ひびや', en: 'Hibiya', km: 1.2, doors: 'L', change: { ja: '千代田線、有楽町線、都営三田線', en: 'the Chiyoda Line, the Yurakucho Line and the Toei Mita Line' } },
  { ref: 'H09', ja: '銀座', kana: 'ぎんざ', en: 'Ginza', km: 0.4, doors: 'R', change: { ja: '銀座線、丸ノ内線', en: 'the Ginza Line and the Marunouchi Line' } },
  { ref: 'H10', ja: '東銀座', kana: 'ひがしぎんざ', en: 'Higashi-ginza', km: 0.4, doors: 'R', change: { ja: '都営浅草線', en: 'the Toei Asakusa Line' } },
  { ref: 'H11', ja: '築地', kana: 'つきじ', en: 'Tsukiji', km: 0.6, doors: 'L', change: { ja: '有楽町線', en: 'the Yurakucho Line' } },
  { ref: 'H12', ja: '八丁堀', kana: 'はっちょうぼり', en: 'Hatchobori', km: 1.0, doors: 'R', change: { ja: 'JR京葉線', en: 'the JR Keiyo Line' } },
  { ref: 'H13', ja: '茅場町', kana: 'かやばちょう', en: 'Kayabacho', km: 0.5, doors: 'L', change: { ja: '東西線', en: 'the Tozai Line' } },
  { ref: 'H14', ja: '人形町', kana: 'にんぎょうちょう', en: 'Ningyocho', km: 0.9, doors: 'L', change: { ja: '半蔵門線、都営浅草線', en: 'the Hanzomon Line and the Toei Asakusa Line' } },
  { ref: 'H15', ja: '小伝馬町', kana: 'こでんまちょう', en: 'Kodemmacho', km: 0.6, doors: 'L' },
  { ref: 'H16', ja: '秋葉原', kana: 'あきはばら', en: 'Akihabara', km: 0.9, doors: 'L', change: { ja: '都営新宿線、JR線、つくばエクスプレス', en: 'the Toei Shinjuku Line, the JR lines and the Tsukuba Express' } },
  { ref: 'H17', ja: '仲御徒町', kana: 'なかおかちまち', en: 'Naka-okachimachi', km: 1.0, doors: 'R', change: { ja: '都営大江戸線', en: 'the Toei Oedo Line' } },
  { ref: 'H18', ja: '上野', kana: 'うえの', en: 'Ueno', km: 0.5, doors: 'L', change: { ja: '銀座線、JR線、京成線', en: 'the Ginza Line, the JR lines and the Keisei Line' } },
  { ref: 'H19', ja: '入谷', kana: 'いりや', en: 'Iriya', km: 1.2, doors: 'L' },
  { ref: 'H20', ja: '三ノ輪', kana: 'みのわ', en: 'Minowa', km: 1.2, doors: 'L' },
  { ref: 'H21', ja: '南千住', kana: 'みなみせんじゅ', en: 'Minami-senju', km: 0.8, doors: 'L', change: { ja: 'JR常磐線、つくばエクスプレス', en: 'the JR Joban Line and the Tsukuba Express' } },
  { ref: 'H22', ja: '北千住', kana: 'きたせんじゅ', en: 'Kita-senju', km: 2.1, doors: 'R', change: { ja: '千代田線、JR常磐線、東武スカイツリーライン、つくばエクスプレス', en: 'the Chiyoda Line, the JR Joban Line, the Tobu Skytree Line and the Tsukuba Express' } },
]

/** Roppongi, where the map's station is. */
export const ROPPONGI = 3
/** Naka-meguro, the end of the line, on the Ebisu map. */
export const NAKAMEGURO = 0

/** The stations trains stop at. Every other one is closed for
 *  maintenance (工事のため), and trains run through it without stopping;
 *  past Roppongi toward Kita-senju the line is shut, so trains from
 *  Naka-meguro go only as far as Roppongi (六本木止まり). Henry,
 *  2026-12-14: only Roppongi and Naka-meguro for now. */
export const OPEN = new Set(['H01', 'H04'])
export const isOpen = (i: number) => OPEN.has(HIBIYA[i]?.ref)

/** +1: toward Kita-senju (H22); -1: toward Naka-meguro (H01). */
export type Dir = 1 | -1

/** Where a train going in direction dir ends its run: the last open
 *  station that way (Roppongi, going toward Kita-senju, while the rest
 *  is closed). */
export function terminus(dir: Dir) {
  let end = dir > 0 ? HIBIYA.length - 1 : 0
  while (end !== ROPPONGI && !isOpen(end)) end -= dir
  return end
}

/** The next station a train stops at after station i, going dir (it runs
 *  through the closed ones). -1 past the end. */
export function stopAfter(i: number, dir: Dir) {
  for (let j = i + dir; j >= 0 && j < HIBIYA.length; j += dir) if (isOpen(j)) return j
  return -1
}

/** The closed stations a train runs through between i and j. */
export function passedBetween(i: number, j: number): number[] {
  const out: number[] = []
  const d = Math.sign(j - i)
  for (let k = i + d; k !== j && d; k += d) out.push(k)
  return out
}

/** Meters along the line from station i to station j (either way). */
export function metersBetween(i: number, j: number) {
  const [a, b] = i < j ? [i, j] : [j, i]
  let m = 0
  for (let k = a + 1; k <= b; k++) m += HIBIYA[k].km * 1000
  return m
}

/** Meters between station i and the next one in direction dir. */
export function legMeters(i: number, dir: Dir) {
  const j = i + dir
  if (j < 0 || j >= HIBIYA.length) return 0
  return HIBIYA[dir > 0 ? j : i].km * 1000
}

/** How the train runs between two stations: speeds up, runs at most 80
 *  km/h, brakes to a stop. a and b in m/s²; Tokyo Metro trains start at
 *  about 3.3 km/h/s and brake at about 3.5. */
const ACCEL = 0.92
const BRAKE = 0.97
const TOP = 80 / 3.6

export interface Leg {
  meters: number
  /** Top speed reached (m/s), and the seconds spent speeding up, running
   *  and braking. */
  top: number
  t1: number
  t2: number
  t3: number
  seconds: number
}

export function leg(meters: number): Leg {
  // Too short to reach top speed: speed up, then straight into braking.
  const peak = Math.min(TOP, Math.sqrt((2 * meters * ACCEL * BRAKE) / (ACCEL + BRAKE)))
  const t1 = peak / ACCEL
  const t3 = peak / BRAKE
  const run = meters - (peak * peak) / (2 * ACCEL) - (peak * peak) / (2 * BRAKE)
  const t2 = Math.max(0, run / peak)
  return { meters, top: peak, t1, t2, t3, seconds: t1 + t2 + t3 }
}

/** Where the train is along a leg (meters from the start) and how fast it
 *  goes (m/s) and speeds up (m/s²), t seconds after it sets off. */
export function along(l: Leg, t: number): { s: number; v: number; a: number } {
  const { top, t1, t2, t3 } = l
  if (t <= 0) return { s: 0, v: 0, a: 0 }
  if (t < t1) return { s: 0.5 * ACCEL * t * t, v: ACCEL * t, a: ACCEL }
  const s1 = 0.5 * ACCEL * t1 * t1
  if (t < t1 + t2) return { s: s1 + top * (t - t1), v: top, a: 0 }
  const s2 = s1 + top * t2
  const u = Math.min(t3, t - t1 - t2)
  if (u >= t3) return { s: l.meters, v: 0, a: 0 }
  return { s: s2 + top * u - 0.5 * BRAKE * u * u, v: top - BRAKE * u, a: -BRAKE }
}

/** Seconds a train stands at a station with its doors open. Longer at the
 *  big changes and at rush hour. */
export function dwell(i: number, rush: boolean) {
  const big = !!HIBIYA[i].change && /JR|銀座線/.test(HIBIYA[i].change!.ja)
  return (rush ? 35 : 25) + (big ? 10 : 0)
}

/** One announcement: what's said in Japanese, then in English. */
export interface Announcement {
  id: string
  ja: string
  en: string
}

/** Lines you can't change to while they're closed (the Oedo Line). */
const NO_CHANGE = new Set(['都営大江戸線'])
const changeOpen = (s: HibiyaStation) => (s.change && !NO_CHANGE.has(s.change.ja) ? s.change : null)
const changeJa = (s: HibiyaStation) => (changeOpen(s) ? `${changeOpen(s)!.ja}はお乗り換えです。` : '')
const changeEn = (s: HibiyaStation) => (changeOpen(s) ? ` Please change here for ${changeOpen(s)!.en}.` : '')
const sideJa = (d: 'L' | 'R') => (d === 'L' ? '左側' : '右側')
const sideEn = (d: 'L' | 'R') => (d === 'L' ? 'left' : 'right')
const num = (ref: string) => `${ref[0]}-${ref.slice(1)}`

/** Just after leaving a station: where the train goes, and the next stop. */
export function nextStop(i: number, dir: Dir): Announcement[] {
  const to = HIBIYA[terminus(dir)]
  const j = stopAfter(i, dir)
  const n = HIBIYA[j]
  const last = j === terminus(dir)
  const out: Announcement[] = [
    {
      id: `next:${n.ref}:${dir}`,
      ja: `この電車は、日比谷線、${to.ja}行きです。${last ? `次は、終点、${n.ja}です。` : `次は、${n.ja}です。`}${changeJa(n)}`,
      en: `This is the Hibiya Line train bound for ${to.en}. The next station is ${n.en} (${num(n.ref)})${last ? ', the last stop' : ''}.${changeEn(n)}`,
    },
  ]
  const passed = passedBetween(i, j)
  if (passed.length) out.push(passing(passed))
  return out
}

/** The stations it runs through, closed for maintenance. */
export function passing(stations: number[]): Announcement {
  const ss = stations.map((k) => HIBIYA[k])
  const en = ss.length > 1 ? `${ss.slice(0, -1).map((s) => s.en).join(', ')} and ${ss[ss.length - 1].en}` : ss[0].en
  return {
    id: `pass:${ss.map((s) => s.ref).join('-')}`,
    ja: `${ss.map((s) => s.ja).join('、')}は、工事のため閉鎖中です。この電車は通過いたします。`,
    en: `${en} ${ss.length > 1 ? 'are' : 'is'} closed for maintenance. This train will not stop there.`,
  }
}

/** Why a closed line (or platform) has no trains, for boards and signs. */
export const CLOSED_NOTE = { ja: '工事のため運休しています', en: 'No service: closed for maintenance' }

/** Coming into a station: its name and the side the doors open. */
export function arriving(i: number, dir: Dir): Announcement {
  const s = HIBIYA[i]
  const last = i === terminus(dir)
  return {
    id: `arrive:${s.ref}:${dir}`,
    ja: last ? `まもなく、終点、${s.ja}です。お出口は${sideJa(s.doors)}です。お忘れ物のないよう、ご注意ください。` : `まもなく、${s.ja}です。お出口は${sideJa(s.doors)}です。`,
    en: last
      ? `Arriving at ${s.en} (${num(s.ref)}), the last stop. The doors on the ${sideEn(s.doors)} side will open. Please make sure you have all your belongings with you.`
      : `Arriving at ${s.en} (${num(s.ref)}). The doors on the ${sideEn(s.doors)} side will open.`,
  }
}

/** The doors closing (from the platform speakers and the car). */
export const DOORS_CLOSING: Announcement = { id: 'doors', ja: 'ドアが閉まります。ご注意ください。', en: 'The doors are closing. Please be careful.' }

/** Manners, every few stops. Tokyo Metro's English wording. */
export const MANNERS: Announcement[] = [
  {
    id: 'phones',
    ja: '優先席付近では、混雑時には携帯電話の電源をお切りください。それ以外の場所では、マナーモードに設定のうえ、通話はご遠慮ください。',
    en: 'When near the priority seats, please switch off your mobile phone in crowded trains. Otherwise, please set it to silent mode and refrain from talking on the phone.',
  },
  {
    id: 'bags',
    ja: '混雑した車内では、リュックなどは前に抱えるか、網棚に置いていただくなど、周りのお客様へのご配慮をお願いいたします。',
    en: 'When the train is crowded, please carry your backpack in front of you or put it on the luggage rack, out of consideration for other passengers.',
  },
  {
    id: 'seats',
    ja: 'お年寄りや体の不自由なお客様、妊娠中や小さなお子様をお連れのお客様に、席をお譲りください。',
    en: 'Please offer your seat to elderly passengers, passengers with disabilities, pregnant women and passengers with small children.',
  },
]

/** Every announcement on the line, for voicing (scripts/street-lines.mjs). */
export function allAnnouncements(): Announcement[] {
  const out: Announcement[] = [DOORS_CLOSING, ...MANNERS]
  for (const dir of [1, -1] as Dir[])
    HIBIYA.forEach((_, i) => {
      if (!isOpen(i)) return
      if (i !== terminus(dir) && stopAfter(i, dir) >= 0) out.push(...nextStop(i, dir))
      if (i !== terminus(-dir as Dir)) out.push(arriving(i, dir))
    })
  return out
}

/** The voice the announcements are read in (a calm woman's voice, like
 *  the real ones). */
export const ANNOUNCER = '九州そら'
