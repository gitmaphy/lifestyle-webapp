import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  backupToDrive,
  disconnectDrive,
  downloadBackup,
  getBackupSettings,
  listBackupRuns,
  saveDriveSettings,
  saveSchedule,
  setBackupSecret,
  type DriveSettingsInput,
  type ScheduleInput,
} from './api'

export const backupKeys = {
  settings: ['admin', 'backups', 'settings'] as const,
  runs: ['admin', 'backups', 'runs'] as const,
}

export function useBackupSettings() {
  return useQuery({ queryKey: backupKeys.settings, queryFn: getBackupSettings })
}

export function useBackupRuns() {
  return useQuery({ queryKey: backupKeys.runs, queryFn: listBackupRuns })
}

function useInvalidate() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: backupKeys.settings }),
      queryClient.invalidateQueries({ queryKey: backupKeys.runs }),
    ])
}

export function useSetBackupSecret() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (v: { name: 'backup_passphrase' | 'google_client_secret'; value: string }) =>
      setBackupSecret(v.name, v.value),
    onSuccess: invalidate,
  })
}

export function useSaveDriveSettings() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: DriveSettingsInput) => saveDriveSettings(input),
    onSuccess: invalidate,
  })
}

export function useSaveSchedule() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: ScheduleInput) => saveSchedule(input),
    onSuccess: invalidate,
  })
}

export function useDisconnectDrive() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: disconnectDrive, onSuccess: invalidate })
}

/** Back up now. History refreshes whether it worked or not (a failed run is recorded too). */
export function useBackupNow() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (v: { orgId: string | null; target: 'download' | 'drive' }) =>
      v.target === 'download' ? downloadBackup(v.orgId) : backupToDrive(v.orgId),
    onSettled: invalidate,
  })
}
