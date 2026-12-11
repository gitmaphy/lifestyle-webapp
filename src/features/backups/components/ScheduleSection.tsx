import { zodResolver } from '@hookform/resolvers/zod'
import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { FormField } from '@/components/ui/form-field'
import { Panel, PanelFooter, PanelRow, SettingsSection } from '@/components/ui/settings'
import type { Company } from '@/features/companies/api'
import { defaultRunUrl, type BackupSettings } from '../api'
import { useSaveSchedule } from '../hooks'
import { checkboxRowClass, selectClass } from './styles'

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const scheduleSchema = z.object({
  enabled: z.boolean(),
  frequency: z.enum(['daily', 'weekly']),
  weekday: z.coerce.number().int().min(1).max(7),
  time: z.string().regex(/^\d{2}:\d{2}$/, { error: 'Enter a time.' }),
  timezone: z.string().min(1, { error: 'Choose a time zone.' }),
  keepCount: z.coerce
    .number({ error: 'Enter a number.' })
    .int({ error: 'Enter a whole number.' })
    .min(1, { error: 'Keep at least 1.' })
    .max(365, { error: 'Keep 365 or fewer.' }),
  scopeOrgId: z.string(),
  runUrl: z.url({ protocol: /^https?$/, error: 'Enter the full address, starting with https://.' }),
})

export function ScheduleSection({
  settings,
  companies,
  timezones,
}: {
  settings: BackupSettings
  companies: Company[]
  timezones: string[]
}) {
  const id = useId().replace(/:/g, '')
  const save = useSaveSchedule()
  const form = useForm({
    resolver: zodResolver(scheduleSchema),
    defaultValues: {
      enabled: settings.scheduleEnabled,
      frequency: settings.frequency,
      weekday: settings.weekday,
      time: settings.time,
      timezone: settings.timezone,
      keepCount: settings.keepCount,
      scopeOrgId: settings.scopeOrgId ?? '',
      runUrl: settings.runUrl ?? defaultRunUrl(),
    },
  })
  const { errors, isDirty } = form.formState
  const frequency = form.watch('frequency')

  return (
    <SettingsSection
      title="Schedule"
      description={
        settings.driveConnected
          ? 'Automatic backups to Google Drive. Older ones move to the Drive trash.'
          : 'Connect Google Drive to turn on automatic backups.'
      }
    >
      <Panel
        as="form"
        onSubmit={(e) =>
          void form.handleSubmit((v) => {
            save.mutate(
              { ...v, scopeOrgId: v.scopeOrgId === '' ? null : v.scopeOrgId },
              {
                onSuccess: () => {
                  form.reset(v)
                  toast.success('Changes saved')
                },
                onError: () =>
                  toast.error('Couldn’t save the schedule. Check the time zone and address.'),
              },
            )
          })(e)
        }
      >
        <PanelRow label="Automatic backups" help="Runs within 15 minutes of the time you choose.">
          <label className={checkboxRowClass}>
            <input
              type="checkbox"
              className="size-4 accent-primary"
              disabled={!settings.driveConnected && !settings.scheduleEnabled}
              {...form.register('enabled')}
            />
            Back up automatically
          </label>
        </PanelRow>
        <PanelRow label="How often" controlId={`${id}-frequency`}>
          <div className="flex w-full flex-col gap-3">
            <select id={`${id}-frequency`} className={selectClass} {...form.register('frequency')}>
              <option value="daily">Every day</option>
              <option value="weekly">Once a week</option>
            </select>
            {frequency === 'weekly' ? (
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Day
                <select className={selectClass} {...form.register('weekday')}>
                  {WEEKDAYS.map((day, i) => (
                    <option key={day} value={i + 1}>
                      {day}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
        </PanelRow>
        <PanelRow label="Time" help="In the time zone below." controlId={`${id}-time`}>
          <div className="flex w-full flex-col gap-3">
            <input
              id={`${id}-time`}
              type="time"
              aria-describedby={`${id}-time-help`}
              className={selectClass}
              {...form.register('time')}
            />
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Time zone
              <select className={selectClass} {...form.register('timezone')}>
                {(timezones.includes(settings.timezone)
                  ? timezones
                  : [settings.timezone, ...timezones]
                ).map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </PanelRow>
        <PanelRow label="Keep" help="How many backups to keep in Drive.">
          <FormField
            label="Number of backups"
            type="number"
            inputMode="numeric"
            min={1}
            max={365}
            error={errors.keepCount?.message}
            {...form.register('keepCount')}
          />
        </PanelRow>
        <PanelRow label="Companies" controlId={`${id}-scope`}>
          <select id={`${id}-scope`} className={selectClass} {...form.register('scopeOrgId')}>
            <option value="">All companies</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </PanelRow>
        <PanelRow
          label="Scheduler address"
          help="Where the database sends the nightly request. Usually leave it as it is."
        >
          <FormField label="Address" error={errors.runUrl?.message} {...form.register('runUrl')} />
        </PanelRow>
        <PanelFooter
          dirty={isDirty}
          saving={save.isPending}
          onCancel={() => {
            form.reset()
          }}
        />
      </Panel>
    </SettingsSection>
  )
}
