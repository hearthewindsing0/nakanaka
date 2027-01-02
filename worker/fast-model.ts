// A quicker model than Claude for live replies, through OpenRouter: used
// when this server has both a model (FAST_MODEL) and a key for it
// (OPENROUTER_API_KEY). Only staging does for now. Measured 2027-01-02 over
// 50 turns each: Particle-1 has its first sentence ready ~380 ms sooner than
// Claude Haiku 5.5, for about the same money. Claude stays the backup
// (npc-reply.ts ask()).

import type { modelRequest } from './npc-reply'

const API = 'https://openrouter.ai/api/v1/chat/completions'
/** No first word by then: Claude is asked instead. (Usually ~200 ms.) */
export const FIRST_WORD_MS = 1500
/** The whole reply, at most. (Usually ~2.3 s.) */
const WHOLE_MS = 15_000

export interface FastEnv {
  /** OpenRouter's name for the model, e.g. particle-ai/particle-1. */
  FAST_MODEL?: string
  OPENROUTER_API_KEY?: string
}

type Ask = ReturnType<typeof modelRequest>
const plain = (c: unknown) => (typeof c === 'string' ? c : (c as { text: string }[]).map((x) => x.text).join('\n'))

/** The same request as Claude gets, the way OpenRouter takes it. */
export function fastRequest(model: string, q: Ask) {
  return {
    model,
    stream: true,
    max_tokens: q.max_tokens,
    reasoning: { effort: 'none' },
    messages: [{ role: 'system', content: plain(q.system) }, ...q.messages.map((m) => ({ role: m.role, content: plain(m.content) }))],
    response_format: { type: 'json_schema', json_schema: { name: 'reply', strict: true, schema: q.output_config.format.schema } },
    // Only hosts that keep nothing of what players say.
    provider: { zdr: true, data_collection: 'deny', require_parameters: true },
    usage: { include: true },
  }
}

interface Chunk {
  error?: { message?: string }
  choices?: { delta?: { content?: string }; finish_reason?: string | null }[]
  usage?: { prompt_tokens: number; completion_tokens: number; prompt_tokens_details?: { cached_tokens?: number }; cost?: number }
}

/** The model's answer, streamed: `heard` gets all of it so far, each time
 *  more comes. Throws when it fails, is too slow to start, or is cut off. */
export async function fastReply(env: FastEnv, q: Ask, heard: (all: string) => void): Promise<string> {
  const stop = new AbortController()
  const late = (ms: number, why: string) => setTimeout(() => stop.abort(new Error(why)), ms)
  const first = late(FIRST_WORD_MS, 'no first word in time')
  const whole = late(WHOLE_MS, 'took too long')
  try {
    const res = await fetch(API, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.OPENROUTER_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify(fastRequest(env.FAST_MODEL!, q)),
      signal: stop.signal,
    })
    if (!res.ok || !res.body) throw new Error(`OpenRouter ${res.status}: ${(await res.text()).slice(0, 200)}`)
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
    let buf = ''
    let all = ''
    let ended = ''
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buf += value
      let nl
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim()
        buf = buf.slice(nl + 1)
        // (": OPENROUTER PROCESSING" keeps the line open; "[DONE]" ends it.)
        if (!line.startsWith('data: {')) continue
        const e = JSON.parse(line.slice(6)) as Chunk
        if (e.error) throw new Error(`OpenRouter: ${e.error.message?.slice(0, 200)}`)
        if (e.usage) console.log(`reply tokens (${env.FAST_MODEL}): in ${e.usage.prompt_tokens} cached ${e.usage.prompt_tokens_details?.cached_tokens ?? 0} out ${e.usage.completion_tokens} $${e.usage.cost ?? '?'}`)
        const c = e.choices?.[0]
        if (c?.finish_reason) ended = c.finish_reason
        if (!c?.delta?.content) continue
        clearTimeout(first)
        all += c.delta.content
        heard(all)
      }
    }
    if (ended !== 'stop') throw new Error(`reply cut off (${ended || 'no ending'})`)
    return all
  } finally {
    clearTimeout(first)
    clearTimeout(whole)
  }
}
