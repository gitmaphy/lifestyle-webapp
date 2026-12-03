import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useTheme } from '@/app/theme/theme-context'
import {
  CopyField,
  Panel,
  PanelFooter,
  PanelRow,
  SettingsPage,
  SettingsSection,
} from '@/components/ui/settings'
import { UnsavedChangesGuard } from '@/components/ui/unsaved-changes'
import { useCurrentOrg } from '@/features/auth/current-org'
import { usePageTitle } from '@/hooks/use-page-title'
import type { ThemePreference } from '@/lib/theme'

/**
 * Club settings → General. Club details are read-only here; editing them arrives with company
 * settings (session 008).
 */
export function GeneralSettingsPage() {
  const org = useCurrentOrg()
  usePageTitle('General settings')
  const { preference } = useTheme()

  return (
    <SettingsPage title="General" subtitle="Your club’s details and how this console looks.">
      <SettingsSection title="Club details" description="Set by the platform team.">
        <Panel>
          <PanelRow label="Club name" help="Shown to members in the app.">
            <p className="text-sm">{org.name}</p>
          </PanelRow>
          <PanelRow label="Club ID" help="Use this when you contact support." controlId="club-id">
            <CopyField id="club-id" value={org.slug} label="Club ID" />
          </PanelRow>
          <PanelRow label="Time zone" help="Booking times use this time zone.">
            <p className="text-sm">{org.timezone}</p>
          </PanelRow>
          <PanelRow label="Currency" help="Prices and payments use this currency.">
            <p className="text-sm">{org.currency}</p>
          </PanelRow>
        </Panel>
      </SettingsSection>
      {/* Re-mount when the theme changes elsewhere (top bar) so the form never holds a stale value. */}
      <AppearancePanel key={preference} current={preference} />
    </SettingsPage>
  )
}

const appearanceSchema = z.object({ theme: z.enum(['light', 'dark', 'system']) })
type AppearanceValues = z.infer<typeof appearanceSchema>

function AppearancePanel({ current }: { current: ThemePreference }) {
  const { setPreference } = useTheme()
  const form = useForm<AppearanceValues>({
    resolver: zodResolver(appearanceSchema),
    defaultValues: { theme: current },
  })
  const { isDirty, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit((values) => {
    setPreference(values.theme)
    form.reset(values)
    toast.success('Changes saved')
  })

  return (
    <SettingsSection title="Appearance" description="Saved on this device.">
      <Panel as="form" onSubmit={(event) => void onSubmit(event)}>
        <PanelRow label="Theme" help="Light, dark, or match your device." controlId="theme-select">
          <select
            id="theme-select"
            aria-describedby="theme-select-help"
            className="min-h-11 w-full rounded-control border border-border-strong bg-surface px-3 text-sm"
            {...form.register('theme')}
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
            <option value="system">Match my device</option>
          </select>
        </PanelRow>
        <PanelFooter
          dirty={isDirty}
          saving={isSubmitting}
          onCancel={() => {
            form.reset()
          }}
        />
      </Panel>
      <UnsavedChangesGuard when={isDirty} />
    </SettingsSection>
  )
}
