import { Outlet } from 'react-router'
import { Button } from '@/components/ui/button'
import { FormAlert } from '@/components/ui/page-status'
import { authCopy } from './copy'
import { useSignOut } from './hooks'

/**
 * Frame for signed-in screens that come before an area (MFA, club picker, no access): a
 * sign-out action above the page. Areas use the console and member shells instead.
 */
export function SignedInLayout() {
  const signOut = useSignOut()
  return (
    <>
      <div className="flex flex-col items-end gap-2">
        <Button
          variant="ghost"
          size="sm"
          disabled={signOut.isPending}
          onClick={() => {
            signOut.mutate()
          }}
        >
          {authCopy.signOut}
        </Button>
        {signOut.isError ? <FormAlert message={authCopy.signOutError} /> : null}
      </div>
      <Outlet />
    </>
  )
}
