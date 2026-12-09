import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { FormField } from '@/components/ui/form-field'
import {
  cleanAttributes,
  type FacilityTypeConfig,
  type ResourceAttribute,
} from '@/features/facility-types/config'
import { describeFacilityError, type Facility, type Resource } from '../api'
import { useCreateResource, useUpdateResource } from '../hooks'
import { resourceNameSchema } from '../schemas'
import { PanelForm } from './PanelForm'

// Details are kept as strings in the form ('' = not set, 'true'/'false' for yes/no).
const formSchema = z.object({ name: resourceNameSchema, details: z.record(z.string(), z.string()) })
type Values = z.input<typeof formSchema>

function toFormValue(attribute: ResourceAttribute, value: unknown): string {
  switch (attribute.type) {
    case 'boolean':
      return typeof value === 'boolean' ? String(value) : ''
    case 'select':
      return typeof value === 'string' ? value : ''
  }
}

function fromForm(config: FacilityTypeConfig, details: Record<string, string>) {
  const raw: Record<string, unknown> = {}
  for (const attribute of config.attributes) {
    const value = Object.entries(details).find(([key]) => key === attribute.key)?.[1] ?? ''
    if (value === '') continue
    raw[attribute.key] = attribute.type === 'boolean' ? value === 'true' : value
  }
  return cleanAttributes(config, raw)
}

/**
 * Add or edit a court (or studio, area…). The fields come from the facility type's config, so a
 * new type needs no code (ADR-013).
 */
export function ResourcePanel({
  facility,
  config,
  resource,
  nextSortOrder,
  onClose,
}: {
  facility: Facility
  config: FacilityTypeConfig
  resource?: Resource
  nextSortOrder: number
  onClose: () => void
}) {
  const noun = config.resource.singular
  const create = useCreateResource(facility)
  const update = useUpdateResource()
  const idPrefix = useId().replace(/:/g, '')
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<Values, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: resource?.name ?? '',
      details: Object.fromEntries(
        config.attributes.map((a) => [
          a.key,
          toFormValue(
            a,
            resource
              ? Object.entries(resource.attributes).find(([k]) => k === a.key)?.[1]
              : undefined,
          ),
        ]),
      ),
    },
  })
  const { errors, isDirty, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null)
    const input = { name: values.name, attributes: fromForm(config, values.details) }
    try {
      if (resource) {
        await update.mutateAsync({ id: resource.id, ...input })
        toast.success('Changes saved')
      } else {
        await create.mutateAsync({ input, sortOrder: nextSortOrder })
        toast.success(`${values.name} added`)
      }
      form.reset(values)
      onClose()
    } catch (error) {
      const message = describeFacilityError(error)
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === '23505'
      ) {
        form.setError('name', { message }, { shouldFocus: true })
      } else {
        setFormError(message)
      }
    }
  })

  return (
    <PanelForm
      formId="resource-form"
      title={resource ? `Edit ${resource.name}` : `Add a ${noun.toLowerCase()}`}
      description={`In ${facility.name}.`}
      submitLabel={resource ? 'Save changes' : `Add ${noun.toLowerCase()}`}
      pendingLabel="Saving…"
      isDirty={isDirty}
      isSubmitting={isSubmitting}
      formError={formError}
      onSubmit={(event) => void onSubmit(event)}
      onClose={onClose}
    >
      <FormField
        label="Name"
        hint={`For example “${noun} 1”. Members see this name when they book.`}
        autoComplete="off"
        error={errors.name?.message}
        {...form.register('name')}
      />
      {config.attributes.map((attribute) => {
        const id = `${idPrefix}-${attribute.key}`
        return (
          <div key={attribute.key} className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-medium">
              {attribute.label}
            </label>
            <select
              id={id}
              className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base"
              {...form.register(`details.${attribute.key}`)}
            >
              <option value="">Not set</option>
              {attribute.type === 'boolean' ? (
                <>
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </>
              ) : (
                attribute.options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))
              )}
            </select>
          </div>
        )
      })}
    </PanelForm>
  )
}
