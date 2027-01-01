import { useEffect, useRef, useState } from 'react'
import { Subtitle, cn } from '../../ui'
import { useChat } from '../../state/chat'
import { usePrefs } from '../../state/prefs'
import type { Dict } from '../dict'
import { jaSegments, pickWord, type WordPick } from '../JaText'
import type { LifePerson } from '../life'
import { toRomaji } from '../romaji'
import { hush, isSpeaking, speak, warmClip } from '../speech'
import { SceneBill } from './SceneBill'
import { buzz, endScene, FADE_MS, nextStep, sceneOf, skipScene, useScene } from './director'
import { CAST, type Speaker } from './cast'

// What's over the picture during a story scene: film bars while the scene
// is directed (they slide away when it's your turn to talk), the subtitle,
// Skip, and the fade. A tap or Space goes on to the next line.

const WHO = {
  ...Object.fromEntries(Object.entries(CAST).map(([id, c]) => [id, { name: c.name, i: c.i, voice: { id: `scene:${id}`, gender: c.gender, age: c.age, voice: c.voice } as unknown as LifePerson }])),
  // Your own thoughts: read, not heard.
  you: { name: 'あなた', i: 2, voice: null },
} as Record<Speaker, { name: string; i: number; voice: LifePerson | null }>

/** Time to read a line of Japanese when there's no voice (ms). */
const readTime = (ja: string) => 1300 + ja.length * 130

export function ScenePlayer({ dict, furigana, english, muted, onWord }: { dict: Dict | null; furigana: boolean; english: boolean; muted: boolean; onWord: (w: WordPick) => void }) {
  const { id, step: at, dark } = useScene()
  const s = sceneOf(id)
  const step = s?.steps[at] ?? null
  const romaji = usePrefs((p) => p.reading === 'romaji')
  const live = !!step?.live
  const line = step && step.live === undefined ? step.line : undefined

  // Which step's bill has been asked for (its line said).
  const [asked, setAsked] = useState(-1)
  const paying = !!step && step.live === undefined && !!step.bill

  // Voices for the whole scene, fetched while it starts.
  useEffect(() => {
    if (!s || muted) return
    for (const st of s.steps) if (st.live === undefined && st.line) {
      const { voice } = WHO[st.who ?? 'chiemi']
      if (voice) warmClip(st.line.ja, voice, { huh: true })
    }
    for (const p of Object.values(s.parts)) warmClip(p.open.ja, WHO[p.who ?? 'chiemi'].voice!, { huh: true })
  }, [s, muted])

  // A directed step: a beat of picture, the line, then on.
  useEffect(() => {
    if (!step || step.live !== undefined || dark) return
    const timers: number[] = []
    const later = (f: () => void, ms: number) => timers.push(window.setTimeout(f, ms))
    if (step.call) {
      if (!muted) for (const ms of [500, 1500]) later(buzz, ms)
      later(() => nextStep(at), step.wait * 1000)
    } else if (step.line) {
      const { ja } = step.line
      const read = readTime(ja)
      later(() => {
        const from = performance.now()
        let over = false
        const done = () => {
          if (over) return
          over = true
          later(() => (step.bill ? setAsked(at) : nextStep(at)), step.bill ? 300 : Math.max(700, from + read - performance.now()))
        }
        const { voice } = WHO[step.who ?? 'chiemi']
        if (muted || !voice) done()
        else {
          void speak(ja, voice, done, { huh: true })
          // A stalled voice doesn't hold up the story.
          later(done, read + 6000)
        }
      }, step.wait * 1000)
    } else later(() => nextStep(at), step.wait * 1000)
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
      hush()
    }
  }, [step, at, dark, muted])

  // A live part is over once she's said her last line and you've had time
  // to read it: then the camera takes over.
  const talk = useChat((c) => (c.chat?.scene?.over && !c.chat.partial && !c.chat.thinking ? c.chat.line.ja : null))
  useEffect(() => {
    if (!live || !talk) return
    const from = performance.now()
    let quiet = from
    const t = window.setInterval(() => {
      const now = performance.now()
      if (isSpeaking()) quiet = now
      if ((now - from > readTime(talk) && now - quiet > 900) || now - from > 16000) nextStep(at)
    }, 150)
    return () => window.clearInterval(t)
  }, [live, talk, at])

  // Space, Enter or a tap: on to the next line. Escape leaves.
  const skip = useRef(() => {})
  skip.current = () => {
    if (step && step.live === undefined && !step.call && !step.bill && performance.now() - useScene.getState().since > 350) nextStep(at)
  }
  useEffect(() => {
    if (!s || live) return
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        skip.current()
      } else if (e.key === 'Escape') endScene(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [s, live])

  if (!s) return null
  const who = step && step.live === undefined ? WHO[step.who ?? 'chiemi'] : WHO.chiemi
  const bar = 'pointer-events-none absolute inset-x-0 z-20 h-[9%] bg-black transition-transform duration-700 ease-in-out motion-reduce:transition-none'
  return (
    <>
      <div className={cn(bar, 'top-0', live && '-translate-y-full')} />
      <div className={cn(bar, 'bottom-0', live && 'translate-y-full')} />
      {!live && <div className="pointer-events-auto absolute inset-0 z-10" onClick={() => skip.current()} />}
      {!live && line && !dark && (
        <div key={at} className="jg-scene-line pointer-events-none absolute inset-x-0 bottom-[11%] z-20 flex justify-center px-4" style={{ animationDelay: `${step?.live === undefined ? (step?.wait ?? 0) : 0}s` }}>
          <Subtitle
            className="pointer-events-auto w-auto max-w-[46rem]"
            speaker={who.name}
            speakerIndex={who.i}
            text={jaSegments(line.ja, dict)}
            english={line.en}
            showEnglish={english}
            furigana={furigana && !romaji}
            romaji={romaji ? toRomaji(line.ja, dict) : null}
            onWord={pickWord(onWord)}
          />
        </div>
      )}
      {paying && !dark && asked === at && (
        <div className="jg-scene-line pointer-events-none absolute inset-x-0 bottom-[27%] z-20 flex justify-center px-4">
          <SceneBill items={s.bill ?? []} voice={WHO.tako.voice!} muted={muted} onDone={() => nextStep(at)} />
        </div>
      )}
      {!live && !dark && !paying && (
        <button type="button" onClick={skipScene} className="pointer-events-auto absolute top-[10.5%] right-4 z-20 min-h-10 corner-sm bg-ink/70 px-4 text-[0.85em] text-paper/80 hover:text-paper">
          Skip scene ▸
        </button>
      )}
      <div className="pointer-events-none absolute inset-0 z-30 bg-black transition-opacity" style={{ opacity: dark ? 1 : 0, transitionDuration: `${FADE_MS}ms` }} />
    </>
  )
}
