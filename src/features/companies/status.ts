import { Archive, CircleCheck, CirclePause, type LucideIcon } from 'lucide-react'
import type { CompanyStatus } from './api'

export function companyStatusLabel(status: CompanyStatus): string {
  switch (status) {
    case 'active':
      return 'Active'
    case 'suspended':
      return 'Suspended'
    case 'archived':
      return 'Archived'
  }
}

export function companyStatusStyle(status: CompanyStatus): { className: string; Icon: LucideIcon } {
  switch (status) {
    case 'active':
      return { className: 'bg-success-soft text-success', Icon: CircleCheck }
    case 'suspended':
      return { className: 'bg-warning-soft text-warning', Icon: CirclePause }
    case 'archived':
      return { className: 'bg-surface-muted text-muted-foreground', Icon: Archive }
  }
}
