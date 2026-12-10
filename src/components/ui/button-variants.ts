import { cva } from 'class-variance-authority'

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-control text-sm font-medium whitespace-nowrap transition-[opacity,background-color] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        // Hover moves the fill towards the text colour of the page, so contrast with the label
        // only grows (a fade would drop a brand colour at 4.5:1 below the minimum).
        primary:
          'bg-primary text-primary-foreground hover:bg-[color-mix(in_oklab,var(--primary)_88%,var(--foreground))]',
        outline: 'border border-border-strong bg-surface hover:bg-surface-muted',
        ghost: 'hover:bg-surface-muted',
        danger:
          'bg-danger text-danger-foreground hover:bg-[color-mix(in_oklab,var(--danger)_88%,var(--foreground))]',
      },
      size: {
        md: 'min-h-11 shrink-0 px-4',
        sm: 'min-h-9 shrink-0 px-3',
        icon: 'size-11 shrink-0',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)
