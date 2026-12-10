import { getSupabase } from '@/lib/supabase'

const BUCKET = 'feed'

export type FeedPost = {
  id: string
  title: string | null
  body: string
  imagePath: string | null
  imageAlt: string | null
  pinned: boolean
  archived: boolean
  createdAt: Date
  edited: boolean
  authorId: string | null
  authorName: string
}

function str(v: unknown): string | null {
  return typeof v === 'string' ? v : null
}

export async function getFeed(orgId: string, includeArchived = false): Promise<FeedPost[]> {
  const { data, error } = await getSupabase().rpc('get_feed', {
    p_org_id: orgId,
    p_include_archived: includeArchived,
  })
  if (error) throw error
  return data.map((row) => ({
    id: row.id,
    title: str(row.title),
    body: row.body,
    imagePath: str(row.image_path),
    imageAlt: str(row.image_alt),
    pinned: row.pinned,
    archived: row.archived,
    createdAt: new Date(row.created_at),
    edited: new Date(row.updated_at).getTime() - new Date(row.created_at).getTime() > 60_000,
    authorId: str(row.author_id),
    authorName: row.author_name,
  }))
}

export function photoUrl(path: string): string {
  return getSupabase().storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

export async function uploadPhoto(orgId: string, blob: Blob, ext: 'png' | 'webp'): Promise<string> {
  const path = `${orgId}/${crypto.randomUUID()}.${ext}`
  const { error } = await getSupabase()
    .storage.from(BUCKET)
    .upload(path, blob, { contentType: blob.type, upsert: false })
  if (error) throw error
  return path
}

export type PostInput = {
  title: string
  body: string
  imagePath: string | null
  imageAlt: string
}

export async function savePost(orgId: string, input: PostInput, id?: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('save_feed_post', {
    p_org_id: orgId,
    p_body: input.body.trim(),
    p_title: input.title.trim(),
    p_image_alt: input.imageAlt.trim(),
    ...(input.imagePath ? { p_image_path: input.imagePath } : {}),
    ...(id ? { p_post_id: id } : {}),
  })
  if (error) throw error
  return data
}

export async function setPostState(
  id: string,
  change: { pinned: boolean } | { archived: boolean },
): Promise<void> {
  const { error } = await getSupabase().rpc('set_feed_post_state', {
    p_post_id: id,
    ...('pinned' in change ? { p_pinned: change.pinned } : { p_archived: change.archived }),
  })
  if (error) throw error
}

export function describeFeedError(error: unknown): string {
  const read = (key: string): string => {
    const v: unknown =
      typeof error === 'object' && error !== null ? Reflect.get(error, key) : undefined
    return typeof v === 'string' ? v : ''
  }
  const code = read('code')
  const message = read('message')
  if (message && (code === '42501' || code === '22023' || code === 'P0002')) return message
  return 'Couldn’t save this. Check your connection and try again.'
}
