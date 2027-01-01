import type { ReactNode } from 'react'
import { Kbd, Shade, cn } from '../ui'

export interface MenuItem {
  id: string
  icon?: ReactNode
  label: ReactNode
  /** Small line under the label (a balance, a count). */
  note?: ReactNode
  shortcut?: string
  /** A switch that's on (furigana, sound...). */
  on?: boolean
  onClick: () => void
}

const symbols: Record<string, string> = {
  taxi: 'M3 17V10L6 5H18L21 10V17ZM3 10H21M6 14H8M16 14H18M6 17V20M18 17V20M10 3H14',
  map: 'M2 5L9 2L15 5L22 2V19L15 22L9 19L2 22ZM9 2V19M15 5V22',
  people: 'M3 4H21V17H10L4 21V17H3ZM7 9H17M7 13H13',
  card: 'M2 5H22V19H2ZM2 10H22M6 15H10',
  account: 'M4 21V18Q4 14 12 14T20 18V21M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7Z',
  ai: 'M13 11A5.5 5.5 0 1 1 16 14L9 21H3V16ZM17 7H18',
  keys: 'M2 5H22V19H2ZM6 10H7M10 10H11M14 10H15M18 10H19M8 15H16',
  camera: 'M2 6H15V18H2ZM15 10L22 6V18L15 14Z',
  sound: 'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',
  savechats: 'M3 4H21V17H10L4 21V17H3ZM8 10.5L11 13.5L16 8',
  slow: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12ZM12 6V12L16 14',
  title: 'M3 11L12 3L21 11M5 9V21H19V9M10 21V15H14V21',
}

export function PhoneMenu({
  open,
  onOpenChange,
  lock,
  apps,
  switches,
  footer,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The lock screen: time, weather, where you are. */
  lock: ReactNode
  /** Things that open a window (map, talk, IC card...). */
  apps: MenuItem[]
  /** On/off settings (furigana, English, sound...). */
  switches: MenuItem[]
  footer?: ReactNode
}) {
  const tile = (it: MenuItem) => (
    <button
      key={it.id}
      type="button"
      onClick={it.onClick}
      aria-pressed={it.on}
      className={cn(
        'corner-sm relative flex min-h-[4.5em] flex-col items-center justify-center gap-1.5 border px-1 py-2.5 text-center transition-colors',
        // Short phones (iPhone SE): lower tiles so the whole menu fits.
        '[@media(max-height:700px)]:min-h-[3.9em] [@media(max-height:700px)]:gap-1 [@media(max-height:700px)]:py-1.5',
        it.on ? 'border-accent bg-coral/10 text-accent' : 'border-paper/25 bg-ink-2/60 text-paper hover:border-paper/80 hover:bg-ink-3',
      )}
    >
      {it.on && <span aria-hidden className="absolute top-1 right-2 text-xs">✓</span>}
      {symbols[it.id] ? (
        <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
          <path d={symbols[it.id]} />
        </svg>
      ) : (
        <span className="font-mono text-xl leading-[22px]" aria-hidden>{it.icon}</span>
      )}
      <span className="text-[0.95em] leading-tight">{it.label}</span>
      {it.note && <span className="font-mono text-xs leading-tight uppercase">{it.note}</span>}
      {it.shortcut && <Kbd className="absolute top-1.5 left-1.5 text-[0.7em] opacity-75 pointer-coarse:hidden">{it.shortcut}</Kbd>}
    </button>
  )
  return (
    <Shade open={open} onOpenChange={onOpenChange} title="Menu">
      <div className="relative flex flex-col gap-4 [@media(max-height:700px)]:gap-3">
        <button
          type="button"
          aria-label="Close menu"
          className="corner-sm absolute top-0 right-0 size-10 border border-paper/30 hover:text-accent"
          onClick={() => onOpenChange(false)}
        >
          ✕
        </button>
        <div className="border-b border-paper/20 px-1 pt-1 pb-3 [@media(max-height:700px)]:pb-2">{lock}</div>
        <div className="grid grid-cols-3 gap-2">{apps.map(tile)}</div>
        <div>
          <div className="eyebrow mb-2 px-1">設定 · Settings</div>
          <div className="grid grid-cols-3 gap-2">{switches.map(tile)}</div>
        </div>
        {footer}
      </div>
    </Shade>
  )
}
