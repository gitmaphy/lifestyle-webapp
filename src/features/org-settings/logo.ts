/**
 * Logo checks and clean-up in the browser (CLAUDE.md §7.2). The file type is checked from its
 * first bytes, not its name; the image is redrawn on a canvas, which drops EXIF and any other
 * metadata, and is scaled to at most 512px. The bucket still refuses anything but PNG, JPEG or
 * WebP over 1 MB.
 */
export const MAX_LOGO_INPUT_BYTES = 5 * 1024 * 1024
export const MAX_LOGO_OUTPUT_BYTES = 1024 * 1024
export const LOGO_MAX_SIDE = 512

export type LogoKind = 'png' | 'jpeg' | 'webp'

/** Reads the file signature. Returns null for anything that isn't PNG, JPEG or WebP. */
export function sniffImageKind(bytes: Uint8Array): LogoKind | null {
  const at = (i: number) => bytes.at(i) ?? -1
  if (at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) return 'png'
  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return 'jpeg'
  const ascii = (from: number, to: number) =>
    String.fromCharCode(...Array.from(bytes.subarray(from, to)))
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp'
  return null
}

export type LogoProblem = 'too_large' | 'not_an_image' | 'unreadable'

export class LogoError extends Error {
  constructor(readonly problem: LogoProblem) {
    super(problem)
  }
}

export function logoProblemMessage(problem: LogoProblem): string {
  switch (problem) {
    case 'too_large':
      return 'This file is larger than 5 MB. Choose a smaller image.'
    case 'not_an_image':
      return 'Use a PNG, JPEG or WebP image.'
    case 'unreadable':
      return 'We couldn’t read this image. Try another file.'
  }
}

/** Checks and re-encodes a logo. Resolves to a clean image blob and its file extension. */
export async function prepareLogo(file: File): Promise<{ blob: Blob; ext: 'png' | 'webp' }> {
  if (file.size > MAX_LOGO_INPUT_BYTES) throw new LogoError('too_large')
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  if (!sniffImageKind(head)) throw new LogoError('not_an_image')

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new LogoError('unreadable')
  }
  const scale = Math.min(1, LOGO_MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new LogoError('unreadable')
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/webp', 0.9)
  })
  if (!blob) throw new LogoError('unreadable')
  if (blob.size > MAX_LOGO_OUTPUT_BYTES) throw new LogoError('too_large')
  // Browsers that can't write WebP fall back to PNG.
  return { blob, ext: blob.type === 'image/webp' ? 'webp' : 'png' }
}
