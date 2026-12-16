// What you hear on the train: the rumble of the wheels and the motors
// (louder the faster it goes), the door chime, the announcement chime, and
// voiced lines (announcements, people in the car), played one at a time.
// All made with Web Audio; the voices are the pre-voiced clips (ElevenLabs,
// then VOICEVOX), or nothing if a line has no clip yet (the words still
// show).
import { queryClient } from '../query/client'
import { clipQuery } from '../query/queries'
import { clipPath, elevenClipPath } from './voices'

let ctx: AudioContext | null = null
let master: GainNode | null = null
let rumble: { gain: GainNode; low: BiquadFilterNode; whine: OscillatorNode; whineGain: GainNode; hiss: GainNode } | null = null
let level = 1

/** Starts the sound once the player has touched or pressed something. */
function ensure() {
  if (ctx || typeof window === 'undefined') return ctx
  try {
    ctx = new AudioContext()
  } catch {
    return null
  }
  master = ctx.createGain()
  master.gain.value = level
  master.connect(ctx.destination)
  // Brown noise, looped: the wheels on the rails and the tunnel's roar.
  const len = ctx.sampleRate * 3
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    d[i] = last * 3.5
  }
  const noise = ctx.createBufferSource()
  noise.buffer = buf
  noise.loop = true
  const low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 180, Q: 0.7 })
  const gain = new GainNode(ctx, { gain: 0 })
  noise.connect(low).connect(gain).connect(master)
  // A little hiss on top (air past the car at speed).
  const hissF = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1800, Q: 0.5 })
  const hiss = new GainNode(ctx, { gain: 0 })
  noise.connect(hissF).connect(hiss).connect(master)
  // The motors' hum (an inverter's tone that climbs as it speeds up).
  const whine = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 120 })
  const wl = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900 })
  const whineGain = new GainNode(ctx, { gain: 0 })
  whine.connect(wl).connect(whineGain).connect(master)
  noise.start()
  whine.start()
  rumble = { gain, low, whine, whineGain, hiss }
  return ctx
}

if (typeof window !== 'undefined') {
  const unlock = () => {
    ensure()
    if (ctx?.state === 'suspended') ctx.resume()
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return
    if (document.hidden) ctx.suspend()
    else ctx.resume()
  })
}

/** Overall loudness (0 muted). */
export function rideVolume(v: number) {
  level = v
  if (ctx && master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.1)
}

/** The train's running sound, from its speed (m/s) and how hard it speeds
 *  up or brakes (m/s²). `on` false: silent (you're off the train). */
export function rideRumble(on: boolean, v: number, a: number) {
  if (!ctx || !rumble) return
  const t = ctx.currentTime
  const k = on ? Math.min(1, v / 22) : 0
  rumble.gain.gain.setTargetAtTime(on ? 0.05 + 0.32 * k : 0, t, 0.3)
  rumble.low.frequency.setTargetAtTime(140 + 260 * k, t, 0.3)
  rumble.hiss.gain.setTargetAtTime(on ? 0.05 * k * k : 0, t, 0.3)
  // The motors sing while they pull or brake, not while coasting.
  const pulling = on && Math.abs(a) > 0.1
  rumble.whine.frequency.setTargetAtTime(90 + v * 38, t, 0.2)
  rumble.whineGain.gain.setTargetAtTime(pulling ? 0.012 + 0.01 * k : 0, t, 0.4)
}

function tone(freq: number, at: number, dur: number, gain = 0.12) {
  if (!ctx || !master) return
  const o = new OscillatorNode(ctx, { type: 'sine', frequency: freq })
  const g = new GainNode(ctx, { gain: 0 })
  o.connect(g).connect(master)
  const t = ctx.currentTime + at
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(gain, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.start(t)
  o.stop(t + dur + 0.05)
}

/** The door chime, as the doors open or close. */
export function doorChime() {
  ensure()
  tone(1318.5, 0, 0.5, 0.09)
  tone(1046.5, 0.22, 0.7, 0.09)
}

/** The soft chime before an announcement. */
export function announceChime() {
  ensure()
  tone(784, 0, 0.6, 0.07)
  tone(1046.5, 0.18, 0.9, 0.07)
}

const decoded = new Map<string, Promise<AudioBuffer | null>>()
async function load(path: string): Promise<AudioBuffer | null> {
  const c = ensure()
  if (!c) return null
  let p = decoded.get(path)
  if (!p) {
    p = queryClient
      .fetchQuery(clipQuery(path))
      .then((b) => c.decodeAudioData(b.slice(0)))
      .catch(() => null)
    decoded.set(path, p)
  }
  return p
}

let current: AudioBufferSourceNode | null = null

/** Says a line in a voice: its ElevenLabs clip, else its VOICEVOX one.
 *  Resolves when it's done (or, with no clip, after time to read it). */
export async function sayLine(voice: string, text: string, opts: { gain?: number; readMs?: number } = {}): Promise<void> {
  const buf = (await load(elevenClipPath(voice, text))) ?? (await load(clipPath(voice, text)))
  if (!buf || !ctx || !master) {
    await new Promise((r) => setTimeout(r, opts.readMs ?? 1200 + [...text].length * 110))
    return
  }
  const c = ctx
  const out = master
  return new Promise((resolve) => {
    const src = c.createBufferSource()
    src.buffer = buf
    // Through the car's speakers: a little boxy.
    const g = new GainNode(c, { gain: opts.gain ?? 1 })
    src.connect(g).connect(out)
    current = src
    src.onended = () => {
      if (current === src) current = null
      resolve()
    }
    src.start()
  })
}

/** Stops whatever line is playing (getting off, changing trains). */
export function hushRide() {
  try {
    current?.stop()
  } catch {
    // already stopped
  }
  current = null
}

/** Plays a clip by its path (a conversation's own voiced line), at a
 *  hushed level. Resolves when done, or after `readMs` with no clip. */
export async function playClip(path: string | undefined, readMs: number, gain = 0.8): Promise<void> {
  const buf = path ? await load(path) : null
  if (!buf || !ctx || !master) {
    await new Promise((r) => setTimeout(r, readMs))
    return
  }
  const c = ctx
  const out = master
  return new Promise((resolve) => {
    const src = c.createBufferSource()
    src.buffer = buf
    const g = new GainNode(c, { gain })
    src.connect(g).connect(out)
    src.onended = () => resolve()
    src.start()
  })
}
