import type { Key } from 'react'

import i18n from '@renderer/i18n/resolver'
import { formatFileSize } from '@renderer/utils/file'
import {
  BACKUP_ACTIVE_WRITERS_ERROR_CODE,
  BACKUP_DISK_FULL_ERROR_CODE,
  BACKUP_NEWER_VERSION_ERROR_CODE,
  BACKUP_OPERATION_BUSY_ERROR_CODE
} from '@shared/types/backup'

export function retainListedBackupKeys(keys: Key[], files: ReadonlyArray<{ fileName: string }>): Key[] {
  const listed = new Set(files.map((file) => file.fileName))
  return keys.filter((key) => listed.has(String(key)))
}

type BackupErrorFallbackKey =
  | 'error.backup.file_format'
  | 'message.backup.failed'
  | 'message.restore.failed'
  | 'settings.data.local.backup.manager.restore.error'

function resolveBackupErrorKey(error: unknown): string | null {
  if (!(error instanceof Error)) return null
  if (error.message.includes(BACKUP_NEWER_VERSION_ERROR_CODE)) return 'backup.error.newer_version'
  if (error.message.includes(BACKUP_OPERATION_BUSY_ERROR_CODE) || error.name === 'BackupOperationBusyError') {
    return 'backup.error.operation_busy'
  }
  if (error.message.includes(BACKUP_ACTIVE_WRITERS_ERROR_CODE)) return 'backup.error.active_data_writers'
  return null
}

export function getBackupErrorTitleKey(error: unknown): string {
  return resolveBackupErrorKey(error) ?? 'error.backup.file_format'
}

export function getLocalizedBackupErrorMessage(
  error: unknown,
  fallbackKey: BackupErrorFallbackKey = 'message.backup.failed'
): string {
  const errorMessage = error instanceof Error ? error.message : ''
  const errorCode =
    typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
      ? error.code
      : undefined
  const resolvedKey = resolveBackupErrorKey(error)
  if (resolvedKey) return i18n.t(resolvedKey)

  const diskFullDetails = errorMessage.match(new RegExp(`${BACKUP_DISK_FULL_ERROR_CODE}:(\\d+)`))
  if (diskFullDetails) {
    return i18n.t('backup.error.disk_full_with_available', {
      available: formatFileSize(Number(diskFullDetails[1]))
    })
  }

  if (errorCode === 'ENOSPC' || errorMessage.includes('ENOSPC') || /no space left on device/i.test(errorMessage)) {
    return i18n.t('backup.error.disk_full')
  }

  return i18n.t(fallbackKey)
}
