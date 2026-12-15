import { create } from 'zustand'
import { store } from '../store'
import { addText, setPlan, usePhone } from '../../state/phone'
import { give, useBag } from '../../state/bag'
import { payAtShop } from '../card'
import { bondOf, meet } from '../bonds'
import { tokyoMinute } from '../life'
import type { Arc, ArcState, Beat, Outcome, StoryCtx } from './types'
import type { StoryBrief } from '../npc-prompt'
import { LINH_ARC } from './linh'
import { TAKO_ARC } from './takosan'
import { TOUT_ARC } from './tout'

// The story engine: which beat of each arc you're on, whether that person
// is where the beat happens right now, and what an ending changes. Kept in
// IndexedDB (store.ts) like the bonds and the phone.

export const ARCS: Arc[] = [LINH_ARC, TAKO_ARC, TOUT_ARC]
export const arcOf = (person: string) => ARCS.find((a) => a.person === person)

/** Who a beat is played with. */
export const beatWho = (arc: Arc, beat: Beat) => beat.who ?? arc.person

/** The arc with a beat to play with this person right now, and the beat. */
export function arcFor(person: string, now = Date.now()): { arc: Arc; beat: Beat } | null {
  for (const arc of ARCS) {
    const beat = liveBeat(arc, now)
    if (beat && beatWho(arc, beat) === person) return { arc, beat }
  }
  return null
}

interface StoryState {
  arcs: Record<string, ArcState>
  loaded: boolean
}

export const useStory = create<StoryState>(() => ({ arcs: {}, loaded: false }))
const saved = store<ArcState>('story')

// ?beat=tout:bill (arc:beat) jumps an arc to that beat, for testing: the
// person is there right away, whatever the time, the weekday or the meet-up
// the beat would wait for. &flags=champagne,met sets the arc's flags (some
// beats open differently on them). Only the beat you jump to is forced;
// once it ends the arc carries on as normal (and is saved as usual).
export const FORCED_BEAT = (() => {
  if (typeof location === 'undefined') return null
  const q = new URLSearchParams(location.search)
  const m = /^([a-z0-9-]+):([a-z0-9-]+)$/.exec(q.get('beat') ?? '')
  const arc = m && ARCS.find((a) => a.id === m[1])
  if (!m || !arc?.beats[m[2]]) return null
  return { arc: arc.id, beat: m[2], flags: (q.get('flags') ?? '').split(',').filter(Boolean) }
})()

export const storyReady = (async () => {
  let arcs: Record<string, ArcState> = {}
  try {
    arcs = Object.fromEntries(await saved.all())
  } catch {
    // Nothing saved (or no IndexedDB): start fresh.
  }
  if (FORCED_BEAT) arcs = { ...arcs, [FORCED_BEAT.arc]: { beat: FORCED_BEAT.beat, flags: FORCED_BEAT.flags, done: [], updated: Date.now() } }
  useStory.setState({ arcs, loaded: true })
})()

function save(id: string, s: ArcState) {
  useStory.setState((st) => ({ arcs: { ...st.arcs, [id]: s } }))
  void saved.set(id, s).catch(() => {})
}

export function arcState(arc: Arc): ArcState {
  return useStory.getState().arcs[arc.id] ?? { beat: arc.first, flags: [], done: [], updated: 0 }
}

/** Tokyo time now (the game's clock, ?time= included). */
export function tokyoNow(now = Date.now()) {
  const minute = tokyoMinute(new Date(now))
  const weekday = new Date(now + 9 * 3600_000).getUTCDay()
  return { minute, weekday, now }
}

/** The beat you're on, if the arc isn't over. */
export function beatOf(arc: Arc): Beat | null {
  return arc.beats[arcState(arc).beat] ?? null
}

/** The beat to play if they're there right now, else null. */
export function liveBeat(arc: Arc, now = Date.now()): Beat | null {
  const b = beatOf(arc)
  if (!b) return null
  // Jumped to with ?beat=: there now, whatever the clock says.
  if (FORCED_BEAT?.arc === arc.id && FORCED_BEAT.beat === b.id) return b
  const s = arcState(arc)
  // Played already today: come back another day.
  const last = s.done.at(-1)
  if (last?.beat === b.id && sameTokyoDay(last.at, now)) return null
  return b.when(tokyoNow(now), s) ? b : null
}

const H = 3600_000
/** Midnight Tokyo time on the day of `now` (ms). */
export const tokyoMidnight = (now: number) => Math.floor((now + 9 * H) / (24 * H)) * 24 * H - 9 * H

/** Is the arc's meet-up open now (set, and inside its window)? */
export function planOpen(s: ArcState, now: number) {
  const p = s.plan ? usePhone.getState().plans[s.plan] : undefined
  return !!p && p.status === 'set' && p.from <= now && p.to > now
}

export const sameTokyoDay = (a: number, b: number) => Math.floor((a + 9 * 3600_000) / 86_400_000) === Math.floor((b + 9 * 3600_000) / 86_400_000)

export function storyCtx(arc: Arc): StoryCtx {
  return { phone: !!useBag.getState().items.phone, flags: new Set(arcState(arc).flags) }
}

/** The beat as the live AI is told it. */
export function storyBrief(arc: Arc, beat: Beat): StoryBrief {
  const c = storyCtx(arc)
  return { goal: beat.live.goal(c), points: beat.live.points, endings: Object.entries(beat.live.endings).map(([key, when]) => ({ key, when })) }
}

/** A beat ended: apply what it changes. `tone` is the sum of your choices. */
export function finishBeat(arc: Arc, beat: Beat, key: string, tone: number, who: Parameters<typeof meet>[1]['who'], now = Date.now()) {
  const o: Outcome = beat.outcomes[key] ?? {}
  const s = arcState(arc)
  const phone = !!useBag.getState().items.phone
  const contact = !!o.contact && phone
  meet(beatWho(arc, beat), { warmth: tone + (o.warmth ?? 0), facts: o.fact ? [o.fact] : [], who, contact })
  if (o.give) give(o.give)
  if (o.pay?.length) void payAtShop(o.pay)
  const next: ArcState = {
    beat: o.next ?? s.beat,
    flags: [...new Set([...s.flags, ...(o.flags ?? [])])],
    done: [...s.done, { beat: beat.id, outcome: key, at: now }].slice(-30),
    updated: now,
  }
  // The meet-up you were keeping (if any) is kept.
  if (s.plan) {
    const p = usePhone.getState().plans[s.plan]
    if (p && p.status === 'set') setPlan({ ...p, status: 'kept' })
  }
  if (o.plan) {
    const p = o.plan(now)
    const id = `${arc.id}:${next.beat}:${now}`
    setPlan({ id, person: arc.person, ...p, status: 'set' })
    next.plan = id
  }
  save(arc.id, next)
  // Texts only reach you once you have each other's numbers.
  if (bondOf(arc.person)?.contact)
    o.texts?.forEach((t, i) => addText(arc.person, { id: `${arc.id}:${beat.id}:${key}:${now}:${i}`, from: 'them', ja: t.ja, en: t.en, at: now + (i + 1) * 1000 }))
}

/** Meet-ups that ran out: they text you (if they can), a little hurt, and
 *  the plan moves on (the beat's `when` decides when they're there next). */
export function checkMissed(now = Date.now()) {
  for (const arc of ARCS) {
    const s = arcState(arc)
    if (!s.plan) continue
    const p = usePhone.getState().plans[s.plan]
    if (!p || p.status !== 'set' || p.to > now) continue
    setPlan({ ...p, status: 'missed' })
    const m = arc.beats[s.beat]?.missed
    let plan: string | undefined
    if (m) {
      plan = `${arc.id}:${s.beat}:${now}`
      setPlan({ id: plan, person: arc.person, ...m.plan(now), status: 'set' })
    }
    save(arc.id, { ...s, plan, flags: [...new Set([...s.flags, `missed:${s.beat}`])], updated: now })
    const text = m?.text ?? { ja: 'あれ、来なかったね…。大丈夫？', en: 'Huh, you didn’t come… Everything OK?' }
    if (bondOf(arc.person)?.contact) addText(arc.person, { id: `${p.id}:missed`, from: 'them', ...text })
  }
}

/** The current meet-up for an arc, if one is set and still open. */
export function openPlan(arc: Arc, now = Date.now()) {
  const id = arcState(arc).plan
  const p = id ? usePhone.getState().plans[id] : undefined
  return p && p.status === 'set' && p.to > now ? p : undefined
}
