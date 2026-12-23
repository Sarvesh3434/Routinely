import * as SQLite from 'expo-sqlite';
import { generateUuid } from '../utils/id';
import { bootstrapLocalWorkspace, runMigrations } from './bootstrap';

const DATABASE_NAME = 'routinely.db';

let databasePromise: Promise<{
  db: SQLite.SQLiteDatabase;
  activeUserId: string;
}> | null = null;

async function initializeDatabase(): Promise<{
  db: SQLite.SQLiteDatabase;
  activeUserId: string;
}> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await runMigrations(db);
  const activeUserId = await bootstrapLocalWorkspace(db, generateUuid);
  return { db, activeUserId };
}

export function getDatabaseContext(): Promise<{
  db: SQLite.SQLiteDatabase;
  activeUserId: string;
}> {
  if (!databasePromise) {
    databasePromise = initializeDatabase().catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  const { db } = await getDatabaseContext();
  return db;
}

export async function getActiveUserId(): Promise<string> {
  const { activeUserId } = await getDatabaseContext();
  return activeUserId;
}
