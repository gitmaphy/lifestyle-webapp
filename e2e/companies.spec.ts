import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type Page } from '@playwright/test'
import {
  addSeedUserToCompany,
  deleteCompany,
  localDbAvailable,
  resetSuperAdminMfa,
  SEED_USERS,
} from './support/local-db'
import { totp } from './support/totp'

// Seeded local test accounts (supabase/seed.sql). Test-only password, local stack only.
const PASSWORD = 'LocalOnly-Test1'

async function signIn(page: Page, email: string) {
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

/** Signs in the E2E super admin (ops@) with a fresh MFA set-up and opens a page. */
async function signInSuperAdmin(page: Page, path: string) {
  expect(resetSuperAdminMfa(SEED_USERS.ops)).toBe(true)
  await page.goto(path)
  await signIn(page, 'ops@example.test')
  await expect(page.getByRole('heading', { name: 'Set up two-step sign-in' })).toBeVisible()
  const secret = (await page.getByTestId('totp-secret').textContent()) ?? ''
  await page.getByLabel('6-digit code').fill(totp(secret))
  await page.getByRole('button', { name: 'Verify' }).click()
}

async function signedInPage(browser: Browser, email: string, path: string): Promise<Page> {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(path)
  await signIn(page, email)
  return page
}

// One super admin account drives this file, so its tests run in order on one project.
test.describe.configure({ mode: 'serial' })

test.describe('super admin companies', () => {
  const stamp = Date.now().toString(36)
  const name = `E2E Tennis ${stamp}`
  const slug = `e2e-tennis-${stamp}`

  test.skip(({ isMobile }) => isMobile, 'one super admin MFA enrolment per run (desktop only)')
  test.skip(() => !localDbAvailable(), 'needs the local Supabase stack')

  test.afterAll(() => {
    if (localDbAvailable()) deleteCompany(slug)
  })

  test('create a tennis-only company; its console shows tennis only; suspend blocks members', async ({
    page,
    browser,
  }) => {
    await signInSuperAdmin(page, '/admin/companies')
    await expect(page).toHaveURL(/\/admin\/companies$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Companies' })).toBeVisible()
    await expect(page.getByRole('table', { name: 'Companies' })).toBeVisible()
    await expectNoAxeViolations(page)

    // Create the company with Tennis only.
    await page.getByRole('button', { name: 'New company' }).first().click()
    const panel = page.getByRole('dialog', { name: 'New company' })
    await panel.getByLabel('Company name').fill(name)
    await expect(panel.getByLabel(/Web address/)).toHaveValue(slug)
    await panel.getByLabel(/Max users/).fill('5')
    await panel.getByRole('group', { name: 'Features' }).getByLabel('Tennis').check()
    await expectNoAxeViolations(page)
    await panel.getByRole('button', { name: 'Create company' }).click()
    await expect(page.getByText('Company created')).toBeVisible()

    const row = page.getByRole('row').filter({ hasText: slug })
    await expect(row).toContainText('Tennis')
    await expect(row).not.toContainText('Gym')
    await expect(row).toContainText('0 / 5')

    // Session 007 adds users from the console; until then the test adds them in the database.
    addSeedUserToCompany(SEED_USERS.e2eOwner, slug, 'owner')
    addSeedUserToCompany(SEED_USERS.e2eMember, slug, 'member')

    const owner = await signedInPage(browser, 'e2e-owner@example.test', '/login')
    await expect(owner).toHaveURL((url) => url.pathname === `/app/${slug}`)
    const nav = owner.getByRole('navigation', { name: /Club console/ })
    await expect(nav.getByRole('link', { name: 'Tennis' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Gym' })).toHaveCount(0)
    await expect(nav.getByRole('link', { name: 'Pickleball' })).toHaveCount(0)
    await owner.goto(`/app/${slug}/facilities/gym`)
    await expect(
      owner.getByRole('heading', { level: 1, name: 'Feature not available' }),
    ).toBeVisible()
    await expect(owner.getByText('This feature isn’t turned on for your club')).toBeVisible()

    const member = await signedInPage(browser, 'e2e-member@example.test', '/login')
    await expect(member).toHaveURL((url) => url.pathname === `/c/${slug}`)

    // Suspend: confirm, then the member sees the neutral unavailable page.
    await row.getByRole('button', { name: `Edit ${name}` }).click()
    const edit = page.getByRole('dialog', { name: `Edit ${name}` })
    await edit.getByRole('button', { name: 'Suspend company' }).click()
    const confirm = page.getByRole('alertdialog', { name: `Suspend ${name}?` })
    await expectNoAxeViolations(page)
    await confirm.getByRole('button', { name: 'Suspend company' }).click()
    await expect(page.getByText('Company suspended')).toBeVisible()
    await expect(edit.getByText('This company is suspended.')).toBeVisible()

    await member.reload()
    await expect(
      member.getByRole('heading', { name: 'This club is temporarily unavailable' }),
    ).toBeVisible()

    // Reactivate restores access with nothing lost.
    await edit.getByRole('button', { name: 'Reactivate company' }).click()
    await page
      .getByRole('alertdialog', { name: `Reactivate ${name}?` })
      .getByRole('button', { name: 'Reactivate company' })
      .click()
    await expect(page.getByText('Company reactivated')).toBeVisible()
    await member.reload()
    await expect(member).toHaveURL((url) => url.pathname === `/c/${slug}`)
    await expect(member.getByRole('heading', { level: 1, name })).toBeVisible()

    await owner.context().close()
    await member.context().close()
  })

  test('the companies list works on a 360px phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await signInSuperAdmin(page, '/admin/companies')
    await expect(page.getByRole('heading', { level: 1, name: 'Companies' })).toBeVisible()
    await expect(page.getByRole('row').filter({ hasText: slug })).toBeVisible()
    await expectNoAxeViolations(page)
  })
})
