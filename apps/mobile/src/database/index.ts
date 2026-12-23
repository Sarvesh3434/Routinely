export {
  bootstrapLocalWorkspace,
  DEFAULT_CATEGORIES,
  runMigrations,
  type DefaultCategorySeed,
  type SQLiteExecutor,
} from './bootstrap';
export { getActiveUserId, getDatabase, getDatabaseContext } from './client';
export { INITIAL_PRAGMAS, MIGRATIONS, type Migration } from './schema';
export {
  getUserProfile,
  getUserSettings,
  updateThemeMode,
} from './settingsRepository';
