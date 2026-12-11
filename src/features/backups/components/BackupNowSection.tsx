import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { Panel, PanelFooter, PanelRow, SettingsSection } from '@/components/ui/settings'
import type { Company } from '@/features/companies/api'
import { backupErrorMessage, type BackupSettings } from '../api'
import { useBackupNow, useSetBackupSecret } from '../hooks'
import { selectClass } from './styles'

const passphraseSchema = z
  .object({
    passphrase: z.string().min(12, { error: 'Use at least 12 characters.' }).max(200),
    confirm: z.string(),
  })
  .refine((v) => v.passphrase === v.confirm, {
    error: 'The two passphrases don’t match.',
    path: ['confirm'],
  })

function PassphraseForm({ hasPassphrase }: { hasPassphrase: boolean }) {
  const save = useSetBackupSecret()
  const form = useForm({
    resolver: zodResolver(passphraseSchema),
    defaultValues: { passphrase: '', confirm: '' },
  })
  const { errors, isDirty } = form.formState

  return (
    <Panel
      as="form"
      onSubmit={(e) =>
        void form.handleSubmit((v) => {
          save.mutate(
            { name: 'backup_passphrase', value: v.passphrase },
            {
              onSuccess: () => {
                form.reset()
                toast.success('Passphrase saved')
              },
              onError: () => toast.error('Couldn’t save the passphrase. Try again.'),
            },
          )
        })(e)
      }
    >
      <PanelRow
        label="Backup passphrase"
        help={
          hasPassphrase
            ? 'Set. Backups made from now on use a new passphrase if you change it; older files still need the old one.'
            : 'Every backup file is locked with this passphrase. Keep it somewhere safe: without it, a backup can’t be opened.'
        }
      >
        <div className="flex w-full flex-col gap-3">
          <FormField
            label={hasPassphrase ? 'New passphrase' : 'Passphrase'}
            type="password"
            autoComplete="new-password"
            error={errors.passphrase?.message}
            {...form.register('passphrase')}
          />
          <FormField
            label="Type it again"
            type="password"
            autoComplete="new-password"
            error={errors.confirm?.message}
            {...form.register('confirm')}
          />
        </div>
      </PanelRow>
      <PanelFooter
        dirty={isDirty}
        saving={save.isPending}
        onCancel={() => {
          form.reset()
        }}
      />
    </Panel>
  )
}

/** Back up now: all companies or one, as a download or to Google Drive. */
export function BackupNowSection({
  settings,
  companies,
}: {
  settings: BackupSettings
  companies: Company[]
}) {
  const id = useId().replace(/:/g, '')
  const [orgId, setOrgId] = useState('')
  const backup = useBackupNow()
  const ready = settings.hasPassphrase
  const run = (target: 'download' | 'drive') => {
    backup.mutate(
      { orgId: orgId === '' ? null : orgId, target },
      {
        onSuccess: (fileName) =>
          toast.success(
            target === 'download' ? `Downloaded ${fileName}` : `Saved ${fileName} to Google Drive`,
          ),
        onError: (error) => toast.error(backupErrorMessage(error)),
      },
    )
  }

  return (
    <SettingsSection
      title="Back up now"
      description="Data only: companies, people, bookings, memberships, payments and the audit log. Photos and logos aren’t included."
    >
      <PassphraseForm hasPassphrase={settings.hasPassphrase} />
      <Panel>
        <PanelRow
          label="Companies"
          help="Back up every company, or just one."
          controlId={`${id}-scope`}
        >
          <select
            id={`${id}-scope`}
            aria-describedby={`${id}-scope-help`}
            className={selectClass}
            value={orgId}
            onChange={(e) => {
              setOrgId(e.target.value)
            }}
          >
            <option value="">All companies</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </PanelRow>
        <PanelRow
          label="Make a backup"
          help={
            ready
              ? 'The file is locked with your passphrase.'
              : 'Set a backup passphrase above first.'
          }
        >
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={!ready || backup.isPending}
              onClick={() => {
                run('download')
              }}
            >
              {backup.isPending && backup.variables.target === 'download'
                ? 'Preparing…'
                : 'Download backup'}
            </Button>
            <Button
              variant="outline"
              disabled={!ready || !settings.driveConnected || backup.isPending}
              onClick={() => {
                run('drive')
              }}
            >
              {backup.isPending && backup.variables.target === 'drive'
                ? 'Uploading…'
                : 'Back up to Google Drive'}
            </Button>
          </div>
        </PanelRow>
      </Panel>
    </SettingsSection>
  )
}
