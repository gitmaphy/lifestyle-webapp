import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Seeded local test accounts (supabase/seed.sql). Test-only password, local stack only.
const PASSWORD = 'LocalOnly-Test1'

async function signIn(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(results.violations).toEqual([])
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

for (const theme of ['light', 'dark'] as const) {
  test(`UI kit has no accessibility violations in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((value) => {
      window.localStorage.setItem('lc-theme', value)
    }, theme)
    await page.goto('/ui-kit')
    await expect(
      page.getByRole('heading', { level: 1, name: 'UI kit (sample data)' }),
    ).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await page.getByRole('button', { name: 'View data' }).first().click()
    // Clicking scrolled the page; content under the sticky top bar would be scored as an
    // overlapping target, which is a scroll position, not a layout problem.
    await page.evaluate(() => {
      window.scrollTo(0, 0)
    })
    await expectNoAxeViolations(page)
  })
}

test('the theme choice survives a reload', async ({ page }) => {
  await signIn(page, 'member-a@example.test')
  await expect(page.getByRole('heading', { level: 1, name: 'Club A' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  await page.getByRole('button', { name: 'Theme' }).click()
  await page.getByRole('menuitemradio', { name: 'Dark' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expectNoAxeViolations(page)
})

test('member app fits a 360px phone with a bottom tab bar', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await signIn(page, 'member-a@example.test')
  await expect(page.getByRole('heading', { level: 1, name: 'Club A' })).toBeVisible()
  await expectNoHorizontalScroll(page)

  const tabs = page.getByRole('navigation', { name: 'Club' })
  await tabs.getByRole('link', { name: 'My bookings' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'My bookings' })).toBeFocused()
  await expectNoAxeViolations(page)
})

test('club console: navigate by rail, search with Ctrl+K, settings pattern', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'the icon rail and keyboard shortcut are desktop features')
  await signIn(page, 'owner-a@example.test')
  await expect(page.getByRole('heading', { level: 1, name: 'Club A console' })).toBeVisible()
  await expectNoAxeViolations(page)

  await page
    .getByRole('navigation', { name: 'Club console' })
    .getByRole('link', { name: 'Members' })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: 'Members' })).toBeFocused()

  await page.keyboard.press('Control+k')
  const palette = page.getByRole('dialog', { name: 'Search and go to' })
  await expect(palette).toBeVisible()
  await page.keyboard.type('sett')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/app\/club-a\/settings$/)
  await expect(page.getByRole('heading', { level: 1, name: 'General' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Club ID' })).toHaveValue('club-a')
  await expectNoAxeViolations(page)
})

test('club console fits a 360px phone with a menu drawer', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await signIn(page, 'owner-a@example.test')
  await expect(page.getByRole('heading', { level: 1, name: 'Club A console' })).toBeVisible()
  await expectNoHorizontalScroll(page)

  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'General' })).toBeVisible()
  await expectNoHorizontalScroll(page)
})
