import {
  createCategoryInputSchema,
  type Category,
  type CreateCategoryInput,
} from '@routinely/shared';
import type { SQLiteExecutor } from './bootstrap';
import { enqueueSyncOperation } from './outbox';

interface CategoryRow {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string;
  is_default: number;
  sort_order: number;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: 'pending' | 'synced' | 'conflict';
}

function mapCategoryRow(row: CategoryRow): Category {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    color: row.color,
    icon: row.icon,
    isDefault: row.is_default === 1,
    sortOrder: row.sort_order,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: row.sync_status,
  };
}

export async function listCategories(
  db: SQLiteExecutor,
  userId: string
): Promise<Category[]> {
  const rows = await db.getAllAsync<CategoryRow>(
    `SELECT * FROM categories
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY sort_order ASC, name ASC`,
    userId
  );
  return rows.map(mapCategoryRow);
}

export async function createCategory(
  db: SQLiteExecutor,
  userId: string,
  rawInput: CreateCategoryInput,
  generateId: () => string
): Promise<Category> {
  const input = createCategoryInputSchema.parse(rawInput);
  const now = new Date().toISOString();
  const id = generateId();

  const maxSortRow = await db.getFirstAsync<{ max_sort: number | null }>(
    'SELECT MAX(sort_order) as max_sort FROM categories WHERE user_id = ? AND deleted_at IS NULL',
    userId
  );
  const sortOrder = (maxSortRow?.max_sort ?? 0) + 1;

  const category: Category = {
    id,
    userId,
    name: input.name,
    color: input.color,
    icon: input.icon,
    isDefault: false,
    sortOrder,
    version: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO categories (
        id, user_id, name, color, icon, is_default, sort_order,
        version, created_at, updated_at, deleted_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, 0, ?, 1, ?, ?, NULL, 'pending')`,
      category.id,
      userId,
      category.name,
      category.color,
      category.icon,
      category.sortOrder,
      now,
      now
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'categories',
      entityId: category.id,
      action: 'create',
      payload: category,
      now,
      generateId,
    });
  });

  return category;
}

export async function softDeleteCategory(
  db: SQLiteExecutor,
  userId: string,
  categoryId: string,
  generateId: () => string
): Promise<boolean> {
  const existing = await db.getFirstAsync<CategoryRow>(
    'SELECT * FROM categories WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
    categoryId,
    userId
  );
  if (!existing) return false;

  const now = new Date().toISOString();
  const nextVersion = existing.version + 1;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE categories
       SET deleted_at = ?, version = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      now,
      nextVersion,
      now,
      categoryId,
      userId
    );

    await enqueueSyncOperation(db, {
      userId,
      entityType: 'categories',
      entityId: categoryId,
      action: 'delete',
      payload: { id: categoryId, deletedAt: now, version: nextVersion },
      now,
      generateId,
    });
  });

  return true;
}
