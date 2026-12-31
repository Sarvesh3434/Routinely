export {
  bindCloudAccountToLocalDb,
  ensureLocalGuestWorkspace,
} from './accountRepository';
export {
  createActivity,
  getActivityWithScheduleById,
  listActivitiesWithSchedule,
  listTargetHistory,
  setActivityStatus,
  softDeleteActivity,
  updateActivity,
  type ActivityWithSchedule,
} from './activityRepository';
export {
  bootstrapLocalWorkspace,
  DEFAULT_CATEGORIES,
  runMigrations,
  type DefaultCategorySeed,
  type SQLiteExecutor,
} from './bootstrap';
export {
  createCategory,
  listCategories,
  softDeleteCategory,
} from './categoryRepository';
export {
  listDailyCheckIns,
  upsertDailyCheckIn,
} from './checkInRepository';
export {
  getActiveUserId,
  getDatabase,
  getDatabaseContext,
  setActiveUserId,
} from './client';
export {
  finalizeEndedDaysSnapshot,
  listDraftLogIds,
  listLogRevisions,
  listLogsInRange,
  recordActivityProgress,
} from './logRepository';
export {
  createNotificationRule,
  listNotificationRules,
  setLocalNotificationIds,
  softDeleteNotificationRule,
  updateNotificationRule,
} from './notificationRepository';
export { enqueueSyncOperation } from './outbox';
export {
  createResolution,
  listResolutionsWithLinks,
  setActivityResolutions,
  softDeleteResolution,
  updateResolution,
  type ResolutionWithLinks,
} from './resolutionRepository';
export {
  createResolutionPhase,
  listResolutionPhases,
  reorderResolutionPhases,
  softDeleteResolutionPhase,
  updateResolutionPhase,
} from './resolutionPhaseRepository';
export {
  createResolutionStep,
  deleteResolutionStep,
  listResolutionSteps,
  reorderResolutionSteps,
  toggleResolutionStep,
  updateResolutionStep,
  type CreateResolutionStepInput,
} from './resolutionStepRepository';
export {
  deleteScheduledRestDay,
  listScheduledRestDays,
  upsertScheduledRestDay,
} from './restDayRepository';
export { INITIAL_PRAGMAS, MIGRATIONS, type Migration } from './schema';
export {
  getCustomAccentHex,
  getUserProfile,
  getUserSettings,
  updateAccentTheme,
  updateCustomAccentHex,
  updateDisplayName,
  updateThemeMode,
} from './settingsRepository';
export {
  applyPulledChanges,
  getSyncMetadata,
  listPendingSyncOperations,
  listSyncConflicts,
  recordSyncFailure,
  recordSyncPushResults,
  resolveConflictKeepLocal,
  resolveConflictUseServer,
  type SyncConflictItem,
  type SyncMetadataState,
} from './syncRepository';
