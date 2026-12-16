import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test'
import {
  deleteCompany,
  deleteInvitedUsers,
  localDbAvailable,
  removeSeedUserMemberships,
  resetSuperAdminMfa,
  SEED_USERS,
  supportVisitsFor,
} from './support/local-db'
import { totp } from './support/totp'
import { decryptBackup } from '../supabase/functions/_shared/backup-crypto'

// Seeded local test accounts (supabase/seed.sql). Test-only password, local stack only.
const PASSWORD = 'LocalOnly-Test1'

async function signIn(page: Page, email: string) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

async function expectNoAxeViolations(page: Page) {
  // Let entrance fades finish so colours are measured as people see them. Cards start their
  // fade a moment after they load, so wait until nothing has moved for 300 ms.
  await page.evaluate(async () => {
    let quietSince = performance.now()
    while (performance.now() - quietSince < 300) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      if (document.getAnimations().some((animation) => animation.playState === 'running')) {
        quietSince = performance.now()
      }
    }
  })
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    // Toasts stacked behind the front one are hidden by fading out; axe can catch them
    // mid-fade. The front toast (the one people read) is still checked.
    .exclude('[data-sonner-toast][data-front="false"]')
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

// 1×1 PNG used as a test logo.
const TINY_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

/** The brand colour the page is using (CSS variable on <html>), lower case. */
async function primaryColor(page: Page): Promise<string> {
  const value = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--primary'),
  )
  return value.trim().toLowerCase()
}

async function addPerson(page: Page, fullName: string, email: string, role: string) {
  await page.getByRole('button', { name: 'Add person' }).first().click()
  const panel = page.getByRole('dialog', { name: 'Add a person' })
  await panel.getByLabel('Full name').fill(fullName)
  await panel.getByLabel('Email').fill(email)
  await panel.getByLabel('Role').selectOption({ label: role })
  await panel.getByRole('button', { name: 'Add person' }).click()
}

async function signedInPage(browser: Browser, email: string, path: string): Promise<Page> {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(path)
  await signIn(page, email)
  return page
}

/** A club date (Asia/Manila, no daylight saving) `days` from today, as yyyy-MM-dd. */
function clubDate(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toLocaleDateString('en-CA', {
    timeZone: 'Asia/Manila',
  })
}

// One super admin account drives this file, so its tests run in order on one project.
test.describe.configure({ mode: 'serial' })

test.describe('super admin companies', () => {
  const stamp = Date.now().toString(36)
  const name = `E2E Tennis ${stamp}`
  const slug = `e2e-tennis-${stamp}`

  test.skip(({ isMobile }) => isMobile, 'one super admin MFA enrolment per run (desktop only)')
  test.skip(() => !localDbAvailable(), 'needs the local Supabase stack')

  // These tests are skipped on the mobile project, but its hooks would still run there in
  // parallel and remove the desktop run's club members mid-test, so they run on desktop only.
  const desktopOnly = (browserName: string, info: TestInfo) =>
    browserName === 'chromium' && info.project.use.isMobile !== true && localDbAvailable()

  test.beforeAll(({ browserName }, info) => {
    if (desktopOnly(browserName, info))
      removeSeedUserMemberships(SEED_USERS.e2eOwner, SEED_USERS.e2eMember, SEED_USERS.e2eCoach)
  })

  test.afterAll(({ browserName }, info) => {
    if (!desktopOnly(browserName, info)) return
    deleteCompany(slug)
    deleteInvitedUsers()
  })

  test('create a tennis-only company; its console shows tennis only; suspend blocks members', async ({
    page,
    browser,
  }) => {
    await signInSuperAdmin(page, '/admin/companies')
    await expect(page).toHaveURL(/\/admin\/companies$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Companies' })).toBeVisible()
    await expect(page.getByRole('table', { name: 'Companies' })).toBeVisible()
    // The button fades in from disabled once the feature list loads; check colours after.
    await expect(page.getByRole('button', { name: 'New company' })).toBeEnabled()
    await expectNoAxeViolations(page)

    // Create the company with Tennis only.
    await page.getByRole('button', { name: 'New company' }).first().click()
    const panel = page.getByRole('dialog', { name: 'New company' })
    await panel.getByLabel('Company name').fill(name)
    await expect(panel.getByLabel(/Web address/)).toHaveValue(slug)
    await panel.getByLabel(/Max users/).fill('2')
    await panel.getByRole('group', { name: 'Features' }).getByLabel('Tennis').check()
    await expectNoAxeViolations(page)
    await panel.getByRole('button', { name: 'Create company' }).click()
    await expect(page.getByText('Company created')).toBeVisible()

    const row = page.getByRole('row').filter({ hasText: slug })
    await expect(row).toContainText('Tennis')
    await expect(row).not.toContainText('Gym')
    await expect(row).toContainText('0 / 2')

    // Add two existing accounts (owner, member) through the Edge Function; the third is refused.
    await row.getByRole('link', { name: `Users of ${name}` }).click()
    await expect(page.getByRole('heading', { level: 1, name: `${name} users` })).toBeVisible()
    await expect(page.getByText('No people yet')).toBeVisible()
    await addPerson(page, 'E2E Owner', 'e2e-owner@example.test', 'Owner')
    await expect(page.getByText('E2E Owner added to ' + name)).toBeVisible()
    await addPerson(page, 'E2E Member', 'e2e-member@example.test', 'Member')
    await expect(page.getByText('E2E Member added to ' + name)).toBeVisible()
    await expect(page.getByText(/2\s*of\s*2 users/)).toBeVisible()
    await expect(page.getByText('Limit reached')).toBeVisible()
    await expectNoAxeViolations(page)

    await addPerson(page, 'E2E Extra', `e2e-invite-${stamp}@example.test`, 'Coach')
    const addPanel = page.getByRole('dialog', { name: 'Add a person' })
    await expect(addPanel.getByRole('alert')).toContainText(
      'This company has reached its 2-user limit.',
    )
    await expectNoAxeViolations(page)
    await addPanel.getByRole('button', { name: 'Cancel' }).click()
    await page
      .getByRole('alertdialog', { name: 'Discard this person?' })
      .getByRole('button', { name: 'Discard' })
      .click()
    await page.getByRole('link', { name: 'All companies' }).click()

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

    // ADR-031: the owner manages their team within the limits; owners are platform-admin only.
    await owner.goto(`/app/${slug}/settings/staff`)
    await expect(owner.getByRole('heading', { level: 1, name: 'Staff & roles' })).toBeVisible()
    await expect(owner.getByText('E2E Member')).toBeVisible()
    await expect(owner.getByText(/2\s*of\s*2 people/)).toBeVisible()
    await expectNoAxeViolations(owner)
    await owner.getByRole('button', { name: 'Add person' }).first().click()
    const ownerAddPanel = owner.getByRole('dialog', { name: 'Add a person' })
    await expect(ownerAddPanel.getByRole('option', { name: 'Owner' })).toHaveCount(0)
    await ownerAddPanel.getByLabel('Full name').fill('E2E Extra')
    await ownerAddPanel.getByLabel('Email').fill('e2e-extra@example.test')
    await ownerAddPanel.getByRole('button', { name: 'Add person' }).click()
    // The club is full (2 of 2), so the database refuses before any invite is sent.
    await expect(ownerAddPanel.getByRole('alert')).toContainText('reached its 2-user limit')
    await expectNoAxeViolations(owner)
    await ownerAddPanel.getByRole('button', { name: 'Cancel' }).click()
    await owner.getByRole('alertdialog').getByRole('button', { name: 'Discard' }).click()

    // Session 008: the owner brands the club; the member app picks it up.
    await owner.goto(`/app/${slug}/settings`)
    await expect(owner.getByRole('heading', { level: 1, name: 'General' })).toBeVisible()
    await owner.getByLabel('Brand colour', { exact: true }).fill('#16A34A')
    await owner.getByLabel(/Upload logo/).setInputFiles({
      name: 'logo.png',
      mimeType: 'image/png',
      buffer: Buffer.from(TINY_PNG, 'base64'),
    })
    await expect(owner.getByRole('img', { name: 'Club logo preview' })).toBeVisible()
    await expectNoAxeViolations(owner)
    await owner.getByRole('button', { name: 'Save changes' }).first().click()
    await expect(owner.getByText('Changes saved')).toBeVisible()
    // #16A34A is too light on white, so the light theme uses the darkened #117E39.
    await expect.poll(() => primaryColor(owner)).toBe('#117e39')

    await owner.goto(`/app/${slug}/settings/booking`)
    await owner.getByLabel('Booking window').fill('30')
    await owner.getByRole('button', { name: 'Save changes' }).click()
    await expect(owner.getByText('Changes saved')).toBeVisible()
    await expectNoAxeViolations(owner)

    const member = await signedInPage(browser, 'e2e-member@example.test', '/login')
    await expect(member).toHaveURL((url) => url.pathname === `/c/${slug}`)
    await expect.poll(() => primaryColor(member)).toBe('#117e39')
    await expect(member.locator('header img')).toBeVisible()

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

  test('facilities: a pickleball hall with 4 courts hides when the feature is off and returns unchanged', async ({
    page,
    browser,
  }) => {
    // Owner set-up plus the member Book tab: longer than the default timeout.
    test.slow()
    await signInSuperAdmin(page, '/admin/companies')
    const row = page.getByRole('row').filter({ hasText: slug })

    const setPickleball = async (on: boolean) => {
      await row.getByRole('button', { name: `Edit ${name}` }).click()
      const edit = page.getByRole('dialog', { name: `Edit ${name}` })
      await edit.getByRole('group', { name: 'Features' }).getByLabel('Pickleball').setChecked(on)
      await edit.getByRole('button', { name: 'Save changes' }).click()
      await expect(page.getByText('Changes saved').first()).toBeVisible()
      await expect(edit).toBeHidden()
    }
    await setPickleball(true)

    // The owner adds a facility with four courts and blocks one for maintenance.
    const owner = await signedInPage(browser, 'e2e-owner@example.test', '/login')
    await expect(owner).toHaveURL((url) => url.pathname === `/app/${slug}`)
    await owner
      .getByRole('navigation', { name: /Club console/ })
      .getByRole('link', { name: 'Pickleball' })
      .click()
    await expect(owner.getByRole('heading', { level: 1, name: 'Pickleball' })).toBeVisible()
    await expect(owner.getByText('No facilities yet')).toBeVisible()
    await expectNoAxeViolations(owner)
    await owner.getByRole('button', { name: 'Add facility' }).first().click()
    const facilityPanel = owner.getByRole('dialog', { name: 'Add a pickleball facility' })
    await facilityPanel.getByLabel('Name').fill('Pickleball Hall')
    await facilityPanel.getByLabel(/Location/).fill('Level 2')
    await expectNoAxeViolations(owner)
    await facilityPanel.getByRole('button', { name: 'Add facility' }).click()
    await expect(owner.getByRole('heading', { level: 1, name: 'Pickleball Hall' })).toBeVisible()
    await expect(owner.getByText('Add your first court')).toBeVisible()

    for (const n of ['1', '2', '3', '4']) {
      await owner.getByRole('button', { name: 'Add court' }).first().click()
      const courtPanel = owner.getByRole('dialog', { name: 'Add a court' })
      await courtPanel.getByLabel('Name').fill(`Court ${n}`)
      await courtPanel.getByLabel('Surface').selectOption('Sport tiles')
      await courtPanel.getByLabel('Indoor').selectOption({ label: 'Yes' })
      if (n === '1') await expectNoAxeViolations(owner)
      await courtPanel.getByRole('button', { name: 'Add court' }).click()
      await expect(courtPanel).toBeHidden()
      await expect(owner.getByRole('cell', { name: `Court ${n}`, exact: true })).toBeVisible()
    }
    const courts = owner.getByRole('table', { name: 'Courts in Pickleball Hall' })
    await expect(courts.getByRole('row')).toHaveCount(5)
    await expect(courts.getByText('Sport tiles · Indoor')).toHaveCount(4)

    await owner.getByRole('button', { name: 'Block time on Court 2' }).click()
    const blockPanel = owner.getByRole('dialog', { name: 'Block time' })
    await blockPanel.getByLabel('Start date').fill('2099-01-10')
    await blockPanel.getByLabel('End date').fill('2099-01-10')
    await blockPanel.getByLabel('Reason').fill('Resurfacing')
    await expectNoAxeViolations(owner)
    await blockPanel.getByRole('button', { name: 'Add block' }).click()
    const blocks = owner.getByRole('table', { name: 'Upcoming blocks in Pickleball Hall' })
    await expect(blocks).toContainText('Sat, Jan 10, 8:00 AM → 12:00 PM')
    await expect(blocks).toContainText('Resurfacing')
    await expectNoAxeViolations(owner)
    const facilityUrl = owner.url()

    // The super admin turns pickleball off: hidden everywhere, nothing deleted.
    await setPickleball(false)
    await owner.reload()
    await expect(
      owner.getByRole('heading', { level: 1, name: 'Feature not available' }),
    ).toBeVisible()
    await expect(
      owner
        .getByRole('navigation', { name: /Club console/ })
        .getByRole('link', { name: 'Pickleball' }),
    ).toHaveCount(0)

    // Back on: the hall, its four courts and the block return exactly as they were.
    await setPickleball(true)
    await owner.goto(facilityUrl)
    await expect(owner.getByRole('heading', { level: 1, name: 'Pickleball Hall' })).toBeVisible()
    await expect(courts.getByRole('row')).toHaveCount(5)
    await expect(blocks).toContainText('Resurfacing')

    // Session 010: opening hours and a price; the price comes from the database.
    for (const day of [
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]) {
      await owner.getByRole('checkbox', { name: `Open on ${day}` }).check()
    }
    await expect(owner.getByText('16 slots')).toHaveCount(7)
    await owner.getByRole('button', { name: 'Save hours' }).click()
    await expect(owner.getByText('Opening hours saved')).toBeVisible()
    await expect(
      owner.getByText('Some open times have no price, so they can’t be booked'),
    ).toBeVisible()
    await owner.getByRole('button', { name: 'Add price' }).first().click()
    const pricePanel = owner.getByRole('dialog', { name: 'Add a price' })
    await pricePanel.getByLabel('Until').fill('22:00')
    await pricePanel.getByLabel(/Price per hour/).fill('265')
    await pricePanel.getByLabel('Name (optional)').fill('All day')
    await expectNoAxeViolations(owner)
    await pricePanel.getByRole('button', { name: 'Add price' }).click()
    const prices = owner.getByRole('table', { name: 'Prices in Pickleball Hall' })
    await expect(prices).toContainText('₱265.00')
    await expect(prices).toContainText('Every day')
    await expectNoAxeViolations(owner)
    await owner.getByRole('link', { name: 'All Pickleball facilities' }).click()
    await expect(owner.getByText('From ₱265.00 an hour.', { exact: false })).toBeVisible()

    // Session 016: the member price needs an active membership. Add a plan and sell it.
    await owner.goto(`/app/${slug}/members/plans`)
    await owner.getByRole('button', { name: 'Add plan' }).click()
    const planPanel = owner.getByRole('dialog', { name: 'Add a plan' })
    await planPanel.getByLabel('Name').fill('Pickleball monthly')
    await planPanel.getByLabel('Price (PHP)').fill('1500')
    await planPanel.getByRole('checkbox', { name: 'Pickleball' }).check()
    await planPanel.getByLabel('Free Pickleball hours a month').fill('4')
    await expectNoAxeViolations(owner)
    await planPanel.getByRole('button', { name: 'Add plan' }).click()
    const plans = owner.getByRole('table', { name: 'Membership plans' })
    await expect(plans).toContainText('Pickleball monthly')
    await expect(plans).toContainText('₱1,500.00')
    await owner.getByRole('link', { name: 'Members', exact: true }).first().click()
    await owner.getByRole('button', { name: 'Open E2E Member' }).click()
    const memberPanel = owner.getByRole('dialog', { name: 'E2E Member' })
    await memberPanel
      .getByLabel('Plan')
      .selectOption({ label: 'Pickleball monthly · 1 month · ₱1,500.00' })
    await memberPanel.getByRole('button', { name: 'Add membership' }).click()
    await expect(memberPanel.getByText('Pickleball monthly (Monthly)')).toBeVisible()
    await expectNoAxeViolations(owner)
    await memberPanel.getByRole('button', { name: 'Close panel' }).click()
    await expect(
      owner
        .getByRole('table', { name: 'Members and their memberships' })
        .getByRole('row', { name: /E2E Member/ }),
    ).toContainText('Active')
    await owner.context().close()

    // Session 012: a member opens the Book tab (desktop, then a 360px phone).
    const member = await signedInPage(browser, 'e2e-member@example.test', '/login')
    await expect(member).toHaveURL((url) => url.pathname === `/c/${slug}`)
    await member.getByRole('link', { name: 'Book a court' }).first().click()
    await expect(member.getByRole('heading', { level: 1, name: 'Book a court' })).toBeVisible()
    await expect(member.getByText('Today')).toBeVisible()
    await member.getByRole('button', { name: 'Next day' }).click()
    await expect(member.getByText('Today')).toBeHidden()
    await expect(member.getByText('No courts open this day')).toBeVisible()
    await member.locator('label').filter({ hasText: 'Pickleball Court' }).click()
    await expect(member.getByRole('radio', { name: /Pickleball Court/ })).toBeChecked()
    const grid = member.getByRole('table')
    await expect(grid.getByRole('columnheader', { name: /Court 4/ })).toBeVisible()
    await expect(grid.getByRole('columnheader', { name: 'Evening' })).toBeVisible()
    const nine = grid.getByRole('button', { name: /^Court 2, 9:00 to 10:00 AM, ₱265/ })
    await nine.click()
    await expect(nine).toHaveAttribute('aria-pressed', 'true')
    await nine.press('ArrowRight')
    await member.keyboard.press('Enter')
    await expect(member.getByRole('status').filter({ hasText: '2 slots' })).toContainText('₱530.00')
    await expectNoAxeViolations(member)
    await member.setViewportSize({ width: 360, height: 740 })
    await member.getByLabel('Show').selectOption({ label: 'Court 3' })
    await expect(grid.getByRole('columnheader', { name: /Court/ })).toHaveCount(1)
    await expect(grid.getByRole('button', { name: /Court 3, 9:00 to 10:00 AM/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expectNoAxeViolations(member)
    await member.context().close()
  })

  test('members book several dates, race for one slot, see it live and cancel by the rules', async ({
    browser,
  }) => {
    test.slow()
    // The owner allows multi-day booking and a 72-hour cut-off: tomorrow can't be cancelled
    // online any more, five days ahead can.
    const owner = await signedInPage(browser, 'e2e-owner@example.test', '/login')
    await expect(owner).toHaveURL((url) => url.pathname === `/app/${slug}`)
    await owner.goto(`/app/${slug}/settings/booking`)
    await owner.getByLabel('Cancellation cut-off').fill('72')
    await owner.getByRole('switch', { name: 'Multi-day booking' }).check()
    await owner.getByRole('button', { name: 'Save changes' }).click()
    await expect(owner.getByText('Changes saved').first()).toBeVisible()
    await owner.context().close()

    const book = (page: Page, days: number) =>
      page.goto(`/c/${slug}/book?type=pickleball&date=${clubDate(days)}`)
    // Cell names start "Court N, <time>, <price>, <state>"; a prefix is enough here.
    const cell = (page: Page, court: number, time: string) =>
      page.getByRole('table').getByRole('button', { name: `Court ${String(court)}, ${time}` })

    // Multi-day: tomorrow and five days ahead in one booking.
    const member = await signedInPage(browser, 'e2e-member@example.test', '/login')
    await expect(member).toHaveURL((url) => url.pathname === `/c/${slug}`)
    await book(member, 1)
    await expect(member.getByText('Multi-day booking is on')).toBeVisible()
    await cell(member, 1, '9:00 to 10:00 AM, ₱265').click()
    await book(member, 5)
    await cell(member, 1, '9:00 to 10:00 AM, ₱265').click()
    await expect(member.getByRole('status')).toHaveText('2 slots on 2 dates · ₱530.00')
    await member.getByRole('link', { name: 'Continue' }).click()
    await expect(
      member.getByRole('heading', { level: 1, name: 'Review your booking' }),
    ).toBeVisible()
    await expect(member.getByText('₱530.00')).toBeVisible()
    // Session 017: the plan's free hours come off when the booking is confirmed.
    await expect(member.getByText('Total before free hours')).toBeVisible()
    await expect(member.getByText(/free court time left this month/)).toBeVisible()
    await expectNoAxeViolations(member)
    await member.getByRole('button', { name: 'Confirm 2 slots' }).click()
    await expect(member.getByRole('heading', { level: 1, name: 'My bookings' })).toBeVisible()
    const upcoming = member.getByRole('region', { name: 'Upcoming' })
    await expect(upcoming.getByRole('listitem')).toHaveCount(2)
    await expect(upcoming.getByText('Too late to cancel online. Contact the club.')).toHaveCount(1)
    await expect(upcoming.getByRole('button', { name: /^Cancel Court 1/ })).toHaveCount(1)
    await expectNoAxeViolations(member)

    // One notification for the two-slot reservation, delivered live to the bell.
    const bell = member.getByRole('button', { name: 'Notifications, 1 unread' })
    await expect(bell).toBeVisible({ timeout: 15_000 })
    await bell.click()
    await expect(
      member.getByRole('menuitem', {
        name: /^Booking confirmed, unread\. Court 1, .* and 1 more\./,
      }),
    ).toBeVisible()
    await member.getByRole('menuitem', { name: 'Mark all as read' }).click()
    await member.keyboard.press('Escape')
    // Axe runs with the menu closed: an open Radix menu hides the page with aria-hidden.
    await expect(member.getByRole('button', { name: 'Notifications', exact: true })).toBeFocused()
    await expectNoAxeViolations(member)

    // Cancel before the cut-off.
    await upcoming.getByRole('button', { name: /^Cancel Court 1/ }).click()
    const dialog = member.getByRole('alertdialog', { name: 'Cancel this booking?' })
    await expectNoAxeViolations(member)
    await dialog.getByRole('button', { name: 'Cancel booking' }).click()
    await expect(member.getByText('Booking cancelled', { exact: true })).toBeVisible()
    await expect(upcoming.getByRole('listitem')).toHaveCount(1)
    await expect(member.getByRole('region', { name: 'Past and cancelled' })).toContainText(
      'Cancelled',
    )
    await member.setViewportSize({ width: 360, height: 740 })
    await expectNoAxeViolations(member)

    // Two browsers confirm the same slot at once: exactly one wins; a third sees it go live.
    const racers = [
      await signedInPage(browser, 'e2e-member@example.test', '/login'),
      await signedInPage(browser, 'e2e-member@example.test', '/login'),
    ]
    for (const racer of racers) {
      await expect(racer).toHaveURL((url) => url.pathname === `/c/${slug}`)
      await book(racer, 2)
      await cell(racer, 3, '10:00 to 11:00 AM, ₱265').click()
      await racer.getByRole('link', { name: 'Continue' }).click()
      await expect(racer.getByRole('button', { name: 'Confirm 1 slot' })).toBeEnabled()
    }
    await book(member, 2)
    await expect(cell(member, 3, '10:00 to 11:00 AM, ₱265, available')).toBeVisible()
    await Promise.all(racers.map((r) => r.getByRole('button', { name: 'Confirm 1 slot' }).click()))
    const won = (r: Page) => r.getByRole('heading', { level: 1, name: 'My bookings' })
    const lost = (r: Page) =>
      r.getByRole('alert').filter({ hasText: 'was just booked by someone else' })
    for (const racer of racers) await expect(won(racer).or(lost(racer))).toBeVisible()
    const winners = await Promise.all(racers.map((r) => won(r).isVisible()))
    expect(winners.filter(Boolean)).toHaveLength(1)
    const loser = racers.at(winners.indexOf(false))
    if (!loser) throw new Error('expected one losing browser')
    await expect(lost(loser)).toContainText('Nothing was booked yet')
    await expectNoAxeViolations(loser)
    // Live availability: the slot turns Booked without a reload (refresh fallback is 60 s).
    await expect(cell(member, 3, '10:00 to 11:00 AM, booked')).toBeVisible({ timeout: 15_000 })
    for (const racer of racers) await racer.context().close()

    // Session 017: the member's plan and free hours (phone width).
    await member.getByRole('link', { name: 'Membership' }).first().click()
    await expect(member.getByRole('heading', { level: 1, name: 'Membership' })).toBeVisible()
    await expect(member.getByRole('heading', { name: 'Pickleball monthly' })).toBeVisible()
    await expect(member.getByRole('progressbar', { name: 'Pickleball' })).toBeVisible()
    await expectNoAxeViolations(member)
    await member.context().close()
  })

  test('front desk calendar: walk-in at the non-member price, move and block', async ({
    browser,
  }) => {
    test.slow()
    const owner = await signedInPage(browser, 'e2e-owner@example.test', '/login')
    await expect(owner).toHaveURL((url) => url.pathname === `/app/${slug}`)

    // Walk-ins pay the non-member price, so the club adds one.
    await owner
      .getByRole('navigation', { name: /Club console/ })
      .getByRole('link', { name: 'Pickleball' })
      .click()
    await owner.getByRole('main').getByRole('link', { name: 'Pickleball Hall' }).first().click()
    await owner.getByRole('button', { name: 'Add price' }).first().click()
    const pricePanel = owner.getByRole('dialog', { name: 'Add a price' })
    await pricePanel.getByLabel('Who pays this price').selectOption('non_member')
    await pricePanel.getByLabel('Until').fill('22:00')
    await pricePanel.getByLabel(/Price per hour/).fill('400')
    await pricePanel.getByRole('button', { name: 'Add price' }).click()
    await expect(owner.getByRole('table', { name: 'Prices in Pickleball Hall' })).toContainText(
      '₱400.00',
    )

    await owner.goto(`/app/${slug}/bookings?type=pickleball&date=${clubDate(3)}`)
    await expect(owner.getByRole('heading', { level: 1, name: 'Bookings' })).toBeVisible()
    const grid = owner.getByRole('table')
    await expectNoAxeViolations(owner)

    // A walk-in by name.
    await grid.getByRole('button', { name: 'Court 4, 9:00 to 10:00 AM, free' }).click()
    const book = owner.getByRole('dialog', { name: 'Book Court 4' })
    await book.getByRole('radio', { name: 'A walk-in (no account)' }).check()
    await book.getByLabel('Walk-in’s name').fill('Guest Player')
    await expectNoAxeViolations(owner)
    await book.getByRole('button', { name: 'Book', exact: true }).click()
    await expect(book).toBeHidden()
    const walkIn = grid.getByRole('button', {
      name: 'Court 4, 9:00 to 10:00 AM, booked by Guest Player (walk-in)',
    })
    await expect(walkIn).toContainText('Guest Player')

    // Move it an hour later on the same court.
    await walkIn.click()
    const detail = owner.getByRole('dialog', { name: 'Guest Player' })
    await detail
      .getByLabel('New court and time')
      .selectOption({ label: 'Court 4 · 10:00 → 11:00 AM' })
    await expectNoAxeViolations(owner)
    await detail.getByRole('button', { name: 'Move booking' }).click()
    await expect(owner.getByText('Moved to Court 4, 10:00 → 11:00 AM')).toBeVisible()
    await expect(
      grid.getByRole('button', {
        name: 'Court 4, 10:00 to 11:00 AM, booked by Guest Player (walk-in)',
      }),
    ).toBeVisible()
    await expect(
      grid.getByRole('button', { name: 'Court 4, 9:00 to 10:00 AM, free' }),
    ).toBeVisible()

    // Session 018: take the walk-in's payment at the desk, then refund part of it.
    await grid
      .getByRole('button', { name: 'Court 4, 10:00 to 11:00 AM, booked by Guest Player (walk-in)' })
      .click()
    const paid = owner.getByRole('dialog', { name: 'Guest Player' })
    await expect(paid.getByText('Not paid · ₱400.00 owed')).toBeVisible()
    await paid.getByLabel('How they paid').selectOption('cash')
    await paid.getByLabel('Reference (optional)').fill('OR-0001')
    await expectNoAxeViolations(owner)
    await paid.getByRole('button', { name: 'Record ₱400.00 payment' }).click()
    const confirmPay = owner.getByRole('alertdialog', { name: 'Record a ₱400.00 payment?' })
    await expect(confirmPay).toContainText('Cash, ref OR-0001')
    await expectNoAxeViolations(owner)
    await confirmPay.getByRole('button', { name: 'Record payment' }).click()
    await expect(owner.getByText('Payment recorded')).toBeVisible()
    await expect(paid.getByText('Paid · ₱400.00')).toBeVisible()
    await paid.getByRole('button', { name: 'Refund…' }).click()
    await paid.getByLabel('Refund amount').fill('100')
    await paid.getByLabel('Reason').fill('Light out for part of the hour')
    await paid.getByRole('button', { name: 'Review refund' }).click()
    await owner
      .getByRole('alertdialog', { name: 'Refund ₱100.00?' })
      .getByRole('button', { name: 'Record refund' })
      .click()
    await expect(paid.getByText('Part paid · ₱100.00 owed')).toBeVisible()
    await expect(paid.getByRole('list', { name: 'Payments and refunds' })).toContainText(
      'Light out for part of the hour',
    )
    await owner.keyboard.press('Escape')
    await expect(paid).toBeHidden()

    // Block a time for maintenance.
    await grid.getByRole('button', { name: 'Court 3, 11:00 AM to 12:00 PM, free' }).click()
    const blockPanel = owner.getByRole('dialog', { name: 'Book Court 3' })
    await blockPanel.getByLabel('Reason').fill('Net repair')
    await blockPanel.getByRole('button', { name: 'Block time' }).click()
    await expect(
      grid.getByRole('button', { name: 'Court 3, 11:00 AM to 12:00 PM, closed: Net repair' }),
    ).toBeVisible()

    await owner.setViewportSize({ width: 360, height: 740 })
    await owner.getByLabel('Show').selectOption({ label: 'Court 4' })
    await expect(grid.getByRole('columnheader', { name: /Court/ })).toHaveCount(1)
    await expectNoAxeViolations(owner)
    await owner.context().close()
  })

  test('gym check-in at the front desk on a 360px phone', async ({ page, browser }) => {
    test.slow()
    // The super admin turns the gym on for this club.
    await signInSuperAdmin(page, '/admin/companies')
    const row = page.getByRole('row').filter({ hasText: slug })
    await row.getByRole('button', { name: `Edit ${name}` }).click()
    const edit = page.getByRole('dialog', { name: `Edit ${name}` })
    await edit.getByRole('group', { name: 'Features' }).getByLabel('Gym').setChecked(true)
    await edit.getByRole('button', { name: 'Save changes' }).click()
    await expect(edit).toBeHidden()

    const owner = await signedInPage(browser, 'e2e-owner@example.test', '/login')
    await expect(owner).toHaveURL((url) => url.pathname === `/app/${slug}`)
    await owner.setViewportSize({ width: 360, height: 740 })
    await owner.goto(`/app/${slug}/check-in`)
    await expect(owner.getByRole('heading', { level: 1, name: 'Gym check-in' })).toBeVisible()
    await owner.getByLabel('Name or email').fill('e2e-member')
    await owner.getByRole('button', { name: /E2E Member/ }).click()
    // Their plan has pickleball only.
    await expect(owner.getByText('Their plan doesn’t include the gym.')).toBeVisible()
    await expect(owner.getByRole('button', { name: /^Check in/ })).toHaveCount(0)
    await expectNoAxeViolations(owner)

    // The owner adds the gym to the plan; now the member can come in, once today.
    await owner.goto(`/app/${slug}/members/plans`)
    await owner.getByRole('button', { name: 'Edit Pickleball monthly' }).click()
    const planPanel = owner.getByRole('dialog', { name: 'Edit plan' })
    await planPanel.getByRole('checkbox', { name: 'Gym' }).check()
    await planPanel.getByLabel('Free Gym hours a month').fill('0')
    await planPanel.getByRole('button', { name: 'Save plan' }).click()
    await expect(planPanel).toBeHidden()
    await owner.goto(`/app/${slug}/check-in`)
    await owner.getByLabel('Name or email').fill('e2e-member')
    await owner.getByRole('button', { name: /E2E Member/ }).click()
    await expect(owner.getByText('Can check in')).toBeVisible()
    await owner.getByRole('button', { name: 'Check in E2E Member' }).click()
    await expect(
      owner.getByRole('status').filter({ hasText: 'E2E Member checked in at' }),
    ).toHaveCount(1)
    await expect(owner.getByRole('list', { name: 'Checked in today' })).toContainText('E2E Member')
    await expect(owner.getByRole('heading', { name: 'Checked in today · 1' })).toBeVisible()
    await owner.getByLabel('Name or email').fill('e2e-member')
    await owner.getByRole('button', { name: /E2E Member/ }).click()
    await expect(owner.getByText(/Already checked in today at/)).toBeVisible()
    await expectNoAxeViolations(owner)
    await owner.context().close()
  })

  test('a member books a lesson with a coach; the coach sees it', async ({ page, browser }) => {
    // The platform admin makes room for a coach and adds them with the coach role.
    await signInSuperAdmin(page, '/admin/companies')
    const row = page.getByRole('row').filter({ hasText: slug })
    await row.getByRole('button', { name: `Edit ${name}` }).click()
    const edit = page.getByRole('dialog', { name: `Edit ${name}` })
    await edit.getByLabel(/Max users/).fill('3')
    await edit.getByRole('button', { name: 'Save changes' }).click()
    await expect(edit).toBeHidden()
    await row.getByRole('link', { name: `Users of ${name}` }).click()
    await addPerson(page, 'E2E Coach', 'e2e-coach@example.test', 'Coach')
    await expect(page.getByText('E2E Coach added to ' + name)).toBeVisible()

    // The owner sets up the coach (every day 8:00 to 12:00) and a one-hour lesson.
    const owner = await signedInPage(browser, 'e2e-owner@example.test', '/login')
    await expect(owner).toHaveURL((url) => url.pathname === `/app/${slug}`)
    await owner.goto(`/app/${slug}/coaches`)
    await expect(owner.getByRole('heading', { level: 1, name: 'Coaches' })).toBeVisible()
    await owner.getByRole('button', { name: 'Add coach' }).click()
    const coachPanel = owner.getByRole('dialog', { name: 'Add a coach' })
    await coachPanel.getByLabel('Person').selectOption({ label: 'E2E Coach' })
    await coachPanel.getByLabel('About (optional)').fill('Pickleball drills for all levels.')
    await coachPanel.getByRole('checkbox', { name: 'Pickleball' }).check()
    for (const day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
      await coachPanel.getByRole('checkbox', { name: day, exact: true }).check()
    }
    await expectNoAxeViolations(owner)
    await coachPanel.getByRole('button', { name: 'Add coach' }).click()
    await expect(coachPanel).toBeHidden()
    await owner.getByRole('button', { name: 'Add lesson' }).click()
    const lessonPanel = owner.getByRole('dialog', { name: 'Add a lesson' })
    await lessonPanel.getByLabel('Name').fill('Private lesson')
    await lessonPanel.getByLabel('Sport').selectOption({ label: 'Pickleball' })
    await lessonPanel.getByLabel(/Price/).fill('1200')
    await lessonPanel.getByRole('button', { name: 'Add lesson' }).click()
    await expect(lessonPanel).toBeHidden()
    await expect(owner.getByRole('table', { name: 'Coaches' })).toContainText('E2E Coach')
    await expect(owner.getByRole('table', { name: 'Lessons' })).toContainText('₱1,200.00')
    await expectNoAxeViolations(owner)
    await owner.context().close()

    // The member books tomorrow's first free time; the court comes with it.
    const member = await signedInPage(browser, 'e2e-member@example.test', '/login')
    await expect(member).toHaveURL((url) => url.pathname === `/c/${slug}`)
    await member.goto(`/c/${slug}/book`)
    await member.getByRole('link', { name: 'Coaches' }).click()
    await expect(member.getByRole('heading', { level: 1, name: 'Book a lesson' })).toBeVisible()
    await member.getByRole('radio', { name: /E2E Coach/ }).check()
    await member.getByRole('radio', { name: /Private lesson/ }).check()
    await member.getByRole('button', { name: 'Next day' }).click()
    const times = member.getByRole('list', { name: 'Free times' })
    await times.getByRole('button').first().click()
    await expect(member.getByText(/court included\. Pay at the club\./)).toBeVisible()
    await expectNoAxeViolations(member)
    await member.getByRole('button', { name: 'Book lesson' }).click()
    const confirm = member.getByRole('alertdialog', { name: 'Book this lesson?' })
    await expectNoAxeViolations(member)
    await confirm.getByRole('button', { name: 'Book lesson' }).click()
    await expect(member).toHaveURL((url) => url.pathname === `/c/${slug}/bookings`)
    await expect(member.getByText('Lesson booked')).toBeVisible()
    await member.context().close()

    // The coach sees the lesson and the student's name, and nothing to change.
    const coach = await signedInPage(browser, 'e2e-coach@example.test', '/login')
    await expect(coach).toHaveURL((url) => url.pathname === `/app/${slug}`)
    await coach.goto(`/app/${slug}/coaches`)
    await expect(coach.getByRole('heading', { level: 1, name: 'My lessons' })).toBeVisible()
    await expect(coach.getByRole('list', { name: 'Your lessons' })).toContainText(
      'E2E Member · Private lesson',
    )
    await expect(coach.getByRole('button', { name: /Add|Edit/ })).toHaveCount(0)
    await expectNoAxeViolations(coach)
    await coach.context().close()
  })

  test('open play: join, waitlist, and the next in line moves in', async ({ browser }) => {
    // The owner schedules a 1-place open play on Court 4, three days ahead.
    const owner = await signedInPage(browser, 'e2e-owner@example.test', '/login')
    await expect(owner).toHaveURL((url) => url.pathname === `/app/${slug}`)
    await owner.goto(`/app/${slug}/sessions`)
    await expect(
      owner.getByRole('heading', { level: 1, name: 'Classes & open plays' }),
    ).toBeVisible()
    await owner.getByRole('button', { name: 'Schedule session' }).click()
    const panel = owner.getByRole('dialog', { name: 'Schedule a session' })
    await panel.getByLabel('Title').fill('Evening open play')
    await panel.getByLabel('Facility').selectOption({ label: 'Pickleball Hall · Pickleball' })
    await panel.getByLabel('Court', { exact: true }).selectOption({ label: 'Court 4' })
    await panel.getByLabel('Date').fill(clubDate(3))
    await panel.getByLabel('From').fill('20:00')
    await panel.getByLabel('Until').fill('21:00')
    await panel.getByLabel('Places').fill('1')
    await panel.getByLabel(/Price per person/).fill('150')
    await expectNoAxeViolations(owner)
    await panel.getByRole('button', { name: 'Schedule session' }).click()
    await expect(panel).toBeHidden()
    const table = owner.getByRole('table', { name: 'Sessions' })
    await expect(table).toContainText('Evening open play')
    await expect(table).toContainText('1 of 1 place left')
    await expectNoAxeViolations(owner)

    // The coach takes the place; the member goes on the waitlist.
    const coach = await signedInPage(browser, 'e2e-coach@example.test', '/login')
    await expect(coach).toHaveURL((url) => url.pathname === `/app/${slug}`)
    await coach.goto(`/c/${slug}/open-plays`)
    await coach.getByRole('button', { name: /^Join Evening open play/ }).click()
    await expect(coach.getByText('1 of 1 place left')).toHaveCount(0)
    await expect(coach.getByText(/Full · You’re in/)).toBeVisible()

    const member = await signedInPage(browser, 'e2e-member@example.test', '/login')
    await expect(member).toHaveURL((url) => url.pathname === `/c/${slug}`)
    await member.goto(`/c/${slug}/book`)
    await member.getByRole('link', { name: 'Open plays' }).click()
    await expect(
      member.getByRole('heading', { level: 1, name: 'Open plays & classes' }),
    ).toBeVisible()
    await member.getByRole('button', { name: /^Join waitlist: Evening open play/ }).click()
    await expect(
      member.getByText(/Full · 1 waiting · On the waitlist · next in line/),
    ).toBeVisible()
    await expectNoAxeViolations(member)

    // The coach leaves; the member moves in and is told.
    await coach.getByRole('button', { name: /^Leave Evening open play/ }).click()
    await coach
      .getByRole('alertdialog', { name: 'Leave Evening open play?' })
      .getByRole('button', { name: 'Leave session' })
      .click()
    await expect(
      coach.getByRole('button', { name: /^Join waitlist: Evening open play/ }),
    ).toBeVisible()
    await coach.context().close()

    await member.reload()
    await expect(member.getByText(/Full · You’re in/)).toBeVisible()
    await member.getByRole('button', { name: /^Notifications/ }).click()
    await expect(member.getByText('You’re in: a place opened up')).toBeVisible()
    await member.context().close()

    // Staff see who's coming.
    await owner.reload()
    await owner.getByRole('button', { name: /^Attendees: Evening open play/ }).click()
    const attendees = owner.getByRole('dialog', { name: 'Evening open play' })
    await expect(attendees.getByRole('list', { name: 'Coming · 1' })).toContainText('E2E Member')
    await expectNoAxeViolations(owner)
    await owner.context().close()
  })

  test('feed: the owner posts with a photo and pins it; the member reads it safely', async ({
    browser,
  }) => {
    const owner = await signedInPage(browser, 'e2e-owner@example.test', '/login')
    await expect(owner).toHaveURL((url) => url.pathname === `/app/${slug}`)
    await owner.goto(`/app/${slug}/feed`)
    await expect(owner.getByRole('heading', { level: 1, name: 'Feed' })).toBeVisible()
    await owner.getByRole('button', { name: 'New post' }).click()
    const panel = owner.getByRole('dialog', { name: 'New post' })
    await panel.getByLabel('Title (optional)').fill('Courts resurfaced')
    await panel
      .getByLabel('Message')
      .fill(
        'Courts 1 to 4 are ready.\n\nDetails at https://club.example/news <script>alert(1)</script>',
      )
    await panel.getByLabel('Photo (optional)').setInputFiles({
      name: 'courts.png',
      mimeType: 'image/png',
      buffer: Buffer.from(TINY_PNG, 'base64'),
    })
    await expect(panel.getByLabel('Photo description')).toBeVisible()
    await panel.getByRole('button', { name: 'Post' }).click()
    await expect(panel.getByText('Describe the photo for people who can’t see it.')).toBeVisible()
    await panel.getByLabel('Photo description').fill('Fresh blue courts')
    await expectNoAxeViolations(owner)
    await panel.getByRole('button', { name: 'Post' }).click()
    await expect(panel).toBeHidden()
    await owner.getByRole('button', { name: 'Pin Courts resurfaced' }).click()
    await expect(owner.getByText('Pinned', { exact: true })).toBeVisible()
    await expectNoAxeViolations(owner)
    await owner.context().close()

    const member = await signedInPage(browser, 'e2e-member@example.test', '/login')
    await expect(member).toHaveURL((url) => url.pathname === `/c/${slug}`)
    await member.goto(`/c/${slug}/book`)
    await member.getByRole('link', { name: 'Feed' }).click()
    const post = member.getByRole('article', { name: 'Courts resurfaced' })
    await expect(post).toContainText('Courts 1 to 4 are ready.')
    // Markup shows as text and never runs; the web address is a real link.
    await expect(post).toContainText('<script>alert(1)</script>')
    await expect(post.locator('script')).toHaveCount(0)
    await expect(post.getByRole('link', { name: 'https://club.example/news' })).toHaveAttribute(
      'href',
      'https://club.example/news',
    )
    await expect(post.getByRole('img', { name: 'Fresh blue courts' })).toBeVisible()
    await expectNoAxeViolations(member)
    await member.context().close()
  })

  test('dashboard and reports: the owner sees today and exports money taken as CSV', async ({
    browser,
  }) => {
    const owner = await signedInPage(browser, 'e2e-owner@example.test', '/login')
    await expect(owner).toHaveURL((url) => url.pathname === `/app/${slug}`)
    await expect(owner.getByText('Bookings today')).toBeVisible()
    await expect(owner.getByRole('heading', { name: 'Money taken per day' })).toBeVisible()
    await expectNoAxeViolations(owner)

    await owner.getByRole('link', { name: 'Open reports' }).click()
    await expect(owner.getByRole('heading', { level: 1, name: 'Reports' })).toBeVisible()
    await expect(owner.getByRole('table', { name: /^Money taken by category/ })).toBeVisible()
    await expect(owner.getByRole('table', { name: /^Court use/ })).toContainText('Court 1')
    await expectNoAxeViolations(owner)

    const download = owner.waitForEvent('download')
    await owner.getByRole('button', { name: 'Export CSV: Money taken' }).click()
    const file = await download
    expect(file.suggestedFilename()).toMatch(
      /^revenue_\d{4}-\d{2}-\d{2}_to_\d{4}-\d{2}-\d{2}\.csv$/,
    )
    const stream = await file.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(Buffer.from(chunk as Uint8Array))
    const csv = Buffer.concat(chunks).toString('utf8')
    expect(csv).toContain('Date,Category,Payments,Paid (PHP),Refunded (PHP),Net (PHP)')
    // Earlier tests recorded a walk-in payment and a part refund today.
    expect(csv.split('\r\n').filter((line) => line !== '').length).toBeGreaterThan(1)
    await owner.context().close()
  })

  test('support view opens the club console read-only and is recorded', async ({ page }) => {
    await signInSuperAdmin(page, '/admin/companies')
    const row = page.getByRole('row').filter({ hasText: slug })
    await row.getByRole('link', { name: `Open ${name} in support view` }).click()
    await expect(page.getByText(/Support view, read only\./)).toBeVisible()
    const nav = page.getByRole('navigation', { name: 'Support view' })
    await expect(nav.getByRole('link', { name: 'Tennis' })).toBeVisible()
    await nav.getByRole('link', { name: 'Settings' }).click()
    await page.getByRole('link', { name: 'Staff & roles' }).click()
    await expect(page.getByText('e2e-member@example.test')).toBeVisible()
    await expect(page.getByRole('button', { name: /add/i })).toHaveCount(0)
    await expectNoAxeViolations(page)
    expect(supportVisitsFor(slug)).toBeGreaterThan(0)
    await page.getByRole('link', { name: 'Leave support view' }).click()
    await expect(page).toHaveURL(/\/admin\/companies$/)
  })

  test('platform dashboard and audit log: filter by company and action; owners see their own club', async ({
    page,
    browser,
  }) => {
    await signInSuperAdmin(page, '/admin')
    await expect(page.getByRole('heading', { level: 1, name: 'Super admin console' })).toBeVisible()
    await expect(
      page.getByRole('table', { name: 'Companies' }).getByRole('link', { name }),
    ).toBeVisible()
    await expectNoAxeViolations(page)

    await page.goto('/admin/audit-log')
    await expect(page.getByRole('heading', { level: 1, name: 'Audit log' })).toBeVisible()
    await page.getByLabel('Company').selectOption({ label: name })
    await page.getByLabel('Action').selectOption({ label: 'Support visit' })
    const log = page.getByRole('table', { name: 'Audit log, newest first' })
    await expect(log.getByRole('row').nth(1)).toContainText('Support visit')
    await expect(log.getByRole('cell', { name: 'Changed: Company' })).toHaveCount(0)
    // Filters are ids and keys only: no names in the address.
    expect(page.url()).toMatch(/company=[0-9a-f-]{36}/)
    expect(page.url()).toContain('action=support_view')
    expect(decodeURIComponent(page.url())).not.toContain(name)
    await expectNoAxeViolations(page)

    const owner = await signedInPage(browser, 'e2e-owner@example.test', '/login')
    await expect(owner).toHaveURL((url) => url.pathname === `/app/${slug}`)
    await owner.goto(`/app/${slug}/settings/audit-log`)
    await owner.getByLabel('What changed').selectOption({ label: 'Feed post' })
    const ownerLog = owner.getByRole('table', { name: 'Audit log, newest first' })
    await expect(ownerLog.getByRole('row').nth(1)).toContainText('Feed post')
    await ownerLog
      .getByRole('button', { name: /^Show details: / })
      .first()
      .click()
    await expect(owner.getByRole('table', { name: /^Changes: / })).toBeVisible()
    // Typed text (the post itself) is never shown in the audit log.
    await expect(owner.getByText('Courts 1 to 4 are ready.')).toHaveCount(0)
    await expectNoAxeViolations(owner)
    await owner.context().close()
  })

  test('backups: set a passphrase, download one company and all companies, see the history', async ({
    page,
  }) => {
    await signInSuperAdmin(page, '/admin/backups')
    await expect(page.getByRole('heading', { level: 1, name: 'Backups' })).toBeVisible()
    await expectNoAxeViolations(page)

    const passphrase = 'e2e backup passphrase'
    await page.getByLabel(/^(New passphrase|Passphrase)$/).fill(passphrase)
    await page.getByLabel('Type it again').fill(passphrase)
    await page.getByRole('button', { name: 'Save changes' }).first().click()
    await expect(page.getByText('Passphrase saved')).toBeVisible()

    const now = page.getByRole('region', { name: 'Back up now' })
    await now.getByLabel('Companies').selectOption({ label: name })
    const [oneFile] = await Promise.all([
      page.waitForEvent('download'),
      now.getByRole('button', { name: 'Download backup' }).click(),
    ])
    expect(oneFile.suggestedFilename().startsWith(`lifestyle-backup_${slug}_`)).toBe(true)
    expect(oneFile.suggestedFilename()).toMatch(/_\d{8}T\d{6}Z\.lcbackup$/)
    const chunks: Buffer[] = []
    for await (const chunk of await oneFile.createReadStream()) chunks.push(chunk as Buffer)
    const bytes = new Uint8Array(Buffer.concat(chunks))
    // Locked with the passphrase: no readable data in the file.
    expect(Buffer.from(bytes).toString('latin1')).not.toContain(slug)
    const doc = JSON.parse(await decryptBackup(bytes, passphrase)) as {
      manifest: { scope: { slug: string | null } }
      tables: { bookings: { org_id: string }[]; platform_admins?: unknown }
    }
    expect(doc.manifest.scope.slug).toBe(slug)
    expect(doc.tables.platform_admins).toBeUndefined()
    const bookings = doc.tables.bookings
    expect(bookings.length).toBeGreaterThan(0)
    expect(new Set(bookings.map((b) => b.org_id)).size).toBe(1)

    await now.getByLabel('Companies').selectOption({ label: 'All companies' })
    const [allFile] = await Promise.all([
      page.waitForEvent('download'),
      now.getByRole('button', { name: 'Download backup' }).click(),
    ])
    expect(allFile.suggestedFilename()).toContain('lifestyle-backup_all-companies_')
    const allChunks: Buffer[] = []
    for await (const chunk of await allFile.createReadStream()) allChunks.push(chunk as Buffer)
    const allDoc = JSON.parse(
      await decryptBackup(new Uint8Array(Buffer.concat(allChunks)), passphrase),
    ) as { tables: Record<string, unknown[]> }
    // Platform subscriptions are in the all-companies file (session 029).
    expect(allDoc.tables.platform_billing_settings).toHaveLength(1)
    expect(Object.keys(allDoc.tables)).toEqual(
      expect.arrayContaining(['platform_plans', 'platform_payments']),
    )

    const history = page.getByRole('table', { name: 'Backup history' })
    await expect(history.getByRole('row').filter({ hasText: name })).toContainText('Done')
    await expect(
      history.getByRole('row').filter({ hasText: 'All companies' }).first(),
    ).toContainText('Done')
    // Drive isn't connected yet, so Drive backups and the schedule stay off.
    await expect(now.getByRole('button', { name: 'Back up to Google Drive' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Connect Google Drive' })).toBeDisabled()
    await expectNoAxeViolations(page)

    await page.getByRole('button', { name: 'Theme' }).click()
    await page.getByRole('menuitemradio', { name: 'Dark' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expectNoAxeViolations(page)
    await page.getByRole('button', { name: 'Theme' }).click()
    await page.getByRole('menuitemradio', { name: 'Light' }).click()
  })

  test('subscriptions: create a plan, give it to the company, record a payment', async ({
    page,
  }) => {
    await signInSuperAdmin(page, '/admin/subscriptions')
    await expect(page.getByRole('heading', { level: 1, name: 'Subscriptions' })).toBeVisible()

    const planName = `E2E plan ${String(Date.now())}`
    await page.getByRole('button', { name: 'New plan' }).click()
    const planPanel = page.getByRole('dialog', { name: 'New plan' })
    await planPanel.getByLabel('Name').fill(planName)
    await planPanel.getByLabel('Price').fill('1500')
    await planPanel.getByRole('button', { name: 'Create plan' }).click()
    await expect(page.getByText('Plan created')).toBeVisible()

    await page.getByRole('button', { name: `Billing for ${name}` }).click()
    const billing = page.getByRole('dialog', { name: `Billing for ${name}` })
    await billing
      .getByLabel(`Plan for ${name}`)
      .selectOption({ label: `${planName} · ₱1,500.00 / month` })
    await billing.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByText('Plan saved')).toBeVisible()
    await expect(billing.getByText(/Amount: ₱1,500\.00/)).toBeVisible()
    await billing.getByLabel('Reference').fill('E2E-REF')
    await billing.getByRole('button', { name: 'Record payment' }).click()
    await expect(page.getByText(/Payment recorded\. Paid until/)).toBeVisible()
    await expect(billing.getByText(/E2E-REF/)).toBeVisible()
    await expectNoAxeViolations(page)
  })

  test('the companies list works on a 360px phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await signInSuperAdmin(page, '/admin/companies')
    await expect(page.getByRole('heading', { level: 1, name: 'Companies' })).toBeVisible()
    await expect(page.getByRole('row').filter({ hasText: slug })).toBeVisible()
    await expectNoAxeViolations(page)
  })
})
