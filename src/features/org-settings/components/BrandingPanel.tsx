import { zodResolver } from '@hookform/resolvers/zod'
import { ImageUp, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Panel, PanelFooter, PanelRow, SettingsSection } from '@/components/ui/settings'
import { UnsavedChangesGuard } from '@/components/ui/unsaved-changes'
import { brandTokens } from '@/lib/brand-color'
import { describeSettingsError, removeLogo, uploadLogo, type OrgSettings } from '../api'
import { useUpdateBranding } from '../hooks'
import { LogoError, logoProblemMessage, prepareLogo } from '../logo'
import { brandingSchema, HEX } from '../schemas'
import { RowInput } from './field-input'

type BrandingValues = z.infer<typeof brandingSchema>

type LogoChange =
  { kind: 'keep' } | { kind: 'remove' } | { kind: 'new'; file: File; preview: string }

/** Club name, brand colour and logo (CLAUDE.md §6.6 brand layer, §6.8 settings panel). */
export function BrandingPanel({
  orgId,
  clubName,
  settings,
  canEdit,
}: {
  orgId: string
  clubName: string
  settings: OrgSettings
  canEdit: boolean
}) {
  const ids = useId().replace(/:/g, '')
  const save = useUpdateBranding(orgId)
  // The version this form was loaded from: a save is refused if someone saved since. Background
  // refetches don't reset the form or this token, so edits are never silently replaced.
  const loadedVersion = useRef(settings.version)
  const [logo, setLogo] = useState<LogoChange>({ kind: 'keep' })
  const [logoError, setLogoError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<BrandingValues>({
    resolver: zodResolver(brandingSchema),
    defaultValues: { name: clubName, brandColor: settings.brandColor ?? '' },
  })
  const { errors, isDirty, isSubmitting } = form.formState
  const dirty = isDirty || logo.kind !== 'keep'
  const color = useWatch({ control: form.control, name: 'brandColor' })

  // Free the preview image when it's replaced or the panel closes.
  useEffect(() => {
    if (logo.kind !== 'new') return
    return () => {
      URL.revokeObjectURL(logo.preview)
    }
  }, [logo])

  const shownLogo =
    logo.kind === 'new' ? logo.preview : logo.kind === 'remove' ? null : settings.logoUrl

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null)
    let uploaded: string | null = null
    try {
      if (logo.kind === 'new') {
        const prepared = await prepareLogo(logo.file)
        uploaded = await uploadLogo(orgId, prepared.blob, prepared.ext)
      }
      const nextPath =
        logo.kind === 'new' ? uploaded : logo.kind === 'remove' ? null : settings.logoPath
      loadedVersion.current = await save.mutateAsync({
        name: values.name,
        brandColor: values.brandColor === '' ? null : values.brandColor.toLowerCase(),
        logoPath: nextPath,
        expectedVersion: loadedVersion.current,
      })
      if (settings.logoPath && settings.logoPath !== nextPath) void removeLogo(settings.logoPath)
      form.reset(values)
      setLogo({ kind: 'keep' })
      toast.success('Changes saved')
    } catch (error) {
      if (uploaded) void removeLogo(uploaded)
      if (error instanceof LogoError) setLogoError(logoProblemMessage(error.problem))
      else setFormError(describeSettingsError(error))
    }
  })

  const cancel = () => {
    form.reset()
    setLogo({ kind: 'keep' })
    setLogoError(null)
    setFormError(null)
  }

  const light = HEX.test(color) ? brandTokens(color, 'light') : null
  const dark = HEX.test(color) ? brandTokens(color, 'dark') : null
  const adjusted =
    light && dark && (light.primary !== color.toLowerCase() || dark.primary !== color.toLowerCase())

  return (
    <SettingsSection
      title="Club details"
      description={
        canEdit
          ? 'How your club appears to members and staff.'
          : 'Only the club’s owner or admins can change these.'
      }
    >
      <Panel as="form" onSubmit={(event) => void onSubmit(event)}>
        {formError ? (
          <p role="alert" className="bg-danger-soft px-4 py-3 text-sm text-danger sm:px-6">
            {formError}
          </p>
        ) : null}
        <PanelRow label="Club name" help="Shown to members in the app." controlId={`${ids}-name`}>
          <RowInput
            id={`${ids}-name`}
            readOnly={!canEdit}
            autoComplete="organization"
            error={errors.name?.message}
            {...form.register('name')}
          />
        </PanelRow>

        <PanelRow
          label="Brand colour"
          help="Used for buttons, links and highlights. Leave empty for the standard blue."
          controlId={`${ids}-color`}
        >
          <div className="flex w-full flex-col gap-2">
            <div className="flex gap-2">
              <input
                type="color"
                aria-label="Pick a brand colour"
                disabled={!canEdit}
                value={HEX.test(color) ? color.toLowerCase() : '#2563eb'}
                onChange={(e) => {
                  form.setValue('brandColor', e.target.value.toUpperCase(), {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }}
                className="size-11 shrink-0 cursor-pointer rounded-control border border-border-strong bg-surface p-1 disabled:cursor-not-allowed"
              />
              <RowInput
                id={`${ids}-color`}
                readOnly={!canEdit}
                placeholder="#2563EB"
                spellCheck={false}
                autoComplete="off"
                className="font-mono"
                error={errors.brandColor?.message}
                {...form.register('brandColor')}
              />
            </div>
            {adjusted ? (
              <p className="text-sm text-muted-foreground" role="status">
                To keep text readable we’ll use <Swatch color={light.primary} /> in the light theme
                and <Swatch color={dark.primary} /> in the dark theme.
              </p>
            ) : null}
          </div>
        </PanelRow>

        <PanelRow
          label="Logo"
          help="PNG, JPEG or WebP, up to 5 MB. We resize it and remove photo data."
          controlId={`${ids}-logo`}
        >
          <div className="flex w-full flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex size-16 items-center justify-center overflow-hidden rounded-control border border-border bg-surface-muted">
                {shownLogo ? (
                  <img
                    src={shownLogo}
                    alt="Club logo preview"
                    width={64}
                    height={64}
                    className="size-16 object-contain"
                  />
                ) : (
                  <span className="text-xs text-muted-foreground">No logo</span>
                )}
              </div>
              {canEdit ? (
                <>
                  <label
                    htmlFor={`${ids}-logo`}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control border border-border-strong px-3 text-sm font-medium focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring hover:bg-surface-muted"
                  >
                    <ImageUp aria-hidden="true" className="size-4" />
                    {shownLogo ? 'Replace logo' : 'Upload logo'}
                    <input
                      id={`${ids}-logo`}
                      type="file"
                      aria-label={shownLogo ? 'Replace logo' : 'Upload logo'}
                      accept="image/png,image/jpeg,image/webp"
                      aria-describedby={`${ids}-logo-help${logoError ? ` ${ids}-logo-error` : ''}`}
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        e.target.value = ''
                        if (!file) return
                        setLogoError(null)
                        setLogo({ kind: 'new', file, preview: URL.createObjectURL(file) })
                      }}
                    />
                  </label>
                  {shownLogo ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setLogoError(null)
                        setLogo({ kind: 'remove' })
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                      Remove logo
                    </Button>
                  ) : null}
                </>
              ) : null}
            </div>
            {logoError ? (
              <p id={`${ids}-logo-error`} role="alert" className="text-sm text-danger">
                {logoError}
              </p>
            ) : null}
          </div>
        </PanelRow>

        {canEdit ? <PanelFooter dirty={dirty} saving={isSubmitting} onCancel={cancel} /> : null}
      </Panel>
      <UnsavedChangesGuard when={dirty && !isSubmitting} />
    </SettingsSection>
  )
}

function Swatch({ color }: { color: string }) {
  return (
    <span className="inline-flex items-center gap-1 font-mono">
      <span
        aria-hidden="true"
        className="inline-block size-3 rounded-full border border-border"
        style={{ backgroundColor: color }}
      />
      <span>{color.toUpperCase()}</span>
    </span>
  )
}
