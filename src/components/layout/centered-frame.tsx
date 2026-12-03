import type { ReactNode } from 'react'

/**
 * Centred single-card frame on the soft canvas with the page's <main id="main">. Used by the
 * sign-in and status pages, and by route guards while they load or refuse access.
 */
export function CenteredFrame({ children }: { children: ReactNode }) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex min-h-dvh items-start justify-center px-4 py-10 focus:outline-none sm:items-center"
    >
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-6 shadow-card sm:p-8">
        <div className="flex flex-col gap-4">{children}</div>
      </div>
    </main>
  )
}
