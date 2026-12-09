import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { FormField } from '@/components/ui/form-field'
import { describeFacilityError, type Facility } from '../api'
import { useCreateFacility, useUpdateFacility } from '../hooks'
import { facilitySchema } from '../schemas'
import { PanelForm } from './PanelForm'

type Values = z.input<typeof facilitySchema>

/** Create or edit a facility (name, location). The type comes from the page. */
export function FacilityPanel({
  orgId,
  facilityType,
  typeName,
  facility,
  onClose,
  onCreated,
}: {
  orgId: string
  facilityType: string
  typeName: string
  facility?: Facility
  onClose: () => void
  onCreated?: (id: string) => void
}) {
  const create = useCreateFacility(orgId, facilityType)
  const update = useUpdateFacility()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<Values, unknown, z.output<typeof facilitySchema>>({
    resolver: zodResolver(facilitySchema),
    defaultValues: { name: facility?.name ?? '', location: facility?.location ?? '' },
  })
  const { errors, isDirty, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null)
    try {
      if (facility) {
        await update.mutateAsync({ id: facility.id, ...values })
        toast.success('Changes saved')
        form.reset(values)
        onClose()
      } else {
        const id = await create.mutateAsync(values)
        toast.success(`${values.name} added`)
        form.reset(values)
        onClose()
        onCreated?.(id)
      }
    } catch (error) {
      setFormError(describeFacilityError(error))
    }
  })

  return (
    <PanelForm
      formId="facility-form"
      title={facility ? `Edit ${facility.name}` : `Add a ${typeName.toLowerCase()} facility`}
      description="A facility is a building or area of your club, for example “Main hall”."
      submitLabel={facility ? 'Save changes' : 'Add facility'}
      pendingLabel="Saving…"
      isDirty={isDirty}
      isSubmitting={isSubmitting}
      formError={formError}
      onSubmit={(event) => void onSubmit(event)}
      onClose={onClose}
    >
      <FormField
        label="Name"
        autoComplete="off"
        error={errors.name?.message}
        {...form.register('name')}
      />
      <FormField
        label="Location (optional)"
        hint="Where members find it, for example “Level 2, east wing”."
        autoComplete="off"
        error={errors.location?.message}
        {...form.register('location')}
      />
    </PanelForm>
  )
}
