import { sniffImageKind } from '@/features/org-settings/logo'

/**
 * Feed photos are checked by their first bytes and redrawn on a canvas, which drops EXIF
 * (location) and other metadata, then scaled to at most 1600px (CLAUDE.md §7.2).
 */
export const MAX_PHOTO_INPUT_BYTES = 5 * 1024 * 1024
export const MAX_PHOTO_OUTPUT_BYTES = 2 * 1024 * 1024
const MAX_SIDE = 1600

export class PhotoError extends Error {
  constructor(readonly problem: 'too_large' | 'not_an_image' | 'unreadable') {
    super(problem)
  }
}

export function photoProblemMessage(problem: PhotoError['problem']): string {
  switch (problem) {
    case 'too_large':
      return 'This photo is larger than 5 MB. Choose a smaller one.'
    case 'not_an_image':
      return 'Use a JPG, PNG or WebP photo.'
    case 'unreadable':
      return 'We couldn’t read this photo. Try another file.'
  }
}

export async function preparePhoto(file: File): Promise<{ blob: Blob; ext: 'png' | 'webp' }> {
  if (file.size > MAX_PHOTO_INPUT_BYTES) throw new PhotoError('too_large')
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  if (!sniffImageKind(head)) throw new PhotoError('not_an_image')
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new PhotoError('unreadable')
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new PhotoError('unreadable')
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/webp', 0.85)
  })
  if (!blob) throw new PhotoError('unreadable')
  if (blob.size > MAX_PHOTO_OUTPUT_BYTES) throw new PhotoError('too_large')
  return { blob, ext: blob.type === 'image/webp' ? 'webp' : 'png' }
}
