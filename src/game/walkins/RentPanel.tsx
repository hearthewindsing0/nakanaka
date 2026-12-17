import { useEffect, useMemo, useRef, useState } from 'react'
import { ChoiceList, Subtitle, cn } from '../../ui'
import { jaSegments, pickWord, type WordPick } from '../JaText'
import type { Dict } from '../dict'
import type { Interior } from '../interior'
import { streetLive, type Approachable, type LifePerson } from '../life'
import { hush, speak } from '../speech'
import { loadAvatar } from '../avatar'
import { voiceFor } from '../voices'
import { playerId } from '../../state/player'
import { setChat, useChat } from '../../state/chat'
import { HuhButton, ModeOffer, keepMode, startChat } from '../Approach'
import { offerMode, usePrefs } from '../../state/prefs'
import { HUH_ASK, HUH_PREFACE } from '../huh'
import { toRomaji } from '../romaji'
import { moveOut, setStop, setTalking, setViewing, signLease, useHome } from '../../state/home'
import { autopilot, chatView } from '../input'
import { RESIDIA, residiaHours, residiaWhere, tourWalk, type TourStop } from './residia'
import { AGENT_VOICE, SCRIPT, type BeatId, type Choice, type Line } from './rent'

// Renting a flat at Residia (rent.ts has the script). Inside the building
// the card says whether the agent is in; ask her for a viewing (J) and she
// talks you through it, a line at a time, with choices to answer. The
// tour waits until you're up in unit 212. Leave the building and it's off.
// Once it's yours, the card says so (and lets you give notice).

/** Starters for your own questions on the viewing (the live chat's own
 *  suggestions take over once she answers). */
const VIEWING_ASKS = [
  { ja: '家賃は少し下がりますか？', en: 'Could the rent come down a little?', romaji: 'Yachin wa sukoshi sagarimasu ka?' },
  { ja: '近くにスーパーはありますか？', en: 'Is there a supermarket nearby?', romaji: 'Chikaku ni sūpā wa arimasu ka?' },
  { ja: 'いつから住めますか？', en: 'When could I move in?', romaji: 'Itsu kara sumemasu ka?' },
]

const SRC = 'room:residia'
const AGENT_ID = `${SRC}:agent`
const agentVoice = { id: AGENT_ID, voice: AGENT_VOICE, gender: 'female', age: 29 } as unknown as LifePerson

function me() {
  const a = loadAvatar()
  const woman = a?.gender === 'woman'
  const p = { id: `player:${playerId() ?? ''}`, gender: woman ? 'female' : 'male', age: 27 }
  return { person: { ...p, voice: voiceFor(p) } as unknown as LifePerson, name: a?.kana || a?.name || '', nameEn: a?.name || '' }
}

const readMs = (ja: string) => Math.min(9000, 1600 + ja.length * 130)

interface Said {
  me?: boolean
  line: Line
}

interface Run {
  /** Which run this is (a "Huh?" belongs to one line of one run). */
  seq: number
  beat: BeatId
  lines: Said[]
  k: number
  /** After the lines: the beat's choices, the next beat, or the end. */
  then: 'ask' | BeatId | 'end'
  /** The beat's own lines (not an answer): its act happens after them. */
  fresh: boolean
}

let runs = 0

/** "Huh?" on one of her lines: asked once, she says it again slowly; twice,
 *  its English shows. `of` is `${run.seq}:${line index}`. */
interface Huh {
  of: string
  n: number
}

const yen = (n: number) => `¥${n.toLocaleString('en-US')}`

function Costs({ english }: { english: boolean }) {
  const total = RESIDIA.costs.reduce((s, c) => s + (c[3] as number), 0)
  return (
    <div className="corner pointer-events-auto max-h-[45vh] w-[min(34rem,100%)] overflow-y-auto bg-paper/95 px-3.5 py-2 text-ink drop-hard-sm">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="font-semibold" lang="ja">
          初期費用のお見積もり
        </span>
        <span className="text-[0.8em] text-ink/60">Move-in costs · unit 212</span>
      </div>
      <table className="w-full text-[0.85em] leading-snug">
        <tbody>
          {RESIDIA.costs.map(([ja, kana, en, n, note]) => (
            <tr key={ja as string} className="border-t border-ink/10 align-top" title={note as string}>
              <td className="py-px pr-2">
                <span lang="ja">{ja}</span>
                <span className="ml-1 text-[0.8em] text-ink/50" lang="ja">
                  {kana}
                </span>
                {english && <span className="ml-2 text-[0.8em] text-ink/60">{en}</span>}
              </td>
              <td className="py-px text-right tabular-nums whitespace-nowrap">{n ? yen(n as number) : 'なし'}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-ink/30 font-semibold">
            <td className="py-1" lang="ja">
              合計 <span className="text-[0.8em] font-normal text-ink/60">Total</span>
            </td>
            <td className="py-1 text-right tabular-nums">{yen(total)}</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-1 text-[0.78em] text-ink/60">Then every month: rent ¥174,000 + 管理費 (management fee) ¥20,000.</div>
    </div>
  )
}

/** The viewing and the contract, line by line. */
function Viewing({ start, it, x, y, where, dict, furigana, english, muted, onWord, onDone }: { start: BeatId; it: Interior; x: number; y: number; where: string; dict: Dict | null; furigana: boolean; english: boolean; muted: boolean; onWord: (w: WordPick) => void; onDone: () => void }) {
  const fresh = (beat: BeatId, again = false): Run => {
    const b = SCRIPT[beat]
    // Back to the same question after an answer: "anything else?".
    const say = again && b.again ? b.again : b.say
    return { seq: ++runs, beat, lines: say.map((line) => ({ line })), k: 0, then: b.ask ? 'ask' : (b.next ?? 'end'), fresh: true }
  }
  // Questions already asked (and answered) aren't offered again.
  const [answered, setAnswered] = useState<string[]>([])
  const [run, setRun] = useState<Run>(() => fresh(start))
  const job = useRef('')
  const you = useMemo(me, [])
  const romajiOn = usePrefs((s) => s.reading === 'romaji')
  const slowMode = usePrefs((s) => s.slow)
  // "Huh?" on her current line, and the offer to keep that help on (once
  // each a viewing, as in a chat).
  const [huh, setHuh] = useState<Huh | null>(null)
  const [offer, setOffer] = useState<'slow' | 'english' | null>(null)
  const offered = useRef<('slow' | 'english')[]>([])
  const chatting = useChat((s) => !!s.chat)
  const beat = SCRIPT[run.beat]
  const waiting = beat.where === 'unit' && where !== 'unit' && run.fresh && run.k === 0
  const said = run.lines[run.k]
  // On the tour, each room in turn: she goes ahead to it, you walk over
  // to look with her, then she tells you about it.
  const [at, setAt] = useState<TourStop | null>(null)
  const pos = useRef({ x, y })
  pos.current = { x, y }
  const stop = !waiting ? said?.line.stop : undefined
  const walking = !!stop && at !== stop
  useEffect(() => {
    if (!stop || at === stop) return
    setStop(stop)
    const w = tourWalk(it, pos.current.x, pos.current.y, stop)
    autopilot.path = w.path
    autopilot.done = () => {
      autopilot.done = undefined
      setAt(stop)
    }
  }, [stop, at, it])
  // While she's talking with you, the camera comes down over your shoulder
  // to her (walls in between hidden), as in any conversation; not while
  // you're on your way (up to the flat, or to the next room).
  const facing = !waiting && !walking && !chatting
  useEffect(() => {
    if (!facing) return
    const her = () => streetLive.get(SRC)?.().find((w) => w.id === AGENT_ID)
    const place = () => {
      const a = her()
      if (a) chatView.people = [{ x: a.x, y: a.y }]
    }
    place()
    chatView.speaker = 0
    chatView.uiTop = 0.55
    chatView.uiLeft = 0
    chatView.uiRight = 1
    chatView.on = chatView.people.length > 0
    // She may still be stepping into place.
    const t = window.setInterval(place, 500)
    return () => {
      window.clearInterval(t)
      chatView.on = false
    }
  }, [facing, at, run.beat])
  useEffect(
    () => () => {
      autopilot.path = []
      autopilot.done = undefined
    },
    [],
  )
  // Each line in turn, then what comes after.
  useEffect(() => {
    if (waiting || chatting || walking) return
    if (said) {
      // After a "Huh?" the line stays up until they go on (Next).
      const asked = huh?.of === `${run.seq}:${run.k}` ? huh.n : 0
      if (asked) return
      let off = false
      const t0 = Date.now()
      // Slow mode: she speaks slowly, so each line takes longer.
      const slow = slowMode && !said.me
      const least = readMs(said.line.ja) * (slow ? 1.1 : 0.75)
      const done = () => {
        if (off) return
        off = true
        window.setTimeout(() => setRun((r) => (r.k === run.k && r.beat === run.beat ? { ...r, k: r.k + 1 } : r)), Math.max(600, least - (Date.now() - t0)))
      }
      if (muted) window.setTimeout(done, readMs(said.line.ja) * (slow ? 1.5 : 1))
      else {
        void speak(said.line.ja, said.me ? you.person : agentVoice, done, said.me ? { huh: true, me: true } : slow ? { huh: true, slow: true } : {})
        window.setTimeout(done, readMs(said.line.ja) * (slow ? 1.6 : 1) + 6000)
      }
      return () => {
        off = true
      }
    }
    // All said.
    if (run.fresh && beat.act === 'view') setViewing(true)
    if (run.fresh && beat.act === 'lease') signLease({ unit: RESIDIA.unit.no, since: new Date().toISOString(), job: job.current })
    if (run.then === 'ask') return
    if (run.then === 'end') {
      if (!useHome.getState().rented) setViewing(false)
      onDone()
    }
    else setRun(fresh(run.then, run.then === run.beat))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, waiting, chatting, walking, huh])
  useEffect(() => () => hush(), [])
  const choose = (c: Choice) => {
    if (c.job) job.current = c.job
    const next = c.go ?? beat.next ?? 'end'
    if (next === run.beat) setAnswered((a) => [...a, c.ja])
    setRun({ seq: ++runs, beat: run.beat, lines: [{ me: true, line: c }, ...(c.then ?? []).map((line) => ({ line }))], k: 0, then: next, fresh: false })
  }
  // Her line on screen: the one being said, or the last one while you choose.
  const shownAt = said ? run.k : run.lines.length - 1
  const shownKey = `${run.seq}:${shownAt}`
  const asked = huh?.of === shownKey ? huh.n : 0
  /** "Huh?" (button or ?): first she says it again slowly, then its
   *  English shows. Inside the tap, so phones let her voice play. */
  const sayHuh = () => {
    const l = run.lines[shownAt]
    if (!l || l.me || asked >= 2) return
    if (english && (asked === 1 || slowMode)) return
    const ask = (mode: 'slow' | 'english') => {
      if (!offerMode(mode) || offered.current.includes(mode)) return setOffer(null)
      offered.current.push(mode)
      setOffer(mode)
    }
    if (asked === 1 || slowMode) {
      setHuh({ of: shownKey, n: 2 })
      ask('english')
      return
    }
    setHuh({ of: shownKey, n: 1 })
    ask('slow')
    if (muted) return
    const again = () => void speak(l.line.ja, agentVoice, undefined, { huh: true, slow: true })
    void speak(HUH_PREFACE.polite.ja, agentVoice, again, { huh: true })
  }
  const goOn = () => {
    hush()
    setOffer(null)
    setRun((r) => (r.seq === run.seq && r.k === run.k ? { ...r, k: r.k + 1 } : r))
  }
  // ?: "Huh?"; Enter: on to her next line after one.
  const keys = useRef({ sayHuh, goOn, held: false })
  keys.current = { sayHuh, goOn, held: !!said && asked > 0 }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || useChat.getState().chat) return
      if (e.key === '?') {
        e.preventDefault()
        keys.current.sayHuh()
      } else if (e.key === 'Enter' && keys.current.held) {
        e.preventDefault()
        keys.current.goOn()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
  const askLive = () => {
    const a = streetLive.get(SRC)?.().find((w) => w.id === AGENT_ID)
    if (!a) return
    const person = a.person()
    const near: Approachable = { person, group: [person], walking: false, z: a.z, spots: () => [{ x: a.x, y: a.y }], where: () => ({ x: a.x, y: a.y }) }
    startChat(near)
    const line = { ja: 'はい、何でも聞いてくださいね。', en: 'Sure, ask me anything.' }
    // Things you might ask about a flat, not the street's small talk.
    setChat((c) => c && { ...c, line, log: [{ who: 'npc', ja: line.ja }], replies: VIEWING_ASKS })
  }
  // "Huh?" first: say it slowly (unless slow mode already does); then the
  // English (unless English mode already shows it).
  const askSlow = !slowMode && asked === 0
  const askEnglish = !english && asked < 2 && (asked === 1 || slowMode)
  const held = !!said && asked > 0
  if (chatting) return null
  // On the way to the next room: she says it when you're both there.
  if (walking)
    return (
      <div className="pointer-events-auto rounded-full bg-black/40 px-3 py-0.5 text-[0.85em] text-white/85">
        <span lang="ja">森さんについて行く…</span> Following Mori-san to the next room
      </div>
    )
  if (waiting)
    return (
      <div className="corner pointer-events-auto max-w-full self-center bg-ink/75 px-3.5 py-2 text-paper backdrop-blur-sm drop-hard-sm">
        <span lang="ja">森さんが212号室でお待ちです。</span>
        <span className="ml-2 text-[0.85em] text-paper-dim">Mori-san is waiting in unit 212: take the elevator at the back of the lobby to 2F.</span>
      </div>
    )
  const showing = run.lines[shownAt]
  const asking = !said && run.then === 'ask'
  // Slow mode (or romaji reading): romaji and English on your answers too,
  // as in a chat.
  const hint = (c: Line) => [(romajiOn || slowMode) && toRomaji(c.ja, dict), (english || slowMode) && c.en].filter(Boolean).join(' · ') || undefined
  const items = [
    ...(beat.ask ?? []).filter((c) => !answered.includes(c.ja)).map((c) => ({ label: <span lang="ja">{c.ja}</span>, hint: hint(c), onSelect: () => choose(c) })),
    ...(beat.live ? [{ label: '💬 Ask your own question', hint: 'A live chat with Mori-san', onSelect: askLive }] : []),
  ]
  return (
    <div className="flex w-full flex-col items-center gap-2">
      {beat.card === 'costs' && <Costs english={english} />}
      {beat.card === 'phone' && run.fresh && run.k >= 1 && run.k <= 3 && (
        <div className="pointer-events-auto rounded-full bg-black/40 px-3 py-0.5 text-[0.8em] text-white/85">📞 <span lang="ja">保証会社に電話中…</span> On the phone to the guarantor company</div>
      )}
      {beat.card === 'free' && (
        <div className="corner pointer-events-auto bg-[#1f6f4a]/90 px-3 py-1 text-[0.85em] text-white drop-hard-sm">In Naka Naka the move-in costs are on the house: nothing is charged to your KAERU card.</div>
      )}
      {showing && (
        <Subtitle
          className="pointer-events-auto"
          speaker={<span lang="ja">{showing.me ? you.name || 'わたし' : '森さん'}</span>}
          speakerIndex={showing.me ? 3 : 0}
          text={jaSegments(showing.line.ja, dict)}
          english={showing.line.en}
          showEnglish={english || (!showing.me && asked >= 2)}
          furigana={furigana}
          romaji={romajiOn || slowMode || (!showing.me && asked > 0) ? toRomaji(showing.line.ja, dict) : null}
          onWord={pickWord(onWord)}
        />
      )}
      {/* What you asked, and her "I'll say it slowly". */}
      {showing && !showing.me && asked === 1 && (
        <div className="pointer-events-auto rounded-full bg-black/40 px-3 py-0.5 text-[0.8em] text-white/85">
          <span lang="ja">{HUH_ASK.ja}</span> → <span lang="ja">{HUH_PREFACE.polite.ja}</span>
          {(english || romajiOn || slowMode) && <span className="ml-1.5 text-white/60">{HUH_ASK.en}</span>}
        </div>
      )}
      {showing && !showing.me && (offer || askSlow || askEnglish || held) && (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
          {offer ? (
            <ModeOffer mode={offer} compact onAnswer={(yes) => (keepMode(offer, yes), setOffer(null))} />
          ) : (
            (askSlow || askEnglish) && <HuhButton asked={askSlow ? 0 : 1} compact onClick={sayHuh} />
          )}
          {held && (
            <button type="button" onClick={goOn} className="pointer-events-auto mt-1.5 rounded-full bg-white/85 px-3 py-0.5 text-[0.85em] text-sumi hover:bg-white">
              <span lang="ja">次へ</span> <span className="opacity-70">Next ▸</span>
            </button>
          )}
        </div>
      )}
      {asking && <ChoiceList key={`${run.beat}:${run.lines.length}`} autoFocus numbered subtle className="pointer-events-auto w-[min(32rem,100%)]" items={items} />}
    </div>
  )
}

/** The card while you're in the building. */
export function RentPanel({ it, x, y, z, now, dict, furigana, english, muted, coarse, onWord }: { it: Interior; x: number; y: number; z: number; now: Date; dict: Dict | null; furigana: boolean; english: boolean; muted: boolean; coarse: boolean; onWord: (w: WordPick) => void }) {
  const lease = useHome((s) => s.rented)
  const locked = useHome((s) => s.locked)
  const [touring, setTouring] = useState(false)
  const [notice, setNotice] = useState(false)
  const [lockedNow, setLockedNow] = useState(false)
  const where = residiaWhere(it, x, y, z)
  const h = residiaHours(now)
  const canAsk = !lease && !touring && h.agent && (where === 'entry' || where === 'lobby')
  // Leaving the building ends a viewing.
  useEffect(
    () => () => {
      if (!useHome.getState().rented) setViewing(false)
    },
    [],
  )
  // While she's talking you through it, no sign cards ("Mailboxes · read")
  // pop up over the conversation.
  useEffect(() => {
    setTalking(touring)
    return () => {
      setTalking(false)
    }
  }, [touring])
  // The locked-door hint fades after a few seconds.
  useEffect(() => {
    if (!locked) return
    setLockedNow(true)
    const t = window.setTimeout(() => setLockedNow(false), 4000)
    return () => window.clearTimeout(t)
  }, [locked])
  // J: ask for a viewing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyJ' || e.repeat || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (canAsk) setTouring(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [canAsk])
  if (touring)
    return (
      <Viewing
        start="hello"
        it={it}
        x={x}
        y={y}
        where={where}
        dict={dict}
        furigana={furigana}
        english={english}
        muted={muted}
        onWord={onWord}
        onDone={() => setTouring(false)}
      />
    )
  const box = 'corner pointer-events-auto flex max-w-full flex-col gap-1 self-center bg-ink/75 px-3.5 py-2 text-paper backdrop-blur-sm drop-hard-sm'
  if (lease) {
    const since = new Date(lease.since)
    return (
      <div className={box}>
        <div className="flex items-baseline gap-2">
          <span lang="ja">🏠 わたしの家　{lease.unit}号室</span>
          <span className="text-[0.8em] text-paper-dim">Your home · unit {lease.unit} · since {since.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        </div>
        {where === 'unit' && (
          <div className="text-[0.8em] text-paper-dim">
            {notice ? (
              <span>
                Give a month’s notice and move out?{' '}
                <button type="button" className="underline" onClick={() => (moveOut(), setNotice(false))}>
                  Yes, move out
                </button>{' '}
                ·{' '}
                <button type="button" className="underline" onClick={() => setNotice(false)}>
                  No, stay
                </button>
              </span>
            ) : (
              <button type="button" className="underline" onClick={() => setNotice(true)}>
                <span lang="ja">解約</span> (move out)
              </button>
            )}
          </div>
        )}
      </div>
    )
  }
  if (where === 'out') return null
  return (
    <div className={box}>
      {lockedNow ? (
        <div>
          <span lang="ja">オートロック：鍵がないと開きません。</span>
          <div className="text-[0.85em] text-paper-dim">The autolock needs a resident’s key. {h.agent ? 'Ask the agent here for a viewing.' : 'The agent shows the flat 10:00–19:00, except Wednesdays (Tokyo time).'}</div>
        </div>
      ) : (
        <div className="flex items-baseline gap-2">
          <span lang="ja">212号室　入居者募集中</span>
          <span className="text-[0.8em] text-paper-dim">Unit 212 for rent · 1LDK 31㎡ · ¥174,000/month</span>
        </div>
      )}
      {canAsk ? (
        <button type="button" onClick={() => setTouring(true)} className={cn('corner-sm mt-1 self-start bg-paper px-3 py-1 text-[0.9em] text-ink hover:bg-white')}>
          <span lang="ja">内見をお願いします</span> · Ask Mori-san for a viewing{coarse ? '' : ' (J)'}
        </button>
      ) : (
        !h.agent && !lockedNow && <div className="text-[0.85em] text-paper-dim">Viewings 10:00–19:00 with ひのき不動産, closed Wednesdays (Tokyo time).</div>
      )}
    </div>
  )
}
