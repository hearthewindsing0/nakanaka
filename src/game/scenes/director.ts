import { create } from 'zustand'
import type { Avatar } from '../avatar'
import { setChat, useChat } from '../../state/chat'
import { sceneView } from '../input'
import { ANTNBEE } from '../interiors/antnbee'
import { hush, isSpeaking, tappedAudio } from '../speech'
import { addOrder, useBarTab } from '../../state/barTab'
import type { CastId } from './cast'
import { scenePerson } from './people'
import { SPOTS } from './spots'
import { openTalk, SCENES } from './steer'
import type { SceneScript, Step } from './types'

// Runs a story scene: which step it's on, and starting and leaving it.
// ScenePlayer.tsx shows it (bars, subtitles, the fade), SceneSet.tsx stages
// it in the room (people, props, camera), and the live parts are ordinary
// chats (Approach.tsx) with a `scene` on them (steer.ts).

interface SceneState {
  /** The scene being played, or null. */
  id: string | null
  step: number
  /** When this step began (performance.now()). */
  since: number
  /** The screen is black: fading in or out. */
  dark: boolean
  /** The set's being (re)built behind the black: sceneReady lifts it. */
  waiting: boolean
  avatar: Avatar | null
  /** Whether you got to the end (or left early). */
  onEnd: ((finished: boolean) => void) | null
  /** It goes on inside a place or out on its pavement: move the player. */
  onGo: ((to: 'in' | 'out', place: string) => void) | null
}

const IDLE: SceneState = { id: null, step: 0, since: 0, dark: false, waiting: false, avatar: null, onEnd: null, onGo: null }
export const useScene = create<SceneState>(() => IDLE)

export const FADE_MS = 700

export const sceneOf = (id: string | null): SceneScript | null => (id ? (SCENES[id] ?? null) : null)
export function stepNow(): Step | null {
  const s = useScene.getState()
  return sceneOf(s.id)?.steps[s.step] ?? null
}

/** They're saying their recorded line. */
export function saying(who: CastId) {
  const step = stepNow()
  return !!step && step.live === undefined && step.who === who && isSpeaking()
}
export const takoTalking = () => saying('tako')

/** The bill: 'open' until you've paid (or are paying) or it's on your tab. */
let bill: 'open' | 'paid' | 'tab' = 'open'
export const setBill = (b: typeof bill) => void (bill = b)

/** Onto your open tab at Ant 'n Bee (BarMenu.tsx), to pay there later. */
function putOnTab(items: string[]) {
  if (useBarTab.getState().orders.length) return
  for (const i of items) {
    const size = ANTNBEE.sizes.find((s) => `antnbee:${s.id}` === i)
    if (size) addOrder({ beer: 0, size: size.id, yen: size.yen })
  }
}

/** Skip: straight to the bill, or out if that's behind you. */
export function skipScene() {
  const st = useScene.getState()
  const s = sceneOf(st.id)
  if (!s || st.dark) return
  const at = s.steps.findIndex((x) => x.live === undefined && x.bill)
  if (st.step >= at) return endScene(true)
  setChat(null)
  hush()
  goTo(s, at)
}

export function startScene(id: string, avatar: Avatar, onEnd: (finished: boolean) => void, onGo: (to: 'in' | 'out', place: string) => void) {
  if (!SCENES[id] || useScene.getState().id) return
  setChat(null)
  bill = 'open'
  talked = []
  slowed = false
  sceneView.on = true
  sceneView.fov = 0
  useScene.setState({ id, step: 0, since: performance.now(), dark: true, waiting: true, avatar, onEnd, onGo })
}

/** The set is up and drawn: fade in on the first shot. */
export function sceneReady() {
  const st = useScene.getState()
  if (!st.id || !st.waiting) return
  useScene.setState({ dark: false, waiting: false, since: performance.now() })
}

/** A live part begins: an ordinary chat, steered by the scene. */
function openLive(s: SceneScript, part: string) {
  const { open, who = 'chiemi' } = s.parts[part]
  const person = scenePerson(who)
  // Someone else: a talk of their own.
  if (talkedTo !== who) talked = []
  talkedTo = who
  // The talk so far goes with it, so she remembers it after the call, and
  // at the end of the night.
  const log = [...talked, { who: 'npc' as const, ja: open.ja }]
  setChat({ person, group: [person], spots: [{ x: 0, y: 0 }], step: 'greet', line: open, turn: log.length, log, heard: null, thinking: false, error: null, warmth: 0, facts: [], suggest: '', out: null, quiet: false, slow: slowed || undefined, scene: openTalk(s.id, part) })
}
let talked: { who: 'player' | 'npc'; ja: string }[] = []
let talkedTo: CastId = 'chiemi'
let slowed = false

/** On to the next step, or the end. `from`: the step it's leaving, so two
 *  things ending the same step don't skip one. */
export function nextStep(from: number) {
  const st = useScene.getState()
  const s = sceneOf(st.id)
  if (!s || st.step !== from || st.dark) return
  const chat = useChat.getState().chat
  if (chat?.scene) {
    talked = chat.log
    slowed = !!chat.slow
    setChat(null)
  }
  goTo(s, from + 1)
}

/** Cuts to a step, or goes to it through black (`later`). */
function goTo(s: SceneScript, i: number) {
  const step = s.steps[i]
  if (!step) return endScene(true)
  if (step.live !== undefined || !step.later) {
    useScene.setState({ step: i, since: performance.now() })
    if (step.live !== undefined) openLive(s, step.live)
    return
  }
  useScene.setState({ dark: true })
  window.setTimeout(() => {
    if (step.go) useScene.getState().onGo?.(step.go, s.place)
    useScene.setState({ step: i, since: performance.now(), waiting: true })
  }, FADE_MS + 50)
}

/** The next place never loaded: back to the game from the black. */
export function abandonScene() {
  useScene.setState({ dark: false })
  endScene(true)
}

/** Fades out and hands you back to the game. */
export function endScene(finished: boolean) {
  const st = useScene.getState()
  if (!st.id || st.dark) return
  setChat(null)
  const s = sceneOf(st.id)
  const items = s?.bill ?? []
  // Straight on into the next scene, behind the black.
  if (finished && s?.next) {
    useScene.setState({ dark: true })
    const next = s.next
    window.setTimeout(() => {
      // Somewhere else, or skipped from inside and the next one's out in
      // the street.
      const { place } = SCENES[next]
      if (place !== s.place || SPOTS[place]?.street) st.onGo?.(SPOTS[place]?.street ? 'out' : 'in', place)
      useScene.setState({ id: next, step: 0, since: performance.now(), waiting: true })
    }, FADE_MS + 100)
    return
  }
  // Walking out on your drinks: Tako-san calls after you (BarTabWatch).
  // Put on the tab by them: it's there next time, and nobody shouts.
  if (!finished && bill === 'open' && st.step >= (s?.owes ?? 0)) putOnTab(items)
  else if (bill === 'tab') window.setTimeout(() => putOnTab(items), FADE_MS + 4000)
  useScene.setState({ dark: true })
  window.setTimeout(() => {
    sceneView.on = false
    talked = []
    slowed = false
    st.onEnd?.(finished)
    // The room and the street change places behind the black.
    window.setTimeout(() => useScene.setState(IDLE), 900)
  }, FADE_MS + 100)
}

/** A phone buzzing on a wooden table. */
export function buzz() {
  const ctx = tappedAudio()
  if (!ctx || ctx.state !== 'running') return
  const o = ctx.createOscillator()
  const f = ctx.createBiquadFilter()
  const g = ctx.createGain()
  o.type = 'square'
  o.frequency.value = 155
  f.type = 'lowpass'
  f.frequency.value = 420
  g.gain.value = 0
  const t = ctx.currentTime
  for (const at of [0, 0.34]) {
    g.gain.setValueAtTime(0, t + at)
    g.gain.linearRampToValueAtTime(0.11, t + at + 0.02)
    g.gain.setValueAtTime(0.11, t + at + 0.24)
    g.gain.linearRampToValueAtTime(0, t + at + 0.28)
  }
  o.connect(f).connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + 0.8)
}

// For screenshot scripts while developing.
if (import.meta.env?.DEV && typeof window !== 'undefined') (window as unknown as { __scene: unknown }).__scene = { useScene, nextStep, useChat }
