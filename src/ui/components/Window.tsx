import { Dialog } from 'radix-ui'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn'
import { useUiScale } from './UiRoot'

/**
 * Modal window with a title bar, for the IC card, settings, pause menu.
 * Esc or the ✕ closes it. `trigger` is optional; control it with
 * `open` / `onOpenChange` instead if you like.
 */
export function Window({
  title,
  subtitle,
  trigger,
  open,
  defaultOpen,
  onOpenChange,
  footer,
  tone = 'ink',
  width = 520,
  modal = true,
  children,
}: {
  title: ReactNode
  subtitle?: ReactNode
  trigger?: ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  footer?: ReactNode
  tone?: 'ink' | 'paper'
  width?: number
  modal?: boolean
  children: ReactNode
}) {
  const { scale, theme } = useUiScale()
  return (
    <Dialog.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange} modal={modal}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        {modal && <Dialog.Overlay data-theme={theme} className="jg-ui fixed inset-0 z-40 bg-[#05070d]/70" />}
        <Dialog.Content
          className="jg-ui fixed top-1/2 left-1/2 z-50 max-h-[calc((100dvh-32px)/var(--z))] w-[min(var(--w),calc((100vw-32px)/var(--z)))] -translate-x-1/2 -translate-y-1/2 animate-pop elevation"
          // Viewport units aren't zoomed, so divide them by the zoom to fit the screen.
          style={{ zoom: scale, ['--w' as string]: `${width}px`, ['--z' as string]: scale }}
          aria-describedby={undefined}
          data-theme={theme}
        >
          <div
            className={cn(
              'corner flex max-h-[inherit] flex-col overflow-hidden frame',
              tone === 'ink' ? 'bg-ink/95 text-paper' : 'jg-paper bg-paper text-ink [&_rt]:text-ink/60',
            )}
          >
            <div className="flex items-center gap-3 border-b border-current/20 px-5 py-3">
              <Dialog.Title className="flex min-w-0 flex-1 flex-col-reverse gap-1 text-xl font-semibold leading-tight">
                <span className={cn('truncate', subtitle && 'font-mono text-sm tracking-wide', subtitle && tone === 'ink' && 'text-accent')}>{title}</span>
                {subtitle && <span className="font-serif text-2xl font-normal tracking-tight text-balance">{subtitle}</span>}
              </Dialog.Title>
              <Dialog.Close className="corner-sm grid size-10 shrink-0 place-items-center border border-current/30 hover:bg-current/10" aria-label="Close">
                ✕
              </Dialog.Close>
            </div>
            <div className="min-h-0 overflow-auto px-5 py-4">{children}</div>
            {footer && <div className="flex justify-end gap-2 border-t border-current/15 px-5 py-3">{footer}</div>}
            
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export const WindowClose = Dialog.Close
