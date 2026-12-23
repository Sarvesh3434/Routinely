import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import {
  bootstrapLocalWorkspace,
  DEFAULT_CATEGORIES,
  runMigrations,
  type SQLiteExecutor,
} from '../database/bootstrap';
import {
  getUserProfile,
  getUserSettings,
  updateThemeMode,
} from '../database/settingsRepository';

function createInMemoryExecutor(): {
  executor: SQLiteExecutor;
  close: () => void;
} {
  const sqlite = new DatabaseSync(':memory:');
  let inTransaction = false;

  const executor: SQLiteExecutor = {
    async execAsync(source: string) {
      sqlite.exec(source);
    },
    async runAsync(source: string, ...params: (string | number | null)[]) {
      const stmt = sqlite.prepare(source);
      const result = stmt.run(...params);
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      };
    },
    async getFirstAsync<T>(
      source: string,
      ...params: (string | number | null)[]
    ): Promise<T | null> {
      const stmt = sqlite.prepare(source);
      const row = stmt.get(...params) as T | undefined;
      return row ?? null;
    },
    async getAllAsync<T>(
      source: string,
      ...params: (string | number | null)[]
    ): Promise<T[]> {
      const stmt = sqlite.prepare(source);
      return stmt.all(...params) as T[];
    },
    async withTransactionAsync(task: () => Promise<void>) {
      if (inTransaction) {
        await task();
        return;
      }
      inTransaction = true;
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        await task();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      } finally {
        inTransaction = false;
      }
    },
  };

  return {
    executor,
    close: () => sqlite.close(),
  };
}

function createDeterministicIdGenerator() {
  let counter = 0;
  return () => {
    counter += 1;
    return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
  };
}

test('runMigrations creates schema idempotently and bootstraps local workspace', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    // Running migrations a second time must be a safe no-op
    await runMigrations(executor);

    const userId = await bootstrapLocalWorkspace(executor, nextId);
    const secondBootUserId = await bootstrapLocalWorkspace(executor, nextId);
    assert.equal(secondBootUserId, userId);

    const profile = await getUserProfile(executor, userId);
    assert.ok(profile);
    assert.equal(profile.isLocalOnly, true);
    assert.equal(profile.displayName, 'Local User');

    const settings = await getUserSettings(executor, userId);
    assert.ok(settings);
    assert.equal(settings.themeMode, 'system');
    assert.equal(settings.weekStartsOn, 1);

    const categoryRows = await executor.getAllAsync<{ name: string }>(
      'SELECT name FROM categories WHERE user_id = ? ORDER BY sort_order ASC',
      userId
    );
    assert.equal(categoryRows.length, DEFAULT_CATEGORIES.length);
    assert.equal(categoryRows[0].name, DEFAULT_CATEGORIES[0].name);
  } finally {
    close();
  }
});

test('updateThemeMode updates settings, bumps version, and enqueues sync operation', async () => {
  const { executor, close } = createInMemoryExecutor();
  const nextId = createDeterministicIdGenerator();

  try {
    await runMigrations(executor);
    const userId = await bootstrapLocalWorkspace(executor, nextId);

    const updated = await updateThemeMode(executor, userId, 'dark', nextId);
    assert.ok(updated);
    assert.equal(updated.themeMode, 'dark');
    assert.equal(updated.version, 2);
    assert.equal(updated.syncStatus, 'pending');

    const ops = await executor.getAllAsync<{
      entity_type: string;
      action: string;
      status: string;
    }>('SELECT entity_type, action, status FROM sync_operations WHERE user_id = ?', userId);

    assert.equal(ops.length, 1);
    assert.equal(ops[0].entity_type, 'user_settings');
    assert.equal(ops[0].action, 'update');
    assert.equal(ops[0].status, 'pending');
  } finally {
    close();
  }
});
