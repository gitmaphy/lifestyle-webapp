import { useEffect } from 'react'

const APP_NAME = 'Lifestyle Club'

/** Sets a unique, descriptive document title per page (WCAG 2.4.2). */
export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = title === APP_NAME ? APP_NAME : `${title} · ${APP_NAME}`
  }, [title])
}
