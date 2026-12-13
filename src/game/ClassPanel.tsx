import { useEffect, useMemo, useRef, useState } from 'react'
import { ChoiceList, Subtitle, cn } from '../ui'
import { jaSegments, pickWord, type WordPick } from './JaText'
import type { Dict } from './dict'
import type { Interior } from './interior'
import { toMap } from './interiors/antnbee'
import { FREE_SEAT, classAt, schoolTime } from './interiors/ujs'
import { CLASSES, chorusOf, lessonOf, slowFor, spokenOf, studentOf, withName, type LessonStep, type SchoolClass, type SchoolPerson } from './lessons'
import { classLive, setPlaying, sitDown, standUp, useClassroom } from './lessons/classroom'
import { streetLive, type Approachable, type LifePerson } from './life'
import { hush, speak } from './speech'
import { loadAvatar } from './avatar'
import { voiceFor } from './voices'
import { playerId } from '../state/player'
import { setChat, useChat } from '../state/chat'
import { startChat } from './Approach'
import { usePrefs } from '../state/prefs'
import { toRomaji } from './romaji'

// Sitting in on a class at UJS. Walk into a classroom in class time and
// the room's card says what's on; take the empty seat (J) and the lesson
// plays: the teacher explains, the class repeats, classmates answer, the
// teacher asks you (pick an answer: 1, 2, 3), and when they ask for
// questions you can raise your hand and ask anything (a live chat with the
// teacher, who knows today's lesson). Stand up (J) any time.

const SRC = 'room:ujs'
const figureId = (key: string) => `${SRC}:${key}`

/** Someone in the lesson, as a voice to speak with. */
const voiceOf = (p: SchoolPerson, key: string) => ({ id: figureId(key), voice: p.voice, gender: p.female ? 'female' : 'male', age: p.age }) as unknown as LifePerson

function me() {
  const a = loadAvatar()
  const woman = a?.gender === 'woman'
  const p = { id: `player:${playerId() ?? ''}`, gender: woman ? 'female' : 'male', age: 27 }
  return { person: { ...p, voice: voiceFor(p) } as unknown as LifePerson, name: a?.kana || a?.name || '', nameEn: a?.name || '' }
}

interface Who {
  key: string
  label: string
  person: LifePerson
}

function whoSays(c: SchoolClass, who: string): Who {
  if (who === 'teacher') return { key: `teacher-${c.id}`, label: `${c.teacher.family}先生`, person: voiceOf(c.teacher, `teacher-${c.id}`) }
  if (who === 'class') return { key: 'class', label: 'みんな', person: voiceOf(chorusOf(c), 'class') }
  const s = studentOf(who)!
  return { key: who, label: s.family ? `${s.family}さん` : s.name.split('・')[0], person: voiceOf(s, who) }
}

/** How long a line stays up when nobody can be heard saying it. */
const readMs = (ja: string) => Math.min(9000, 1600 + ja.length * 140)

type Phase = 'line' | 'ask' | 'reply' | 'qa' | 'asking' | 'end'

function Lesson({ cls, now, dict, furigana, english, muted, onWord }: { cls: SchoolClass; now: Date; dict: Dict | null; furigana: boolean; english: boolean; muted: boolean; onWord: (w: WordPick) => void }) {
  const [lessonIdx, setLessonIdx] = useState(() => cls.lessons.indexOf(lessonOf(cls, now)))
  const lesson = cls.lessons[Math.max(0, lessonIdx)]
  // The whiteboard follows the lesson being taught.
  useEffect(() => {
    setPlaying(cls.id, lesson.id)
    return () => setPlaying(cls.id, null)
  }, [cls.id, lesson.id])
  const [i, setI] = useState(0)
  const [phase, setPhase] = useState<Phase>('line')
  const [reply, setReply] = useState<{ mine: string; ok: boolean } | null>(null)
  /** Your line being said (an answer, or "no questions"). */
  const pending = useRef('')
  const romajiOn = usePrefs((s) => s.reading === 'romaji')
  const you = useMemo(me, [])
  const step: LessonStep | undefined = lesson.steps[i]
  const next = () => {
    setReply(null)
    if (i + 1 >= lesson.steps.length) setPhase('end')
    else {
      setI(i + 1)
      setPhase('line')
    }
  }
  // Says a line (or holds it up to be read), then calls `done`.
  const say = (who: Who, ja: string, done: () => void, how: { me?: boolean } = {}) => {
    let off = false
    const start = Date.now()
    // Long enough to read, even when the voice is quick (or missing).
    const least = readMs(ja) * (who.key.startsWith('teacher-') && slowFor(cls) ? 1 : 0.7)
    const finish = () => {
      if (off) return
      off = true
      classLive.speaker = null
      window.setTimeout(done, Math.max(650, least - (Date.now() - start)))
    }
    // (笑) and the like are read, not said.
    const words = withName(spokenOf(ja), you.name, you.nameEn).replace(/（[^）]*）/g, '').trim()
    classLive.speaker = how.me || !words ? null : figureId(who.key)
    if (muted || !words) window.setTimeout(finish, readMs(ja))
    else {
      // Beginner and intermediate teachers speak slowly.
      const slow = who.key.startsWith('teacher-') && slowFor(cls)
      void speak(words, who.person, finish, how.me ? { huh: true, me: true } : slow ? { huh: true, slow: true } : {})
      // Never stuck on a line that didn't play.
      window.setTimeout(finish, readMs(ja) + 6000)
    }
    return () => {
      off = true
      classLive.speaker = null
    }
  }
  // Each line in turn.
  useEffect(() => {
    if (phase !== 'line' || !step) return
    return say(whoSays(cls, step.who), step.ja, () => (step.ask ? setPhase('ask') : step.qa ? setPhase('qa') : next()))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, i, lessonIdx])
  // The teacher's answer to yours.
  useEffect(() => {
    if (phase !== 'reply' || !reply || !step) return
    const line = reply.ok ? step.right : step.wrong
    if (!line) {
      next()
      return
    }
    return say(whoSays(cls, 'teacher'), line.ja, next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, reply])
  // Asking the teacher a question: on with the lesson once the chat's over.
  const chatting = useChat((s) => !!s.chat)
  useEffect(() => {
    if (phase === 'asking' && !chatting) next()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, chatting])
  useEffect(
    () => () => {
      hush()
      classLive.speaker = null
    },
    [],
  )
  const answer = (k: number) => {
    const c = step?.ask?.[k]
    if (!c) return
    setPhase('reply')
    const mine = withName(c.ja, you.name, you.nameEn)
    // Your answer first, in your voice; then the teacher.
    pending.current = mine
    say({ key: 'me', label: you.name || 'わたし', person: you.person }, mine, () => setReply({ mine, ok: !!c.ok }), { me: true })
  }
  const raiseHand = () => {
    const t = streetLive.get(SRC)?.().find((w) => w.id === figureId(`teacher-${cls.id}`))
    if (!t) return next()
    const person = t.person()
    const near: Approachable = { person, group: [person], walking: false, z: t.z, spots: () => [{ x: t.x, y: t.y }], where: () => ({ x: t.x, y: t.y }) }
    setPhase('asking')
    startChat(near)
    const line = you.name ? { ja: `はい、${you.name}さん、どうぞ。何ですか？`, en: `Yes, ${you.nameEn}, go ahead. What is it?` } : { ja: 'はい、どうぞ。何ですか？', en: 'Yes, go ahead. What is it?' }
    setChat((c) => c && { ...c, line, log: [{ who: 'npc', ja: line.ja }] })
  }
  const noQuestions = () => {
    pending.current = '大丈夫です。'
    setPhase('reply')
    say({ key: 'me', label: you.name || 'わたし', person: you.person }, '大丈夫です。', next, { me: true })
  }
  if (phase === 'asking') return null
  // What's up on screen: the line being said, or your answer.
  const shown =
    phase === 'reply' && !reply
      ? { label: you.name || 'わたし', ja: pending.current, en: step?.ask?.find((c) => withName(c.ja, you.name, you.nameEn) === pending.current)?.en ?? 'No questions.', idx: 3 }
      : phase === 'reply' && reply
        ? { label: whoSays(cls, 'teacher').label, ja: (reply.ok ? step?.right : step?.wrong)?.ja ?? '', en: (reply.ok ? step?.right : step?.wrong)?.en ?? '', idx: 0 }
        : phase === 'end'
          ? null
          : step && { label: whoSays(cls, step.who).label, ja: withName(step.ja, you.name, you.nameEn), en: withName(step.en, you.name, you.nameEn), idx: step.who === 'teacher' ? 0 : step.who === 'class' ? 2 : 1 }
  const mark = reply && phase === 'reply' ? (reply.ok ? '⭕ 正解 Correct' : '△ おしい Not quite') : null
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="pointer-events-auto rounded-full bg-black/35 px-3 py-0.5 text-[0.8em] text-white/80 backdrop-blur-sm">
        <span lang="ja">
          {cls.room}　{cls.level}（{cls.jlpt}）　{lesson.title}
        </span>
        <span className="ml-2 text-white/55">
          {lesson.titleEn} · {Math.min(i + 1, lesson.steps.length)}/{lesson.steps.length}
        </span>
      </div>
      {shown && shown.ja && (
        <Subtitle
          className="pointer-events-auto"
          speaker={<span lang="ja">{shown.label}</span>}
          speakerIndex={shown.idx}
          text={jaSegments(shown.ja, dict)}
          english={shown.en}
          showEnglish={english}
          furigana={furigana}
          romaji={romajiOn ? toRomaji(shown.ja, dict) : null}
          onWord={pickWord(onWord)}
        >
          {mark && <p className={cn('mt-1 text-[0.95em] font-semibold', reply?.ok ? 'text-[#9ef0b0]' : 'text-[#ffd27a]')}>{mark}</p>}
        </Subtitle>
      )}
      {phase === 'ask' && step?.ask && (
        <ChoiceList key={`ask:${lesson.id}:${i}`} autoFocus numbered subtle className="pointer-events-auto w-[min(32rem,100%)]" items={step.ask.map((c) => ({ label: <span lang="ja">{withName(c.ja, you.name, you.nameEn)}</span>, hint: english ? c.en : undefined }))} onChoose={answer} />
      )}
      {phase === 'qa' && (
        <ChoiceList
          key={`qa:${lesson.id}:${i}`}
          autoFocus
          numbered
          subtle
          className="pointer-events-auto w-[min(32rem,100%)]"
          items={[
            { label: '✋ はい！ Raise your hand', hint: 'Ask the teacher anything about today’s lesson (a live chat)', onSelect: raiseHand },
            { label: <span lang="ja">大丈夫です。</span>, hint: 'No questions: go on', onSelect: noQuestions },
          ]}
        />
      )}
      {phase === 'end' && (
        <ChoiceList
          key={`end:${lesson.id}`}
          autoFocus
          numbered
          subtle
          className="pointer-events-auto w-[min(32rem,100%)]"
          items={[
            {
              label: 'Next lesson ▸',
              hint: cls.lessons[(lessonIdx + 1) % cls.lessons.length].title,
              onSelect: () => {
                setLessonIdx((lessonIdx + 1) % cls.lessons.length)
                setI(0)
                setPhase('line')
              },
            },
            { label: 'Stand up', hint: 'Leave the class (J)', onSelect: standUp },
          ]}
        />
      )}
    </div>
  )
}

/** The class in the room you're in: what's on, the seat to take, and the
 *  lesson once you've sat down. */
export function ClassPanel({ it, x, y, z, now, dict, furigana, english, muted, coarse, onWord }: { it: Interior; x: number; y: number; z: number; now: Date; dict: Dict | null; furigana: boolean; english: boolean; muted: boolean; coarse: boolean; onWord: (w: WordPick) => void }) {
  const seated = useClassroom((s) => s.seated)
  const here = classAt(it, x, y, z)
  const cls = seated ? (CLASSES.find((c) => c.id === seated.cls) ?? null) : (here?.level.cls ?? null)
  const when = schoolTime(now)
  const seat = useMemo(() => {
    if (!here?.level.cls) return null
    const s = here.level.seats[FREE_SEAT]
    if (!s) return null
    const [sx, sy] = toMap(it.place, s[0], s[1])
    const [fx, fy] = toMap(it.place, s[0], s[1] + 1)
    const [bx, by] = toMap(it.place, s[0], s[1] - 0.45)
    return { x: sx, y: sy, z: it.z + here.level.z, heading: Math.atan2(fx - sx, fy - sy), stand: { x: bx, y: by }, cls: here.level.cls.id }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here?.level.level, it])
  const near = !!seat && Math.hypot(seat.x - x, seat.y - y) < 1.8
  const canSit = when === 'class' && near && !seated
  // J: sit down at the free seat, or stand up.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyJ' || e.repeat || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (useClassroom.getState().seated) standUp()
      else if (canSit && seat) sitDown(seat)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [canSit, seat]) // eslint-disable-line react-hooks/exhaustive-deps
  // Leaving the building (or the floor) stands you up.
  useEffect(() => () => standUp(), [])
  if (!cls) return null
  if (seated) return <Lesson cls={cls} now={now} dict={dict} furigana={furigana} english={english} muted={muted} onWord={onWord} />
  const lesson = lessonOf(cls, now)
  const t = cls.teacher
  return (
    <div className="corner pointer-events-auto flex max-w-full flex-col gap-1 self-center bg-ink/75 px-3.5 py-2 text-paper backdrop-blur-sm drop-hard-sm">
      <div className="flex items-baseline gap-2">
        <span className="text-[1.05em]" lang="ja">
          {cls.room}教室　{cls.level}（{cls.jlpt}）　{t.family}先生
        </span>
        <span className="text-[0.8em] text-paper-dim">
          Room {cls.room} · {cls.en} · {t.nameEn}
        </span>
      </div>
      {when === 'class' ? (
        <>
          <div className="text-[0.9em]">
            <span lang="ja">今日の授業：{lesson.title}</span>
            <span className="ml-2 text-paper-dim">Today: {lesson.titleEn}</span>
          </div>
          {canSit ? (
            <button type="button" onClick={() => seat && sitDown(seat)} className="corner-sm mt-1 self-start bg-paper px-3 py-1 text-[0.9em] text-ink hover:bg-white">
              <span lang="ja">座る</span> · Sit down and join in{coarse ? '' : ' (J)'}
            </button>
          ) : (
            <div className="text-[0.85em] text-paper-dim">There’s an empty seat in the front row: walk over to it to join the class.</div>
          )}
        </>
      ) : (
        <div className="text-[0.85em] text-paper-dim">
          No class right now{when === 'break' ? ' (break)' : ''}. Classes run Monday to Friday, 9:00–12:30 and 13:20–16:50, Tokyo time.
        </div>
      )}
    </div>
  )
}
