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
import { halfWidth } from './route'
import { useStill } from '../clean'
import { endChat, startChat } from '../Approach'
import { usePrefs } from '../../state/prefs'
import { toRomaji } from '../romaji'
import { payAtShop, useCard } from '../card'
import { yen } from '../shop'
import { pointAt } from '../traffic'
import type { Focus } from '../World'
import type { GameMap } from '../map'
import { fareOf, isNight } from './fare'
import { NAVI, NAVI_VOICE, SCENES, SET, WAIVE, fareLine, type Beat, type Dest, type Driver, type Line, type Reply, type Scene } from './lines'
import { cancelHail, carToMap, curbNear, destsFrom, driveAway, driverPerson, fareItem, getIn, getOut, goTo, hail, startMeter, stopSoon, taxiLive, useTaxi } from './ride'

// What you see and say on a taxi ride. On the pavement by a road, standing
// still: a small "hail a taxi" chip (X). The taxi pulls up and opens its
// door: "get in" (X). In the back seat the ride plays out as subtitles:
// the driver asks where to, you pick what you say, they confirm and set
// off with the meter running; on the way they chat (or don't: some drivers
// are quiet, and some follow the car navigation's voice), you can ask them
// anything (a live chat) or ask to stop; then the fare, tapping your KAERU
// card on the screen in front of you, and out you get.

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

/** Whether the route still has a turn to call out (so the navigation
 *  doesn't say it's done and then call one). */
function turnsLeft() {
  const c = taxiLive.car
  if (!c?.plan) return false
  return c.plan.slice((c.leg ?? 0) + 1).some((p) => p.turn >= 0.6)
}

/** About what a ride to `d` costs from (x, y): the straight line plus a
 *  third for the streets, a little time at lights, and the stretch off the
 *  map for another area. */
export function fareGuess(d: Dest, x: number, y: number, hour: number) {
  const here = Math.hypot(d.at[0] - x, d.at[1] - y) * 1.3
  const meters = here + (d.away?.meters ?? 0)
  const crawl = meters * 0.04 + (d.away?.crawl ?? 0)
  // Round up to the next ¥100 and a bit: an estimate should not undersell.
  return Math.ceil((fareOf(meters, crawl, isNight(hour)) * 1.1) / 100) * 100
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
  compact,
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
  compact: boolean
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
  const waited = useStill(focus, 2000, phase === 'idle' && !under && !chatting)
  const curb = phase === 'idle' && !under ? curbNear(taxiLive.sim?.net ?? null, x, y) : null
  const edge = curb ? curb.dist - halfWidth(curb.way) : Infinity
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
  const chip = 'corner pointer-events-auto flex max-w-full items-center gap-2.5 self-center bg-ink/85 px-3.5 py-2 text-left text-paper elevation-sm hover:bg-ink/90'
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
        <button type="button" className="ml-1 corner-sm border border-paper/40 px-1.5 py-0.5 text-[0.75em] text-paper-dim hover:text-paper" onClick={cancelHail}>
          Never mind
        </button>
      </div>
    )
  if (phase === 'waiting')
    return nearDoor ? (
      <button type="button" className={chip} onClick={getIn}>
        🚕 <span lang="ja">乗る</span> {coarse ? 'Tap' : 'Press X'} to get in
      </button>
    ) : null
  if (waited && !compact && !note && edge >= 0 && edge <= 1.6)
    return (
      <button type="button" className={chip} onClick={() => void hail(map, x, y, hour)}>
        🚕 <span lang="ja">タクシーを止める</span> {coarse ? 'Tap' : 'Press X'} to hail a taxi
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
  const [choices, setChoices] = useState<{ items: { ja: string; en: string; note?: string }[]; key: number; grid?: boolean; done: (i: number) => void } | null>(null)
  const [stage, setStage] = useState<'where' | 'ride' | 'nearly'>('where')
  const [stopping, setStopping] = useState(false)
  const arrived = useTaxi(s => s.arrived)
  const checkout = arrived && (stopping || !dest?.away)
  const stop = () => {
    stopSoon()
    setStopping(true)
  }
  const live = useRef({ chatting: false, muted })
  live.current.chatting = chatting
  live.current.muted = muted
  const you = useMemo(me, [])
  const driverVoice = useMemo(() => ({ id: `taxi:${driver.id}`, voice: driver.voice, gender: driver.female ? 'female' : 'male', age: driver.age }) as unknown as LifePerson, [driver])
  const naviVoice = useMemo(() => ({ id: 'taxi:navi', voice: NAVI_VOICE, gender: 'female', age: 30 }) as unknown as LifePerson, [])
  const driverLabel = `運転手・${driver.family}さん`

  useEffect(() => {
    const L = live.current
    if (checkout) {
      useTaxi.setState({ meterOn: false })
      if (L.chatting) endChat()
      // The spoken fare accompanies the button and never blocks payment.
      if (!L.muted) void speak(fareLine(useTaxi.getState().fare).ja, driverVoice, () => {})
      return () => hush()
    }
    if (stopping) return
    let cancelled = false
    const check = () => {
      if (cancelled) throw new Stop()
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
      check()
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
    const ask = async (items: { ja: string; en: string; note?: string }[], grid = false) => {
      check()
      await free()
      check()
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
          const d = options[await ask(options.map((o) => ({ ja: o.ja, en: o.en, note: `≈ ${yen(fareGuess(o, car.x, car.y, hour))}` })), true)]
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
        if (driver.navi && !endTold && left < 170 && !target.away && !turnsLeft()) {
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
      await say('driver', SET.nearly[0])
      const i = await ask(SET.stopHere)
      check()
      if (i === 0) stop()
      else {
        await say('me', SET.stopHere[i])
        for (const l of SET.stopHere[i].then ?? []) await say('driver', l)
        setShown(null)
      }
    }
    run().catch((e) => {
      if (!(e instanceof Stop)) console.error(e)
    })
    return () => {
      cancelled = true
      hush()
    }
    // Arrival and a manual stop interrupt even a pending dialogue choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkout, stopping])

  if (checkout) return <Checkout focus={focus} fare={fare} onCharge={onCharge} />
  if (stopping) return <div role="status" className="corner bg-ink/85 px-4 py-2 text-paper">停車します · Pulling over…</div>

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
      <div className="pointer-events-auto corner-sm bg-ink/85 px-3 py-1.5 text-[0.8em] text-paper tabular-nums">
        <span lang="ja" className={cn('mr-1.5 font-semibold', meterOn ? 'text-[#7ef0a0]' : 'text-[#ffd27a]')}>
          {meterOn ? '賃走' : stage === 'where' ? '空車' : '支払'}
        </span>
        {stage !== 'where' && <span className="mr-2 text-[#ffb08a]">{yen(fare)}</span>}
        {dest && (
          <span>
            <span lang="ja">{dest.ja}</span>
            <span className="ml-1.5 text-paper-dim">{dest.en}</span>
          </span>
        )}
        {!dest && <span className="text-paper-dim">かえる交通 · {driver.family} {driver.given}</span>}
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
      {!chatting && stage !== 'where' && (
        <div className="pointer-events-auto flex gap-2 text-[0.8em]">
          <button type="button" className="corner-sm bg-ink/85 px-3 py-1 text-paper hover:bg-ink-3" onClick={talk}>
            💬 <span lang="ja">話しかける</span> · Talk to the driver
          </button>
          <button type="button" className="corner-sm bg-ink/85 px-3 py-1 text-paper hover:bg-ink-3" onClick={stop}>
            ✋ <span lang="ja">ここで降りる</span> · Stop here
          </button>
        </div>
      )}
    </div>
  )
}

function Checkout({ focus, fare, onCharge }: { focus: React.RefObject<Focus>; fare: number; onCharge: () => void }) {
  const locked = useRef(false)
  const [status, setStatus] = useState<'ready' | 'paying' | 'paid' | 'low' | 'offline' | 'waived'>('ready')
  const [said, setSaid] = useState(WAIVE.low)
  const pay = async () => {
    if (locked.current) return
    locked.current = true
    setStatus('paying')
    const result = await payAtShop([fareItem()]).catch(() => ({ ok: false, reason: 'offline' } as const))
    if (result.ok) {
      setStatus('paid')
      hush()
      getOut(focus)
    } else {
      locked.current = false
      setStatus(result.reason)
    }
  }
  // Can't pay (short on the card, or the reader's down): the driver lets
  // it go this once rather than keep you in the back seat. Nobody gets
  // stuck in a cab behind a top-up.
  const waive = () => {
    if (locked.current) return
    locked.current = true
    setStatus('waived')
    const d = useTaxi.getState().driver
    const line = status === 'offline' ? WAIVE.offline : WAIVE.low
    setSaid(line)
    if (d) void speak(line.ja, { id: `taxi:${d.id}`, voice: d.voice, gender: d.female ? 'female' : 'male', age: d.age } as unknown as LifePerson, () => {})
    window.setTimeout(() => getOut(focus), 1600)
  }
  const stuck = status === 'low' || status === 'offline'
  return (
    <div className="corner pointer-events-auto flex max-w-[min(30rem,92vw)] flex-col items-center gap-2 bg-ink/90 p-3 text-center text-paper" role="status">
      {status === 'low' && <span>Not enough on your KAERU card for {yen(fare)}.</span>}
      {status === 'offline' && <span>The card reader isn’t working right now.</span>}
      {status === 'waived' && (
        <span>
          <span lang="ja">{said.ja}</span>
          <span className="block text-[0.85em] text-paper-dim">{said.en}</span>
        </span>
      )}
      {status !== 'waived' && (
        <button type="button" disabled={status === 'paying' || status === 'paid'} onClick={pay} className="corner-sm bg-coral px-5 py-2 font-semibold text-ink">
          {status === 'paid' ? 'ありがとうございました · Paid' : status === 'paying' ? '支払い中 · Paying…' : stuck ? <>もう一度 · Try again</> : <>支払って降りる · Pay {yen(fare)} &amp; get out</>}
        </button>
      )}
      {stuck && (
        <div className="flex flex-wrap items-center justify-center gap-3 text-[0.9em]">
          {status === 'low' && (
            <button type="button" className="underline" onClick={onCharge}>
              Top up KAERU
            </button>
          )}
          <button type="button" className="underline" onClick={waive}>
            <span lang="ja">払えません</span> · I can’t pay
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
/** Keys for the destinations: 1-9, 0, then - and = (a 12-key row). */
const DEST_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=']

function DestGrid({ items, onChoose }: { items: { ja: string; en: string; note?: string }[]; onChoose: (i: number) => void }) {
  const card = useCard()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const n = DEST_KEYS.indexOf(e.key)
      if (n >= 0 && n < items.length) {
        e.preventDefault()
        onChoose(n)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [items, onChoose])
  return (
    <div className="pointer-events-auto flex w-[min(40rem,100%)] flex-col gap-1.5">
      <div className="text-center text-[0.8em] text-white/75 [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]">
        <span lang="ja">行き先を言う</span> · Tell the driver where to
        {card.status === 'ready' && <> · KAERU {yen(card.card.balance)}</>}
      </div>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {items.map((d, i) => (
          <button
            key={d.ja}
            type="button"
            onClick={() => onChoose(i)}
            className="flex items-center gap-2 corner-sm bg-ink/85 px-2.5 py-1.5 text-left text-white hover:bg-ink-3"
          >
            <span className="w-4 shrink-0 text-center text-[0.75em] text-white/50 tabular-nums">{DEST_KEYS[i] ?? ''}</span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-[0.95em]" lang="ja">
                {d.ja}
              </span>
              <span className="truncate text-[0.72em] text-white/60">{d.en}</span>
            </span>
            {d.note && <span className="ml-auto shrink-0 pl-1 text-[0.72em] text-white/55 tabular-nums">{d.note}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
