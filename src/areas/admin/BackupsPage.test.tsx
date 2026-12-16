import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/features/auth/api'
import * as backupsApi from '@/features/backups/api'
import type { BackupRun, BackupSettings } from '@/features/backups/api'
import { fakeSession, renderApp } from '@/test/render-app'

vi.mock('@/features/auth/api', () => ({
  getSession: vi.fn(),
  onAuthChange: vi.fn(() => () => undefined),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  sendPasswordReset: vi.fn(),
  updatePassword: vi.fn(),
  isPlatformAdmin: vi.fn(),
  fetchMyOrgs: vi.fn(),
  getAssuranceLevel: vi.fn(),
  startTotpEnrolment: vi.fn(),
  getVerifiedTotpFactorId: vi.fn(),
  verifyTotp: vi.fn(),
}))
vi.mock('@/features/companies/api', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listCompanies: vi.fn(() => Promise.resolve([])),
  listTimezones: vi.fn(() => Promise.resolve(['Asia/Manila'])),
}))
vi.mock('@/features/backups/api', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  driveRedirectUri: () => 'https://example.test/functions/v1/google-drive-callback',
  defaultRunUrl: () => 'https://example.test/functions/v1/backup-run',
  getBackupSettings: vi.fn(),
  listBackupRuns: vi.fn(),
}))

const auth = vi.mocked(authApi)
const backups = vi.mocked(backupsApi)

const settings: BackupSettings = {
  scheduleEnabled: true,
  frequency: 'daily',
  weekday: 7,
  time: '03:00',
  timezone: 'Asia/Manila',
  keepCount: 14,
  scopeOrgId: null,
  perCompanyFiles: false,
  folderName: 'Lifestyle Club Backups',
  googleClientId: 'client-id-123456',
  driveConnected: true,
  runUrl: 'https://example.test/functions/v1/backup-run',
  hasPassphrase: true,
  hasClientSecret: true,
  driveAccountEmail: 'owner@example.test',
  driveFolderId: 'folder-1',
}

const scheduled = (over: Partial<BackupRun>): BackupRun => ({
  id: 'run-1',
  startedAt: '2026-12-16T19:00:00Z',
  finishedAt: '2026-12-16T19:01:00Z',
  kind: 'scheduled',
  target: 'drive',
  orgName: null,
  status: 'succeeded',
  fileName: null,
  sizeBytes: null,
  rowCount: null,
  error: null,
  ...over,
})

beforeEach(() => {
  vi.clearAllMocks()
  auth.getSession.mockResolvedValue(fakeSession())
  auth.fetchMyOrgs.mockResolvedValue([])
  auth.isPlatformAdmin.mockResolvedValue(true)
  auth.getAssuranceLevel.mockResolvedValue({ current: 'aal2', next: 'aal2' })
  backups.getBackupSettings.mockResolvedValue(settings)
  backups.listBackupRuns.mockResolvedValue([])
})

describe('/admin/backups', () => {
  it('shows the connected account, the folder link and Reconnect', async () => {
    renderApp('/admin/backups')
    expect(await screen.findByText('owner@example.test')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Open folder in Drive/ })).toHaveAttribute(
      'href',
      'https://drive.google.com/drive/folders/folder-1',
    )
    expect(screen.getByRole('button', { name: 'Reconnect' })).toBeEnabled()
    expect(screen.getByText('In production')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('warns while the latest scheduled backup is a failure', async () => {
    backups.listBackupRuns.mockResolvedValue([
      scheduled({ status: 'failed', error: 'token_400' }),
      scheduled({ id: 'run-0', startedAt: '2026-12-15T19:00:00Z' }),
    ])
    renderApp('/admin/backups')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The latest scheduled backup failed: Google sign-in expired. Reconnect Drive.',
    )
  })
})
