import { Dialog } from 'radix-ui'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../lib/cn'
import { useUiScale } from './UiRoot'
import { Furigana, type JaSegment } from './Furigana'
import { SPEAKER_COLORS } from './Dialogue'

/* ------------------------------------------------------------------ */
/* The immersive layer: things that sit on the 3D world with no box    */
/* around them, appear when they're needed and fade when they're not.  */
/* ------------------------------------------------------------------ */

/** White text with a dark outline, readable over any street. */
const OUTLINE = '[text-shadow:0_0_2px_rgb(0_0_0/0.95),0_0_3px_rgb(0_0_0/0.9),0_2px_3px_rgb(0_0_0/0.8),0_0_14px_rgb(0_0_0/0.45)]'

/** A quiet backing keeps readings legible over moving scenery. */
export function Subtitle({
  speaker,
  speakerIndex = 0,
  text,
  english,
  showEnglish = true,
  furigana = false,
  romaji,
  clarity = 1,
  onWord,
  className,
  children,
}: {
  speaker?: ReactNode
  speakerIndex?: number
  text?: string | JaSegment[]
  english?: ReactNode
  showEnglish?: boolean
  furigana?: boolean
  /** The line in romaji, shown under it (for players who can't read kana). */
  romaji?: string | null
  clarity?: number
  onWord?: (key: string, el: HTMLElement) => void
  className?: string
  /** Extra line under the subtitle (e.g. a culture note). */
  children?: ReactNode
}) {
  // On short screens (a phone on its side) a line of talk keeps to as few
  // rows as it can: tighter padding, a bit smaller, and the extra (Huh?)
  // beside the text instead of under it.
  const short = text != null
  return (
    <div
      className={cn(
        'flex w-full flex-col items-start corner-sm bg-ink/85 px-4 py-2.5 text-left text-paper transition-opacity duration-500',
        short && '[@media(max-height:500px)]:flex-row [@media(max-height:500px)]:items-end [@media(max-height:500px)]:gap-3 [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-1.5',
        className,
      )}
      style={{ opacity: 0.25 + 0.75 * clarity }}
    >
      <div className="min-w-0 flex-1 self-stretch">
        {speaker && (
          <div className="eyebrow text-[0.85em]" style={{ color: SPEAKER_COLORS[speakerIndex % SPEAKER_COLORS.length] }}>
            {speaker}
          </div>
        )}
        {text != null && (
          <p
            className={cn(
              'text-[1.35em] font-medium whitespace-pre-line text-pretty [@media(max-height:500px)]:text-[1.2em]',
              furigana ? 'leading-[1.8] [@media(max-height:500px)]:leading-[1.65]' : 'leading-snug',
            )}
            lang="ja"
          >
            <Furigana text={text} furigana={furigana} onWord={onWord} />
          </p>
        )}
        {romaji && <p className="leading-snug tracking-wide text-paper-dim">{romaji}</p>}
        {showEnglish && english && (
          <p className="translation mt-0.5" lang="en">
            {english}
          </p>
        )}
      </div>
      {children}
    </div>
  )
}

/**
 * Where you are, as a small sign in the top-left corner that slides in when
 * `id` changes and fades after `hold` ms. Styled after Tokyo's signs: blue
 * road-name plates for streets and areas, white station signs with the
 * line's colour along the bottom, a dark plate for rooms.
 */
export type SignKind = 'street' | 'station' | 'inside'
export function PlaceTitle({
  id,
  title,
  subtitle,
  kind = 'street',
  line,
  hold = 4000,
  className,
}: {
  id: string
  title: ReactNode
  subtitle?: ReactNode
  kind?: SignKind
  /** Station line colour for the stripe. */
  line?: string
  hold?: number
  className?: string
}) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!id) return
    setShown(true)
    const t = window.setTimeout(() => setShown(false), hold)
    return () => window.clearTimeout(t)
  }, [id, hold])
  return (
    <div
      aria-live="polite"
      className={cn(
        'pointer-events-none inline-flex max-w-[15rem] flex-col overflow-hidden rounded-[5px] shadow-[0_2px_6px_rgba(0,0,0,0.35)] transition-[opacity,transform] duration-700 motion-reduce:transition-none',
        kind === 'street' && 'bg-[#1d4f9c] p-[3px] text-white',
        kind === 'station' && 'bg-[#f7f7f2] text-[#1b1b1b]',
        kind === 'inside' && 'bg-ink/90 p-[3px] text-paper',
        shown ? 'translate-x-0 opacity-100' : '-translate-x-3 opacity-0',
        className,
      )}
    >
      <div className={cn('rounded-[3px] px-2.5 py-0.5', kind === 'street' && 'border border-white/85', kind === 'inside' && 'border border-paper/25')}>
        <div className="text-[0.95em] leading-snug font-bold tracking-wide">{title}</div>
        {subtitle && <div className={cn('pb-0.5 text-[0.68em] leading-tight', kind === 'station' ? 'text-[#1b1b1b]/70' : 'opacity-85')}>{subtitle}</div>}
      </div>
      {kind === 'station' && <div className="h-[5px]" style={{ background: line ?? '#00a3d9' }} />}
    </div>
  )
}

/**
 * A tip that fades in, stays for `hold` ms and fades away by itself. Each
 * `id` shows once per visit; `onDone` fires when it has faded.
 */
const seenTips = new Set<string>()
export function FadeTip({ id, children, hold = 6000, onDone, className }: { id: string | null; children: ReactNode; hold?: number; onDone?: (id: string) => void; className?: string }) {
  const [on, setOn] = useState<string | null>(null)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (!id || seenTips.has(id)) {
      setOn(null)
      return
    }
    setOn(id)
    const t = window.setTimeout(() => {
      setOn(null)
      seenTips.add(id)
      done.current?.(id)
    }, hold)
    return () => window.clearTimeout(t)
  }, [id, hold])
  return (
    <div
      role="status"
      className={cn(
        'pointer-events-none flex items-start gap-2 corner bg-ink/85 px-4 py-1.5 text-[0.9em] text-paper frame transition-opacity duration-700 motion-reduce:transition-none',
        on && on === id ? 'opacity-100' : 'hidden',
        className,
      )}
    >
      <span aria-hidden className="eyebrow pt-0.5">Tip</span>
      <span>{children}</span>
    </div>
  )
}

/**
 * A small tab hanging from the top edge of the screen. Tap it, or pull it
 * down, to bring down the menu (a `Shade`).
 */
export function PullTab({ onOpen, label = 'Menu', hint, className }: { onOpen: () => void; label?: string; hint?: ReactNode; className?: string }) {
  const start = useRef<number | null>(null)
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onOpen}
      onPointerDown={(e) => {
        start.current = e.clientY
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (start.current !== null && e.clientY - start.current > 24) {
          start.current = null
          onOpen()
        }
      }}
      onPointerUp={() => (start.current = null)}
      className={cn(
        'group pointer-events-auto relative flex touch-none justify-center rounded-b-sm bg-ink/85 px-3 pt-1 pb-1.5 text-paper-dim transition-colors hover:text-accent focus-visible:text-accent',
        className,
      )}
    >
      <span className="h-[3px] w-8 rounded-full bg-current" aria-hidden />
      {hint && <span className="pointer-events-none absolute top-full mt-1 corner-sm bg-ink/85 px-2 py-0.5 text-[0.65em] whitespace-nowrap opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{hint}</span>}
    </button>
  )
}

/**
 * A sheet that drops down from the top edge over the game, like a phone's
 * notification shade. Esc, a tap outside, or the handle at the bottom puts
 * it away (swipe the handle up on touch).
 */
export function Shade({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; children: ReactNode }) {
  const { scale, theme } = useUiScale()
  const start = useRef<number | null>(null)
  // Whether there's more to scroll to below the fold.
  const body = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState(false)
  const check = () => {
    const el = body.current
    setMore(!!el && el.scrollHeight - el.scrollTop - el.clientHeight > 4)
  }
  useEffect(() => {
    if (!open) return
    let ro: ResizeObserver | null = null
    const t = requestAnimationFrame(() => {
      const el = body.current
      if (!el) return
      check()
      ro = new ResizeObserver(check)
      ro.observe(el)
      if (el.firstElementChild) ro.observe(el.firstElementChild)
    })
    return () => {
      cancelAnimationFrame(t)
      ro?.disconnect()
    }
  }, [open])
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay data-theme={theme} className="jg-ui fixed inset-0 z-40 bg-black/25" />
        <Dialog.Content
          data-theme={theme}
          aria-describedby={undefined}
          className="jg-ui fixed top-0 left-1/2 z-50 max-h-[calc(100dvh/var(--z))] w-[min(30rem,calc(100vw/var(--z)))] -translate-x-1/2"
          style={{ zoom: scale, ['--z' as string]: scale }}
        >
          <div className="flex max-h-[inherit] animate-drop flex-col overflow-hidden border-x border-b border-paper/25 bg-ink/95 text-paper elevation">
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
            <div className="relative flex min-h-0 flex-col">
              <div ref={body} onScroll={check} className="min-h-0 overflow-auto px-4 pt-4 pb-2">
                {children}
              </div>
              {/* More below: a fade and a nudge, so a cut-off row reads as "scroll". */}
              {more && (
                <div data-more aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 flex h-12 items-end justify-center bg-[linear-gradient(to_top,var(--color-ink),transparent)] pb-1">
                  <span className="corner-sm bg-ink-3 px-2 py-0.5 text-[0.75em] text-paper">▾ more</span>
                </div>
              )}
            </div>
            <Dialog.Close
              aria-label="Close"
              className="flex touch-none justify-center pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-paper-dim hover:text-accent"
              onPointerDown={(e) => (start.current = e.clientY)}
              onPointerMove={(e) => {
                if (start.current !== null && start.current - e.clientY > 24) {
                  start.current = null
                  onOpenChange(false)
                }
              }}
            >
              <span className="h-1 w-10 rounded-full bg-current" />
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export interface CompassMark {
  id: string
  /** Bearing from you, radians clockwise from north. */
  bearing: number
  icon: ReactNode
  label?: ReactNode
  /** Distance in meters, shown small. */
  dist?: number
  /** Where you're headed (someone pointed the way): its label and distance
   *  show under it, and it waits at the edge, arrowed, when it's behind you. */
  goal?: boolean
}

const CARDINALS: [number, string][] = [
  [0, '北 N'],
  [Math.PI / 2, '東 E'],
  [Math.PI, '南 S'],
  [(3 * Math.PI) / 2, '西 W'],
]

/**
 * The map, blended in: a thin compass strip along the top of the screen,
 * north and the places you're heading for slide across it as you turn.
 * Shown while you move (`visible`), gone when you stop.
 */
export function CompassStrip({ heading, marks = [], visible = true, width = 420, className }: { heading: number; marks?: CompassMark[]; visible?: boolean; width?: number; className?: string }) {
  const fov = Math.PI * 0.9
  const x = (bearing: number) => {
    const d = Math.atan2(Math.sin(bearing - heading), Math.cos(bearing - heading))
    return Math.abs(d) > fov / 2 ? null : (d / fov + 0.5) * width
  }
  const ticks: number[] = []
  for (let i = 0; i < 24; i++) ticks.push((i * Math.PI) / 12)
  return (
    <div
      aria-hidden
      className={cn('pointer-events-none relative h-[2.6em] text-white transition-opacity duration-700 motion-reduce:transition-none', OUTLINE, visible ? 'opacity-100' : 'opacity-0', className)}
      style={{ width, maskImage: 'linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent)' }}
    >
      <div className="absolute inset-x-0 top-[1.15em] h-px bg-white/55" />
      {ticks.map((b) => {
        const px = x(b)
        return px == null ? null : <div key={b} className="absolute top-[0.85em] h-[0.6em] w-px bg-white/60" style={{ left: px }} />
      })}
      {CARDINALS.map(([b, t]) => {
        const px = x(b)
        return px == null ? null : (
          <div key={t} className={cn('absolute top-[1.35em] -translate-x-1/2 font-sans text-[0.8em] leading-none', b === 0 && 'text-coral')} style={{ left: px }}>
            {t}
          </div>
        )
      })}
      {marks.map((m) => {
        const px = x(m.bearing)
        if (px == null && !m.goal) return null
        // Behind you: at the edge it's nearest, with an arrow to turn.
        const d = Math.atan2(Math.sin(m.bearing - heading), Math.cos(m.bearing - heading))
        const edge = px == null ? (d < 0 ? 'left' : 'right') : null
        const left = px ?? (edge === 'left' ? width * 0.24 : width * 0.76)
        return (
          <div key={m.id} className="absolute top-0 flex -translate-x-1/2 flex-col items-center leading-none" style={{ left }}>
            <span className={cn('text-[1em]', m.goal && 'text-[1.25em] drop-shadow-[0_0_6px_rgba(255,117,92,0.9)]')}>
              {edge === 'left' && '◀ '}
              {m.icon}
              {edge === 'right' && ' ▶'}
            </span>
            {m.goal && (
              <span className="mt-[0.15em] whitespace-nowrap text-[0.75em] font-semibold text-coral">
                {m.label}
                {m.dist != null && <span className="ml-1 font-normal text-white/80">{m.dist < 1000 ? `${Math.round(m.dist / 10) * 10} m` : `${(m.dist / 1000).toFixed(1)} km`}</span>}
              </span>
            )}
          </div>
        )
      })}
      <div className="absolute top-[0.7em] left-1/2 h-[0.9em] w-[2px] -translate-x-1/2 rounded bg-coral" />
    </div>
  )
}
