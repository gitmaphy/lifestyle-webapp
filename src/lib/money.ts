/**
 * Money for display (CLAUDE.md §5.3): amounts come from the database as numeric and always
 * carry the club's currency. Never used to compute a price.
 */
export function formatMoney(amount: number | string, currency: string): string {
  const value = typeof amount === 'string' ? Number(amount) : amount
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency }).format(value)
}
