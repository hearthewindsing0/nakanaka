// The music at El Café Latino: a salsa band made on the spot with WebAudio
// (nothing recorded, so nothing to license or download), like ColoR.'s
// house track (interiors/clubBeat.ts). 2-3 son clave on the claves, the
// bell on every beat, the congas' tumbao (slap on 2, open tones on 4 and
// the "and" after), the bass's anticipated tumbao (on 2-and and 4), a
// piano montuno over C F G F, a guiro, and every 16 bars a four-bar mambo
// with horn stabs. About 190 beats a minute. Loud on the dance floor,
// muffled upstairs at the bar, faint from the street, quiet while you
// talk to someone, silent when the game's sound is off.
import { useEffect } from 'react'
import { usePrefs } from '../../state/prefs'
import { useChat } from '../../state/chat'
import type { InteriorPlace } from '../interior'
import type { Focus } from '../World'
import { DEPTH, latinoPlan } from './latino'

const BPM = 190
/** An eighth note. */
const STEP = 60 / BPM / 2
/** Chord roots (Hz, the bass's octave) and the montuno's voicings: C F G F. */
const ROOTS = [65.41, 87.31, 98.0, 87.31]
const VOICING = [
  [261.63, 329.63, 392.0, 523.25],
  [261.63, 349.23, 440.0, 523.25],
  [246.94, 293.66, 392.0, 493.88],
  [261.63, 349.23, 440.0, 523.25],
]
/** Two bars of eighths: where the clave (2-3), the conga's open tones and
 *  the montuno's hits fall. */
const CLAVE = new Set([2, 4, 8, 11, 14])
const OPEN = new Set([6, 7, 14, 15])
const MONTUNO = [0, 2, 3, 5, 6]

function noiseBuffer(ac: AudioContext) {
  const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return b
}

/** Plays the band while `on`, heard from where the player is. */
export function useSalsaBeat(on: boolean, place: InteriorPlace, focus?: React.RefObject<Focus>) {
  const muted = usePrefs((s) => s.muted)
  useEffect(() => {
    if (!on || muted || typeof AudioContext === 'undefined') return
    const ac = new AudioContext()
    // Before a tap or key the page may not play yet; closing it while that
    // waits rejects the resume, which is fine.
    void ac.resume().catch(() => {})
    const noise = noiseBuffer(ac)
    const master = ac.createGain()
    master.gain.value = 0
    const muffle = ac.createBiquadFilter()
    muffle.type = 'lowpass'
    muffle.frequency.value = 18000
    const comp = ac.createDynamicsCompressor()
    comp.threshold.value = -16
    comp.ratio.value = 3
    master.connect(muffle).connect(comp).connect(ac.destination)

    const env = (g: GainNode, at: number, peak: number, decay: number) => {
      g.gain.setValueAtTime(peak, at)
      g.gain.exponentialRampToValueAtTime(0.0001, at + decay)
    }
    const tone = (at: number, hz: number, type: OscillatorType, vol: number, decay: number, bend = 1) => {
      const o = ac.createOscillator()
      o.type = type
      o.frequency.setValueAtTime(hz * bend, at)
      if (bend !== 1) o.frequency.exponentialRampToValueAtTime(hz, at + 0.03)
      const g = ac.createGain()
      env(g, at, vol, decay)
      o.connect(g).connect(master)
      o.start(at)
      o.stop(at + decay + 0.02)
    }
    const hiss = (at: number, freq: number, q: number, vol: number, decay: number) => {
      const s = ac.createBufferSource()
      s.buffer = noise
      const f = ac.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = freq
      f.Q.value = q
      const g = ac.createGain()
      env(g, at, vol, decay)
      s.connect(f).connect(g).connect(master)
      s.start(at, Math.random() * 0.5)
      s.stop(at + decay + 0.02)
    }
    const clave = (at: number) => {
      tone(at, 2350, 'triangle', 0.22, 0.07)
      tone(at, 1650, 'sine', 0.12, 0.05)
    }
    const bell = (at: number, accent: boolean) => {
      const f = ac.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = 900
      f.Q.value = 2
      const g = ac.createGain()
      env(g, at, accent ? 0.1 : 0.06, 0.16)
      f.connect(g).connect(master)
      for (const hz of [562, 845]) {
        const o = ac.createOscillator()
        o.type = 'square'
        o.frequency.value = hz
        o.connect(f)
        o.start(at)
        o.stop(at + 0.18)
      }
    }
    const conga = (at: number, open: boolean, high: boolean) => {
      if (open) tone(at, high ? 233 : 196, 'sine', 0.35, 0.28, 1.25)
      else {
        tone(at, 330, 'sine', 0.18, 0.06, 1.4)
        hiss(at, 1800, 1.2, 0.35, 0.07)
      }
    }
    const bass = (at: number, hz: number, len: number) => {
      const o = ac.createOscillator()
      o.type = 'triangle'
      o.frequency.value = hz
      const f = ac.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = 420
      const g = ac.createGain()
      g.gain.setValueAtTime(0.0001, at)
      g.gain.exponentialRampToValueAtTime(0.55, at + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, at + len)
      o.connect(f).connect(g).connect(master)
      o.start(at)
      o.stop(at + len + 0.02)
    }
    const piano = (at: number, notes: number[], vol: number) => {
      for (const n of notes) {
        tone(at, n, 'triangle', vol, 0.32)
        tone(at, n * 2, 'sine', vol * 0.35, 0.18)
      }
    }
    const guiro = (at: number) => {
      const s = ac.createBufferSource()
      s.buffer = noise
      const f = ac.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = 3800
      f.Q.value = 3
      const g = ac.createGain()
      // A scrape: a burst of ridges.
      g.gain.setValueAtTime(0.0001, at)
      for (let k = 0; k < 7; k++) {
        g.gain.setValueAtTime(0.09, at + k * 0.014)
        g.gain.setValueAtTime(0.01, at + k * 0.014 + 0.008)
      }
      g.gain.setValueAtTime(0.0001, at + 0.11)
      s.connect(f).connect(g).connect(master)
      s.start(at, Math.random() * 0.5)
      s.stop(at + 0.12)
    }
    const horns = (at: number, notes: number[]) => {
      const f = ac.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.setValueAtTime(3200, at)
      f.frequency.exponentialRampToValueAtTime(900, at + 0.25)
      const g = ac.createGain()
      env(g, at, 0.07, 0.28)
      f.connect(g).connect(master)
      for (const n of notes)
        for (const d of [-8, 8]) {
          const o = ac.createOscillator()
          o.type = 'sawtooth'
          o.frequency.value = n
          o.detune.value = d
          o.connect(f)
          o.start(at)
          o.stop(at + 0.3)
        }
    }

    // Schedule a little ahead of the clock, an eighth at a time.
    let step = 0
    let next = ac.currentTime + 0.1
    const tick = () => {
      while (next < ac.currentTime + 0.25) {
        const bar = Math.floor(step / 8)
        const e = step % 16
        const s = step % 8
        const chord = bar % 4
        const mambo = bar % 16 >= 12
        if (CLAVE.has(e)) clave(next)
        if (s % 2 === 0) bell(next, s === 0)
        if (s === 2) conga(next, false, false)
        if (OPEN.has(s) || OPEN.has(s + 8)) conga(next, true, s === 7)
        if (s === 3) bass(next, ROOTS[chord], STEP * 3)
        if (s === 6) bass(next, ROOTS[(chord + 1) % 4], STEP * 4)
        const hit = MONTUNO.indexOf(s)
        if (hit >= 0) {
          const v = VOICING[chord]
          piano(next, hit % 2 ? [v[1], v[3]] : [v[0], v[2]], 0.05)
        }
        if (s % 2 === 0) guiro(next)
        if (mambo && (s === 3 || s === 6)) horns(next, VOICING[chord].map((n) => n * (s === 3 ? 1 : 1.5)))
        next += STEP
        step++
      }
    }
    const timer = window.setInterval(tick, 25)
    tick()

    // Loudness and muffling by where you are.
    const plan = latinoPlan(place)
    const len = Math.hypot(place.ux, place.uy) || 1
    const ux = place.ux / len
    const uy = place.uy / len
    const level = window.setInterval(() => {
      const f = focus?.current
      if (!f) return
      const dx = f.x - place.x
      const dy = f.y - place.y
      const a = dx * ux + dy * uy
      const b = -dx * uy + dy * ux
      const z = (f.z ?? place.z) - place.z
      const far = Math.hypot(a, b)
      const down = f.under && z < -DEPTH / 2
      const up = f.under && !down && a > plan.club.a0 - 1 && a < plan.club.a1 + 1 && b > -0.5 && b < plan.club.b1
      const near = down ? Math.max(0.35, 1 - Math.hypot(a - plan.dj.a, b - plan.dj.b) / 25) : up ? 0.45 : Math.max(0, 0.2 - far / 150)
      const vol = near * (useChat.getState().chat ? 0.3 : 1) * 0.5
      const cut = down ? 16000 : up ? 900 : 380
      master.gain.setTargetAtTime(vol, ac.currentTime, 0.3)
      muffle.frequency.setTargetAtTime(cut, ac.currentTime, 0.2)
    }, 150)
    return () => {
      window.clearInterval(timer)
      window.clearInterval(level)
      master.gain.setTargetAtTime(0, ac.currentTime, 0.1)
      window.setTimeout(() => void ac.close().catch(() => {}), 400)
    }
  }, [on, muted, place, focus])
}
