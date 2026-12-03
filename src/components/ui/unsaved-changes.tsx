import * as Dialog from '@radix-ui/react-dialog'
import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import { Button } from './button'

/**
 * Asks before leaving a page with unsaved changes (CLAUDE.md §6.8): an in-app dialog for
 * navigation inside the app, and the browser's own prompt for closing or reloading the tab.
 */
export function UnsavedChangesGuard({ when }: { when: boolean }) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (!when) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [when])

  const open = blocker.state === 'blocked'
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && blocker.state === 'blocked') blocker.reset()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-foreground/30" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-panel border border-border bg-surface p-6 shadow-pop">
          <Dialog.Title className="text-lg font-semibold">Leave without saving?</Dialog.Title>
          <Dialog.Description className="text-sm text-muted-foreground">
            Your changes on this page haven’t been saved. If you leave now, they’ll be lost.
          </Dialog.Description>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (blocker.state === 'blocked') blocker.reset()
              }}
            >
              Stay on page
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (blocker.state === 'blocked') blocker.proceed()
              }}
            >
              Leave page
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
