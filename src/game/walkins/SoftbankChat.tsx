import { useEffect, useMemo, useRef, useState } from 'react'
import { Button, ChoiceList, Subtitle } from '../../ui'
import { jaSegments, pickWord, type WordPick } from '../JaText'
import type { Dict } from '../dict'
import type { Interior } from '../interior'
import { streetLive, type LifePerson } from '../life'
import { hush, speak } from '../speech'
import { loadAvatar } from '../avatar'
import { voiceFor } from '../voices'
import { playerId } from '../../state/player'
import { HuhButton } from '../Approach'
import { usePrefs } from '../../state/prefs'
import { HUH_PREFACE } from '../huh'
import { toRomaji } from '../romaji'
import { autopilot, chatView } from '../input'
import { useBag } from '../../state/bag'
import { LOW_LINE, STEPS, buyPhone, doneLine, sayOf, stepFor, type Choice, type Text, type Want } from '../PhoneShop'
import { calledCounter, softbankPlan, walkToCounter } from './softbank'

// Buying your phone at SoftBank, as a conversation like any other: the
// camera comes down over your shoulder to the clerk, her lines are
// subtitles in her voice, and your answers are where suggested replies go.
// The reception clerk takes your number; then you're called, walk to the
// counter, and the clerk there sets you up (PhoneShop.tsx has the script).

const SRC = 'room:softbank'

interface Said {
  me?: boolean
  t: Text
}

/** What happens once the lines are said. */
type After = 'ask' | 'walk' | 'pay' | 'done' | 'leave'

interface Run {
  seq: number
  lines: Said[]
  k: number
  after: After
}

let runs = 0

const readMs = (ja: string) => Math.min(9000, 1600 + ja.length * 130)

function me() {
  const a = loadAvatar()
  const woman = a?.gender === 'woman'
  const p = { id: `player:${playerId() ?? ''}`, gender: woman ? 'female' : 'male', age: 27 }
  return { person: { ...p, voice: voiceFor(p) } as unknown as LifePerson, name: a?.kana || a?.name || '' }
}

const LEAVE: Text = { ja: 'すみません、またにします。', en: 'Sorry, maybe another time.' }
const BYE: Text = { ja: 'かしこまりました。またお越しくださいませ。', en: 'Certainly. Please come again.' }

export function SoftbankChat({ it, x, y, dict, furigana, english, muted, onWord, onDone }: { it: Interior; x: number; y: number; dict: Dict | null; furigana: boolean; english: boolean; muted: boolean; onWord: (w: WordPick) => void; onDone: () => void }) {
  const plan = useMemo(() => softbankPlan(it.place), [it.place])
  const counter = useMemo(() => calledCounter(plan), [plan])
  const you = useMemo(me, [])
  const romajiOn = usePrefs((s) => s.reading === 'romaji')
  const slowMode = usePrefs((s) => s.slow)
  const [step, setStep] = useState(0)
  const [want, setWant] = useState<Want>('phone')
  const [run, setRun] = useState<Run>(() =>
    useBag.getState().items.phone
      ? { seq: ++runs, lines: [{ t: { ja: 'いつもありがとうございます。携帯は、もうお持ちですね。何かございましたら、いつでもどうぞ。', en: 'Thank you as always. You already have your phone. If anything comes up, come any time.' } }], k: 0, after: 'leave' }
      : { seq: ++runs, lines: [{ t: sayOf(STEPS[0], 'phone', counter.n) }], k: 0, after: 'ask' },
  )
  const [walking, setWalking] = useState(false)
  const [paid, setPaid] = useState<string | null>(null)
  // "Huh?" on her line: 1 said again slowly (with romaji), 2 the English.
  const [huh, setHuh] = useState<{ of: string; n: number } | null>(null)
  const pos = useRef({ x, y })
  pos.current = { x, y }
  // Reception until you're called; then the clerk at your counter.
  const clerkId = `${SRC}:${step >= 2 ? `clerk-${counter.k}` : 'reception'}`
  const clerk = () => streetLive.get(SRC)?.().find((w) => w.id === clerkId)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const clerkVoice = useMemo(() => clerk()?.person() ?? null, [clerkId])
  const said = run.lines[run.k]

  // The camera over your shoulder to her, as in any conversation; not
  // while you walk over to the counter.
  useEffect(() => {
    if (walking) return
    const place = () => {
      const c = clerk()
      if (c) chatView.people = [{ x: c.x, y: c.y }]
    }
    place()
    chatView.speaker = 0
    chatView.uiTop = 0.55
    chatView.uiLeft = 0
    chatView.uiRight = 1
    chatView.on = chatView.people.length > 0
    return () => {
      chatView.on = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walking, clerkId])
  useEffect(
    () => () => {
      hush()
      autopilot.path = []
      autopilot.done = undefined
    },
    [],
  )

  // Each line in turn, then what comes after.
  useEffect(() => {
    if (walking) return
    if (said) {
      if (huh?.of === `${run.seq}:${run.k}`) return
      let off = false
      const t0 = Date.now()
      const slow = slowMode && !said.me
      const least = readMs(said.t.ja) * (slow ? 1.1 : 0.75)
      const next = () => {
        if (off) return
        off = true
        window.setTimeout(() => setRun((r) => (r.seq === run.seq && r.k === run.k ? { ...r, k: r.k + 1 } : r)), Math.max(600, least - (Date.now() - t0)))
      }
      if (muted) window.setTimeout(next, readMs(said.t.ja) * (slow ? 1.5 : 1))
      else {
        void speak(said.t.ja, said.me ? you.person : clerkVoice, next, said.me ? { huh: true, me: true } : slow ? { huh: true, slow: true } : {})
        window.setTimeout(next, readMs(said.t.ja) * (slow ? 1.6 : 1) + 6000)
      }
      return () => {
        off = true
      }
    }
    if (run.after === 'leave') onDone()
    if (run.after === 'walk') {
      // Over to your counter; she greets you when you get there.
      setWalking(true)
      autopilot.path = walkToCounter(it, pos.current.x, pos.current.y)
      autopilot.done = () => {
        autopilot.done = undefined
        setWalking(false)
        setStep(3)
        setRun({ seq: ++runs, lines: [{ t: sayOf(STEPS[3], want, counter.n) }], k: 0, after: 'ask' })
      }
    }
    if (run.after === 'pay')
      void buyPhone(want).then((n) => {
        if (n) setPaid(n)
        setRun({ seq: ++runs, lines: [{ t: n ? doneLine(want, n) : LOW_LINE }], k: 0, after: n ? 'done' : 'ask' })
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, walking, huh])

  const choose = (c: Choice | 'leave') => {
    setHuh(null)
    if (c === 'leave') return setRun({ seq: ++runs, lines: [{ me: true, t: LEAVE }, { t: BYE }], k: 0, after: 'leave' })
    const w = c.want ?? want
    if (c.want) setWant(c.want)
    const mine: Said = { me: true, t: c }
    if (c.to === 'pay') return setRun({ seq: ++runs, lines: [mine], k: 0, after: 'pay' })
    if (typeof c.to !== 'number') return setRun({ seq: ++runs, lines: [mine, { t: c.to }], k: 0, after: 'ask' })
    const next = stepFor(c.to, w)
    // Called: off you go to the counter.
    if (step === 2) return setRun({ seq: ++runs, lines: [mine], k: 0, after: 'walk' })
    setStep(next)
    setRun({ seq: ++runs, lines: [mine, { t: sayOf(STEPS[next], w, counter.n) }], k: 0, after: 'ask' })
  }

  // Her line on screen: the one being said, or the last while you choose.
  const shownAt = said ? run.k : run.lines.length - 1
  const shown = run.lines[shownAt]
  const shownKey = `${run.seq}:${shownAt}`
  const asked = huh?.of === shownKey ? huh.n : 0
  const sayHuh = () => {
    if (!shown || shown.me || asked >= 2) return
    if (asked === 1 || slowMode) return setHuh({ of: shownKey, n: 2 })
    setHuh({ of: shownKey, n: 1 })
    if (muted) return
    const again = () => void speak(shown.t.ja, clerkVoice, undefined, { huh: true, slow: true })
    void speak(HUH_PREFACE.polite.ja, clerkVoice, again, { huh: true })
  }
  const goOn = () => {
    hush()
    setRun((r) => (r.seq === run.seq && r.k === run.k ? { ...r, k: r.k + 1 } : r))
  }
  const held = !!said && asked > 0
  const asking = !said && !walking && run.after === 'ask'
  const hint = (t: Text) => [(romajiOn || slowMode) && toRomaji(t.ja, dict), (english || slowMode) && t.en].filter(Boolean).join(' · ') || undefined
  const items = [
    ...STEPS[step].choices.map((c) => ({ label: <span lang="ja">{c.ja}</span>, hint: hint(c), onSelect: () => choose(c) })),
    { label: <span lang="ja">{LEAVE.ja}</span>, hint: hint(LEAVE), onSelect: () => choose('leave') },
  ]
  const speaker = step >= 2 ? `${counter.n}番カウンターの店員` : '受付の店員'

  if (walking)
    return (
      <div className="pointer-events-auto rounded-full bg-black/40 px-3 py-0.5 text-[0.85em] text-white/85">
        <span lang="ja">{counter.n}番カウンターへ…</span> Walking over to counter {counter.n}
      </div>
    )
  return (
    <div className="flex w-full flex-col items-center gap-2">
      {step === 1 && !said && (
        <div className="pointer-events-auto rounded-full bg-black/40 px-3 py-0.5 text-[0.8em] text-white/85">
          🎫 <span lang="ja">番号札 12番</span> Your number: 12
        </div>
      )}
      {shown && (
        <Subtitle
          className="pointer-events-auto"
          speaker={<span lang="ja">{shown.me ? you.name || 'わたし' : speaker}</span>}
          speakerIndex={shown.me ? 3 : 0}
          text={jaSegments(shown.t.ja, dict)}
          english={shown.t.en}
          showEnglish={english || (!shown.me && asked >= 2)}
          furigana={furigana}
          romaji={romajiOn || slowMode || (!shown.me && asked > 0) ? toRomaji(shown.t.ja, dict) : null}
          onWord={pickWord(onWord)}
        />
      )}
      {shown && !shown.me && !paid && (asked < 2 || held) && (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
          {asked < 2 && !(english && slowMode) && <HuhButton asked={asked === 0 && !slowMode ? 0 : 1} compact onClick={sayHuh} />}
          {held && (
            <button type="button" onClick={goOn} className="pointer-events-auto mt-1.5 rounded-full bg-white/85 px-3 py-0.5 text-[0.85em] text-sumi hover:bg-white">
              <span lang="ja">次へ</span> <span className="opacity-70">Next ▸</span>
            </button>
          )}
        </div>
      )}
      {asking && <ChoiceList key={shownKey} autoFocus numbered subtle className="pointer-events-auto w-[min(32rem,100%)]" items={items} />}
      {paid && !said && (
        <div className="corner pointer-events-auto flex w-[min(32rem,100%)] flex-col gap-2 bg-ink/80 px-3.5 py-2.5 text-paper backdrop-blur-sm drop-hard-sm">
          <p className="text-[0.9em]">
            📱 {want === 'sim' ? 'Your phone has a Japanese number now' : 'You have a Japanese phone'}: {paid}. Ask people you meet 「番号交換しませんか？」 to swap numbers. Texts show up in 💬 Talk on the menu.
          </p>
          <Button variant="gold" onClick={onDone}>
            <span lang="ja">ありがとうございました！</span>
          </Button>
        </div>
      )}
    </div>
  )
}
