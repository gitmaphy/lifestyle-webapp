/**
 * Money for display (CLAUDE.md §5.3): amounts come from the database as numeric and always
 * carry the club's currency. Never used to compute a price.
 */
export function formatMoney(amount: number | string, currency: string): string {
  const value = typeof amount === 'string' ? Number(amount) : amount
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency }).format(value)
}

/** Like formatMoney, without decimals for whole amounts ("₱265", "₱265.50"). For grids. */
export function formatPrice(amount: number, currency: string): string {
  const whole = Number.isInteger(amount)
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount)
}
