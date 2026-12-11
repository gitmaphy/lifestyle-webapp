import * as Dialog from '@radix-ui/react-dialog'
import { Link2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { CopyField } from '@/components/ui/settings'
import { companyLinks } from '../links'

/**
 * Quick links to share with a club: anyone signed out goes to the sign-in page first and then
 * lands in that club. Access is still decided by the database, not by the link.
 */
export function CompanyLinksButton({ name, slug }: { name: string; slug: string }) {
  const [open, setOpen] = useState(false)
  const links = companyLinks(window.location.origin, slug)

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button variant="ghost" size="sm" aria-label={`Links for ${name}`}>
          <Link2 aria-hidden="true" />
          Links
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-foreground/30" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-panel border border-border bg-surface p-6 shadow-pop">
          <Dialog.Title className="text-lg font-semibold">Links for {name}</Dialog.Title>
          <Dialog.Description className="text-sm text-muted-foreground">
            Share these with the club. People sign in first, then land in this club. Only people you
            added to the club can get in.
          </Dialog.Description>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`member-link-${slug}`} className="text-sm font-medium">
              Member app
            </label>
            <p id={`member-link-${slug}-help`} className="text-sm text-muted-foreground">
              For members: booking, coaches, open plays and the feed.
            </p>
            <CopyField id={`member-link-${slug}`} value={links.member} label="Member app link" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`console-link-${slug}`} className="text-sm font-medium">
              Staff console
            </label>
            <p id={`console-link-${slug}-help`} className="text-sm text-muted-foreground">
              For the owner, admins, front desk and coaches.
            </p>
            <CopyField
              id={`console-link-${slug}`}
              value={links.console}
              label="Staff console link"
            />
          </div>
          <div className="flex justify-end">
            <Dialog.Close asChild>
              <Button variant="outline">Close</Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
