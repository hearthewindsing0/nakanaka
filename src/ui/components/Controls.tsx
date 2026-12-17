import { Progress as RxProgress, Slider as RxSlider, Switch as RxSwitch, Tabs as RxTabs, Toggle as RxToggle, Tooltip as RxTooltip } from 'radix-ui'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '../lib/cn'
import { buttonVariants } from './Button'
import { useUiScale } from './UiRoot'

/** ON/OFF switch that looks like a hardware slider. */
export function Switch({ className, ...props }: ComponentProps<typeof RxSwitch.Root>) {
  return (
    <RxSwitch.Root
      className={cn(
        'group relative inline-flex h-7 w-16 shrink-0 items-center rounded-full bg-ink-3 frame',
        'data-[state=checked]:bg-coral disabled:opacity-40',
        className,
      )}
      {...props}
    >
      <span className="pointer-events-none absolute left-2 font-mono font-bold text-[11px] text-sumi opacity-0 group-data-[state=checked]:opacity-100">ON</span>
      <span className="pointer-events-none absolute right-1.5 font-mono font-bold text-[11px] text-paper-dim group-data-[state=checked]:opacity-0">OFF</span>
      <RxSwitch.Thumb className="block h-5 w-6 rounded-full translate-x-1 bg-paper elevation-sm transition-transform duration-100 data-[state=checked]:translate-x-9" />
    </RxSwitch.Root>
  )
}

/** A switch with its label, for settings lists. */
export function SwitchRow({ label, hint, ...props }: ComponentProps<typeof RxSwitch.Root> & { label: ReactNode; hint?: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-1">
      <span>
        <span className="block">{label}</span>
        {hint && <span className="block text-[0.8em] text-paper-dim">{hint}</span>}
      </span>
      <Switch {...props} />
    </label>
  )
}

/** Push-on / push-off button (furigana, English, sound...). */
export function Toggle({ className, size = 'sm', ...props }: ComponentProps<typeof RxToggle.Root> & { size?: 'sm' | 'md' | 'icon' }) {
  return (
    <RxToggle.Root
      className={cn(
        buttonVariants({ variant: 'secondary', size }),
        'data-[state=on]:bg-coral data-[state=on]:text-sumi',
        className,
      )}
      {...props}
    />
  )
}

/** Stepped slider (volume, text speed). */
export function Slider({ className, ...props }: ComponentProps<typeof RxSlider.Root>) {
  return (
    <RxSlider.Root className={cn('relative flex h-7 w-full touch-none items-center select-none', className)} {...props}>
      <RxSlider.Track className="relative h-1 grow overflow-hidden rounded-full bg-ink-3">
        <RxSlider.Range className="absolute h-full rounded-full bg-coral" />
      </RxSlider.Track>
      {(props.value ?? props.defaultValue ?? [0]).map((_, i) => (
        <RxSlider.Thumb
          key={i}
          className="block size-5 rounded-full bg-paper elevation-sm focus-visible:outline-2"
          aria-label="Value"
        />
      ))}
    </RxSlider.Root>
  )
}

/** Segmented bar like an RPG HP meter. Good for loading, progress, streaks. */
export function Meter({
  value,
  max = 100,
  segments = 10,
  color = 'var(--color-matcha)',
  label,
  className,
}: {
  value: number
  max?: number
  segments?: number
  color?: string
  label?: ReactNode
  className?: string
}) {
  const filled = Math.round((Math.max(0, Math.min(max, value)) / max) * segments)
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {label && <span className="font-mono font-bold text-[0.75em] text-accent">{label}</span>}
      <RxProgress.Root value={value} max={max} className="flex flex-1 gap-[3px] rounded-md bg-ink/80 p-[3px] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-paper)_30%,transparent)]">
        {Array.from({ length: segments }, (_, i) => (
          <span key={i} className="h-2.5 flex-1 rounded-[2px]" style={{ background: i < filled ? color : 'var(--color-ink-3)' }} />
        ))}
      </RxProgress.Root>
    </div>
  )
}

/** Tabbed pages, with tabs styled like index cards. */
export const Tabs = RxTabs.Root

export function TabsList({ className, ...props }: ComponentProps<typeof RxTabs.List>) {
  return <RxTabs.List className={cn('flex gap-1 border-b border-paper/40', className)} {...props} />
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof RxTabs.Trigger>) {
  return (
    <RxTabs.Trigger
      className={cn(
        '-mb-px border-b-2 border-transparent px-3 py-2 text-paper-dim',
        'hover:text-paper data-[state=active]:border-accent data-[state=active]:text-accent',
        className,
      )}
      {...props}
    />
  )
}

export function TabsContent({ className, ...props }: ComponentProps<typeof RxTabs.Content>) {
  return <RxTabs.Content className={cn('pt-3', className)} {...props} />
}

/** Hover / focus hint. Wrap the app (or playground) in TooltipProvider once. */
export const TooltipProvider = RxTooltip.Provider

export function Tooltip({ content, children, side = 'top' }: { content: ReactNode; children: ReactNode; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  const { scale, theme } = useUiScale()
  return (
    <RxTooltip.Root>
      <RxTooltip.Trigger asChild>{children}</RxTooltip.Trigger>
      <RxTooltip.Portal>
        <RxTooltip.Content side={side} sideOffset={6} className="jg-ui z-50 animate-pop elevation-sm" data-theme={theme} style={{ zoom: scale }}>
          <div className="corner-sm bg-paper px-2.5 py-1 text-sm text-ink">{content}</div>
        </RxTooltip.Content>
      </RxTooltip.Portal>
    </RxTooltip.Root>
  )
}
