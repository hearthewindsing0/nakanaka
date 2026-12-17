import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '../lib/cn'

/** Coral actions, outlined alternatives and quiet controls. */
export const buttonVariants = cva(
  [
    'corner-sm relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold leading-none',
    'transition-[translate,background-color,color] duration-200 enabled:active:translate-y-px',
    'disabled:opacity-45 disabled:saturate-0 aria-pressed:ring-2 aria-pressed:ring-accent',
  ],
  {
    variants: {
      variant: {
        primary: 'bg-coral text-sumi hover:bg-[#ff917d] motion-safe:enabled:hover:-translate-y-0.5',
        gold: 'bg-gold text-sumi hover:brightness-110',
        secondary: 'frame bg-ink-2 text-paper hover:bg-ink-4',
        ghost: 'text-paper hover:bg-paper/10',
        outline: 'border border-paper/70 bg-ink/75 text-paper hover:bg-paper hover:text-ink',
      },
      size: {
        sm: 'h-8 px-3 text-sm',
        md: 'h-10 px-4 text-base',
        lg: 'h-14 px-6 text-xl',
        icon: 'size-10 text-lg',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
)

export type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }

export function Button({ className, variant, size, asChild, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button'
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
