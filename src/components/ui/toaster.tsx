import { Toaster as SonnerToaster } from 'sonner'
import { useTheme } from '@/app/theme/theme-context'

/** Toasts for success/failure (CLAUDE.md §6.4), following the current theme. */
export function Toaster() {
  const { resolved } = useTheme()
  return (
    <SonnerToaster
      theme={resolved}
      position="bottom-right"
      closeButton
      toastOptions={{
        style: {
          background: 'var(--surface)',
          color: 'var(--foreground)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-panel)',
        },
      }}
    />
  )
}
