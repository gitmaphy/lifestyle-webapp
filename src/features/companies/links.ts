/** Full addresses of a company's member app and staff console (sign-in comes first). */
export function companyLinks(origin: string, slug: string) {
  return { member: `${origin}/c/${slug}`, console: `${origin}/app/${slug}` }
}
