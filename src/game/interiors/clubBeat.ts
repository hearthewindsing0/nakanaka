// The music inside ColoR. at night: a house track made on the spot with
// WebAudio at 128 bpm (no recording, so nothing to license or download).
// Four on the floor, claps on two and four, open hats on the off-beats, a
// rolling bassline and chord stabs over Am-F-C-G, and every 32 bars a
// four-bar breakdown with a riser before the drop. It's loud on the floor,
// muffled behind the café wall and in the restrooms, quiet while you talk
// to someone, and silent when the game's sound is off.
import { useEffect } from 'react'
import { usePrefs } from '../../state/prefs'
import { useChat } from '../../state/chat'
import { lifeLive } from '../life'
import type { InteriorPlace } from '../interior'
import { colorPlan } from './color'

const BPM = 128
const STEP = 60 / BPM / 4
/** Bass roots (Hz) and stab chords for Am, F, C, G, a bar each. */
const ROOTS = [55, 43.65, 65.41, 49]
const CHORDS = [
  [220, 261.63, 329.63],
  [174.61, 220, 261.63],
  [196, 261.63, 329.63],
  [196, 246.94, 293.66],
]

function noiseBuffer(ac: AudioContext) {
  const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return b
}

/** Plays the track while `on`, from where the player is in the room. */
export function useClubBeat(on: boolean, place: InteriorPlace) {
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
    comp.threshold.value = -14
    comp.ratio.value = 4
    master.connect(muffle).connect(comp).connect(ac.destination)

    const env = (g: GainNode, at: number, peak: number, decay: number) => {
      g.gain.setValueAtTime(peak, at)
      g.gain.exponentialRampToValueAtTime(0.0001, at + decay)
    }
    const kick = (at: number) => {
      const o = ac.createOscillator()
      const g = ac.createGain()
      o.frequency.setValueAtTime(150, at)
      o.frequency.exponentialRampToValueAtTime(42, at + 0.12)
      env(g, at, 0.9, 0.38)
      o.connect(g).connect(master)
      o.start(at)
      o.stop(at + 0.4)
    }
    const hiss = (at: number, type: BiquadFilterType, freq: number, vol: number, decay: number) => {
      const s = ac.createBufferSource()
      s.buffer = noise
      const f = ac.createBiquadFilter()
      f.type = type
      f.frequency.value = freq
      const g = ac.createGain()
      env(g, at, vol, decay)
      s.connect(f).connect(g).connect(master)
      s.start(at, Math.random() * 0.5)
      s.stop(at + decay + 0.02)
    }
    const bass = (at: number, hz: number) => {
      const o = ac.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = hz
      const f = ac.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.setValueAtTime(700, at)
      f.frequency.exponentialRampToValueAtTime(160, at + STEP * 1.8)
      const g = ac.createGain()
      env(g, at, 0.32, STEP * 1.9)
      o.connect(f).connect(g).connect(master)
      o.start(at)
      o.stop(at + STEP * 2)
    }
    const stab = (at: number, notes: number[], open: number) => {
      const f = ac.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = 600 + open * 3200
      f.Q.value = 4
      const g = ac.createGain()
      env(g, at, 0.09, STEP * 2.5)
      f.connect(g).connect(master)
      for (const n of notes)
        for (const d of [-6, 6]) {
          const o = ac.createOscillator()
          o.type = 'sawtooth'
          o.frequency.value = n
          o.detune.value = d
          o.connect(f)
          o.start(at)
          o.stop(at + STEP * 2.6)
        }
    }
    const riser = (at: number, len: number) => {
      const s = ac.createBufferSource()
      s.buffer = noise
      s.loop = true
      const f = ac.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.setValueAtTime(300, at)
      f.frequency.exponentialRampToValueAtTime(9000, at + len)
      const g = ac.createGain()
      g.gain.setValueAtTime(0.0001, at)
      g.gain.exponentialRampToValueAtTime(0.25, at + len)
      g.gain.setValueAtTime(0.0001, at + len + 0.01)
      s.connect(f).connect(g).connect(master)
      s.start(at)
      s.stop(at + len + 0.05)
    }

    // Schedule a little ahead of the clock, a sixteenth at a time.
    let step = 0
    let next = ac.currentTime + 0.1
    const tick = () => {
      while (next < ac.currentTime + 0.2) {
        const bar = Math.floor(step / 16)
        const s = step % 16
        const phrase = bar % 32
        const breakdown = phrase >= 28
        const chord = bar % 4
        if (!breakdown) {
          if (s % 4 === 0) kick(next)
          if (s % 4 === 2) hiss(next, 'highpass', 7000, 0.16, 0.09)
          if (s % 8 === 4) hiss(next, 'bandpass', 1500, 0.4, 0.16)
          if (s % 2 === 1) hiss(next, 'highpass', 9000, 0.05, 0.03)
          if (s % 4 === 2 || s % 4 === 3) bass(next, ROOTS[chord] * (s % 4 === 3 ? 2 : 1))
        }
        if (s === 6 || s === 14 || (breakdown && s % 4 === 0)) stab(next, CHORDS[chord], breakdown ? (phrase - 28) / 4 : 0.6 + 0.4 * Math.sin(bar / 3))
        if (phrase === 30 && s === 0) riser(next, STEP * 32)
        next += STEP
        step++
      }
    }
    const timer = window.setInterval(tick, 25)
    tick()

    // Loudness and muffling by where you are, every few frames.
    const plan = colorPlan(place)
    const len = Math.hypot(place.ux, place.uy) || 1
    const ux = place.ux / len
    const uy = place.uy / len
    const level = window.setInterval(() => {
      const dx = lifeLive.player.x - place.x
      const dy = lifeLive.player.y - place.y
      const a = dx * ux + dy * uy
      const b = -dx * uy + dy * ux
      const inWc = a < plan.wc.a1 && b > plan.wc.b0
      const inCafe = a > plan.lobby.a1 && b < plan.split
      const outside = b < 0
      const near = Math.max(0.15, 1 - Math.hypot(a - plan.riser.a, b - plan.riser.b) / 45)
      const vol = (outside ? 0.25 : inWc ? 0.5 : 1) * near * (useChat.getState().chat ? 0.3 : 1) * 0.55
      const cut = outside ? 500 : inWc ? 450 : inCafe ? 1800 : 18000
      master.gain.setTargetAtTime(vol, ac.currentTime, 0.3)
      muffle.frequency.setTargetAtTime(cut, ac.currentTime, 0.2)
    }, 150)
    return () => {
      window.clearInterval(timer)
      window.clearInterval(level)
      master.gain.setTargetAtTime(0, ac.currentTime, 0.1)
      window.setTimeout(() => void ac.close().catch(() => {}), 400)
    }
  }, [on, muted, place])
}
