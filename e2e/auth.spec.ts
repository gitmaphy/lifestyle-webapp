import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { resetSuperAdminMfa } from './support/local-db'
import { totp } from './support/totp'

// Seeded local test accounts (supabase/seed.sql). Test-only password, local stack only.
const PASSWORD = 'LocalOnly-Test1'

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(results.violations).toEqual([])
}

test('sign-in page is accessible and has no sign-up', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible()
  await expect(page.getByText('Ask your club to add you.')).toBeVisible()
  await expectNoAxeViolations(page)
})

test('a wrong password shows one generic message', async ({ page }) => {
  await page.goto('/login')
  await signIn(page, 'member-a@example.test', 'WrongPassword1')
  await expect(page.getByRole('alert')).toHaveText(
    'That email and password don’t match. Check them and try again.',
  )
  await expectNoAxeViolations(page)
})

test('a member lands in their club and can sign out', async ({ page }) => {
  await page.goto('/login')
  await signIn(page, 'member-a@example.test')
  await expect(page).toHaveURL(/\/c\/club-a$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Club A' })).toBeVisible()

  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible()
})

test('a member cannot open the console or the super admin area', async ({ page }) => {
  await page.goto('/login')
  await signIn(page, 'member-a@example.test')
  await expect(page).toHaveURL(/\/c\/club-a$/)

  await page.goto('/app/club-a')
  await expect(page).toHaveURL(/\/c\/club-a$/)

  await page.goto('/admin')
  await expect(page).toHaveURL(/\/c\/club-a$/)

  await page.goto('/c/club-b')
  await expect(
    page.getByRole('heading', { name: 'You don’t have access to this club' }),
  ).toBeVisible()
})

test('an owner lands in the club console', async ({ page }) => {
  await page.goto('/login')
  await signIn(page, 'owner-a@example.test')
  await expect(page).toHaveURL(/\/app\/club-a$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Club A console' })).toBeVisible()
})

test('a user in two clubs picks one', async ({ page }) => {
  await page.goto('/login')
  await signIn(page, 'multi@example.test')
  await expect(page.getByRole('heading', { name: 'Choose a club' })).toBeVisible()
  await expectNoAxeViolations(page)
  await page.getByRole('link', { name: /Club B/ }).click()
  await expect(page).toHaveURL(/\/c\/club-b$/)
})

test('a user with no club sees the no-access page', async ({ page }) => {
  await page.goto('/login')
  await signIn(page, 'nobody@example.test')
  await expect(page.getByRole('heading', { name: 'No club access yet' })).toBeVisible()
})

test('a suspended club shows the neutral unavailable page', async ({ page }) => {
  await page.goto('/login')
  await signIn(page, 'paused@example.test')
  await expect(
    page.getByRole('heading', { name: 'This club is temporarily unavailable' }),
  ).toBeVisible()
})

test('a deep link is kept through sign-in', async ({ page }) => {
  await page.goto('/c/club-a/book')
  await expect(page).toHaveURL(/\/login\?next=/)
  await signIn(page, 'member-a@example.test')
  await expect(page).toHaveURL(/\/c\/club-a\/book$/)
})

test('the super admin must set up MFA before reaching /admin', async ({ page, isMobile }) => {
  test.skip(isMobile, 'one MFA enrolment per run (the factor is shared across projects)')
  // Reset inside the test so retries also start from the set-up screen.
  test.skip(!resetSuperAdminMfa(), 'needs the local Supabase stack')
  // Deep link while signed out: kept through sign-in and the MFA step.
  await page.goto('/admin/companies')
  await signIn(page, 'super@example.test')

  await expect(page).toHaveURL(/\/mfa\?next=%2Fadmin%2Fcompanies$/)
  await expect(page.getByRole('heading', { name: 'Set up two-step sign-in' })).toBeVisible()
  await expectNoAxeViolations(page)

  const secret = (await page.getByTestId('totp-secret').textContent()) ?? ''
  await page.getByLabel('6-digit code').fill('000000')
  await page.getByRole('button', { name: 'Verify' }).click()
  await expect(page.getByRole('alert')).toContainText('That code didn’t work')

  await page.getByLabel('6-digit code').fill(totp(secret))
  await page.getByRole('button', { name: 'Verify' }).click()
  await expect(page).toHaveURL(/\/admin\/companies$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Companies' })).toBeVisible()
})
