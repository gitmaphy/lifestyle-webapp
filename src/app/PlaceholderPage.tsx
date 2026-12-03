import type { ReactNode } from 'react'
import { usePageTitle } from '@/hooks/use-page-title'

type PlaceholderPageProps = {
  title: string
  description: string
  children?: ReactNode
}

/** Title + description block used on the centred sign-in and status pages. */
export function PlaceholderPage({ title, description, children }: PlaceholderPageProps) {
  usePageTitle(title)
  return (
    <>
      <h1 data-route-focus tabIndex={-1} className="text-2xl font-semibold tracking-tight">
        {title}
      </h1>
      <p className="text-muted-foreground">{description}</p>
      {children}
    </>
  )
}
