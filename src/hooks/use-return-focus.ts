import { useLayoutEffect, useRef } from 'react'

/**
 * For dialogs opened from code (no Radix Trigger): remembers what had focus when the dialog
 * opened and returns focus there when it closes (WCAG 2.4.3). Pass the result as Radix
 * `onCloseAutoFocus`. A layout effect runs before Radix moves focus into the dialog.
 */
export function useReturnFocus(open: boolean): (event: Event) => void {
  const previous = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    if (open && document.activeElement instanceof HTMLElement) {
      previous.current = document.activeElement
    }
  }, [open])
  return (event: Event) => {
    if (previous.current?.isConnected) {
      event.preventDefault()
      previous.current.focus()
    }
  }
}
