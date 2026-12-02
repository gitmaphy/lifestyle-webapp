import { Outlet } from 'react-router'
import { Button } from '@/components/ui/button'
import { FormAlert } from '@/components/ui/page-status'
import { authCopy } from './copy'
import { useSignOut } from './hooks'

/**
 * Temporary signed-in frame with a sign-out action. Replaced by the console and member shells
 * in session 004.
 */
export function SignedInLayout() {
  const signOut = useSignOut()
  return (
    <>
      <div className="flex flex-col items-end gap-2">
        <Button
          variant="outline"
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
