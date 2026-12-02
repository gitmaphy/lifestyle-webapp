import type { ReactNode } from 'react'
import { usePageTitle } from '@/hooks/use-page-title'

type PlaceholderPageProps = {
  title: string
  description: string
  children?: ReactNode
}

export function PlaceholderPage({ title, description, children }: PlaceholderPageProps) {
  usePageTitle(title)
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground">{description}</p>
      {children}
    </>
  )
}
