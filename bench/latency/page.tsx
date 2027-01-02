// The real chat box (src/game/Approach.tsx) with no 3D scene around it, so
// the clock sees the conversation and not the renderer. Nothing in src/ is
// changed for this: times come from wrapping browser APIs (Web Audio, fetch,
// WebSocket) and from the game's own ?voicelog lines and chat store.
const t0 = performance.now()
interface Ev { t: number; k: string; [x: string]: unknown }
const events: Ev[] = []
const ev = (k: string, more: object = {}, t = performance.now()) => events.push({ t: Math.round((t - t0) * 10) / 10, k, ...more })

// ---- A mic we can speak into: each turn is a recorded line ----
const micCtx = new AudioContext({ sampleRate: 48000 })
const micOut = micCtx.createMediaStreamDestination()
navigator.mediaDevices.getUserMedia = async () => micOut.stream.clone()
// The browser's own recogniser has no real mic here; the game does without it.
Object.assign(window, { SpeechRecognition: undefined, webkitSpeechRecognition: undefined })

// ---- Every sound the game starts ----
const start = AudioBufferSourceNode.prototype.start
const mine = new WeakSet<AudioNode>()
/** Seconds of near-silence at the head of a clip. */
const quietHead = (b: AudioBuffer) => {
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > 0.01) return i / b.sampleRate
  return b.duration
}
AudioBufferSourceNode.prototype.start = function (when?: number, ...rest: number[]) {
  if (!mine.has(this) && this.buffer && this.buffer.length > 1) {
    const wait = Math.max(0, (when ?? 0) - this.context.currentTime) * 1000
    ev('sound', { wait, ms: this.buffer.duration * 1000, quiet: quietHead(this.buffer) * 1000 })
  }
  return start.call(this, when, ...rest)
}

// ---- The reply request, and each event as it arrives ----
const realFetch = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const path = url.replace(location.origin, '')
  const reply = path.startsWith('/api/ai/reply') && init?.method === 'POST'
  // As before: the whole line, then its voice.
  if (reply && !/sentence/.test(location.search)) init = { ...init, body: JSON.stringify({ ...JSON.parse(String(init!.body)), bySentence: undefined }) }
  const began = performance.now()
  if (reply) ev('request', { kb: Math.round(String(init?.body ?? '').length / 1024) })
  const res = await realFetch(input, init)
  if (reply && res.body) {
    ev('response', { status: res.status })
    const [a, b] = res.body.tee()
    void (async () => {
      const r = b.pipeThrough(new TextDecoderStream()).getReader()
      let buf = ''
      let pcm = 0
      for (;;) {
        const { value, done } = await r.read()
        if (done) break
        const now = performance.now()
        buf += value
        let nl
        while ((nl = buf.indexOf('\n')) >= 0) {
          const m = JSON.parse(buf.slice(0, nl))
          buf = buf.slice(nl + 1)
          if (m.type === 'pcm') {
            if (!pcm++) ev('got-pcm', {}, now)
          } else ev(`got-${m.type}`, { ja: m.ja ?? m.text, timing: m.timing, voiced: m.voiced, error: m.error, hasAudio: !!m.audio }, now)
        }
      }
    })()
    return new Response(a, { status: res.status, headers: res.headers })
  }
  if (/^\/(api|voice)\//.test(path)) ev('fetch', { path: path.slice(0, 60), status: res.status, took: Math.round(performance.now() - began) })
  return res
}

// ---- Realtime Scribe's socket ----
const RealWS = window.WebSocket
window.WebSocket = class extends RealWS {
  constructor(url: string | URL, p?: string | string[]) {
    super(url, p)
    if (!String(url).includes('elevenlabs')) return
    ev('ws-new')
    this.addEventListener('open', () => ev('ws-open'))
    this.addEventListener('close', (e) => ev('ws-close', { code: e.code, reason: e.reason.slice(0, 80) }))
    this.addEventListener('message', (e) => {
      const m = JSON.parse(String(e.data))
      ev('ws', { type: m.message_type, text: m.text, error: m.error })
    })
  }
  send(d: string) {
    if (typeof d === 'string' && d.includes('"commit":true')) ev('ws-commit')
    super.send(d)
  }
}

// ---- The game's own voice log lines ----
let seen = ''
new MutationObserver(() => {
  for (const el of document.body.children) {
    const s = el.textContent ?? ''
    if (el.id === 'root' || !/voice log on|speak "|unlock/.test(s)) continue
    const last = s.split('\n').at(-1)!
    if (last !== seen) ev('log', { msg: (seen = last).replace(/^[\d:.]+ /, '') })
  }
}).observe(document.body, { childList: true, subtree: true, characterData: true })

// Loaded after the wrappers are in place.
const [{ StrictMode, createElement: h }, { createRoot }, { DataProvider }, { Approach, startChat, endChat }, { useChat }, { isSpeaking }] = await Promise.all([
  import('react'), import('react-dom/client'), import('../../src/query/DataProvider'), import('../../src/game/Approach'), import('../../src/state/chat'), import('../../src/game/speech'),
])
void StrictMode
useChat.subscribe((s, old) => {
  if (s.chat?.thinking && !old.chat?.thinking) ev('thinking')
  if (s.chat && old.chat?.thinking && !s.chat.thinking) ev('line-shown', { ja: s.chat.line.ja, error: s.chat.error, step: s.chat.step })
  if (s.chat?.error && s.chat.error !== old.chat?.error) ev('chat-error', { error: s.chat.error })
  if (old.chat?.partial && s.chat && !s.chat.partial) ev('reply-full')
})
/** How long after their last word a player lets go. */
const LAG = Number(new URLSearchParams(location.search).get('lag') ?? 100)
new PerformanceObserver((l) => { for (const m of l.getEntries()) if (/^(ahead|ready)/.test(m.name)) ev('mark', { msg: m.name }) }).observe({ type: 'mark' })
const no = () => {}
createRoot(document.getElementById('root')!).render(
  h(DataProvider, null, h(Approach, { near: null, dict: null, furigana: false, english: false, muted: false, place: { where: 'Roppongi', time: '7:40 pm' }, onWord: no, onTalked: no, onAiSettings: no, onSignIn: no, onCharge: no })),
)

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const until = async (ok: () => boolean, max: number) => {
  const from = performance.now()
  while (!ok()) {
    if (performance.now() - from > max) return false
    await sleep(20)
  }
  return true
}
const key = (type: 'keydown' | 'keyup') => window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ', bubbles: true }))
/** They've finished: reply all in and nothing playing. */
const settled = async () => {
  const ok = await until(() => { const c = useChat.getState().chat; return !c || (!c.thinking && !c.partial) }, 25_000)
  await sleep(150)
  let quiet = performance.now()
  await until(() => { if (isSpeaking()) quiet = performance.now(); return performance.now() - quiet > 400 }, 25_000)
  return ok
}
const cut = async (job: () => Promise<unknown>) => {
  const from = events.length
  const t = performance.now() - t0
  const out = await job()
  return { t, out, events: events.slice(from) }
}

Object.assign(window, {
  bench: {
    /** Opens the chat: the scripted greeting. */
    open: (person: object) => cut(async () => {
      ev('open')
      const at = { x: 0, y: 0 }
      startChat({ person, group: [person], walking: false, where: () => at, spots: () => [at] } as never)
      await until(() => events.some((e) => e.k === 'sound'), 10_000)
      await settled()
      return { ja: useChat.getState().chat?.line.ja, turn: useChat.getState().chat?.turn }
    }),
    /** Holds Space, says a line, lets go right as the voice ends. */
    speak: (url: string) => cut(async () => {
      const buf = await micCtx.decodeAudioData(await (await realFetch(url)).arrayBuffer())
      // Ends where the voice does, not where the file does.
      const d = buf.getChannelData(0)
      let end = d.length
      while (end > 0 && Math.abs(d[end - 1]) < 0.01) end--
      await micCtx.resume()
      ev('hold')
      key('keydown')
      await sleep(250)
      const src = micCtx.createBufferSource()
      mine.add(src)
      src.buffer = buf
      src.connect(micOut)
      src.start()
      await sleep((end / buf.sampleRate) * 1000 + LAG)
      ev('let-go', { said: (end / buf.sampleRate) * 1000 })
      key('keyup')
      await until(() => !!useChat.getState().chat?.thinking, 12_000)
      const ok = await settled()
      await sleep(300)
      return { ok, step: useChat.getState().chat?.step, turn: useChat.getState().chat?.turn }
    }),
    /** After the driver has typed a line: waits it out. */
    typed: () => cut(async () => {
      ev('send-typed')
      const input = document.querySelector('input[lang=ja]') as HTMLInputElement
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await until(() => !!useChat.getState().chat?.thinking, 5000)
      const ok = await settled()
      await sleep(300)
      return { ok, step: useChat.getState().chat?.step, turn: useChat.getState().chat?.turn }
    }),
    close: () => endChat(),
  },
})
