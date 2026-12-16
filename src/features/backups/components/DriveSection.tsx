import { zodResolver } from '@hookform/resolvers/zod'
import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { FormField } from '@/components/ui/form-field'
import { CopyField, Panel, PanelFooter, PanelRow, SettingsSection } from '@/components/ui/settings'
import {
  backupErrorMessage,
  driveRedirectUri,
  startDriveConnect,
  type BackupSettings,
} from '../api'
import { useDisconnectDrive, useSaveDriveSettings, useSetBackupSecret } from '../hooks'
import { checkboxRowClass } from './styles'

const setupSchema = z.object({
  clientId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9._-]{10,200}$/, { error: 'Paste the client ID from Google Cloud.' }),
  // Write-only: blank keeps the saved secret.
  clientSecret: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[A-Za-z0-9._-]{8,200}$/.test(v), {
      error: 'Paste the client secret from Google Cloud.',
    }),
  folderName: z
    .string()
    .trim()
    .min(1, { error: 'Enter a folder name.' })
    .max(100, { error: 'Use 100 characters or fewer.' }),
  perCompanyFiles: z.boolean(),
})

function SetupPanel({ settings }: { settings: BackupSettings }) {
  const saveSettings = useSaveDriveSettings()
  const saveSecret = useSetBackupSecret()
  const form = useForm({
    resolver: zodResolver(setupSchema),
    defaultValues: {
      clientId: settings.googleClientId ?? '',
      clientSecret: '',
      folderName: settings.folderName,
      perCompanyFiles: settings.perCompanyFiles,
    },
  })
  const { errors, isDirty } = form.formState
  const saving = saveSettings.isPending || saveSecret.isPending

  const onSubmit = form.handleSubmit(async (v) => {
    try {
      if (v.clientSecret !== '') {
        await saveSecret.mutateAsync({ name: 'google_client_secret', value: v.clientSecret })
      }
      await saveSettings.mutateAsync(v)
      form.reset({ ...v, clientSecret: '' })
      toast.success('Changes saved')
    } catch {
      toast.error('Couldn’t save. Check the client ID, secret and folder name.')
    }
  })

  return (
    <Panel as="form" onSubmit={(e) => void onSubmit(e)}>
      <PanelRow
        label="Redirect URI"
        help="Add this under Authorised redirect URIs in your Google OAuth client."
        controlId="drive-redirect"
      >
        <CopyField id="drive-redirect" value={driveRedirectUri()} label="Redirect URI" />
      </PanelRow>
      <PanelRow
        label="Google OAuth client"
        help="From Google Cloud → APIs & Services → Credentials."
      >
        <div className="flex w-full flex-col gap-3">
          <FormField
            label="Client ID"
            autoComplete="off"
            error={errors.clientId?.message}
            {...form.register('clientId')}
          />
          <FormField
            label="Client secret"
            type="password"
            autoComplete="off"
            hint={settings.hasClientSecret ? 'Saved. Leave blank to keep it.' : 'Not saved yet.'}
            error={errors.clientSecret?.message}
            {...form.register('clientSecret')}
          />
        </div>
      </PanelRow>
      <PanelRow
        label="Drive folder"
        help="Backups go into this folder. It’s created if it doesn’t exist."
      >
        <div className="flex w-full flex-col gap-3">
          <FormField
            label="Folder name"
            error={errors.folderName?.message}
            {...form.register('folderName')}
          />
          <label className={checkboxRowClass}>
            <input
              type="checkbox"
              className="size-4 accent-primary"
              {...form.register('perCompanyFiles')}
            />
            Also save one file per company, in its own sub-folder
          </label>
        </div>
      </PanelRow>
      <PanelRow label="Where do I get these?">
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-primary">
            Show the steps
          </summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>In Google Cloud Console, create or choose a project.</li>
            <li>Enable the Google Drive API.</li>
            <li>Set up the OAuth consent screen (External).</li>
            <li>
              Publish the app: set the publishing status to <strong>In production</strong>. While
              it’s in Testing, Google ends the sign-in after 7 days and scheduled backups stop.
            </li>
            <li>Create an OAuth client ID of type Web application.</li>
            <li>Add the redirect URI above, then copy the client ID and secret here.</li>
          </ol>
        </details>
      </PanelRow>
      <PanelFooter
        dirty={isDirty}
        saving={saving}
        onCancel={() => {
          form.reset()
        }}
      />
    </Panel>
  )
}

function ConnectPanel({ settings }: { settings: BackupSettings }) {
  const [connecting, setConnecting] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const disconnect = useDisconnectDrive()
  const canConnect = settings.googleClientId !== null && settings.hasClientSecret

  const connect = async () => {
    setConnecting(true)
    try {
      window.location.assign(await startDriveConnect())
    } catch (error) {
      setConnecting(false)
      toast.error(backupErrorMessage(error))
    }
  }

  return (
    <Panel>
      <PanelRow
        label="Connection"
        help={
          settings.driveConnected
            ? 'Connected. The app can see only the files and folders it created.'
            : canConnect
              ? 'Sign in with the Google account that should keep the backups.'
              : 'Save the client ID and secret in step 1 first.'
        }
      >
        {settings.driveConnected ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-success-soft px-3 py-1 text-sm font-medium text-success">
              Connected
            </span>
            {settings.driveAccountEmail ? (
              <span className="text-sm break-all">{settings.driveAccountEmail}</span>
            ) : null}
            {settings.driveFolderId ? (
              <a
                className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
                href={`https://drive.google.com/drive/folders/${encodeURIComponent(settings.driveFolderId)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open folder in Drive
                <ExternalLink aria-hidden="true" className="size-4" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : null}
            <Button variant="outline" disabled={connecting} onClick={() => void connect()}>
              {connecting ? 'Opening Google…' : 'Reconnect'}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setConfirmOpen(true)
              }}
            >
              Disconnect
            </Button>
          </div>
        ) : (
          <Button disabled={!canConnect || connecting} onClick={() => void connect()}>
            {connecting ? 'Opening Google…' : 'Connect Google Drive'}
          </Button>
        )}
      </PanelRow>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Disconnect Google Drive?"
        description="Scheduled backups stop until you connect again. Backups already in Drive stay there."
        confirmLabel="Disconnect"
        cancelLabel="Stay connected"
        pending={disconnect.isPending}
        pendingLabel="Disconnecting…"
        onConfirm={() => {
          disconnect.mutate(undefined, {
            onSuccess: () => {
              setConfirmOpen(false)
              toast.success('Google Drive disconnected')
            },
            onError: () => toast.error('Couldn’t disconnect. Try again.'),
          })
        }}
      />
    </Panel>
  )
}

export function DriveSection({ settings }: { settings: BackupSettings }) {
  return (
    <>
      <SettingsSection
        title="Step 1: Google Drive set-up"
        description="Your own Google Cloud app, so backups go to your Drive and nobody else’s."
      >
        <SetupPanel settings={settings} />
      </SettingsSection>
      <SettingsSection title="Step 2: Connect Google Drive">
        <ConnectPanel settings={settings} />
      </SettingsSection>
    </>
  )
}
