// What happens on the train and what you see of it: the announcements (a
// chime, then Japanese and English), the doors' chime, the rumble, the two
// people near you talking quietly (scripted scenes from the Conversations
// run, spot 'hibiya'), the small moments with a choice of what to say, and
// the buttons to sit, stand and ride back to Roppongi.
import { useEffect, useRef, useState } from 'react'
import { ChoiceList, Subtitle, cn } from '../ui'
import { DOORS_CLOSING, HIBIYA, MANNERS, NAKAMEGURO, ROPPONGI, terminus, type Announcement } from './hibiya'
import { leaveAtNakameguro } from './travel'
import { announceChime, doorChime, hushRide, playClip, rideRumble, rideVolume, sayLine } from './ride-sound'
import { elderMoment, getOffMoment, maternityMoment, phoneMoment, whereMoment, whichWayMoment, type Moment, type MomentChoice, type MomentLine } from './ride-moments'
import { ANNOUNCER } from './hibiya'
import { announcementFor, rideActions, rideLive, seatsOf, SEAT_ACROSS, standingOf, useCarFolk, useRide, type Passenger } from './ride'
import { freeSeatNear, sitDown, standUp } from './ride-seat'
import { carLocal } from './station'
import { rideTalk } from './TrainRide'
import { FEMALE, lookFor } from './Talkers'
import { loadHeard, saveHeard, timeBand, type Caption, type Conversation, type Talk } from './talk'
import { jaSegments, pickWord, type WordPick } from './JaText'
import type { Dict } from './dict'
import { toRomaji } from './romaji'
import { usePrefs } from '../state/prefs'
import type { Focus } from './World'
import { randomLook } from './character'

/** A moment going on: what's showing. */
interface MomentState {
  m: Moment
  phase: 'scene' | 'ask' | 'choose' | 'you' | 'reply' | 'note'
  /** The line showing, and who says it. */
  line?: MomentLine
  who?: string
  verdict?: MomentChoice['verdict']
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

/** Runs the ride's sound and events. Returns the overheard caption (for
 *  the usual subtitles) and the moment showing (for RideHud). */
export function useRideDirector({ focus, talk, muted, chatting, offset }: { focus: React.RefObject<Focus>; talk: Talk | null; muted: boolean; chatting: boolean; offset: number }) {
  const [caption, setCaption] = useState<Caption | null>(null)
  const [moment, setMoment] = useState<MomentState | null>(null)
  const live = useRef({ talk, muted, chatting, offset })
  live.current = { talk, muted, chatting, offset }
  const choose = useRef<((c: MomentChoice) => void) | null>(null)

  useEffect(() => {
    let closed = false
    const played = new Set<string>()
    const queue: { a: Announcement; t: number }[] = []
    let announcing = false
    let lastOpen = 0
    let convOn = false
    let convToken = 0
    let momentOn = false
    let lastMomentLeg = -2
    let legs = 0
    let lastLeg = 0
    let lastTrain = ''
    const done = new Set<string>()
    const heard = loadHeard()

    const announce = async () => {
      if (announcing) return
      announcing = true
      while (queue.length && !closed) {
        const { a, t } = queue.shift()!
        // Too late to matter (the train's moved on): skip it.
        if (Date.now() - t > 12000) continue
        useRide.setState({ say: a })
        announceChime()
        await sleep(1100)
        const on = rideLive.on
        await sayLine(ANNOUNCER, a.ja, { gain: on ? 0.9 : 0, readMs: 1800 + [...a.ja].length * 120 })
        await sleep(350)
        await sayLine(ANNOUNCER, a.en, { gain: on ? 0.85 : 0, readMs: 1500 + a.en.length * 45 })
        await sleep(600)
      }
      useRide.setState({ say: null })
      announcing = false
    }
    const enqueue = (key: string, list: Announcement[]) => {
      if (played.has(key)) return
      played.add(key)
      if (played.size > 200) played.clear()
      const t = Date.now()
      queue.push(...list.map((a) => ({ a, t })))
      void announce()
    }

    /** Puts someone in the car (a moment's person, the overheard pair). */
    const addPerson = (p: Passenger, replaceNear?: { along: number; across: number }) => {
      const st = useCarFolk.getState()
      let list = st.list
      if (replaceNear) list = list.filter((q) => !q.at && placeNear(q, replaceNear) > 0.3)
      useCarFolk.setState({ list: [...list, p] })
    }
    const placeNear = (q: Passenger, at: { along: number; across: number }) => {
      const tr = rideLive.train
      if (!tr) return 99
      if (q.seat != null) {
        const s = seatsOf(tr, tr.car)[q.seat]
        return s ? Math.hypot(s.along - at.along, s.side * SEAT_ACROSS - at.across) : 99
      }
      if (q.stand != null) {
        const s = standingOf(tr, tr.car)[q.stand]
        return s ? Math.hypot(s.along - at.along, s.across - at.across) : 99
      }
      return 99
    }
    const me = () => {
      const space = rideLive.space
      const f = focus.current
      return space && f ? carLocal(space, f.x, f.y) : null
    }

    // --- Overheard: two people near you, talking low. ---
    const startConversation = async () => {
      const t = live.current.talk
      const tr = rideLive.train
      const l = me()
      if (!t || !tr || !l) return
      const hour = new Date(Date.now() + live.current.offset + 9 * 3600 * 1000).getUTCHours()
      const band = timeBand(hour)
      const here = t.conversations.filter((c) => c.spot === 'hibiya')
      if (!here.length) return
      const fits = here.filter((c) => c.when.includes(band))
      const pool = (fits.length ? fits : here).slice().sort((a, b) => (heard.has(a.id) ? 1 : 0) - (heard.has(b.id) ? 1 : 0) || Math.random() - 0.5)
      const conv = pool[0]
      if (!conv) return
      convOn = true
      const token = ++convToken
      // Where they are: two seats side by side across from you, or standing
      // together a step along the aisle.
      const seats = seatsOf(tr, tr.car)
      const mySeat = rideLive.seat
      const across = mySeat != null && seats[mySeat] ? -seats[mySeat].side : l.across >= 0 ? -1 : 1
      let spots: { along: number; across: number; face: number; sit: boolean }[] = []
      const cand = seats
        .map((s, i) => ({ s, i }))
        .filter(({ s, i }) => s.side === across && i !== mySeat && Math.abs(s.along - l.along) < 4)
        .sort((a, b) => Math.abs(a.s.along - l.along) - Math.abs(b.s.along - l.along))
      for (const { s } of cand) {
        const mate = seats.find((o) => o.side === s.side && Math.abs(o.along - s.along - 0.46) < 0.01)
        if (mate) {
          spots = [s, mate].map((x) => ({ along: x.along, across: x.side * SEAT_ACROSS, face: x.side > 0 ? Math.PI : 0, sit: true }))
          break
        }
      }
      if (!spots.length) {
        const a = l.along + (l.along > 0 ? -1.4 : 1.4)
        spots = [
          { along: a - 0.35, across: 0.15, face: Math.PI / 2, sit: false },
          { along: a + 0.35, across: 0.15, face: -Math.PI / 2, sit: false },
        ]
      }
      const list = useCarFolk.getState().list.filter((q) => spots.every((s) => placeNear(q, s) > 0.3) && !q.pair)
      const pair: Passenger[] = conv.speakers.slice(0, 2).map((sp, i) => ({
        key: `pair:${conv.id}:${i}`,
        look: lookFor(sp.voice),
        female: FEMALE.test(sp.voice),
        age: 30,
        off: terminus(tr.dir),
        pair: conv.id,
        slot: i,
        voice: sp.voice,
        name: sp.name,
        at: spots[i],
      }))
      useCarFolk.setState({ list: [...list, ...pair] })
      const spot = t.spots.find((s) => s.id === 'hibiya') ?? { id: 'hibiya', name: '日比谷線の車内', nameEn: 'On the Hibiya Line', x: 0, y: 0, ride: true }
      const show = (line: number) => !closed && token === convToken && setCaption({ spot, conv, line, clear: 1 })
      await sleep(2500)
      for (let i = 0; i < conv.lines.length; i++) {
        if (closed || token !== convToken || !rideLive.on) break
        // Hush while the announcement's on (they'd stop to listen).
        while (announcing && !closed) await sleep(300)
        const ln = conv.lines[i]
        await sleep(({ none: 80, short: 250, normal: 500, long: 1200 } as const)[ln.pause ?? 'normal'])
        rideTalk.speaking = { pair: conv.id, who: ln.s }
        show(i)
        await playClip(ln.audio, 1400 + [...ln.ja].length * 170, live.current.muted ? 0 : 0.75)
        rideTalk.speaking = null
      }
      if (token === convToken && !closed) {
        heard.add(conv.id)
        saveHeard(heard)
        show(-1)
        await sleep(7000)
        if (token === convToken) setCaption(null)
      }
      convOn = false
    }
    const stopConversation = () => {
      convToken++
      convOn = false
      rideTalk.speaking = null
      setCaption(null)
    }

    // --- Moments. ---
    const runMoment = async (m: Moment, where: { along: number; across: number; face: number; sit: boolean }, replace?: { along: number; across: number }) => {
      const tr = rideLive.train
      if (!tr) return
      momentOn = true
      done.add(m.id.split(':')[0])
      const key = `moment:${m.id}:${Date.now()}`
      const look = randomLook(Math.random)
      look.longHair = m.who.female
      if (m.who.age > 60) look.hair = m.who.female ? '#6a5a50' : '#9a958e'
      addPerson({ key, look, female: m.who.female, age: m.who.age, off: terminus(tr.dir), voice: m.voice, name: m.who.name, at: where, tag: m.who.tag }, replace)
      const set = (s: MomentState | null) => !closed && setMoment(s)
      const say = async (voice: string, line: MomentLine, who: string, speaker = key) => {
        set({ m, phase: 'reply', line, who })
        rideTalk.moment = speaker
        await sayLine(voice, line.ja, { gain: live.current.muted ? 0 : 0.9 })
        rideTalk.moment = ''
        await sleep(700)
      }
      set({ m, phase: 'scene' })
      await sleep(3200)
      if (m.ask) {
        set({ m, phase: 'ask', line: m.ask, who: m.who.name })
        rideTalk.moment = key
        await sayLine(m.voice, m.ask.ja, { gain: live.current.muted ? 0 : 0.9 })
        rideTalk.moment = ''
      }
      let c = m.choices[m.choices.length - 1]
      if (m.choices.length > 1) {
        set({ m, phase: 'choose', line: m.ask, who: m.who.name })
        c = await new Promise<MomentChoice>((resolve) => {
          choose.current = resolve
          setTimeout(() => resolve(m.choices[m.choices.length - 1]), 25000)
        })
        choose.current = null
      }
      if (c.ja) {
        set({ m, phase: 'you', line: { ja: c.ja, en: c.en }, who: 'あなた' })
        await sleep(1800 + [...c.ja].length * 90)
      }
      if (c.reply) await say(m.voice, c.reply, m.who.name)
      // Giving up your seat: you stand, they sit.
      if (c.seat && rideLive.seat != null) {
        const seat = rideLive.seat
        standUp(focus.current)
        useCarFolk.setState({ list: useCarFolk.getState().list.map((p) => (p.key === key ? { ...p, at: undefined, seat } : p)) })
      }
      if (c.then) {
        // Someone near you gives up theirs instead.
        const list = useCarFolk.getState().list
        const seated = list.filter((p) => p.seat != null && !p.pair && !p.voice)
        const near = seated.sort((a, b) => placeNear(a, where) - placeNear(b, where))[0]
        if (near) await say(c.then.voice, c.then.line, '乗客', `ride:${near.key}`)
        if (near?.seat != null) {
          const seat = near.seat
          useCarFolk.setState({
            list: useCarFolk.getState().list.map((p) => (p.key === near.key ? { ...p, seat: undefined, at: { ...where, along: where.along + 0.6 } } : p.key === key ? { ...p, at: undefined, seat } : p)),
          })
        }
        if (c.then.reply) await say(m.voice, c.then.reply, m.who.name)
      }
      set({ m, phase: 'note', verdict: c.verdict })
      await sleep(9000)
      set(null)
      momentOn = false
    }

    const maybeMoment = () => {
      const now = rideLive.now
      const tr = rideLive.train
      const l = me()
      if (!now || !tr || !l || momentOn || convOn || live.current.chatting || legs - lastMomentLeg < 2) return
      const seated = rideLive.seat != null
      const fresh = (id: string) => !done.has(id)
      const front = (): { along: number; across: number; face: number; sit: boolean } => {
        // Standing in front of you, facing you.
        if (seated) {
          const s = seatsOf(tr, tr.car)[rideLive.seat!]
          return { along: s.along, across: s.side * 0.42, face: s.side > 0 ? 0 : Math.PI, sit: false }
        }
        const a = l.along + 0.75
        return { along: a, across: l.across * 0.6, face: -Math.PI / 2, sit: false }
      }
      const beside = () => {
        if (!seated) return front()
        const s = seatsOf(tr, tr.car)[rideLive.seat!]
        return { along: s.along + 0.46, across: s.side * SEAT_ACROSS, face: s.side > 0 ? Math.PI : 0, sit: true }
      }
      if (now.seg.kind === 'dwell' && !now.home && now.doors > 0.9 && now.t > 2 && now.t < 6) {
        if (seated && (fresh('elder') || fresh('maternity')) && Math.random() < 0.6) {
          lastMomentLeg = legs
          const m = fresh('elder') && (!fresh('maternity') || Math.random() < 0.6) ? elderMoment(Math.random() < 0.3) : maternityMoment()
          if (m.id.startsWith('elder')) done.add('elder')
          void runMoment(m, front(), front())
          return
        }
        const near = tr.doors.some((d) => Math.abs(d - l.along) < 1.4)
        if (!seated && near && fresh('get-off') && useCarFolk.getState().list.length > 25) {
          lastMomentLeg = legs
          void runMoment(getOffMoment(), { along: l.along + 0.6, across: l.across * 0.5, face: Math.PI, sit: false })
        }
        return
      }
      if (now.seg.kind !== 'run' || now.t < 12 || now.t > 14 || now.togo < 350) return
      const roll = Math.random()
      if (fresh('which-way') && roll < 0.5) {
        lastMomentLeg = legs
        void runMoment(whichWayMoment(tr.dir, now.seg.from, Math.floor(Math.random() * 7)), front())
      } else if (seated && fresh('where') && roll < 0.75) {
        lastMomentLeg = legs
        void runMoment(whereMoment(now.seg.from, now.seg.to), beside(), beside())
      } else if (fresh('phone') && roll < 0.9) {
        lastMomentLeg = legs
        void runMoment(phoneMoment(), beside(), beside())
      }
    }

    // For test scripts: start a moment now.
    if (import.meta.env.DEV)
      ((window as unknown as { japango: Record<string, unknown> }).japango ??= {}).rideMoment = (id: string) => {
        const tr = rideLive.train
        const now = rideLive.now
        const l = me()
        if (!tr || !now || !l) return
        const seated = rideLive.seat != null
        const s = seated ? seatsOf(tr, tr.car)[rideLive.seat!] : null
        const front = s ? { along: s.along, across: s.side * 0.42, face: s.side > 0 ? 0 : Math.PI, sit: false } : { along: l.along + 0.75, across: l.across * 0.6, face: -Math.PI / 2, sit: false }
        const beside = s ? { along: s.along + 0.46, across: s.side * SEAT_ACROSS, face: s.side > 0 ? Math.PI : 0, sit: true } : front
        const from = now.seg.kind === 'run' ? now.seg.from : now.at
        const m = id === 'elder' ? elderMoment(false) : id === 'maternity' ? maternityMoment() : id === 'where' ? whereMoment(from, now.next) : id === 'phone' ? phoneMoment() : id === 'get-off' ? getOffMoment() : whichWayMoment(tr.dir, from, 0)
        void runMoment(m, id === 'where' || id === 'phone' ? beside : front, id === 'where' || id === 'phone' ? beside : front)
      }
    const timer = window.setInterval(() => {
      const now = rideLive.now
      const tr = rideLive.train
      const on = rideLive.on
      rideVolume(live.current.muted ? 0 : 1)
      rideRumble(!!now && on && (now.seg.kind === 'run' || !now.home), now?.v ?? 0, now?.a ?? 0)
      const near = freeSeatNear(focus.current) != null
      if (useRide.getState().seatNear !== near) useRide.setState({ seatNear: near })
      if (!tr || !now) {
        if (convOn) stopConversation()
        return
      }
      if (tr.id !== lastTrain) {
        lastTrain = tr.id
        lastLeg = 0
        if (convOn) stopConversation()
        hushRide()
      }
      // Door chimes, as they start to open and to close.
      const open = now.seg.kind === 'dwell' ? now.doors : 0
      if (on && ((open > 0.05 && lastOpen <= 0.05) || (open < 0.95 && lastOpen >= 0.95))) doorChime()
      lastOpen = open
      if (!on) return
      // Announcements: the doors closing, the next stop, arriving.
      if (now.seg.kind === 'dwell') {
        const left = (now.seg.t1 - (Date.now() + live.current.offset)) / 1000
        if (left < 7 && left > 5 && now.at !== terminus(tr.dir)) enqueue(`${now.seg.t0}:doors`, [DOORS_CLOSING])
      }
      const a = announcementFor(now, tr.dir)
      if (a) {
        // Manners, now and then, after the next stop.
        const extra = a.key.endsWith(':next') && legs % 3 === 1 ? [pick(MANNERS)] : []
        enqueue(a.key, [...a.a, ...extra])
      }
      if (now.seg.kind === 'run' && now.seg.t0 !== lastLeg) {
        lastLeg = now.seg.t0
        legs++
      }
      // The end of the line: everyone off; you take the next one back.
      // At Naka-meguro that's where you were going: off, and out.
      if (now.seg.kind === 'dwell' && now.at === terminus(tr.dir) && now.at === NAKAMEGURO) {
        if (now.t > 30 && useRide.getState().fade === 0) leaveAtNakameguro((v) => useRide.setState({ fade: v }))
      } else if (now.seg.kind === 'dwell' && now.at === terminus(tr.dir) && now.t > 9) rideActions.back()
      if (live.current.chatting) return
      maybeMoment()
      if (!convOn && !momentOn && now.seg.kind === 'run' && now.t > 6 && now.t < 8 && legs >= 1) void startConversation()
    }, 200)
    return () => {
      closed = true
      clearInterval(timer)
      rideRumble(false, 0, 0)
      hushRide()
      rideTalk.speaking = null
      rideTalk.moment = ''
    }
  }, [focus])

  // Leaving the train ends a moment and the talk around you.
  const on = useRide((s) => s.on)
  useEffect(() => {
    if (!on) {
      setMoment(null)
      setCaption(null)
    }
  }, [on])

  return { caption, moment, choose: (c: MomentChoice) => choose.current?.(c) }
}

/** The ride's bits of screen: the announcement, a moment, and the buttons. */
export function RideHud({
  focus,
  moment,
  onChoose,
  dict,
  furigana,
  english,
  onWord,
  coarse,
  chatting,
}: {
  focus: React.RefObject<Focus>
  moment: MomentState | null
  onChoose: (c: MomentChoice) => void
  dict: Dict | null
  furigana: boolean
  english: boolean
  onWord: (w: WordPick) => void
  coarse: boolean
  chatting: boolean
}) {
  const ui = useRide()
  const romajiOn = usePrefs((s) => s.reading === 'romaji')
  // J: sit down in the seat by you, or stand up.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyJ' || e.repeat || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const f = focus.current
      if (!f || !rideLive.on) return
      if (rideLive.seat != null) standUp(f)
      else {
        const s = freeSeatNear(f)
        if (s != null) sitDown(f, s)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focus])
  if (!ui.on || chatting) return null
  const say = ui.say
  const away = !ui.home
  const atStation = ui.standing
  const tap = pickWord(onWord)
  const chip = 'corner pointer-events-auto flex items-center gap-2 self-center bg-ink/75 px-3.5 py-2 text-left text-paper backdrop-blur-sm drop-hard-sm hover:bg-ink/90'
  return (
    <>
      {say && (
        <Subtitle
          className="pointer-events-auto"
          speaker={<span>車内放送</span>}
          speakerIndex={2}
          text={jaSegments(say.ja, dict)}
          english={say.en}
          showEnglish
          furigana={furigana}
          romaji={romajiOn ? toRomaji(say.ja, dict) : null}
          onWord={tap}
        />
      )}
      {moment && (
        <div className="pointer-events-auto flex w-full flex-col items-center gap-2">
          {moment.phase === 'scene' && <Subtitle className="italic" english={moment.m.scene} showEnglish />}
          {moment.line && moment.phase !== 'note' && (
            <Subtitle
              speaker={<span>{moment.who}</span>}
              speakerIndex={moment.who === 'あなた' ? 1 : 0}
              text={jaSegments(moment.line.ja, dict)}
              english={moment.line.en}
              showEnglish={english || moment.phase === 'you'}
              furigana={furigana}
              romaji={romajiOn ? toRomaji(moment.line.ja, dict) : null}
              onWord={tap}
            />
          )}
          {moment.phase === 'choose' && (
            <div className="w-[min(30rem,100%)] rounded-xl bg-black/35 p-1.5 backdrop-blur-sm">
              <ChoiceList
                key={moment.m.id}
                autoFocus
                numbered
                subtle
                items={moment.m.choices.map((c) => ({ label: c.ja ? <span lang="ja">{c.ja}</span> : <span className="italic">{c.en}</span>, hint: c.ja ? c.en : undefined }))}
                onChoose={(i) => onChoose(moment.m.choices[i])}
              />
            </div>
          )}
          {moment.phase === 'note' && (
            <Subtitle english={undefined}>
              <p className={cn('mt-1 max-w-[36em] text-[1em]', moment.verdict === 'wrong' ? 'text-[#ffb4a8]' : 'text-[#ffe7a3]')}>
                {moment.verdict === 'wrong' ? '🤔 ' : '💡 '}
                {moment.m.note}
              </p>
            </Subtitle>
          )}
        </div>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {ui.seated && (
          <button type="button" className={chip} onClick={() => focus.current && standUp(focus.current)}>
            <span lang="ja">立つ</span>
            <span className="text-[0.8em] text-paper-dim">Stand up</span>
            {!coarse && <span className="rounded-md border border-paper/40 px-1.5 py-0.5 text-[0.75em] text-paper-dim">J</span>}
          </button>
        )}
        {!ui.seated && ui.seatNear && (
          <button
            type="button"
            className={chip}
            onClick={() => {
              const f = focus.current
              const s = f && freeSeatNear(f)
              if (f && s != null) sitDown(f, s)
            }}
          >
            <span lang="ja">座る</span>
            <span className="text-[0.8em] text-paper-dim">Sit down</span>
            {!coarse && <span className="rounded-md border border-paper/40 px-1.5 py-0.5 text-[0.75em] text-paper-dim">J</span>}
          </button>
        )}
        {away && atStation && ui.at === NAKAMEGURO && (
          <button type="button" className={chip} onClick={() => leaveAtNakameguro((v) => useRide.setState({ fade: v }))}>
            <span lang="ja">中目黒で降りる</span>
            <span className="text-[0.8em] text-paper-dim">Get off at Naka-meguro and go out</span>
          </button>
        )}
        {away && atStation && ui.at !== ROPPONGI && (
          <button type="button" className={chip} onClick={() => rideActions.back()}>
            <span lang="ja">六本木に戻る</span>
            <span className="text-[0.8em] text-paper-dim">Get off and ride back to Roppongi</span>
          </button>
        )}
        {!away && atStation && ui.at === ROPPONGI && (
          <span className={cn(chip, 'pointer-events-none')}>
            <span lang="ja">{HIBIYA[ROPPONGI].ja}</span>
            <span className="text-[0.8em] text-paper-dim">Walk out through the open doors to get off</span>
          </span>
        )}
      </div>
    </>
  )
}

/** Black, while you change trains. */
export function RideFade() {
  const fade = useRide((s) => s.fade)
  return <div className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-500" style={{ opacity: fade }} />
}

export type { Conversation }
