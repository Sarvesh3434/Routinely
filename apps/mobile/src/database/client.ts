import * as SQLite from 'expo-sqlite';
import { loadAuthSessionTokens } from '../services/secureAuthStorage';
import { generateUuid } from '../utils/id';
import { bootstrapLocalWorkspace, runMigrations } from './bootstrap';

const DATABASE_NAME = 'routinely.db';

let databasePromise: Promise<{
  db: SQLite.SQLiteDatabase;
  activeUserId: string;
}> | null = null;

let currentActiveUserId: string | null = null;

async function initializeDatabase(): Promise<{
  db: SQLite.SQLiteDatabase;
  activeUserId: string;
}> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await runMigrations(db);

  const tokens = await loadAuthSessionTokens();
  if (tokens.activeUserId) {
    const existing = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM users WHERE id = ? LIMIT 1',
      tokens.activeUserId
    );
    if (existing) {
      currentActiveUserId = existing.id;
      return { db, activeUserId: existing.id };
    }
  }

  const fallbackUserId = await bootstrapLocalWorkspace(db, generateUuid);
  currentActiveUserId = fallbackUserId;
  return { db, activeUserId: fallbackUserId };
}

export async function getDatabaseContext(): Promise<{
  db: SQLite.SQLiteDatabase;
  activeUserId: string;
}> {
  if (!databasePromise) {
    databasePromise = initializeDatabase().catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  const ctx = await databasePromise;
  return {
    db: ctx.db,
    activeUserId: currentActiveUserId ?? ctx.activeUserId,
  };
}

export function setActiveUserId(userId: string): void {
  currentActiveUserId = userId;
}

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  const { db } = await getDatabaseContext();
  return db;
}

export async function getActiveUserId(): Promise<string> {
  const { activeUserId } = await getDatabaseContext();
  return activeUserId;
}
