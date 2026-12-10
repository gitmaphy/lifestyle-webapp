import { useId, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { SidePanel } from '@/components/ui/side-panel'
import { describeFeedError, photoUrl, uploadPhoto, type FeedPost } from '../api'
import { PhotoError, photoProblemMessage, preparePhoto } from '../image'
import { useSavePost } from '../hooks'

/** Staff: write or edit a post. Plain text with links, and one optional photo. */
export function PostPanel({
  orgId,
  post,
  onClose,
}: {
  orgId: string
  post: FeedPost | null
  onClose: () => void
}) {
  const id = useId().replace(/:/g, '')
  const [title, setTitle] = useState(post?.title ?? '')
  const [body, setBody] = useState(post?.body ?? '')
  const [imagePath, setImagePath] = useState<string | null>(post?.imagePath ?? null)
  const [imageAlt, setImageAlt] = useState(post?.imageAlt ?? '')
  const [uploading, setUploading] = useState(false)
  const [errors, setErrors] = useState<{
    body?: string | undefined
    alt?: string | undefined
    photo?: string | undefined
  }>({})
  const save = useSavePost(orgId)
  const busy = uploading || save.isPending

  async function pickPhoto(file: File | undefined) {
    if (!file) return
    setErrors((e) => ({ ...e, photo: undefined }))
    setUploading(true)
    try {
      const { blob, ext } = await preparePhoto(file)
      setImagePath(await uploadPhoto(orgId, blob, ext))
    } catch (e) {
      setErrors((x) => ({
        ...x,
        photo:
          e instanceof PhotoError
            ? photoProblemMessage(e.problem)
            : 'We couldn’t upload this photo. Try again.',
      }))
    } finally {
      setUploading(false)
    }
  }

  function submit() {
    const next: { body?: string; alt?: string } = {}
    if (!body.trim()) next.body = 'Write something for members to read.'
    else if (body.length > 5000) next.body = 'Keep it under 5,000 characters.'
    if (imagePath && !imageAlt.trim()) next.alt = 'Describe the photo for people who can’t see it.'
    setErrors((e) => ({ ...e, ...next }))
    if (next.body || next.alt) return
    save.mutate(
      { input: { title, body, imagePath, imageAlt }, ...(post ? { id: post.id } : {}) },
      {
        onSuccess: () => {
          toast.success(post ? 'Post updated' : 'Posted to the feed')
          onClose()
        },
      },
    )
  }

  return (
    <SidePanel
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
      title={post ? 'Edit post' : 'New post'}
      description="Members see it on the Feed tab. Links start with https://."
      footer={
        <>
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy} onClick={submit}>
            {save.isPending ? 'Posting…' : post ? 'Save post' : 'Post'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {save.isError ? (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {describeFeedError(save.error)}
          </p>
        ) : null}
        <FormField
          label="Title (optional)"
          maxLength={120}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
          }}
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-body`} className="text-sm font-medium">
            Message
          </label>
          <textarea
            id={`${id}-body`}
            rows={6}
            maxLength={5000}
            value={body}
            aria-invalid={errors.body ? true : undefined}
            aria-describedby={errors.body ? `${id}-body-error` : undefined}
            onChange={(e) => {
              setBody(e.target.value)
            }}
            className="rounded-control border border-border-strong bg-surface px-3 py-2 text-sm"
          />
          {errors.body ? (
            <p id={`${id}-body-error`} className="text-sm text-danger">
              {errors.body}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-photo`} className="text-sm font-medium">
            Photo (optional)
          </label>
          <p id={`${id}-photo-help`} className="text-sm text-muted-foreground">
            JPG, PNG or WebP up to 5 MB. Location data is removed.
          </p>
          <input
            id={`${id}-photo`}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={busy}
            aria-describedby={
              errors.photo ? `${id}-photo-help ${id}-photo-error` : `${id}-photo-help`
            }
            onChange={(e) => {
              void pickPhoto(e.target.files?.[0])
            }}
            className="text-sm"
          />
          {uploading ? (
            <p role="status" className="text-sm text-muted-foreground">
              Uploading photo…
            </p>
          ) : null}
          {errors.photo ? (
            <p id={`${id}-photo-error`} role="alert" className="text-sm text-danger">
              {errors.photo}
            </p>
          ) : null}
          {imagePath ? (
            <div className="flex flex-col gap-2">
              <img
                src={photoUrl(imagePath)}
                alt=""
                className="aspect-video w-full rounded-panel bg-surface-muted object-cover"
              />
              <Button
                variant="ghost"
                size="sm"
                className="w-fit"
                onClick={() => {
                  setImagePath(null)
                  setImageAlt('')
                }}
              >
                Remove photo
              </Button>
            </div>
          ) : null}
        </div>
        {imagePath ? (
          <FormField
            label="Photo description"
            hint="Read aloud to people using a screen reader."
            maxLength={200}
            value={imageAlt}
            error={errors.alt}
            onChange={(e) => {
              setImageAlt(e.target.value)
            }}
          />
        ) : null}
      </div>
    </SidePanel>
  )
}
