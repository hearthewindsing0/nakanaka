// The mic as 16 kHz 16-bit PCM, what realtime Scribe takes (live-hear.ts).
// No browser APIs here, so it can be tested on its own.

export const PCM16_RATE = 16000

/** Int16 PCM at 16 kHz from the mic's float samples at `from` Hz. */
export function toPcm16(input: Float32Array, from: number): Int16Array {
  const ratio = from / PCM16_RATE
  const n = Math.floor(input.length / ratio)
  const out = new Int16Array(n)
  for (let i = 0; i < n; i++) {
    // Average the samples this one stands for (a crude low-pass).
    const a = Math.floor(i * ratio)
    const b = Math.min(input.length, Math.floor((i + 1) * ratio))
    let sum = 0
    for (let j = a; j < b; j++) sum += input[j]
    const v = Math.max(-1, Math.min(1, sum / Math.max(1, b - a)))
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff
  }
  return out
}
