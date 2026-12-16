import { zodResolver } from '@hookform/resolvers/zod'
import { TriangleExclamationPoint } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { FormField } from '@/components/ui/form-field'
import { CopyField } from '@/components/ui/settings'
import { SidePanel } from '@/components/ui/side-panel'
import { UnsavedChangesGuard } from '@/components/ui/unsaved-changes'
import type { FacilityType } from '@/features/facility-types/api'
import { describeCompanyError, type Company } from '../api'
import { useUpsertCompany } from '../hooks'
import { companyFormSchema, parseMaxUsers, slugify, type CompanyFormValues } from '../schemas'
import { CompanyLifecycle } from './CompanyLifecycle'

const DEFAULT_TIMEZONE = 'Asia/Manila'
const DEFAULT_CURRENCY = 'PHP'
const FORM_ID = 'company-form'

function timezoneOptions(allowed: readonly string[], current: string): string[] {
  return allowed.includes(current) ? [...allowed] : [current, ...allowed]
}

/** Help under a limit field: what is in use now, and that empty means no limit. */
function usageHint(used: number | undefined, noun: string): string {
  const now = used === undefined ? '' : `${String(used)} ${noun} in use now. `
  return `${now}Leave empty for no limit. Lowering it removes nothing.`
}

function defaultsFor(company: Company | null): CompanyFormValues {
  return {
    name: company?.name ?? '',
    slug: company?.slug ?? '',
    timezone: company?.timezone ?? DEFAULT_TIMEZONE,
    maxUsers: company?.maxUsers == null ? '' : String(company.maxUsers),
    maxCoaches: company?.maxCoaches == null ? '' : String(company.maxCoaches),
    maxCourts: company?.maxCourts == null ? '' : String(company.maxCourts),
    maxLessonTypes: company?.maxLessonTypes == null ? '' : String(company.maxLessonTypes),
    features: company?.enabledFeatures ?? [],
  }
}

/**
 * Create or edit a company in a side panel (CLAUDE.md §6.1). Name, time zone, limits and
 * features save together in one database transaction. Web address and currency are fixed once
 * the company exists. Lifecycle actions (suspend, archive) sit in the panel's danger zone.
 * The parent re-mounts it (via `key`) for each company, so the form always starts fresh.
 */
export function CompanyFormPanel({
  open,
  onOpenChange,
  company,
  facilityTypes,
  timezones: allowedTimezones,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** null = create a new company. */
  company: Company | null
  facilityTypes: FacilityType[]
  /** Time zones the database accepts. */
  timezones: readonly string[]
}) {
  const isNew = company === null
  const upsert = useUpsertCompany()
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [slugTouched, setSlugTouched] = useState(!isNew)
  const featuresHelpId = useId()

  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: defaultsFor(company),
  })
  const { errors, isDirty, isSubmitting } = form.formState

  // The version the form was loaded from. If the company changes elsewhere (another admin, or
  // a status change in the danger zone) while the form is untouched, reload it; if the form has
  // edits, keep the old version so the database refuses a save that would overwrite newer data.
  const loadedVersion = useRef(company?.version ?? null)
  useEffect(() => {
    if (company && company.version !== loadedVersion.current && !form.formState.isDirty) {
      loadedVersion.current = company.version
      form.reset(defaultsFor(company))
    }
  }, [company, form])

  const name = useWatch({ control: form.control, name: 'name' })
  const maxUsersText = useWatch({ control: form.control, name: 'maxUsers' })
  const timezone = useWatch({ control: form.control, name: 'timezone' })
  const timezones = useMemo(
    () => timezoneOptions(allowedTimezones, timezone),
    [allowedTimezones, timezone],
  )

  // Suggest the web address from the name until the admin edits it themselves.
  useEffect(() => {
    if (isNew && !slugTouched) {
      form.setValue('slug', slugify(name), { shouldDirty: true })
    }
  }, [form, isNew, name, slugTouched])

  const newLimit = parseMaxUsers(maxUsersText)
  const belowUsage =
    company !== null &&
    newLimit !== null &&
    Number.isInteger(newLimit) &&
    newLimit >= 1 &&
    newLimit < company.usersUsed

  const requestClose = (next: boolean) => {
    if (!next && isDirty && !isSubmitting) {
      setConfirmDiscard(true)
      return
    }
    onOpenChange(next)
  }

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null)
    try {
      await upsert.mutateAsync({
        id: company?.id ?? null,
        name: values.name,
        slug: values.slug,
        timezone: values.timezone,
        currency: company?.currency ?? DEFAULT_CURRENCY,
        maxUsers: parseMaxUsers(values.maxUsers),
        maxCoaches: parseMaxUsers(values.maxCoaches),
        maxCourts: parseMaxUsers(values.maxCourts),
        maxLessonTypes: parseMaxUsers(values.maxLessonTypes),
        features: values.features,
        expectedVersion: loadedVersion.current,
      })
      toast.success(isNew ? 'Company created' : 'Changes saved')
      form.reset(values)
      onOpenChange(false)
    } catch (error) {
      const problem = describeCompanyError(error)
      if (problem.field) {
        form.setError(problem.field, { message: problem.message }, { shouldFocus: true })
      } else {
        setFormError(problem.message)
      }
    }
  })

  const slugField = form.register('slug', {
    onChange: () => {
      setSlugTouched(true)
    },
  })

  return (
    <>
      <SidePanel
        open={open}
        onOpenChange={requestClose}
        title={isNew ? 'New company' : `Edit ${company.name}`}
        description={
          isNew
            ? 'Set up a club with its features and user limit.'
            : 'Change the details, user limit and features for this company.'
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                requestClose(false)
              }}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" form={FORM_ID} disabled={isSubmitting || (!isNew && !isDirty)}>
              {isSubmitting ? 'Saving…' : isNew ? 'Create company' : 'Save changes'}
            </Button>
          </>
        }
      >
        <form
          id={FORM_ID}
          noValidate
          onSubmit={(event) => void onSubmit(event)}
          className="flex flex-col gap-5"
        >
          {formError ? (
            <p
              role="alert"
              className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger"
            >
              {formError}
            </p>
          ) : null}

          <FormField
            label="Company name"
            autoComplete="off"
            error={errors.name?.message}
            {...form.register('name')}
          />

          {isNew ? (
            <FormField
              label="Web address"
              hint="Used in links, for example /c/club-name. It can’t change later."
              autoComplete="off"
              spellCheck={false}
              error={errors.slug?.message}
              {...slugField}
            />
          ) : (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="company-slug" className="text-sm font-medium">
                Web address
              </label>
              <p id="company-slug-help" className="text-sm text-muted-foreground">
                Fixed when the company was created.
              </p>
              <CopyField id="company-slug" value={company.slug} label="Web address" />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="company-timezone" className="text-sm font-medium">
              Time zone
            </label>
            <p id="company-timezone-help" className="text-sm text-muted-foreground">
              Booking times at this club use this time zone.
            </p>
            <select
              id="company-timezone"
              aria-describedby={
                errors.timezone
                  ? 'company-timezone-help company-timezone-error'
                  : 'company-timezone-help'
              }
              aria-invalid={errors.timezone ? true : undefined}
              className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base"
              {...form.register('timezone')}
            >
              {timezones.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
            {errors.timezone ? (
              <p id="company-timezone-error" className="text-sm text-danger">
                {errors.timezone.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-medium">Currency</p>
            <p className="text-sm text-muted-foreground">
              {company?.currency ?? DEFAULT_CURRENCY} · Prices and payments use this currency. It
              can’t change later.
            </p>
          </div>

          <FormField
            label="Max users"
            hint="Everyone added to the company counts. Leave empty for no limit."
            inputMode="numeric"
            autoComplete="off"
            error={errors.maxUsers?.message}
            {...form.register('maxUsers')}
          />
          {/* Always mounted so screen readers announce the warning when it appears. */}
          <div role="status" className="-mt-3 empty:hidden">
            {belowUsage ? (
              <p className="flex gap-2 rounded-control bg-warning-soft px-3 py-2 text-sm text-warning">
                <TriangleExclamationPoint aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>
                  This company already has {company.usersUsed} users. Lowering the limit to{' '}
                  {newLimit} won’t remove anyone. It only stops new users being added.
                </span>
              </p>
            ) : null}
          </div>

          <FormField
            label="Max coaches"
            hint={usageHint(company?.coachesUsed, 'coaches')}
            inputMode="numeric"
            autoComplete="off"
            error={errors.maxCoaches?.message}
            {...form.register('maxCoaches')}
          />
          <FormField
            label="Max courts and areas"
            hint={usageHint(company?.courtsUsed, 'courts and areas')}
            inputMode="numeric"
            autoComplete="off"
            error={errors.maxCourts?.message}
            {...form.register('maxCourts')}
          />
          <FormField
            label="Max lesson types"
            hint={usageHint(company?.lessonTypesUsed, 'lesson types')}
            inputMode="numeric"
            autoComplete="off"
            error={errors.maxLessonTypes?.message}
            {...form.register('maxLessonTypes')}
          />

          <fieldset aria-describedby={featuresHelpId} className="flex flex-col gap-2">
            <legend className="text-sm font-medium">Features</legend>
            <p id={featuresHelpId} className="text-sm text-muted-foreground">
              The club only sees the features you turn on. Turning one off hides it and keeps its
              data.
            </p>
            {facilityTypes.length === 0 ? (
              <p className="text-sm text-muted-foreground">No features are available yet.</p>
            ) : (
              facilityTypes.map((type) => (
                <label
                  key={type.key}
                  className="flex min-h-11 items-center gap-3 rounded-control border border-border px-3 text-sm"
                >
                  <input
                    type="checkbox"
                    value={type.key}
                    className="size-4 accent-primary"
                    {...form.register('features')}
                  />
                  {type.name}
                </label>
              ))
            )}
          </fieldset>
        </form>

        {company ? <CompanyLifecycle company={company} /> : null}
      </SidePanel>

      <UnsavedChangesGuard when={isDirty && !isSubmitting} />

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard changes?"
        description="Your changes to this company haven’t been saved."
        confirmLabel="Discard changes"
        tone="danger"
        onConfirm={() => {
          setConfirmDiscard(false)
          form.reset(defaultsFor(company))
          onOpenChange(false)
        }}
      />
    </>
  )
}
