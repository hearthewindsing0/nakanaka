import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChoiceList, Subtitle, cn } from '../../ui'
import { jaSegments, pickWord, type WordPick } from '../JaText'
import type { Dict } from '../dict'
import type { Approachable, LifePerson } from '../life'
import { hush, speak } from '../speech'
import { loadAvatar } from '../avatar'
import { voiceFor } from '../voices'
import { playerId } from '../../state/player'
import { useChat } from '../../state/chat'
import { startChat } from '../Approach'
import { usePrefs } from '../../state/prefs'
import { toRomaji } from '../romaji'
import { payAtShop } from '../card'
import { yen } from '../shop'
import { pointAt } from '../traffic'
import type { Focus } from '../World'
import type { GameMap } from '../map'
import { LET_ME_OUT, NAVI, NAVI_VOICE, SCENES, SET, fareLine, type Beat, type Dest, type Driver, type Line, type Reply, type Scene } from './lines'
import { cancelHail, carToMap, curbNear, destsFrom, driveAway, driverPerson, fareItem, getIn, getOut, goTo, hail, startMeter, stopSoon, taxiLive, useTaxi } from './ride'

// What you see and say on a taxi ride. On the pavement by a road, standing
// still: a small "hail a taxi" chip (X). The taxi pulls up and opens its
// door: "get in" (X). In the back seat the ride plays out as subtitles:
// the driver asks where to, you pick what you say, they confirm and set
// off with the meter running; on the way they chat (or don't: some drivers
// are quiet, and some follow the car navigation's voice), you can ask them
// anything (a live chat) or ask to stop; then the fare, tapping your KAERU
// card on the screen in front of you, the receipt, and out you get.

/** How long a line stays up when nobody can be heard saying it. */
const readMs = (ja: string) => Math.min(9000, 1600 + ja.length * 140)
const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms))

function me() {
  const a = loadAvatar()
  const woman = a?.gender === 'woman'
  const p = { id: `player:${playerId() ?? ''}`, gender: woman ? 'female' : 'male', age: 27 }
  return { person: { ...p, voice: voiceFor(p) } as unknown as LifePerson, name: a?.kana || a?.name || '' }
}

interface Shown {
  label: string
  idx: number
  ja: string
  en: string
}

/** Stops a ride's script when the ride ends. */
class Stop extends Error {}

/** Meters left on the taxi's route. */
function remaining() {
  const c = taxiLive.car
  if (!c?.plan) return Infinity
  const li = c.leg ?? 0
  let n = Math.max(0, (c.plan[li].to - c.d) * c.dir)
  for (let k = li + 1; k < c.plan.length; k++) n += Math.abs(c.plan[k].to - c.plan[k].from)
  return n
}

/** The next turn, if it's coming up: 'right' or 'left', with the leg it
 *  turns onto (to say it once). */
function turnAhead(): { way: 'right' | 'left'; leg: number } | null {
  const c = taxiLive.car
  if (!c?.plan) return null
  const li = c.leg ?? 0
  const next = c.plan[li + 1]
  if (!next || next.turn < 0.6) return null
  const toEnd = (c.plan[li].to - c.d) * c.dir
  if (toEnd > 45 || toEnd < 6) return null
  const a = pointAt(c.plan[li].way, c.plan[li].to - c.dir * 1)
  const b = pointAt(next.way, next.from + next.dir * 1)
  const hx = a.tx * c.dir
  const hy = a.ty * c.dir
  const tx = b.tx * next.dir
  const ty = b.ty * next.dir
  // Map y points south: a turn to the right has a positive cross product.
  return { way: hx * ty - hy * tx > 0 ? 'right' : 'left', leg: li + 1 }
}

function shuffle<T>(a: T[]) {
  const out = [...a]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** The scenes this ride will have, in order: the weather first, maybe a
 *  question about you, the driver's own story, and so on, as many as the
 *  driver's chattiness and the ride's length allow. */
function pickScenes(driver: Driver, hour: number, month: number, rain: boolean, meters: number): Scene[] {
  const ctx = { hour, month, rain, driver: driver.id, meters }
  const fits = SCENES.filter((s) => (!s.who || s.who === driver.id) && s.fits(ctx))
  const weather = fits.filter((s) => ['rain', 'hot', 'cold', 'fine', 'autumn'].includes(s.id))
  const own = shuffle(fits.filter((s) => s.who))
  const rest = shuffle(fits.filter((s) => !s.who && !weather.includes(s)))
  // A shortcut question comes early, when it applies.
  const shortcut = rest.find((s) => s.id === 'shortcut')
  const others = rest.filter((s) => s !== shortcut)
  const many = Math.max(0, Math.round(driver.chatty * 3 + (meters > 1200 ? 1 : 0) - (Math.random() < 0.3 ? 1 : 0)))
  const order = [...(shortcut ? [shortcut] : []), ...(Math.random() < driver.chatty + 0.2 ? weather.slice(0, 1) : []), ...own.slice(0, 1), ...others]
  return order.slice(0, Math.max(shortcut ? 1 : 0, many))
}

export function TaxiPanel({
  map,
  focus,
  x,
  y,
  under,
  still,
  hour,
  month,
  rain,
  dict,
  furigana,
  english,
  muted,
  coarse,
  onWord,
  onCharge,
}: {
  map: GameMap
  focus: React.RefObject<Focus>
  x: number
  y: number
  under: boolean
  still: boolean
  hour: number
  month: number
  rain: boolean
  dict: Dict | null
  furigana: boolean
  english: boolean
  muted: boolean
  coarse: boolean
  onWord: (w: WordPick) => void
  onCharge: () => void
}) {
  const phase = useTaxi((s) => s.phase)
  const note = useTaxi((s) => s.note)
  const chatting = useChat((s) => !!s.chat)
  // At a curb, standing still: you could hail one. (Checked as you move.)
  const curb = useMemo(
    () => (phase === 'idle' && !under && still ? curbNear(taxiLive.sim?.net ?? null, x, y) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [phase, under, still, Math.round(x), Math.round(y)],
  )
  const car = taxiLive.car
  const nearDoor = phase === 'waiting' && !!car && Math.hypot(car.x - x, car.y - y) < 30
  // X: hail, or get in.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyX' || e.repeat || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (useChat.getState().chat) return
      const st = useTaxi.getState().phase
      if (st === 'idle' && curb) void hail(map, x, y, hour)
      else if (st === 'waiting' && nearDoor) getIn()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [curb, nearDoor, map, x, y, hour])
  // A note (why a hail didn't work) fades after a while.
  useEffect(() => {
    if (!note) return
    const t = window.setTimeout(() => useTaxi.setState({ note: null }), 5000)
    return () => window.clearTimeout(t)
  }, [note])

  if (phase === 'aboard') return <Ride focus={focus} hour={hour} month={month} rain={rain} dict={dict} furigana={furigana} english={english} muted={muted} onWord={onWord} onCharge={onCharge} />
  if (chatting) return null
  const chip = 'corner pointer-events-auto flex max-w-full items-center gap-2.5 self-center bg-ink/75 px-3.5 py-2 text-left text-paper backdrop-blur-sm drop-hard-sm hover:bg-ink/90'
  const key = (k: string) => <span className="ml-1 shrink-0 rounded-md border border-paper/40 px-1.5 py-0.5 text-[0.75em] text-paper-dim">{k}</span>
  if (phase === 'hailing')
    return (
      <div className={chip}>
        <span className="text-[1.3em] leading-none" aria-hidden>
          ✋
        </span>
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="text-[1.05em]" lang="ja">
            タクシーが来ます…
          </span>
          <span className="text-[0.8em] text-paper-dim">A taxi has seen you and is coming</span>
        </span>
        <button type="button" className="ml-1 rounded-md border border-paper/40 px-1.5 py-0.5 text-[0.75em] text-paper-dim hover:text-paper" onClick={cancelHail}>
          Never mind
        </button>
      </div>
    )
  if (phase === 'waiting')
    return nearDoor ? (
      <button type="button" className={chip} onClick={getIn}>
        <span className="text-[1.3em] leading-none" aria-hidden>
          🚕
        </span>
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="text-[1.05em]" lang="ja">
            乗る
          </span>
          <span className="text-[0.8em] text-paper-dim">Get in · the door opens by itself</span>
        </span>
        {key(coarse ? 'Tap' : 'X')}
      </button>
    ) : null
  if (phase === 'idle' && curb)
    return (
      <button type="button" className={chip} onClick={() => void hail(map, x, y, hour)}>
        <span className="text-[1.3em] leading-none" aria-hidden>
          ✋
        </span>
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="text-[1.05em]" lang="ja">
            タクシーを止める
          </span>
          <span className="text-[0.8em] text-paper-dim">Hail a taxi: raise your hand</span>
        </span>
        {key(coarse ? 'Tap' : 'X')}
      </button>
    )
  if (note) return <div className="corner self-center bg-ink/70 px-3 py-1.5 text-[0.85em] text-paper-dim">{note}</div>
  return null
}

/** In the back seat: the ride's talk, from どちらまで to ありがとうございました. */
function Ride({ focus, hour, month, rain, dict, furigana, english, muted, onWord, onCharge }: { focus: React.RefObject<Focus>; hour: number; month: number; rain: boolean; dict: Dict | null; furigana: boolean; english: boolean; muted: boolean; onWord: (w: WordPick) => void; onCharge: () => void }) {
  const driver = useTaxi((s) => s.driver)!
  const dest = useTaxi((s) => s.dest)
  const fare = useTaxi((s) => s.fare)
  const meterOn = useTaxi((s) => s.meterOn)
  const chatting = useChat((s) => !!s.chat)
  const romajiOn = usePrefs((s) => s.reading === 'romaji')
  const [shown, setShown] = useState<Shown | null>(null)
  const [choices, setChoices] = useState<{ items: { ja: string; en: string }[]; key: number; grid?: boolean; done: (i: number) => void } | null>(null)
  /** Asked to stop partway, and the moment the meter's being paid. */
  const [stage, setStage] = useState<'where' | 'ride' | 'nearly' | 'pay' | 'out'>('where')
  const out = useRef(false)
  const stopAsked = useRef(false)
  const live = useRef({ alive: true, chatting: false, muted })
  live.current.chatting = chatting
  live.current.muted = muted
  const you = useMemo(me, [])
  const driverVoice = useMemo(() => ({ id: `taxi:${driver.id}`, voice: driver.voice, gender: driver.female ? 'female' : 'male', age: driver.age }) as unknown as LifePerson, [driver])
  const naviVoice = useMemo(() => ({ id: 'taxi:navi', voice: NAVI_VOICE, gender: 'female', age: 30 }) as unknown as LifePerson, [])
  const driverLabel = `運転手・${driver.family}さん`

  useEffect(() => {
    const L = live.current
    L.alive = true
    const check = () => {
      if (!L.alive) throw new Stop()
    }
    /** Waits out a live chat with the driver before going on. */
    const free = async () => {
      while (L.chatting) {
        await sleep(250)
        check()
      }
    }
    const say = async (who: 'driver' | 'navi' | 'me', l: Line) => {
      check()
      await free()
      const person = who === 'driver' ? driverVoice : who === 'navi' ? naviVoice : you.person
      setShown({ label: who === 'driver' ? driverLabel : who === 'navi' ? 'カーナビ' : you.name || 'わたし', idx: who === 'driver' ? 0 : who === 'navi' ? 2 : 3, ja: l.ja, en: l.en })
      const start = Date.now()
      await new Promise<void>((resolve) => {
        let done = false
        const finish = () => {
          if (done) return
          done = true
          resolve()
        }
        if (L.muted) window.setTimeout(finish, readMs(l.ja))
        else {
          void speak(l.ja, person, finish, who === 'me' ? { huh: true, me: true } : {})
          window.setTimeout(finish, readMs(l.ja) + 6000)
        }
      })
      // Long enough to read, even when the voice is quick (or missing).
      const least = readMs(l.ja) * 0.7
      await sleep(Math.max(500, least - (Date.now() - start)))
      check()
    }
    const ask = async (items: { ja: string; en: string }[], grid = false) => {
      check()
      await free()
      const i = await new Promise<number>((resolve) => setChoices({ items, key: Math.random(), grid, done: resolve }))
      setChoices(null)
      check()
      return i
    }
    /** A beat: the driver's lines, then your reply and their answer. */
    const beat = async (b: Beat | undefined): Promise<Reply | null> => {
      if (!b) return null
      for (const l of b.say) await say('driver', l)
      if (!b.ask?.length) return null
      const r = b.ask[await ask(b.ask)]
      await say('me', r)
      for (const l of r.then ?? []) await say('driver', l)
      return r
    }

    const run = async () => {
      const resumed = useTaxi.getState().resumed
      let target: Dest | null = resumed ? useTaxi.getState().dest : null
      let meters = useTaxi.getState().meters
      if (resumed && target) {
        // Back on the map after the long middle of the ride: nearly there.
        setStage('ride')
        await sleep(1200)
        await say('driver', SET.almost[0])
      } else {
        // Seated, door closing: where to?
        await sleep(700)
        await say('driver', SET.greet[Math.floor(Math.random() * SET.greet.length)])
        const car = taxiLive.car!
        const options = destsFrom(car.x, car.y)
        while (!target) {
          const d = options[await ask(options.map((o) => ({ ja: o.ja, en: o.en })), true)]
          await say('me', d.ask)
          // The driver plans the way while they answer.
          const going = goTo(d)
          for (const l of d.ok) await say('driver', l)
          if (await going) target = d
          else await say('driver', { ja: 'すみません、そちらはちょっと分からないですね…', en: 'Sorry, I’m not sure how to get there…' })
        }
        startMeter(hour)
        setStage('ride')
        meters = useTaxi.getState().meters
        if (meters < 650 && !target.away) await beat(SET.short)
        await beat(target.extra)
        await say('driver', SET.belt[0])
        // Some ask how you'd like to go.
        if (meters > 900 && !target.away && Math.random() < driver.chatty * 0.5) {
          const r = await beat(SET.route)
          if (r?.does) await goTo(target, r.does)
        }
        if (driver.navi) await say('navi', NAVI.start)
      }
      if (!target) return

      // On the way: the scenes, with quiet between, and the navigation.
      // (Picked up again near the end: just the last stretch.)
      const scenes = resumed ? [] : pickScenes(driver, hour, month, rain, target.away ? 4000 : meters)
      const beats = scenes.flatMap((s) => s.beats.map((b, k) => ({ b, first: k === 0 })))
      let quietUntil = Date.now() + 3000 + Math.random() * 3000
      let told = -1
      let endTold = false
      for (;;) {
        await sleep(200)
        check()
        if (stopAsked.current) break
        const left = remaining()
        // Off the edge of the map: the rest of the way happens in the next
        // area (the screen fades, and the ride picks up there).
        if (target.away && left < 40) {
          driveAway(target)
          return
        }
        if (left < 95 && !target.away) break
        if (live.current.chatting) continue
        const t = driver.navi ? turnAhead() : null
        if (t && t.leg !== told) {
          told = t.leg
          await say('navi', t.way === 'right' ? NAVI.right : NAVI.left)
          continue
        }
        if (driver.navi && !endTold && left < 170 && !target.away) {
          endTold = true
          await say('navi', NAVI.end)
          continue
        }
        if (Date.now() < quietUntil || !beats.length || (left < 200 && !target.away)) continue
        const next = beats.shift()!
        const r = await beat(next.b)
        if (r?.does) await goTo(target, r.does)
        quietUntil = Date.now() + (beats[0]?.first ? 5000 + Math.random() * 5000 : 1500)
      }
      setStage('nearly')
      if (stopAsked.current) {
        await say('me', LET_ME_OUT)
        await say('driver', SET.stopping[0])
        stopSoon()
      } else {
        // Nearly there: here?
        await say('driver', SET.nearly[0])
        const i = await ask(SET.stopHere)
        await say('me', SET.stopHere[i])
        for (const l of SET.stopHere[i].then ?? []) await say('driver', l)
        if (i === 0) stopSoon()
      }
      // Pulled up.
      while (!useTaxi.getState().arrived) {
        await sleep(200)
        check()
      }
      useTaxi.setState({ meterOn: false })
      setStage('pay')
      const due = useTaxi.getState().fare
      await say('driver', fareLine(due))
      await say('driver', SET.howPay[0])
      const how = await ask(SET.payWith)
      await say('me', SET.payWith[how])
      await say('driver', SET.tap[0])
      for (;;) {
        const paid = await payAtShop([fareItem()])
        check()
        if (paid.ok) break
        if (paid.reason === 'low') {
          await say('driver', SET.low[0])
          const k = await ask([
            { ja: 'チャージします。', en: 'I’ll charge my card (opens the KAERU card)' },
            { ja: 'もう一度タッチします。', en: 'Touch the card again' },
          ])
          if (k === 0) onCharge()
          await sleep(600)
        } else {
          // No card service here (offline): say so, and try again.
          const k = await ask([
            { ja: 'もう一度タッチします。', en: 'Touch the card again (the card service didn’t answer)' },
            ...(import.meta.env.DEV ? [{ ja: '（テスト）払ったことにする', en: 'Dev only: carry on as if paid' }] : []),
          ])
          if (k === 1) break
        }
      }
      await say('driver', SET.paid[0])
      await beat(SET.receipt)
      // The door opens as they say goodbye; then you're out.
      setStage('out')
      out.current = true
      taxiLive.doorTo = 1
      await say('driver', SET.bye[Math.floor(Math.random() * SET.bye.length)])
      setShown(null)
      getOut(focus)
    }
    run().catch((e) => {
      if (!(e instanceof Stop)) console.error(e)
    })
    return () => {
      L.alive = false
      // (Not over the driver's goodbye.)
      if (!out.current) hush()
    }
    // Once per ride.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const talk = () => {
    const car = taxiLive.car
    if (!car) return
    const person = driverPerson(driver, dest)
    const at = () => carToMap(car, -0.4, 0.3)
    const near: Approachable = { person, group: [person], walking: false, where: at, spots: () => [at()] }
    startChat(near)
  }

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <AwayFade />
      {/* The meter, small, up with the line being said. */}
      <div className="pointer-events-auto rounded-full bg-black/35 px-3 py-0.5 text-[0.8em] text-white/85 backdrop-blur-sm tabular-nums">
        <span lang="ja" className={cn('mr-1.5 font-semibold', meterOn ? 'text-[#7ef0a0]' : 'text-[#ffd27a]')}>
          {meterOn ? '賃走' : stage === 'where' ? '空車' : '支払'}
        </span>
        {stage !== 'where' && <span className="mr-2 text-[#ffb08a]">{yen(fare)}</span>}
        {dest && (
          <span>
            <span lang="ja">{dest.ja}</span>
            <span className="ml-1.5 text-white/55">{dest.en}</span>
          </span>
        )}
        {!dest && <span className="text-white/55">かえる交通 · {driver.family} {driver.given}</span>}
      </div>
      {!chatting && shown && (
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
        />
      )}
      {!chatting && choices?.grid && <DestGrid key={choices.key} items={choices.items} onChoose={choices.done} />}
      {!chatting && choices && !choices.grid && (
        <ChoiceList
          key={choices.key}
          autoFocus
          numbered
          subtle
          className="pointer-events-auto w-[min(32rem,100%)]"
          items={choices.items.map((c) => ({ label: <span lang="ja">{c.ja}</span>, hint: english || stage === 'where' ? c.en : undefined }))}
          onChoose={(i) => choices.done(i)}
        />
      )}
      {!chatting && stage === 'ride' && (
        <div className="pointer-events-auto flex gap-2 text-[0.8em]">
          <button type="button" className="rounded-full bg-black/40 px-3 py-1 text-white/85 backdrop-blur-sm hover:bg-black/60" onClick={talk}>
            💬 <span lang="ja">話しかける</span> · Talk to the driver
          </button>
          <button type="button" className="rounded-full bg-black/40 px-3 py-1 text-white/85 backdrop-blur-sm hover:bg-black/60" onClick={() => (stopAsked.current = true)}>
            ✋ <span lang="ja">ここで降りる</span> · Stop here
          </button>
        </div>
      )}
    </div>
  )
}

/** Driving off the map to another area: black, and how long it took. */
function AwayFade() {
  const away = useTaxi((s) => s.away)
  return createPortal(
    <div
      className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center gap-1 bg-black text-white transition-opacity duration-1000"
      style={{ opacity: away ? 1 : 0 }}
    >
      {away && (
        <>
          <span lang="ja" className="text-[1.6em] tracking-widest">
            {away.ja}
          </span>
          <span className="text-[0.95em] text-white/60">{away.en}</span>
        </>
      )}
    </div>,
    document.body,
  )
}

/** Where to: the places a driver knows, as a compact grid (1-9 on the
 *  keyboard), so the view out of the windscreen stays clear. */
function DestGrid({ items, onChoose }: { items: { ja: string; en: string }[]; onChoose: (i: number) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      // 1-9, and 0 for the tenth.
      const n = e.key === '0' ? 10 : Number(e.key)
      if (n >= 1 && n <= items.length) {
        e.preventDefault()
        onChoose(n - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [items, onChoose])
  return (
    <div className="pointer-events-auto flex w-[min(40rem,100%)] flex-col gap-1.5">
      <div className="text-center text-[0.8em] text-white/75 [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]">
        <span lang="ja">行き先を言う</span> · Tell the driver where to
      </div>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {items.map((d, i) => (
          <button
            key={d.ja}
            type="button"
            onClick={() => onChoose(i)}
            className="flex items-center gap-2 rounded-lg bg-black/45 px-2.5 py-1.5 text-left text-white backdrop-blur-sm hover:bg-black/65"
          >
            <span className="w-4 shrink-0 text-center text-[0.75em] text-white/50 tabular-nums">{i < 9 ? i + 1 : i === 9 ? 0 : ''}</span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-[0.95em]" lang="ja">
                {d.ja}
              </span>
              <span className="truncate text-[0.72em] text-white/60">{d.en}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
