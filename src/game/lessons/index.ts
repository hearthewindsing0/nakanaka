// The classes at UJS日本語学校 you can sit in on: four classrooms, one per
// level, each with its teacher and classmates and three lessons that turn
// over day by day. The levels are UJS's own (初級, 初中級, 中級, 上級) with
// the JLPT level each works toward. The JLPT has published no official
// list of grammar since 2010, so the lessons follow what's commonly taught
// at each level: Minna no Nihongo lessons 1, 6, 10 (N5) and 15, 19, 27
// (N4), and the N3 and N2/N1 grammar lists most schools and sites agree on
// (JLPT Sensei, Bunpro, the 新完全マスター文法 books). See CLASSES.sources.
//
// A lesson is a script: the teacher explains and models, the class repeats
// together, students answer, the teacher asks the player (`ask`: a choice
// with right and wrong replies), and once (`qa`) asks for questions, when
// the player can raise their hand and ask anything (a live AI chat with the
// teacher). {name} and {nameEn} are the player's name.
import n5 from './n5.json'
import n4 from './n4.json'
import n3 from './n3.json'
import n2n1 from './n2n1.json'

export interface LessonStep {
  /** 'teacher', 'class' (everyone together), or a student's key. */
  who: string
  ja: string
  en: string
  /** The teacher asks for questions here (raise your hand). */
  qa?: boolean
  /** The teacher asks the player: choices, one of them right. */
  ask?: { ja: string; en: string; ok?: boolean }[]
  right?: { ja: string; en: string }
  wrong?: { ja: string; en: string }
}

export interface Lesson {
  id: string
  title: string
  titleEn: string
  point: string
  pointEn: string
  board: { title: string; lines: string[][]; words: string[][] }
  steps: LessonStep[]
}

/** Someone at the school who's always the same person. */
export interface SchoolPerson {
  key: string
  family: string
  name: string
  nameEn: string
  female: boolean
  age: number
  /** Their VOICEVOX voice (voices.ts), so the lessons can be voiced ahead. */
  voice: string
  occupation: string
}

/** Students are learners: simple textbook Japanese. */
const LEARNER =
  'not a native speaker of Japanese: you speak simple textbook です/ます Japanese at about the level of your class, a little slowly, with the odd small learner’s mistake, and now and then you ask the player for a word or switch to English when stuck'
const at = (cls: string, rest: string) => `student in the ${cls} class at UJS Language Institute (a Japanese language school in Roppongi), ${rest}; ${LEARNER}`

export const STUDENTS: SchoolPerson[] = [
  // 初級 (N5)
  { key: 'emily', family: '', name: 'エミリー・カーター', nameEn: 'Emily Carter', female: true, age: 26, voice: '春日部つむぎ', occupation: at('beginner (N5)', 'from Portland, Oregon, USA, who quit her job to study in Tokyo for a year and is the only American in the class') },
  { key: 'chen', family: '陳', name: '浩', nameEn: 'Chen Hao', female: false, age: 23, voice: '玄野武宏', occupation: at('beginner (N5)', 'from Chengdu, China, who arrived in October and works part-time at a konbini') },
  { key: 'wang', family: '王', name: '芳', nameEn: 'Wang Fang', female: true, age: 21, voice: '冥鳴ひまり', occupation: at('beginner (N5)', 'from Shanghai, China, in Japan for three months and aiming for a Japanese university') },
  { key: 'zhang', family: '張', name: '偉', nameEn: 'Zhang Wei', female: false, age: 24, voice: '雀松朱司', occupation: at('beginner (N5)', 'from Beijing, China, who wants to work at a Japanese IT company') },
  { key: 'li', family: '李', name: '雪', nameEn: 'Li Xue', female: true, age: 20, voice: '九州そら', occupation: at('beginner (N5)', 'from Dalian, China, who loves anime and wants to study design at a Japanese vocational school') },
  // 初中級 (N4)
  { key: 'liu', family: '劉', name: '佳', nameEn: 'Liu Jia', female: true, age: 22, voice: '冥鳴ひまり', occupation: at('lower intermediate (N4)', 'from Guangzhou, China, who came for the food and stayed for the language') },
  { key: 'zhou', family: '周', name: '明', nameEn: 'Zhou Ming', female: false, age: 25, voice: '玄野武宏', occupation: at('lower intermediate (N4)', 'from Hangzhou, China, who loves karaoke and wants to climb Mt. Fuji') },
  { key: 'huang', family: '黄', name: '麗', nameEn: 'Huang Li', female: true, age: 23, voice: '九州そら', occupation: at('lower intermediate (N4)', 'from Shenzhen, China, studying to get into a Japanese business school') },
  { key: 'sun', family: '孫', name: '強', nameEn: 'Sun Qiang', female: false, age: 27, voice: '雀松朱司', occupation: at('lower intermediate (N4)', 'from Harbin, China, a former engineer who rides the Shinkansen whenever he can') },
  // 中級 (N3)
  { key: 'yang', family: '楊', name: '静', nameEn: 'Yang Jing', female: true, age: 24, voice: '春日部つむぎ', occupation: at('intermediate (N3)', 'from Xi’an, China, who shares a flat with a roommate who never cleans') },
  { key: 'xu', family: '徐', name: '磊', nameEn: 'Xu Lei', female: false, age: 26, voice: '玄野武宏', occupation: at('intermediate (N3)', 'from Nanjing, China, who always takes the stairs for his health') },
  { key: 'he', family: '何', name: '敏', nameEn: 'He Min', female: true, age: 22, voice: '冥鳴ひまり', occupation: at('intermediate (N3)', 'from Chongqing, China, saving money by making bento every day') },
  { key: 'lin', family: '林', name: '志豪', nameEn: 'Lin Chih-hao', female: false, age: 28, voice: '雀松朱司', occupation: at('intermediate (N3)', 'from Taipei, Taiwan, who has just got a job at a Japanese company from April') },
  // 上級 (N2–N1)
  { key: 'ma', family: '馬', name: '超', nameEn: 'Ma Chao', female: false, age: 27, voice: '雀松朱司', occupation: at('advanced (N2–N1)', 'from Tianjin, China, who reads the Japanese news every morning') },
  { key: 'gao', family: '高', name: '雅', nameEn: 'Gao Ya', female: true, age: 25, voice: '九州そら', occupation: at('advanced (N2–N1)', 'from Qingdao, China, preparing for graduate school entrance exams') },
  { key: 'zheng', family: '鄭', name: '浩然', nameEn: 'Zheng Haoran', female: false, age: 29, voice: '玄野武宏', occupation: at('advanced (N2–N1)', 'from Fuzhou, China, who works in Roppongi and has missed the last train more than once') },
  { key: 'song', family: '宋', name: '佳琪', nameEn: 'Song Jiaqi', female: true, age: 28, voice: '冥鳴ひまり', occupation: at('advanced (N2–N1)', 'from Shenyang, China, who works at a Japanese trading company and still mixes up keigo on the phone') },
]

/** Beginner and intermediate teachers (N5 to N3) speak slowly, in class
 *  and when you talk to them; the advanced class hears natural speed. */
export const slowFor = (c: Pick<SchoolClass, 'id'>) => c.id !== 'n2n1'

export interface SchoolClass {
  id: 'n5' | 'n4' | 'n3' | 'n2n1'
  /** The school's level name, the JLPT level, and in English. */
  level: string
  jlpt: string
  en: string
  room: string
  /** Floor number (2 = 2F). */
  floor: number
  teacher: SchoolPerson
  students: string[]
  lessons: Lesson[]
}

const teacher = (key: string, family: string, name: string, nameEn: string, female: boolean, age: number, voice: string, level: string): SchoolPerson => ({
  key,
  family,
  name,
  nameEn,
  female,
  age,
  voice,
  occupation: `Japanese teacher at UJS Language Institute (UJS日本語学校, a Japanese language school in Roppongi), teaching the ${level} class; like any good language teacher you speak clearly, at your students' level, praise effort and gently correct mistakes`,
})

export const CLASSES: SchoolClass[] = [
  { id: 'n5', level: '初級', jlpt: 'N5', en: 'Beginner', room: '201', floor: 2, teacher: teacher('sato', '佐藤', '由美', 'Sato Yumi', true, 41, '東北イタコ', 'beginner (初級, JLPT N5)'), students: ['emily', 'chen', 'wang', 'zhang', 'li'], lessons: n5.lessons },
  { id: 'n4', level: '初中級', jlpt: 'N4', en: 'Lower intermediate', room: '301', floor: 3, teacher: teacher('takahashi', '高橋', '誠', 'Takahashi Makoto', false, 38, '青山龍星', 'lower intermediate (初中級, JLPT N4)'), students: ['liu', 'zhou', 'huang', 'sun'], lessons: n4.lessons },
  { id: 'n3', level: '中級', jlpt: 'N3', en: 'Intermediate', room: '401', floor: 4, teacher: teacher('nakamura', '中村', '千尋', 'Nakamura Chihiro', true, 34, '九州そら', 'intermediate (中級, JLPT N3)'), students: ['yang', 'xu', 'he', 'lin'], lessons: n3.lessons },
  { id: 'n2n1', level: '上級', jlpt: 'N2–N1', en: 'Advanced', room: '501', floor: 5, teacher: teacher('yamamoto', '山本', '健一', 'Yamamoto Ken’ichi', false, 56, '麒ヶ島宗麟', 'advanced (上級, JLPT N2–N1)'), students: ['ma', 'gao', 'zheng', 'song'], lessons: n2n1.lessons },
]

export const studentOf = (key: string) => STUDENTS.find((s) => s.key === key)

/** Who says the class's lines together: a student's voice for the chorus. */
export const chorusOf = (c: SchoolClass) => studentOf(c.students[0])!

/** Today's lesson in a class: they turn over each school day, morning and
 *  afternoon (Tokyo time). */
export function lessonOf(c: SchoolClass, date: Date): Lesson {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const get = (t: string) => Number(parts.find((x) => x.type === t)?.value ?? 0)
  const day = Math.floor(Date.UTC(get('year'), get('month') - 1, get('day')) / 86400000)
  const pm = get('hour') >= 13 ? 1 : 0
  return c.lessons[(day * 2 + pm) % c.lessons.length]
}

/** A line with the player's name put in. */
export const withName = (s: string, name: string, nameEn: string) =>
  name ? s.replaceAll('{name}', name).replaceAll('{nameEn}', nameEn || name) : s.replace(/\{name\}さん、?/g, '').replaceAll('{name}', 'わたし').replace(/\{nameEn\},? ?/g, '')

/** What's said out loud: a line voiced ahead can't have the player's name
 *  in it, so a teacher calling on you ("{name}さん、…") says the rest (the
 *  caption has your name). */
export const spokenOf = (ja: string) => ja.replace(/\{name\}さん、/g, '')

/** Every line a lesson's people say, in their voices, for voicing ahead
 *  (scripts/street-lines.mjs). The player's own lines (their name in them)
 *  are voiced in their voice when said. */
export function lessonLines(): [string, string][] {
  const out: [string, string][] = []
  for (const c of CLASSES)
    for (const l of c.lessons)
      for (const s of l.steps) {
        const who = s.who === 'teacher' ? c.teacher : s.who === 'class' ? chorusOf(c) : studentOf(s.who)
        if (!who) continue
        for (const t of [s.ja, s.right?.ja, s.wrong?.ja].map((x) => x && spokenOf(x))) if (t && !t.includes('{name')) out.push([who.voice, t])
      }
  return out
}

export const SOURCES = [
  'https://ujsli.jp/overview/ (UJS courses by level)',
  'https://www.jlpt.jp/e/about/levelsummary.html (JLPT levels; no official grammar list since 2010)',
  'https://jlptsensei.com/jlpt-n5-grammar-list/',
  'https://jlptsensei.com/jlpt-n4-grammar-list/',
  'https://jlptsensei.com/jlpt-n3-grammar-list/',
  'https://jlptsensei.com/jlpt-n2-grammar-list/',
  'https://jlptsensei.com/jlpt-n1-grammar-list/',
  'みんなの日本語 初級I・II 第1・6・10・15・19・27課 (スリーエーネットワーク)',
]
