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

/**
 * Serializes `withTransactionAsync` calls on the shared database handle so
 * concurrent React effects / sync runs cannot overlap transactions in expo-sqlite (especially on Web WASM).
 */
function serializeTransactions(
  rawDb: SQLite.SQLiteDatabase
): SQLite.SQLiteDatabase {
  let tail: Promise<void> = Promise.resolve();

  return new Proxy(rawDb, {
    get(target, prop) {
      if (prop === 'withTransactionAsync') {
        return (task: () => Promise<void>) => {
          const next = tail.then(() => target.withTransactionAsync(task));
          tail = next.catch(() => {});
          return next;
        };
      }
      const value = Reflect.get(target, prop, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

async function initializeDatabase(): Promise<{
  db: SQLite.SQLiteDatabase;
  activeUserId: string;
}> {
  const rawDb = await SQLite.openDatabaseAsync(DATABASE_NAME);
  const db = serializeTransactions(rawDb);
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
