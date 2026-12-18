import { useGLTF } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Bloom, EffectComposer, Noise, Vignette } from '@react-three/postprocessing'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChoiceList, Subtitle, UiRoot, cn } from '../../ui'
import type { LifePerson } from '../../game/life'
import { MODEL_FOR } from '../../game/people3d/Person3D'
import { LOW_POWER } from '../../game/quality'
import { hush, speak, unlockVoice } from '../../game/speech'
import { usePrefs } from '../../state/prefs'
import { FirstFrame } from './FirstFrame'
import { Montage } from './Montage'
import { PlaneScene } from './PlaneScene'
import { TaxiScene } from './TaxiScene'
import { LOOK, dragLook, newCue } from './cue'
import { LEVEL_OPTIONS, SCRIPTS, WHY_OPTIONS, spoken, stepsFor, type Level, type PrologueId, type Why } from './script'
import { useTaxiRadio } from './taxiRadio'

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
    unlockVoice()
    // Have both models ready when the bar scene opens.
    for (const url of Object.values(MODEL_FOR)) useGLTF.preload(url)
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
  const [ready, setReady] = useState(false)
  const [fade, setFade] = useState(1)
  const muted = usePrefs((s) => s.muted)
  const reading = usePrefs((s) => s.reading)
  useHum(kind, muted)
  const steps = useMemo(() => stepsFor(script, why, level), [script, why, level])
  const step = at >= 0 ? steps[at] : null
  const montage = step?.kind === 'montage'
  const duckRadio = useTaxiRadio(kind === 'taxi' && !muted, !montage && !fade)
  const setTalking = useCallback((talking: boolean) => {
    cue.current.talking = talking
    duckRadio(talking)
  }, [duckRadio])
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
    window.clearTimeout(timer.current)
    hush()
    setTalking(false)
    setFade(1)
    window.setTimeout(() => onDoneRef.current(a), 1300)
  }, [setTalking])
  const answers = useRef({ why, level })
  answers.current = { why, level }

  // Fade in, a moment looking out, then the first line.
  useEffect(() => {
    if (!ready) return
    const a = window.setTimeout(() => { if (!done.current) setFade(0) }, 150)
    const b = window.setTimeout(() => { if (!done.current) setAt(0) }, 3600)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
      hush()
    }
  }, [ready])

  const stepsRef = useRef(steps)
  stepsRef.current = steps
  const next = useCallback(() => {
    if (done.current) return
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
    if (!step || done.current) return
    if (step.kind === 'end') {
      setTalking(false)
      c.ending = true
      c.look = 'out'
      const t = window.setTimeout(() => finish(answers.current), 7000)
      return () => window.clearTimeout(t)
    }
    if (step.kind === 'montage') {
      // The montage plays over the scene (below) and moves on when done.
      setTalking(false)
      c.look = 'out'
      return
    }
    const line = step.line
    c.look = line.look ?? 'them'
    c.expression = line.expression ?? 'happy'
    setTalking(true)
    const text = spoken(line)
    const reading = readTime(text)
    const readBy = performance.now() + reading
    const following = stepsRef.current[at + 1]
    // Leave room to take in the view and a longer beat before a question.
    // Measure from the end of playback, even when the clip loaded slowly.
    const pause = line.look === 'out' ? 1450 : following?.kind === 'ask' ? 1150 : 850
    let ended = false
    const onEnd = () => {
      if (ended || done.current) return
      ended = true
      window.clearTimeout(watchdog)
      setTalking(false)
      if (step.kind === 'line') {
        timer.current = window.setTimeout(next, Math.max(pause, readBy - performance.now()))
      }
    }
    // A stalled voice must neither block the story nor start up again later.
    const watchdog = window.setTimeout(() => {
      if (done.current) return
      hush()
      onEnd()
    }, reading + 10000)
    void speak(text, person, onEnd, { huh: true, en: !line.ja })
    return () => {
      ended = true
      window.clearTimeout(watchdog)
      window.clearTimeout(timer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey, setTalking])

  // Click, tap or Space: on to the next line.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'Enter') && (step?.kind === 'line' || step?.kind === 'montage')) {
        e.preventDefault()
        hush()
        setTalking(false)
        next()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [step, next, setTalking])

  const answer = (i: number) => {
    if (step?.kind !== 'ask' || mine || done.current) return
    hush()
    setTalking(false)
    if (step.q === 'why') {
      setMine(WHY_OPTIONS[i].label)
      timer.current = window.setTimeout(() => {
        setWhy(WHY_OPTIONS[i].v)
        setMine(null)
        setAt((n) => n + 1)
      }, 1100)
    } else {
      setMine(LEVEL_OPTIONS[i].label)
      timer.current = window.setTimeout(() => {
        setLevel(LEVEL_OPTIONS[i].v)
        setMine(null)
        setAt((n) => n + 1)
      }, 1100)
    }
  }

  const line = step && 'line' in step ? step.line : null
  const atCrossing = steps.slice(0, at + 1).some((s) => s.kind === 'montage')
  const options = step?.kind === 'ask' && !mine ? (step.q === 'why' ? WHY_OPTIONS : LEVEL_OPTIONS) : null

  // Keep the replies beside Nodoka on wide screens. Portrait layouts
  // reserve the lower part of the frame for the same list.
  const beside = kind === 'plane' && options && width / height >= 1.15

  return (
    <div className="absolute inset-0 bg-black">
      <Canvas shadows="percentage" dpr={[1, 1.75]} frameloop={montage ? 'demand' : 'always'} camera={{ fov: 52, near: 0.05, far: 20000 }} gl={{ antialias: true }}>
        <Suspense fallback={null}>
          {kind === 'plane' ? <PlaneScene cue={cue} /> : <TaxiScene cue={cue} atCrossing={atCrossing} />}
          <FirstFrame onReady={() => setReady(true)} />
        </Suspense>
        {/* A film look: lights bloom, the corners darken, a little grain. */}
        {!/[?&]fx=0/.test(location.search) && <EffectComposer multisampling={LOW_POWER ? 0 : 4}>
          <Bloom mipmapBlur luminanceThreshold={0.91} luminanceSmoothing={0.26} intensity={LOW_POWER ? 0.56 : 0.7} radius={0.49} />
          <Vignette offset={0.28} darkness={0.62} />
          <Noise opacity={0.022} premultiply />
        </EffectComposer>}
      </Canvas>
      {/* "So much to do in Tokyo": the montage, over the paused scene. */}
      {montage && <Montage onEnd={next} muted={muted} />}
      {/* A soft falloff under dialogue keeps bright windows from
          competing with the subtitles during a drag. */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          background: 'linear-gradient(0deg, rgba(9,6,18,0.75) 0%, rgba(9,6,18,0.34) 15%, transparent 35%)',
          opacity: line || mine ? 1 : 0,
        }}
      />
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
              setTalking(false)
              next()
            }
            e.currentTarget.releasePointerCapture(e.pointerId)
          }}
          onPointerCancel={() => (drag.current = null)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && !drag.current && ((cue.current.hover.x = 0), (cue.current.hover.y = 0))}
        />
        <div className={cn('pointer-events-none absolute top-[9%] left-5 bg-ink/80 px-3 py-1.5 text-sm text-paper transition-opacity duration-1000', looked || !hint ? 'opacity-0' : 'opacity-100')}>
          Drag to look around
        </div>
        <div className={cn('pointer-events-none absolute bottom-[9%] flex flex-col items-center gap-4 px-6', beside ? 'left-0 w-[48%] max-w-[33rem]' : 'inset-x-0')}>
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
            <div className="pointer-events-auto w-[min(30rem,100%)] touch-pan-y overflow-y-auto p-1" style={{ maxHeight: height * 0.44 }}>
              <ChoiceList autoFocus numbered subtle items={options.map((o) => ({ label: o.label, hint: 'hint' in o ? o.hint : undefined }))} onChoose={answer} />
            </div>
          )}
        </div>
        <button
          type="button"
          className="absolute top-[8.5%] right-4 corner-sm border border-paper/50 bg-ink/80 px-4 py-2 font-mono text-sm text-paper hover:bg-paper hover:text-ink"
          onClick={() => finish({ why, level })}
        >
          Skip →
        </button>
      </UiRoot>
      <div className={cn('pointer-events-none absolute inset-0 bg-black transition-opacity duration-[1200ms]')} style={{ opacity: fade }} />
    </div>
  )
}
