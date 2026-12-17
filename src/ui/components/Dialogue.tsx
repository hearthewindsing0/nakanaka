import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '../lib/cn'
import { Furigana, parseFurigana, type JaSegment } from './Furigana'

/** Speaker name colors, one per person in a conversation. */
export const SPEAKER_COLORS = ['var(--color-accent)', 'var(--color-paper)', 'var(--color-sora)', 'var(--color-sakura)']

/** Reveal `segs` a character at a time. Returns the visible prefix. */
function useTypewriter(segs: JaSegment[], cps: number, key: string) {
  const total = segs.reduce((n, s) => n + [...s[0]].length, 0)
  const [shown, setShown] = useState(cps > 0 ? 0 : total)
  useEffect(() => {
    if (cps <= 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(total)
    setShown(0)
    const t0 = performance.now()
    let raf = 0
    const tick = () => {
      const n = Math.min(total, Math.floor(((performance.now() - t0) / 1000) * cps))
      setShown(n)
      if (n < total) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [key, cps, total])
  const done = shown >= total
  let left = shown
  const visible: JaSegment[] = []
  for (const s of segs) {
    if (left <= 0) break
    const chars = [...s[0]]
    if (chars.length <= left) visible.push(s)
    else visible.push([chars.slice(0, left).join('')]) // half-typed word: no ruby yet
    left -= chars.length
  }
  return { visible, done, skip: () => setShown(total) }
}

/**
 * The main dialogue / subtitle box. Speaker nameplate, Japanese line with
 * furigana, optional English under it, typewriter reveal and a blinking ▼
 * when there is more.
 *
 * mode "talk": you are in the conversation (solid box at the bottom).
 * mode "overhear": eavesdropping; translucent, can fade with distance.
 */
export function DialogueBox({
  speaker,
  speakerIndex = 0,
  text,
  english,
  showEnglish = true,
  furigana = true,
  mode = 'talk',
  place,
  clarity = 1,
  typeSpeed = 30,
  more = true,
  onWord,
  onNext,
  className,
  actions,
}: {
  speaker?: ReactNode
  speakerIndex?: number
  text: string | JaSegment[]
  english?: ReactNode
  showEnglish?: boolean
  furigana?: boolean
  mode?: 'talk' | 'overhear'
  /** Where the conversation is, shown in overhear mode. */
  place?: ReactNode
  /** 0..1: how well you can hear them. Below 0.1 the words are lost. */
  clarity?: number
  /** Characters per second; 0 shows the line at once. */
  typeSpeed?: number
  more?: boolean
  onWord?: (key: string, el: HTMLElement) => void
  onNext?: () => void
  className?: string
  /** Extra buttons in the header (EN toggle...). */
  actions?: ReactNode
}) {
  const segs = typeof text === 'string' ? parseFurigana(text) : text
  const key = segs.map((s) => s[0]).join('')
  const { visible, done, skip } = useTypewriter(segs, typeSpeed, key)
  const faint = clarity < 0.1
  const overhear = mode === 'overhear'
  return (
    <div className={cn('relative elevation', className)} style={{ opacity: overhear ? 0.55 + 0.45 * clarity : 1 }}>
      <div
        className={cn('corner relative frame px-4 py-3', overhear ? 'bg-ink/85' : 'bg-ink/95')}
        onClick={() => (done ? onNext?.() : skip())}
        role={onNext ? 'button' : undefined}
      >
        {(speaker || overhear || actions) && (
          <div className="mb-2 flex items-center gap-2 text-[0.8em] text-paper-dim">
            {speaker && !overhear && !faint && (
              <span className="eyebrow" style={{ color: SPEAKER_COLORS[speakerIndex % SPEAKER_COLORS.length] }}>{speaker}</span>
            )}
            {overhear && (
              <>
                <span className="eyebrow shrink-0">立ち聞き</span>
                {place}
              </>
            )}
            <span className="ml-auto flex gap-1" onClick={(e) => e.stopPropagation()}>
              {actions}
            </span>
          </div>
        )}
        {faint ? (
          <p className="text-paper-dim italic">Two people are talking. Walk closer to make out what they say.</p>
        ) : (
          <>
            <p className={cn('text-[1.35em] leading-[1.9]', speaker && !overhear && 'mt-2', overhear && 'text-[1.2em]')}>
              {speaker && overhear && (
                <span className="mr-2 font-sans text-[0.75em]" style={{ color: SPEAKER_COLORS[speakerIndex % SPEAKER_COLORS.length] }}>
                  {speaker}：
                </span>
              )}
              <Furigana text={visible} furigana={furigana} onWord={done ? onWord : undefined} />
              {!done && <span className="animate-blink">▌</span>}
            </p>
            {showEnglish && english && done && <p className="translation mt-1">{english}</p>}
          </>
        )}
        {done && more && onNext && <span className="absolute right-4 bottom-1 animate-blink text-accent">▼</span>}
      </div>
    </div>
  )
}

/** A short culture / language note shown after a conversation ends. */
export function NoteBox({ children, english, className }: { children: ReactNode; english?: ReactNode; className?: string }) {
  return (
    <div className={cn('elevation', className)}>
      <div className="corner frame bg-ink/90 px-4 py-3 text-paper">
        <span className="eyebrow mr-2">TIP</span>
        {children}
        {english && <p className="mt-1 text-[0.85em] opacity-75">{english}</p>}
      </div>
    </div>
  )
}
