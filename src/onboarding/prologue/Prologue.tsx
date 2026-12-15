import { Canvas } from '@react-three/fiber'
import { Bloom, EffectComposer, Noise, Vignette } from '@react-three/postprocessing'
import { LOW_POWER } from '../../game/quality'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChoiceList, Subtitle, UiRoot, cn } from '../../ui'
import type { LifePerson } from '../../game/life'
import { hush, speak, unlockVoice } from '../../game/speech'
import { usePrefs } from '../../state/prefs'
import { Montage } from './Montage'
import { PlaneScene } from './PlaneScene'
import { TaxiScene } from './TaxiScene'
import { LOOK, dragLook, newCue } from './cue'
import { LEVEL_OPTIONS, SCRIPTS, WHY_OPTIONS, spoken, stepsFor, type Level, type PrologueId, type Why } from './script'

// The prologue a new game opens on (see script.ts): a 3D scene seen
// through your own eyes, with the conversation as subtitles and your
// answers as choices. Lines advance when they've been said (or read);
// a click, tap or Space skips ahead. Ends with a fade, then onDone.

/** Time to read a line with no voice: a little over a word a quarter second. */
const readTime = (text: string) => 1400 + text.length * 55

/** Engine or road hum: brown noise through a low-pass filter. */
function useHum(kind: PrologueId, muted: boolean) {
  useEffect(() => {
    if (muted) return
    let ctx: AudioContext | null = null
    try {
      ctx = new AudioContext()
    } catch {
      return
    }
    const len = ctx.sampleRate * 2
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
      d[i] = last * 3.5
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = kind === 'plane' ? 320 : 220
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.gain.linearRampToValueAtTime(kind === 'plane' ? 0.32 : 0.22, ctx.currentTime + 2.5)
    src.connect(lp).connect(gain).connect(ctx.destination)
    src.start()
    void ctx.resume().catch(() => {})
    return () => {
      void ctx?.close()
    }
  }, [kind, muted])
}

export function Prologue({ kind, scale, width, height, onDone }: { kind: PrologueId; scale: number; width: number; height: number; onDone: (a: { why: Why | null; level: Level | null }) => void }) {
  const script = SCRIPTS[kind]
  const cue = useRef(newCue())
  const drag = useRef<{ x: number; y: number; moved: number; id: number } | null>(null)
  const [looked, setLooked] = useState(false)
  const [hint, setHint] = useState(false)
  useEffect(() => {
    const a = setTimeout(() => setHint(true), 4500)
    const b = setTimeout(() => setHint(false), 12000)
    return () => (clearTimeout(a), clearTimeout(b))
  }, [])
  // For screenshot scripts while developing.
  if (import.meta.env.DEV) (window as unknown as { __cue: unknown }).__cue = cue.current
  const [why, setWhy] = useState<Why | null>(null)
  const [level, setLevel] = useState<Level | null>(null)
  const [at, setAt] = useState(-1)
  const [mine, setMine] = useState<string | null>(null)
  const [fade, setFade] = useState(1)
  const muted = usePrefs((s) => s.muted)
  const reading = usePrefs((s) => s.reading)
  useHum(kind, muted)
  const steps = useMemo(() => stepsFor(script, why, level), [script, why, level])
  const step = at >= 0 ? steps[at] : null
  const person = useMemo(() => ({ id: script.speaker.id, gender: script.speaker.gender, age: script.speaker.age, voice: script.speaker.voice }) as unknown as LifePerson, [script])
  const timer = useRef<number | undefined>(undefined)
  const done = useRef(false)

  // The parent hands a new onDone on every render; keep the latest in a
  // ref so the line effect below doesn't re-run (and re-say the line).
  const onDoneRef = useRef(onDone)
  useEffect(() => {
    onDoneRef.current = onDone
  }, [onDone])
  const finish = useCallback((a: { why: Why | null; level: Level | null }) => {
    if (done.current) return
    done.current = true
    hush()
    setFade(1)
    window.setTimeout(() => onDoneRef.current(a), 1300)
  }, [])
  const answers = useRef({ why, level })
  answers.current = { why, level }

  // Fade in, a moment looking out, then the first line.
  useEffect(() => {
    unlockVoice()
    const a = window.setTimeout(() => setFade(0), 150)
    const b = window.setTimeout(() => setAt(0), 3600)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
      hush()
    }
  }, [])

  const stepsRef = useRef(steps)
  stepsRef.current = steps
  const next = useCallback(() => {
    window.clearTimeout(timer.current)
    setMine(null)
    setAt((i) => (stepsRef.current[i]?.kind === 'ask' ? i : i + 1))
  }, [])

  // Say each line once; move on (once) when it's been said and read.
  // Keyed on the step's place and words, not on object identity, so
  // nothing else re-renders a line into being said again.
  const stepKey = step ? `${at}:${step.kind}:${'line' in step ? spoken(step.line) : ''}` : ''
  useEffect(() => {
    const c = cue.current
    const step = stepsRef.current[at]
    if (!step) return
    if (step.kind === 'end') {
      c.talking = false
      c.ending = true
      c.look = 'out'
      const t = window.setTimeout(() => finish(answers.current), 7000)
      return () => window.clearTimeout(t)
    }
    if (step.kind === 'montage') {
      // The montage plays over the scene (below) and moves on when done.
      c.talking = false
      c.look = 'out'
      return
    }
    const line = step.line
    c.look = 'them'
    c.expression = line.expression ?? 'happy'
    c.talking = true
    const text = spoken(line)
    let said = false
    let read = false
    let gone = false
    const go = () => {
      if (gone || !said || !read || step.kind !== 'line') return
      gone = true
      next()
    }
    const began = performance.now()
    void speak(text, person, () => {
      c.talking = false
      said = true
      go()
    }, { huh: true, en: !line.ja })
    // No voice (or a slow one): lips stop after a reading time, and the line
    // moves on regardless after a while.
    timer.current = window.setTimeout(() => {
      read = true
      if (performance.now() - began > readTime(text) + 4000) said = true
      go()
    }, readTime(text))
    const stop = window.setTimeout(() => {
      c.talking = false
      said = true
      go()
    }, readTime(text) + 6000)
    return () => {
      // A line left behind must not move the story on later.
      gone = true
      window.clearTimeout(timer.current)
      window.clearTimeout(stop)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey])

  // Click, tap or Space: on to the next line.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'Enter') && (step?.kind === 'line' || step?.kind === 'montage')) {
        e.preventDefault()
        hush()
        cue.current.talking = false
        next()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [step, next])

  const answer = (i: number) => {
    if (step?.kind !== 'ask') return
    hush()
    cue.current.talking = false
    if (step.q === 'why') {
      setMine(WHY_OPTIONS[i].label)
      window.setTimeout(() => {
        setWhy(WHY_OPTIONS[i].v)
        setMine(null)
        setAt((n) => n + 1)
      }, 1100)
    } else {
      setMine(LEVEL_OPTIONS[i].label)
      window.setTimeout(() => {
        setLevel(LEVEL_OPTIONS[i].v)
        setMine(null)
        setAt((n) => n + 1)
      }, 1100)
    }
  }

  const line = step && 'line' in step ? step.line : null
  const montage = step?.kind === 'montage'
  const options = step?.kind === 'ask' && !mine ? (step.q === 'why' ? WHY_OPTIONS : LEVEL_OPTIONS) : null

  return (
    <div className="absolute inset-0 bg-black">
      <Canvas shadows dpr={[1, 1.75]} frameloop={montage ? 'never' : 'always'} camera={{ fov: 52, near: 0.05, far: 20000 }} gl={{ antialias: true }}>
        {kind === 'plane' ? <PlaneScene cue={cue} /> : <TaxiScene cue={cue} />}
        {/* A film look: lights bloom, the corners darken, a little grain. */}
        {!/[?&]fx=0/.test(location.search) && <EffectComposer multisampling={LOW_POWER ? 0 : 4}>
          <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.15} intensity={LOW_POWER ? 0.5 : 0.75} radius={0.55} />
          <Vignette offset={0.28} darkness={0.62} />
          <Noise opacity={0.035} premultiply />
        </EffectComposer>}
      </Canvas>
      {/* "So much to do in Tokyo": the montage, over the paused scene. */}
      {montage && <Montage onEnd={next} muted={muted} romaji={reading === 'romaji'} />}
      {/* Letterbox bars, for the film look. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[7%] bg-black" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[7%] bg-black" />
      <UiRoot scale={scale} className="absolute top-0 left-0" style={{ width, height }}>
        <div
          className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (d && d.id === e.pointerId) {
              dragLook(cue.current, e.clientX - d.x, e.clientY - d.y, height, LOOK[kind])
              d.moved += Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y)
              d.x = e.clientX
              d.y = e.clientY
              setLooked(true)
            } else if (e.pointerType === 'mouse') {
              // A little parallax as the mouse moves, without dragging.
              const r = e.currentTarget.getBoundingClientRect()
              cue.current.hover.x = ((e.clientX - r.left) / r.width) * 2 - 1
              cue.current.hover.y = ((e.clientY - r.top) / r.height) * 2 - 1
            }
          }}
          onPointerUp={(e) => {
            const d = drag.current
            drag.current = null
            // A tap (not a drag) skips to the next line.
            if (d && d.moved < 8 && (step?.kind === 'line' || step?.kind === 'montage')) {
              hush()
              cue.current.talking = false
              next()
            }
            e.currentTarget.releasePointerCapture(e.pointerId)
          }}
          onPointerCancel={() => (drag.current = null)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && !drag.current && ((cue.current.hover.x = 0), (cue.current.hover.y = 0))}
        />
        <div className={cn('pointer-events-none absolute top-[9%] left-5 text-sm text-white/70 transition-opacity duration-1000', looked || !hint ? 'opacity-0' : 'opacity-100')}>
          Drag to look around
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-[9%] flex flex-col items-center gap-4 px-6">
          {line && !mine && (
            <Subtitle
              speaker={script.speaker.name}
              speakerIndex={1}
              text={line.ja ?? line.en}
              english={line.ja ? line.en : undefined}
              romaji={line.ja && reading === 'romaji' ? line.romaji : null}
              className="max-w-[46rem]"
            />
          )}
          {mine && <Subtitle speaker="You" speakerIndex={0} text={mine} className="max-w-[46rem]" />}
          {options && (
            <div className="pointer-events-auto w-[min(30rem,100%)]">
              <ChoiceList autoFocus numbered subtle items={options.map((o) => ({ label: o.label }))} onChoose={answer} />
            </div>
          )}
        </div>
        <button
          type="button"
          className="absolute top-[8.5%] right-4 rounded-full bg-black/40 px-4 py-1.5 text-sm text-white/80 backdrop-blur-sm hover:bg-black/60 hover:text-white"
          onClick={() => finish({ why, level })}
        >
          Skip ▸
        </button>
      </UiRoot>
      <div className={cn('pointer-events-none absolute inset-0 bg-black transition-opacity duration-[1200ms]')} style={{ opacity: fade }} />
    </div>
  )
}
