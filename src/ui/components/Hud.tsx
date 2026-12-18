import type { ReactNode, Ref } from 'react'
import { cn } from '../lib/cn'
import { Kbd } from './Badge'
import { Button } from './Button'
import { Meter, Toggle } from './Controls'
import { UI_SIZES, useUiScale } from './UiRoot'

/* ------------------------------------------------------------------ */
/* A− / A+                                                             */
/* ------------------------------------------------------------------ */

/** The A−/A+ stepper. Reads and sets the scale of the nearest UiRoot. */
export function ScaleControl({ className }: { className?: string }) {
  const { scale, step } = useUiScale()
  return (
    <div className={cn('inline-flex items-center gap-1', className)}>
      <Button size="sm" onClick={() => step(-1)} disabled={scale <= UI_SIZES[0]} aria-label="Smaller map and boxes" title="Smaller ([)">
        A−
      </Button>
      <span className="w-10 text-center font-mono font-bold text-[0.75em] text-accent">{scale}×</span>
      <Button size="sm" onClick={() => step(1)} disabled={scale >= UI_SIZES[UI_SIZES.length - 1]} aria-label="Bigger map and boxes" title="Bigger (])">
        A+
      </Button>
    </div>
  )
}

/** Sound on / off. */
export function SoundToggle({ muted, onMutedChange }: { muted: boolean; onMutedChange: (m: boolean) => void }) {
  return (
    <Toggle pressed={!muted} onPressedChange={(on) => onMutedChange(!on)} aria-label="Sound" title="Sound (N)">
      {muted ? '🔇 消音' : '🔊 音'}
    </Toggle>
  )
}

/* ------------------------------------------------------------------ */
/* Minimap frame                                                       */
/* ------------------------------------------------------------------ */

/**
 * Frame around the minimap canvas: compass, coordinates and a big/small
 * toggle. Put the real map (a canvas) in `children`.
 */
export function MinimapFrame({
  size = 180,
  big = false,
  heading = 0,
  label,
  coords,
  onToggleBig,
  actions,
  width,
  aspect = 1,
  marker = true,
  northRef,
  children,
  className,
}: {
  size?: number
  /** Overrides the width from `size` / `big` (any CSS width). */
  width?: number | string
  /** Map width / height. */
  aspect?: number
  /** The player arrow in the middle (for maps that follow the player). */
  marker?: boolean
  /** For turning the N marker every frame without re-rendering. */
  northRef?: Ref<HTMLSpanElement>
  big?: boolean
  /** Camera heading in degrees, turns the N marker. */
  heading?: number
  label?: ReactNode
  coords?: string
  onToggleBig?: () => void
  /** Small buttons in the bottom row, before the big/small toggle. */
  actions?: ReactNode
  children?: ReactNode
  className?: string
}) {
  const px = width ?? (big ? size * 2.4 : size)
  return (
    <div className={cn('relative elevation', className)} style={{ width: px }}>
      <div className="corner bg-ink/90 p-[4px] frame">
        <div className="relative overflow-hidden corner-sm bg-[#1d2a22]" style={{ aspectRatio: aspect }}>
          {children}
          <span className="pointer-events-none absolute inset-0 [box-shadow:inset_0_0_24px_rgb(0_0_0/0.6)]" />
          {marker && <span className="pointer-events-none absolute top-1/2 left-1/2 size-2.5 -translate-1/2 bg-coral [box-shadow:0_0_0_2px_var(--color-paper)] [clip-path:polygon(50%_0,100%_100%,50%_75%,0_100%)]" />}
        </div>
        <div className="mt-1 flex items-center gap-2 px-1 text-[0.75em]">
          <span
            ref={northRef}
            className="grid size-6 shrink-0 place-items-center bg-paper font-mono font-bold text-[0.9em] text-shu [clip-path:circle(50%)]"
            style={{ transform: `rotate(${-heading}deg)` }}
            title="North"
          >
            N
          </span>
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {actions}
          {coords && <span className="font-mono font-bold text-[0.75em] text-paper-dim">{coords}</span>}
          {onToggleBig && (
            <button className="corner-sm grid h-6 min-w-6 pointer-coarse:h-8 pointer-coarse:min-w-8 place-items-center bg-ink-3 px-1 text-paper hover:bg-paper hover:text-ink" onClick={onToggleBig} aria-label={big ? 'Small map' : 'Big map'} title="Map (M)">
              {big ? '⤡' : '⤢'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/** A stand-in map drawing for the playground and loading states. */
export function MinimapPlaceholder() {
  return (
    <svg viewBox="0 0 100 100" className="size-full pixelated" aria-hidden>
      <rect width="100" height="100" fill="#22302a" />
      {[12, 30, 48, 70, 88].map((y) => (
        <rect key={y} x="0" y={y} width="100" height={y === 48 ? 6 : 3} fill="#6d6a62" />
      ))}
      {[18, 42, 64, 84].map((x) => (
        <rect key={x} x={x} y="0" width={x === 42 ? 6 : 3} height="100" fill="#6d6a62" />
      ))}
      <rect x="0" y="22" width="100" height="5" fill="#3d3a46" opacity="0.9" />
      <rect x="50" y="54" width="12" height="10" fill="#2f855a" />
      <circle cx="70" cy="20" r="2.5" fill="#e8432e" />
      <circle cx="25" cy="60" r="2.5" fill="#f5c542" />
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Controls help                                                       */
/* ------------------------------------------------------------------ */

/** Keyboard / touch controls as a list. Keys like "Q / E" become Kbd chips. */
export function ControlsHelp({ controls, className }: { controls: [keys: string, action: string][]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5', className)}>
      {controls.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="flex flex-wrap items-center gap-1 justify-self-end text-sm text-paper-dim">
            {k.split(/(\s*[/,]\s*)/).map((part, i) =>
              /^\s*[/,]\s*$/.test(part) ? <span key={i}>/</span> : part.length <= 6 && !/\s/.test(part) ? <Kbd key={i}>{part}</Kbd> : <span key={i}>{part}</span>,
            )}
          </dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export const DEFAULT_CONTROLS: [string, string][] = [
  ['↑↓←→ / WASD', 'Move'],
  ['Shift', 'Run'],
  ['+ / −', 'Zoom'],
  ['Q / E', 'Turn'],
  ['M', 'Big map'],
  ['F', 'Furigana, romaji or neither'],
  ['N', 'Sound on/off'],
  ['T', 'English mode: English under everything said'],
  ['L', 'Slow mode: people speak slowly and simply'],
  ['[ / ]', 'Smaller / bigger boxes'],
  ['H', 'Show/hide this list'],
]

/* ------------------------------------------------------------------ */
/* D-pad                                                               */
/* ------------------------------------------------------------------ */

export type PadDir = 'up' | 'down' | 'left' | 'right'

/** Touch D-pad. Presentational: wire onPress / onRelease to the game's input. */
export function DPad({
  onPress,
  onRelease,
  onTurn,
  size = 150,
  className,
}: {
  onPress?: (d: PadDir) => void
  onRelease?: (d: PadDir) => void
  onTurn?: (dir: -1 | 1) => void
  size?: number
  className?: string
}) {
  // A 3×3 grid with one gap size everywhere, so the four arrows sit the
  // same distance from the center and from each other.
  const gap = Math.max(3, Math.round(size / 40))
  const pad = gap
  const btn = (d: PadDir, label: string, col: number, row: number) => (
    <button
      aria-label={d}
      className="grid place-items-center rounded-md bg-ink-3 text-paper frame active:translate-y-[2px] active:bg-shu active:text-white active:shadow-none"
      style={{ gridColumn: col + 1, gridRow: row + 1 }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        onPress?.(d)
      }}
      onPointerUp={() => onRelease?.(d)}
      onPointerCancel={() => onRelease?.(d)}
    >
      {label}
    </button>
  )
  const cell = (size - 2 * pad - 2 * gap) / 3
  return (
    <div className={cn('relative touch-none select-none elevation', className)} style={{ width: size, height: size }}>
      {/* The cross behind the buttons, with the same padding on every side. */}
      <span className="absolute rounded-lg bg-ink" style={{ left: pad + cell + gap - pad, top: 0, width: cell + 2 * pad, height: size }} />
      <span className="absolute rounded-lg bg-ink" style={{ left: 0, top: pad + cell + gap - pad, width: size, height: cell + 2 * pad }} />
      <div className="absolute grid" style={{ inset: pad, gap, gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: 'repeat(3, 1fr)' }}>
        {btn('up', '▲', 1, 0)}
        {btn('left', '◀', 0, 1)}
        {btn('right', '▶', 2, 1)}
        {btn('down', '▼', 1, 2)}
        <span className="relative rounded-md bg-ink-3" style={{ gridColumn: 2, gridRow: 2 }}>
          <span className="absolute inset-[30%] rounded-full bg-ink" />
        </span>
      </div>
      {onTurn && (
        <>
          <button className="corner-sm absolute -top-1 -left-1 grid size-9 place-items-center bg-ink text-paper hover:bg-shu hover:text-white" aria-label="Turn view left" onClick={() => onTurn(-1)}>
            <TurnIcon dir={-1} />
          </button>
          <button className="corner-sm absolute -top-1 -right-1 grid size-9 place-items-center bg-ink text-paper hover:bg-shu hover:text-white" aria-label="Turn view right" onClick={() => onTurn(1)}>
            <TurnIcon dir={1} />
          </button>
        </>
      )}
    </div>
  )
}

/** A circular arrow, drawn so it sits exactly in the middle of its button. */
function TurnIcon({ dir }: { dir: -1 | 1 }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={dir < 0 ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M19 12a7 7 0 1 1-2.05-4.95" />
      <path d="M19.5 3.5v4.5H15" />
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Bottom bar / hotbar                                                 */
/* ------------------------------------------------------------------ */

export interface HotbarSlot {
  id: string
  icon: ReactNode
  label: string
  shortcut?: string
  badge?: ReactNode
  active?: boolean
  onClick?: () => void
}

/** The row of actions along the bottom: map, phrasebook, settings... */
export function Hotbar({ slots, compact = false, className }: { slots: HotbarSlot[]; /** Smaller slots, for over the game. */ compact?: boolean; className?: string }) {
  return (
    <nav className={cn('inline-block elevation', className)}>
      <div className={cn('corner flex gap-1 bg-ink frame', compact ? 'p-[5px]' : 'p-[6px]')}>
        {slots.map((s) => (
          <button
            key={s.id}
            onClick={s.onClick}
            aria-pressed={s.active}
            title={s.shortcut ? `${s.label} (${s.shortcut})` : s.label}
            className={cn(
              'corner-sm relative flex flex-col items-center gap-0.5 bg-ink-3 px-1 pb-1 text-paper frame hover:bg-ink-4',
              compact ? 'w-14 pt-1.5' : 'w-16 pt-2',
              'aria-pressed:bg-coral aria-pressed:text-sumi aria-pressed:shadow-none',
            )}
          >
            <span className={cn('grid h-[1em] place-items-center leading-none', compact ? 'text-xl' : 'text-2xl')}>{s.icon}</span>
            <span className="max-w-full truncate text-[0.7em]">{s.label}</span>
            {s.shortcut && <span className="absolute top-0.5 left-1 font-mono font-bold text-[11px] opacity-60">{s.shortcut}</span>}
            {s.badge !== undefined && (
              <span className="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-shu px-1.5 text-center font-mono font-bold text-[11px] leading-5 text-white">{s.badge}</span>
            )}
          </button>
        ))}
      </div>
    </nav>
  )
}

/* ------------------------------------------------------------------ */
/* Loading / title                                                     */
/* ------------------------------------------------------------------ */

/** Full-screen loading screen with a segmented bar and a rotating tip. */
export function LoadingScreen({ progress, label = 'Loading map', tip }: { progress: number; label?: string; tip?: ReactNode }) {
  return (
    <div className="scanlines grid size-full place-items-center bg-ink p-6">
      <div className="w-full max-w-md text-center">
        <div className="font-mono font-bold text-xs tracking-widest text-accent">NOW LOADING</div>
        <div className="mt-1 font-sans text-3xl">
          ロード中<span className="animate-blink">…</span>
        </div>
        <Meter value={progress} className="mt-5" segments={16} color="var(--color-coral)" />
        <div className="mt-2 font-mono font-bold text-[10px] text-paper-dim">
          {label} {Math.round(progress)}%
        </div>
        {tip && <div className="mt-6 text-sm text-paper-dim">💡 {tip}</div>}
      </div>
    </div>
  )
}

/**
 * Full-screen "couldn't load" screen, the loading screen's twin: a friendly
 * line for the player, a Try again button, and the technical detail small
 * underneath (for bug reports).
 */
export function ErrorScreen({
  title = 'The city didn’t load',
  body = 'We couldn’t reach Tokyo just now. Check your connection, then try again.',
  detail,
  onRetry,
  retrying = false,
  children,
}: {
  title?: string
  body?: ReactNode
  detail?: ReactNode
  onRetry?: () => void
  retrying?: boolean
  children?: ReactNode
}) {
  return (
    <div role="alert" className="scanlines grid size-full place-items-center overflow-y-auto bg-ink p-6">
      <div className="w-full max-w-md text-center">
        <div className="font-mono font-bold text-xs tracking-widest text-coral">CONNECTION LOST</div>
        <div className="mt-1 font-sans text-3xl" lang="ja">
          つながりません
        </div>
        <div className="mt-3 text-xl font-semibold">{title}</div>
        <p className="mt-2 text-paper-dim">{body}</p>
        {onRetry && (
          <Button variant="primary" size="lg" className="mt-6" onClick={onRetry} disabled={retrying}>
            {retrying ? 'Trying…' : 'もう一度 · Try again'}
          </Button>
        )}
        {children}
        {detail && <div className="mt-8 break-words font-mono text-[10px] text-paper-dim/70">{detail}</div>}
      </div>
    </div>
  )
}

/** A flexible opening credit over the turning city or the playground backdrop. */
export function TitleScreen({ title = 'Naka Naka', subtitle = '東京 · Tokyo', time, blink = 'Press start', children }: {
  title?: string
  subtitle?: string
  time?: string
  blink?: string
  children?: ReactNode
}) {
  return (
    <div className="jg-title size-full overflow-y-auto">
      <div className="flex min-h-full flex-col justify-between gap-12 px-[6%] py-[clamp(2rem,6%,5rem)]">
        <div className="flex items-center gap-3 border-b border-white/25 pb-4 font-mono text-sm font-bold tracking-[.13em] uppercase">
          <span className="size-2 rounded-full bg-coral shadow-[0_0_10px_#fb6247]" />
          {subtitle}
          {time && <time className="ml-auto text-coral">{time}</time>}
        </div>
        <div className="jg-title-actions flex animate-pop items-end justify-between gap-8">
          <div>
            <div className="mb-3 text-xl font-semibold tracking-[.22em] text-coral" lang="ja">なかなか</div>
            <h1 lang="en">{title}</h1>
          </div>
          <div className="flex w-full max-w-sm flex-col gap-3">
            {children || <span className="eyebrow">{blink}</span>}
          </div>
        </div>
      </div>
    </div>
  )
}
