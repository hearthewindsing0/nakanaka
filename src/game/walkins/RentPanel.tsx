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
import { startChat } from '../Approach'
import { usePrefs } from '../../state/prefs'
import { toRomaji } from '../romaji'
import { moveOut, setStop, setViewing, signLease, useHome } from '../../state/home'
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
  beat: BeatId
  lines: Said[]
  k: number
  /** After the lines: the beat's choices, the next beat, or the end. */
  then: 'ask' | BeatId | 'end'
  /** The beat's own lines (not an answer): its act happens after them. */
  fresh: boolean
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
    return { beat, lines: say.map((line) => ({ line })), k: 0, then: b.ask ? 'ask' : (b.next ?? 'end'), fresh: true }
  }
  // Questions already asked (and answered) aren't offered again.
  const [asked, setAsked] = useState<string[]>([])
  const [run, setRun] = useState<Run>(() => fresh(start))
  const job = useRef('')
  const you = useMemo(me, [])
  const romajiOn = usePrefs((s) => s.reading === 'romaji')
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
      let off = false
      const t0 = Date.now()
      const least = readMs(said.line.ja) * 0.75
      const done = () => {
        if (off) return
        off = true
        window.setTimeout(() => setRun((r) => (r.k === run.k && r.beat === run.beat ? { ...r, k: r.k + 1 } : r)), Math.max(600, least - (Date.now() - t0)))
      }
      if (muted) window.setTimeout(done, readMs(said.line.ja))
      else {
        void speak(said.line.ja, said.me ? you.person : agentVoice, done, said.me ? { huh: true, me: true } : {})
        window.setTimeout(done, readMs(said.line.ja) + 6000)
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
  }, [run, waiting, chatting, walking])
  useEffect(() => () => hush(), [])
  const choose = (c: Choice) => {
    if (c.job) job.current = c.job
    const next = c.go ?? beat.next ?? 'end'
    if (next === run.beat) setAsked((a) => [...a, c.ja])
    setRun({ beat: run.beat, lines: [{ me: true, line: c }, ...(c.then ?? []).map((line) => ({ line }))], k: 0, then: next, fresh: false })
  }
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
  const showing = said ?? run.lines[run.lines.length - 1]
  const asking = !said && run.then === 'ask'
  const items = [
    ...(beat.ask ?? []).filter((c) => !asked.includes(c.ja)).map((c) => ({ label: <span lang="ja">{c.ja}</span>, hint: english ? c.en : undefined, onSelect: () => choose(c) })),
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
          showEnglish={english}
          furigana={furigana}
          romaji={romajiOn ? toRomaji(showing.line.ja, dict) : null}
          onWord={pickWord(onWord)}
        />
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
