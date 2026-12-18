import { useEffect, useMemo, useRef, useState } from 'react'
import { ChoiceList, Subtitle, cn } from '../ui'
import { jaSegments, pickWord, type WordPick } from './JaText'
import type { Dict } from './dict'
import type { Interior } from './interior'
import { toMap } from './interiors/antnbee'
import { FREE_SEAT, classAt, schoolTime } from './interiors/ujs'
import { CLASSES, chorusOf, lessonOf, slowFor, spokenOf, studentOf, withName, type LessonStep, type Line, type SchoolClass, type SchoolPerson } from './lessons'
import { finish as finishLesson, holds, openHomework, saveAt, setHomework, useSchool } from './lessons/school'
import { Karuta } from './lessons/Karuta'
import { SpeakCard } from './lessons/SpeakCard'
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
  // No name yet (a test link, or the default character): the class still
  // needs one to call on you, or its lines lose their subject.
  const nameEn = a?.name || 'Alex'
  return { person: { ...p, voice: voiceFor(p) } as unknown as LifePerson, name: a?.kana || (a?.name ? a.name : 'アレックス'), nameEn }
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

/** A choice list over the classroom: on a dark pane, since the room is
 *  bright and white. */
const LIST = 'pointer-events-auto w-[min(32rem,100%)]'

/** How long a line stays up when nobody can be heard saying it. */
const readMs = (text: string) => Math.min(9000, 1600 + text.length * 140)

type Phase = 'resume' | 'line' | 'line-done' | 'ask' | 'reply' | 'speak' | 'game' | 'roleplay' | 'pairing' | 'qa' | 'asking' | 'end'

interface Caption {
  label: string
  ja: string
  en: string
  idx: number
  /** An English line (said in English): shown as is. */
  english?: boolean
  mark?: { ok: boolean; text: string }
}

/** The chapters of a lesson: where each starts. */
const chaptersOf = (l: { steps: LessonStep[] }) => l.steps.flatMap((s, i) => (s.chapter ? [{ i, ja: s.chapter, en: s.chapterEn ?? '' }] : []))

/** The chapter a step is in (its first step). */
const chapterStart = (l: { steps: LessonStep[] }, i: number) => chaptersOf(l).reduce((at, c) => (c.i <= i ? c.i : at), 0)

function Lesson({ cls, now, dict, furigana, english, muted, onWord }: { cls: SchoolClass; now: Date; dict: Dict | null; furigana: boolean; english: boolean; muted: boolean; onWord: (w: WordPick) => void }) {
  const [lessonIdx, setLessonIdx] = useState(() => cls.lessons.indexOf(lessonOf(cls, now)))
  const lesson = cls.lessons[Math.max(0, lessonIdx)]
  // The whiteboard follows the lesson being taught.
  useEffect(() => {
    setPlaying(cls.id, lesson.id)
    return () => setPlaying(cls.id, null)
  }, [cls.id, lesson.id])
  /** Where you got to last time (stand up any time and come back). */
  const saved = useSchool((s) => s.at[lesson.id] ?? 0)
  const [i, setI] = useState(0)
  const [phase, setPhase] = useState<Phase>(() => (saved > 0 ? 'resume' : 'line'))
  const [caption, setCaption] = useState<Caption | null>(null)
  const romajiOn = usePrefs((s) => s.reading === 'romaji')
  const you = useMemo(me, [])
  const step: LessonStep | undefined = lesson.steps[i]
  const chapters = useMemo(() => chaptersOf(lesson), [lesson])
  /** The step after `from` that plays (some only do, as homework goes). */
  const after = (from: number) => {
    let k = from + 1
    while (k < lesson.steps.length && !holds(lesson.steps[k].if)) k++
    return k
  }
  const go = (k: number) => {
    setCaption(null)
    if (k >= lesson.steps.length) {
      finishLesson(lesson.id)
      setPhase('end')
      return
    }
    saveAt(lesson.id, k)
    setI(k)
    setPhase('line')
  }
  const next = () => go(after(i))
  /** Jump to a chapter (the bar at the top). */
  const jump = (k: number) => {
    hush()
    if (useChat.getState().chat) setChat(null)
    go(holds(lesson.steps[k]?.if) ? k : after(k))
  }
  // Says a line (or holds it up to be read), then calls `done`.
  const say = (who: Who, line: Line, done: () => void, how: { me?: boolean; en?: boolean } = {}) => {
    let off = false
    const start = Date.now()
    const text = withName(how.en ? line.en : line.ja, you.name, you.nameEn)
    const slow = who.key.startsWith('teacher-') && slowFor(cls)
    // Long enough to read, even when the voice is quick (or missing).
    const least = readMs(text) * (slow ? 1 : 0.7)
    const finish = () => {
      if (off) return
      off = true
      classLive.speaker = null
      window.setTimeout(() => !gone && done(), Math.max(650, least - (Date.now() - start)))
    }
    let gone = false
    setCaption({ label: who.label, ja: text, en: how.en ? '' : withName(line.en, you.name, you.nameEn), idx: who.key.startsWith('teacher-') ? 0 : who.key === 'class' ? 2 : who.key === 'me' ? 3 : 1, english: how.en })
    // (笑) and the like are read, not said.
    const words = (how.en ? text : withName(spokenOf(line.ja), you.name, you.nameEn)).replace(/（[^）]*）/g, '').trim()
    classLive.speaker = how.me || !words ? null : figureId(who.key)
    if (muted || !words) window.setTimeout(finish, readMs(text))
    else {
      // Recorded ahead with VOICEVOX (free, however long the class);
      // beginner and intermediate teachers slowly. English asides are
      // ElevenLabs (VOICEVOX only speaks Japanese).
      void speak(words, who.person, finish, how.me ? { huh: true, me: true } : how.en ? { en: true } : { vv: true, ...(slow && { huh: true, slow: true }) })
      // Never stuck on a line that didn't play.
      window.setTimeout(finish, readMs(text) + 6000)
    }
    return () => {
      off = true
      gone = true
      classLive.speaker = null
    }
  }
  const sayAs = (key: string, line: Line, done: () => void) => say(whoSays(cls, key), line, done)
  const meWho: Who = { key: 'me', label: you.name || 'わたし', person: you.person }

  // Each line in turn; homework is set as it's given.
  useEffect(() => {
    if (phase !== 'line' || !step) return
    if (!holds(step.if)) {
      next()
      return
    }
    if (step.homework) setHomework(step.homework)
    const then = () => setPhase(step.ask ? 'ask' : step.speak ? 'speak' : step.game ? 'game' : step.roleplay ? 'roleplay' : step.qa ? 'qa' : 'line-done')
    if (!step.ja && !step.en) return then()
    return say(whoSays(cls, step.who), step, then, { en: step.lang === 'en' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, i, lessonIdx])
  // 'line-done' is a beat between steps (so the effect above re-runs).
  useEffect(() => {
    if (phase === 'line-done') next()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  /** The teacher's answer to yours (right or wrong), then on. */
  const answered = (ok: boolean, skipped = false) => {
    const line = ok ? step?.right : step?.wrong
    setPhase('reply')
    if (!line) return next()
    say(whoSays(cls, 'teacher'), line, next)
    // Skipping isn't getting it wrong.
    setCaption((c) => c && { ...c, mark: { ok, text: ok ? '⭕ 正解 Correct' : skipped ? '↷ スキップ Skipped' : '△ おしい Not quite' } })
  }
  const answer = (k: number) => {
    const c = step?.ask?.[k]
    if (!c) return
    setPhase('reply')
    // Your answer first, in your voice; then the teacher.
    say(meWho, c, () => answered(!!c.ok), { me: true })
  }

  // Asking the teacher a question, or pair work with a classmate: on with
  // the lesson once the chat's over.
  const chatting = useChat((s) => !!s.chat)
  const pairLog = useRef<string[]>([])
  useEffect(() => {
    const off = useChat.subscribe((s) => {
      if (s.chat) pairLog.current = s.chat.log.filter((t) => t.who === 'player').map((t) => t.ja)
    })
    return off
  }, [])
  useEffect(() => {
    if (chatting) return
    if (phase === 'asking') next()
    if (phase === 'pairing' && step?.roleplay) {
      const r = step.roleplay
      let used = false
      try {
        used = pairLog.current.some((l) => new RegExp(r.check).test(l))
      } catch {
        used = false
      }
      // Talked, but not with today's grammar: the teacher says how it
      // goes. Didn't talk at all: on.
      if (!pairLog.current.length) return next()
      say(whoSays(cls, 'teacher'), used ? r.good : r.miss, next)
      setCaption((c) => c && { ...c, mark: { ok: used, text: used ? '⭕ Used today’s grammar' : '△ Try today’s grammar next time' } })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatting])
  useEffect(
    () => () => {
      hush()
      classLive.speaker = null
    },
    [],
  )
  /** A live chat with someone in the room, starting with their line. */
  const chatWith = (key: string, line: Line, extra = '', replies?: Line[]) => {
    const f = streetLive.get(SRC)?.().find((w) => w.id === figureId(key))
    if (!f) return false
    const base = f.person()
    const person = extra ? ({ ...base, occupation: `${base.occupation}. ${extra}` } as LifePerson) : base
    const near: Approachable = { person, group: [person], walking: false, z: f.z, spots: () => [{ x: f.x, y: f.y }], where: () => ({ x: f.x, y: f.y }) }
    startChat(near)
    const said = { ja: withName(line.ja, you.name, you.nameEn), en: withName(line.en, you.name, you.nameEn) }
    setChat((c) => c && { ...c, line: said, log: [{ who: 'npc', ja: said.ja }], ...(replies && { replies }) })
    return true
  }
  const raiseHand = () => {
    setPhase('asking')
    const line = you.name ? { ja: `はい、${you.name}さん、どうぞ。何ですか？`, en: `Yes, ${you.nameEn}, go ahead. What is it?` } : { ja: 'はい、どうぞ。何ですか？', en: 'Yes, go ahead. What is it?' }
    if (!chatWith(`teacher-${cls.id}`, line)) next()
  }
  const noQuestions = () => {
    setPhase('reply')
    say(meWho, { ja: '大丈夫です。', en: 'No questions.' }, next, { me: true })
  }
  const pairUp = () => {
    const r = step?.roleplay
    if (!r) return next()
    pairLog.current = []
    setPhase('pairing')
    const scene = `Right now it's pair work in class: ${r.scene} Stay in character as yourself, speak at the class's level (${cls.level}, JLPT ${cls.jlpt}), keep each turn short (one or two sentences), and after five or six exchanges wrap up naturally (end true).`
    if (!chatWith(r.with, r.open, scene, r.starts)) next()
  }

  if (phase === 'asking' || phase === 'pairing') return null
  const title = (
    <div className="pointer-events-auto flex max-w-full flex-col items-center gap-1">
      <div className="corner-sm bg-ink/85 px-3 py-1.5 text-[0.8em] text-white/80">
        <span lang="ja">
          {cls.room}　{cls.level}（{cls.jlpt}）　{lesson.title}
        </span>
        <span className="ml-2 text-paper-dim">
          {lesson.titleEn}
          {lesson.minutes ? ` · about ${lesson.minutes} min` : ''}
        </span>
      </div>
      {chapters.length > 1 && (
        <div className="flex max-w-full flex-wrap items-center justify-center gap-1 text-[0.72em]">
          <span className="hidden text-white/60 [text-shadow:0_1px_2px_#000] sm:inline">Chapters</span>
          {chapters.map((c, k) => {
            const here = phase !== 'resume' && phase !== 'end' && chapterStart(lesson, i) === c.i
            const past = phase === 'end' || (phase !== 'resume' && c.i < chapterStart(lesson, i))
            return (
              <button
                key={c.i}
                type="button"
                title={`${c.ja} · ${c.en}`}
                aria-label={`Jump to ${c.en}`}
                onClick={() => jump(c.i)}
                className={cn('corner-sm px-2 py-0.5', here ? 'bg-paper text-ink' : past ? 'bg-ink/85 text-white/45' : 'bg-ink/85 text-white/80 hover:bg-ink-3')}
              >
                {/* The chapter you're in by name; the rest by number (hover for theirs). */}
                {here ? (
                  <>
                    <span lang="ja">
                      {k + 1}. {c.ja}
                    </span>
                    {english && <span className="ml-1 text-ink/60">{c.en}</span>}
                  </>
                ) : (
                  <span className="tabular-nums">{k + 1}</span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
  const resumeAt = chapterStart(lesson, saved)
  const resumeCh = chapters.find((c) => c.i === resumeAt)
  return (
    <div className="flex w-full flex-col items-center gap-2">
      {title}
      {caption && (caption.ja || caption.english) && phase !== 'speak' && (
        <Subtitle
          className="pointer-events-auto"
          speaker={<span lang="ja">{caption.label}</span>}
          speakerIndex={caption.idx}
          text={caption.english ? caption.ja || '' : jaSegments(caption.ja, dict)}
          english={caption.en}
          showEnglish={english && !caption.english}
          furigana={furigana}
          romaji={romajiOn && !caption.english ? toRomaji(caption.ja, dict) : null}
          onWord={pickWord(onWord)}
        >
          {caption.mark && <p className={cn('mt-1 text-[0.95em] font-semibold', caption.mark.ok ? 'text-[#9ef0b0]' : 'text-[#ffd27a]')}>{caption.mark.text}</p>}
        </Subtitle>
      )}
      {phase === 'resume' && (
        <ChoiceList
          key={`resume:${lesson.id}`}
          autoFocus
          numbered
          subtle
          className={LIST}
          items={[
            { label: `Pick up where you left off ▸`, hint: resumeCh ? `${resumeCh.ja} · ${resumeCh.en}` : undefined, onSelect: () => go(holds(lesson.steps[resumeAt]?.if) ? resumeAt : after(resumeAt)) },
            { label: 'Start from the beginning', hint: lesson.title, onSelect: () => go(0) },
          ]}
        />
      )}
      {phase === 'ask' && step?.ask && (
        <ChoiceList key={`ask:${lesson.id}:${i}`} autoFocus numbered subtle className={LIST} items={step.ask.map((c) => ({ label: <span lang="ja">{withName(c.ja, you.name, you.nameEn)}</span>, hint: english ? withName(c.en, you.name, you.nameEn) : undefined }))} onChoose={answer} />
      )}
      {phase === 'speak' && step?.speak && <SpeakCard key={`speak:${lesson.id}:${i}`} line={step.speak} also={step.speak.also} name={you.name} nameEn={you.nameEn} dict={dict} furigana={furigana} english={english} onWord={onWord} onDone={answered} />}
      {phase === 'game' && step?.game && <Karuta key={`game:${lesson.id}:${i}`} game={step.game} rivalName={whoSays(cls, step.game.rival).label} say={sayAs} english={english} onDone={next} />}
      {phase === 'roleplay' && step?.roleplay && (
        <div className="corner pointer-events-auto flex w-[min(34rem,100%)] flex-col gap-1.5 bg-ink/80 px-4 py-3 text-paper elevation-sm">
          <div className="text-[0.8em] tracking-wide text-paper-dim">
            PAIR WORK · with <span lang="ja">{whoSays(cls, step.roleplay.with).label}</span> · a real conversation
          </div>
          <p className="text-[1em]">{step.roleplay.goal}</p>
          <div className="flex flex-col gap-0.5 text-[0.9em]">
            {step.roleplay.hints.map((h) => (
              <div key={h.ja}>
                <span lang="ja">{h.ja}</span>
                <span className="ml-2 text-paper-dim">{h.en}</span>
              </div>
            ))}
          </div>
          <ChoiceList
            key={`pair:${lesson.id}:${i}`}
            autoFocus
            numbered
            subtle
            items={[
              { label: '🗣 Start talking', hint: 'Speak or type; say goodbye when you’re done', onSelect: pairUp },
              { label: 'Sit this one out', hint: 'Go on with the lesson', onSelect: next },
            ]}
          />
        </div>
      )}
      {phase === 'qa' && (
        <ChoiceList
          key={`qa:${lesson.id}:${i}`}
          autoFocus
          numbered
          subtle
          className={LIST}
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
          className={LIST}
          items={[
            ...openHomework().map((h) => ({ label: `📓 Homework: ${h.en}`, hint: 'Out in the city. The teacher will ask next class.', onSelect: () => {} })),
            {
              label: 'Next lesson ▸',
              hint: cls.lessons[(lessonIdx + 1) % cls.lessons.length].title,
              onSelect: () => {
                setLessonIdx((lessonIdx + 1) % cls.lessons.length)
                setCaption(null)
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
  // Anywhere in the classroom in class time: one tap (or Space, Enter or
  // J) and you're in the empty seat. Nobody in the room starts a chat
  // while class is on (casts.ts: quiet), so this is the thing to do here.
  const canSit = when === 'class' && !!seat && !seated
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.code === 'KeyJ' && useClassroom.getState().seated) return standUp()
      if (!canSit || !seat || !(e.code === 'KeyJ' || e.code === 'Space' || e.key === 'Enter')) return
      e.preventDefault()
      e.stopImmediatePropagation()
      sitDown(seat)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [canSit, seat]) // eslint-disable-line react-hooks/exhaustive-deps
  // Leaving the building (or the floor) stands you up.
  useEffect(() => () => standUp(), [])
  if (!cls) return null
  if (seated) return <Lesson cls={cls} now={now} dict={dict} furigana={furigana} english={english} muted={muted} onWord={onWord} />
  const lesson = lessonOf(cls, now)
  const t = cls.teacher
  return (
    <div className="corner pointer-events-auto flex max-w-full flex-col gap-1 self-center bg-ink/85 px-3.5 py-2 text-paper elevation-sm">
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
          {canSit && (
            <button type="button" autoFocus onClick={() => seat && sitDown(seat)} className="corner-sm mt-1.5 flex items-center justify-center gap-2 self-stretch bg-coral px-4 py-2 text-[1.1em] font-semibold text-ink elevation-sm hover:bg-white">
              <span lang="ja">🪑 授業に参加する</span>
              <span className="font-normal">Join the class</span>
              {!coarse && <span className="rounded border border-ink/30 px-1.5 text-[0.7em] font-normal text-ink/60">Space</span>}
            </button>
          )}
          <div className="text-[0.8em] text-paper-dim">About {lesson.minutes ?? 10} min · leave any time, and pick up where you left off</div>
        </>
      ) : (
        <div className="text-[0.85em] text-paper-dim">
          No class right now{when === 'break' ? ' (break)' : ''}. Classes run Monday to Friday, 9:00–12:30 and 13:20–16:50, Tokyo time.
        </div>
      )}
    </div>
  )
}
