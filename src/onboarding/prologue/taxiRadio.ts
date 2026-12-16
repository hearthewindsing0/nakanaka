import { useCallback, useEffect, useRef } from 'react'
import { tappedAudio } from '../../game/speech'
import track from './taxi-radio.mp3'

// Original 16-bar electric piano, bass and brushes loop at 75 bpm.
// Keep the radio running silently through the montage so it comes back
// mid-tune. Only the taxi loads it, using the context unlocked on Start.
export function useTaxiRadio(enabled: boolean, audible: boolean) {
  const speaking = useRef(false)
  const volume = useRef<GainNode | null>(null)
  const duck = useRef<GainNode | null>(null)

  useEffect(() => {
    if (!enabled) return
    const ctx = tappedAudio()
    if (!ctx) return
    const request = new AbortController()
    const source = ctx.createBufferSource()
    const level = ctx.createGain()
    const speech = ctx.createGain()
    volume.current = level
    duck.current = speech
    level.gain.value = 0
    speech.gain.value = speaking.current ? 0.48 : 1
    source.loop = true
    source.connect(level).connect(speech).connect(ctx.destination)
    void ctx.resume().catch(() => {})
    void fetch(track, { signal: request.signal })
      .then(async (res) => {
        if (!res.ok) return
        const buffer = await ctx.decodeAudioData(await res.arrayBuffer())
        if (request.signal.aborted) return
        source.buffer = buffer
        source.start()
      })
      .catch(() => {}) // Optional ambience must never block the intro.

    return () => {
      request.abort()
      volume.current = duck.current = null
      if (source.buffer) source.stop()
      source.disconnect()
      level.disconnect()
      speech.disconnect()
    }
  }, [enabled])

  useEffect(() => {
    const level = volume.current
    if (!level) return
    level.gain.setTargetAtTime(audible ? 0.165 : 0, level.context.currentTime, audible ? 0.38 : 0.065)
  }, [enabled, audible])

  // Use the same cues as the speaker's lips. Waiting for an answer can
  // take a while and the radio should come back up during that pause.
  return useCallback((talking: boolean) => {
    speaking.current = talking
    const speech = duck.current
    if (speech) speech.gain.setTargetAtTime(talking ? 0.48 : 1, speech.context.currentTime, talking ? 0.06 : 0.36)
  }, [])
}
