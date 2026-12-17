import { DropdownMenu } from 'radix-ui'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { cn } from '../lib/cn'
import { Kbd } from './Badge'
import { useUiScale } from './UiRoot'

export interface MenuItem {
  label: ReactNode
  hint?: ReactNode
  shortcut?: string
  disabled?: boolean
  danger?: boolean
  onSelect?: () => void
}

const itemClass = cn(
  'group relative flex cursor-pointer items-center gap-3 corner-sm min-h-10 px-3 py-1.5 outline-none select-none',
  'data-[highlighted]:bg-paper data-[highlighted]:text-ink data-[disabled]:cursor-default data-[disabled]:opacity-40',
)

/** Drop-down menu from a button (settings, options...). */
export function Menu({ trigger, items, label }: { trigger: ReactNode; items: MenuItem[]; label?: ReactNode }) {
  const { scale, theme } = useUiScale()
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content sideOffset={6} align="start" className="jg-ui z-50 min-w-48 animate-pop elevation" data-theme={theme} style={{ zoom: scale }}>
          <div className="corner bg-ink py-1.5 frame">
            <div className="px-1.5">
              {label && <DropdownMenu.Label className="px-3 pb-1 font-mono font-bold text-[0.75em] text-accent">{label}</DropdownMenu.Label>}
              {items.map((it, i) => (
                <DropdownMenu.Item key={i} disabled={it.disabled} onSelect={it.onSelect} className={cn(itemClass, it.danger && 'text-accent')}>
                  <span className="flex-1">
                    {it.label}
                    {it.hint && <span className="block text-[0.75em] opacity-70">{it.hint}</span>}
                  </span>
                  {it.shortcut && <Kbd>{it.shortcut}</Kbd>}
                </DropdownMenu.Item>
              ))}
            </div>
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

/**
 * Bilingual command list (pause menu, title screen, replies in a
 * conversation). Arrow keys or W/S move, Enter/Space picks, number keys
 * jump straight to an item.
 */
export function ChoiceList({
  items,
  onChoose,
  numbered = false,
  autoFocus = false,
  subtle = false,
  className,
}: {
  items: MenuItem[]
  onChoose?: (index: number) => void
  numbered?: boolean
  autoFocus?: boolean
  /** Over the game world: highlight the current line with an outline. */
  subtle?: boolean
  className?: string
}) {
  const id = useId()
  const [active, setActive] = useState(() => Math.max(0, items.findIndex((i) => !i.disabled)))
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (autoFocus) ref.current?.focus({ preventScroll: true })
  }, [autoFocus])
  const pick = (i: number) => {
    const it = items[i]
    if (!it || it.disabled) return
    setActive(i)
    it.onSelect?.()
    onChoose?.(i)
  }
  const move = (dir: 1 | -1) => {
    for (let n = 1; n <= items.length; n++) {
      const i = (active + dir * n + items.length) % items.length
      if (!items[i].disabled) {
        ref.current?.children[i]?.scrollIntoView({ block: 'nearest' })
        return setActive(i)
      }
    }
  }
  return (
    <div
      ref={ref}
      role="listbox"
      data-ui
      tabIndex={0}
      aria-activedescendant={`${id}-${active}`}
      className={cn('group/list grid gap-1.5 focus-visible:outline-none', className)}
      onKeyDown={(e) => {
        const k = e.key
        if (k === 'ArrowDown' || k === 's' || k === 'S') move(1)
        else if (k === 'ArrowUp' || k === 'w' || k === 'W') move(-1)
        else if (k === 'Enter' || k === ' ') pick(active)
        else if (/^[1-9]$/.test(k)) pick(Number(k) - 1)
        else return
        e.preventDefault()
      }}
    >
      {items.map((it, i) => (
        <div
          key={i}
          id={`${id}-${i}`}
          role="option"
          aria-selected={i === active}
          aria-disabled={it.disabled}
          data-disabled={it.disabled ? '' : undefined}
          onPointerMove={(e) => e.pointerType !== 'touch' && !it.disabled && i !== active && setActive(i)}
          onClick={() => pick(i)}
          className={cn(
            'group flex min-h-11 cursor-pointer items-center gap-3 border border-paper/40 bg-ink/85 px-3 py-1.5 leading-snug text-paper transition-colors select-none',
            'data-disabled:cursor-default data-disabled:opacity-50 [&_rt]:text-current group-focus-visible/list:aria-selected:inset-ring-1 group-focus-visible/list:aria-selected:inset-ring-accent',
            subtle
              ? 'aria-selected:border-accent aria-selected:bg-ink-3'
              : 'aria-selected:bg-paper aria-selected:text-ink',
            it.danger && 'text-accent',
          )}
        >
          {numbered && <span className="font-mono text-[0.8em] opacity-80">{i + 1}</span>}
          <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
            <span className="font-medium">{it.label}</span>
            {it.hint && <span className="text-[0.85em] opacity-85">{it.hint}</span>}
          </span>
          {it.shortcut && <Kbd>{it.shortcut}</Kbd>}
          <span aria-hidden className="text-lg text-coral group-aria-disabled:invisible">→</span>
        </div>
      ))}
    </div>
  )
}
