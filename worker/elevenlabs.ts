// ElevenLabs text to speech, for the people on the street: used by
// scripts/voice-lines-elevenlabs.mjs to voice the scripted lines ahead of
// time (the Worker no longer voices anything live). The key is the
// ELEVENLABS_API_KEY repository secret, never sent to players.

const API = 'https://api.elevenlabs.io/v1'
/** Fast and cheap, with Japanese; quick enough to answer mid-conversation. */
export const MODEL = 'eleven_flash_v2_5'
/** The most expressive model with Japanese (follows audio tags such as
 *  [laughs] or [sighs]); its API list price per character is twice Flash's. */
export const EXPRESSIVE = 'eleven_v4'
/** Longest line we'll voice (people say a sentence or two). */
export const MAX_CHARS = 200

/** Audio tags ([laughs], [whispers]...) only the expressive models follow;
 *  the others would read them out, so they're taken out. */
export const stripTags = (text: string) => text.replace(/\s*\[[^\]\n]{1,30}\]\s*/g, ' ').trim()

/** A line in Spanish (the Spanish-speaking staff answering a player who
 *  speaks it): no Japanese in it, and Spanish letters or words. */
export const isSpanish = (text: string) =>
  !/[\u3040-\u30ff\u3400-\u9fff]/.test(text) && /[ñáéíóú¿¡]|\b(que|qué|es|el|la|los|las|y|de|por|para|muy|bien|gracias|hola|tú|usted|aquí|bailar|vamos)\b/i.test(text)

/** One line as an MP3: Japanese, or English (`lang` 'en', the prologue's
 *  English-speaking Japanese people, in the same voices). */
/** `speed` (0.7 to 1.2) overrides the usual pace, e.g. for a line said slowly. */
export async function elevenSpeak(key: string, voiceId: string, text: string, model = MODEL, speed?: number, lang: 'ja' | 'en' | 'es' = 'ja'): Promise<ArrayBuffer> {
  const expressive = model.startsWith('eleven_v3') || model.startsWith('eleven_v4')
  const res = await fetch(`${API}/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({
      text: expressive ? text : stripTags(text),
      model_id: model,
      language_code: lang,
      voice_settings: expressive
        ? // Lower stability lets the delivery move with the words.
          { stability: 0.45, similarity_boost: 0.75, ...(speed && { speed }) }
        : // A little steadier and slower than default, for learners.
          { stability: 0.6, similarity_boost: 0.75, speed: speed ?? 0.92 },
    }),
  })
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 300)}`)
  return res.arrayBuffer()
}

/** The sample rate of streamed voice (16-bit mono PCM): small enough to
 *  send as it's made, and playable chunk by chunk in the browser. */
export const PCM_RATE = 24000

/**
 * One line as raw 16-bit mono PCM, streamed while ElevenLabs makes it: the
 * first audio is back in ~100-200 ms instead of after the whole clip. The
 * same voice settings as elevenSpeak (Flash). `before` is what they said just
 * before it, when a line is voiced in two parts, so the tone carries on.
 */
export async function elevenStream(key: string, voiceId: string, text: string, speed?: number, lang: 'ja' | 'en' | 'es' = 'ja', before?: string): Promise<ReadableStream<Uint8Array>> {
  const res = await fetch(`${API}/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=pcm_${PCM_RATE}`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ text: stripTags(text), model_id: MODEL, language_code: lang, voice_settings: { stability: 0.6, similarity_boost: 0.75, speed: speed ?? 0.92 }, ...(before && { previous_text: before }) }),
  })
  if (!res.ok || !res.body) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 300)}`)
  return res.body
}

/** PCM (16-bit mono) as a WAV file, to keep a streamed line in R2 where the
 *  game looks for clips (replays, "Huh?"): browsers play WAV as they do MP3. */
export function wav(pcm: Uint8Array, rate = PCM_RATE): Uint8Array {
  const out = new Uint8Array(44 + pcm.length)
  const v = new DataView(out.buffer)
  const tag = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)))
  tag(0, 'RIFF')
  v.setUint32(4, 36 + pcm.length, true)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, rate, true)
  v.setUint32(28, rate * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  tag(36, 'data')
  v.setUint32(40, pcm.length, true)
  out.set(pcm, 44)
  return out
}

interface SharedVoice {
  public_owner_id: string
  voice_id: string
  name: string
  gender?: string
  age?: string
  language?: string
  cloned_by_count?: number
  usage_character_count_1y?: number
  free_users_allowed?: boolean
}

/** Japanese voices in ElevenLabs' voice library, most used first. */
export async function sharedVoices(key: string, gender: 'female' | 'male', age: 'young' | 'middle_aged' | 'old'): Promise<SharedVoice[]> {
  const q = new URLSearchParams({ language: 'ja', gender, age, page_size: '50', sort: 'usage_character_count_1y' })
  const res = await fetch(`${API}/shared-voices?${q}`, { headers: { 'xi-api-key': key } })
  if (!res.ok) throw new Error(`ElevenLabs voice library ${res.status}: ${(await res.text()).slice(0, 300)}`)
  const { voices } = (await res.json()) as { voices: SharedVoice[] }
  return voices.filter((v) => !v.language || v.language === 'ja')
}

/** Adds a library voice to the account (needed to use it); returns its id. */
export async function addVoice(key: string, v: SharedVoice, name: string): Promise<string> {
  const res = await fetch(`${API}/voices/add/${v.public_owner_id}/${v.voice_id}`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ new_name: name }),
  })
  if (!res.ok) throw new Error(`ElevenLabs add voice ${res.status}: ${(await res.text()).slice(0, 300)}`)
  return ((await res.json()) as { voice_id: string }).voice_id
}
