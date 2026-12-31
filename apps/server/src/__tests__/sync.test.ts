import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import {
  SYNC_ENTITY_ORDER,
  type SyncEntityType,
  type SyncPushOperationInput,
  type SyncPushResultItem,
} from '@routinely/shared';
import { createApp } from '../app';
import type { ServerConfig } from '../config/env';
import type {
  AuthRepository,
  StoredAuthToken,
  StoredSession,
  StoredUser,
} from '../repositories/authRepository';
import type { SyncRepository } from '../repositories/syncRepository';

class InMemoryAuthRepo implements AuthRepository {
  private users = new Map<string, StoredUser>();
  private sessions = new Map<string, StoredSession>();
  private tokens = new Map<string, StoredAuthToken>();

  async findUserByEmail(email: string) {
    return Array.from(this.users.values()).find((u) => u.email === email) ?? null;
  }
  async findUserById(id: string) {
    return this.users.get(id) ?? null;
  }
  async findUserByGoogleSub(sub: string) {
    return Array.from(this.users.values()).find((u) => u.googleSub === sub) ?? null;
  }
  async createUser(params: {
    email: string;
    passwordHash: string | null;
    googleSub?: string | null;
    displayName: string;
    emailVerified?: boolean;
  }) {
    const now = new Date();
    const user: StoredUser = {
      id: crypto.randomUUID(),
      email: params.email,
      passwordHash: params.passwordHash,
      googleSub: params.googleSub ?? null,
      displayName: params.displayName,
      avatarUrl: null,
      emailVerified: Boolean(params.emailVerified),
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    return user;
  }
  async markEmailVerified(userId: string) {
    const u = this.users.get(userId);
    if (u) u.emailVerified = true;
  }
  async updatePasswordHash(userId: string, hash: string) {
    const u = this.users.get(userId);
    if (u) u.passwordHash = hash;
  }
  async createSession(params: {
    userId: string;
    refreshTokenHash: string;
    userAgent: string | null;
    expiresAt: Date;
  }) {
    const s: StoredSession = {
      id: crypto.randomUUID(),
      ...params,
      revokedAt: null,
    };
    this.sessions.set(s.id, s);
    return s;
  }
  async findSessionByTokenHash(hash: string) {
    return Array.from(this.sessions.values()).find((s) => s.refreshTokenHash === hash) ?? null;
  }
  async rotateSessionToken(params: {
    sessionId: string;
    nextRefreshTokenHash: string;
    nextExpiresAt: Date;
  }) {
    const s = this.sessions.get(params.sessionId);
    if (s) {
      s.refreshTokenHash = params.nextRefreshTokenHash;
      s.expiresAt = params.nextExpiresAt;
    }
  }
  async revokeSession(sessionId: string) {
    const s = this.sessions.get(sessionId);
    if (s) s.revokedAt = new Date();
  }
  async revokeAllUserSessions(userId: string) {
    for (const s of this.sessions.values()) {
      if (s.userId === userId) s.revokedAt = new Date();
    }
  }
  async createAuthToken(params: {
    userId: string;
    type: 'email_verification' | 'password_reset';
    tokenHash: string;
    expiresAt: Date;
  }) {
    const t: StoredAuthToken = { id: crypto.randomUUID(), ...params, usedAt: null };
    this.tokens.set(t.id, t);
    return t;
  }
  async findValidAuthToken() {
    return null;
  }
  async markAuthTokenUsed() {}
}

class InMemorySyncRepo implements SyncRepository {
  private processed = new Map<string, { userId: string; result: SyncPushResultItem }>();
  private store = new Map<SyncEntityType, Map<string, Record<string, unknown>>>();

  constructor() {
    for (const type of SYNC_ENTITY_ORDER) {
      this.store.set(type, new Map());
    }
  }

  async processPushOperations(
    userId: string,
    operations: SyncPushOperationInput[]
  ) {
    const results: SyncPushResultItem[] = [];
    for (const op of operations) {
      const cached = this.processed.get(op.idempotencyKey);
      if (cached) {
        results.push({ ...cached.result, operationId: op.id, status: 'duplicate' });
        continue;
      }

      const bucket = this.store.get(op.entityType)!;
      const existing = bucket.get(op.entityId);
      const incomingVersion =
        typeof op.payload.version === 'number' ? op.payload.version : 1;

      if (existing && existing.userId !== userId) {
        results.push({
          operationId: op.id,
          idempotencyKey: op.idempotencyKey,
          entityType: op.entityType,
          entityId: op.entityId,
          status: 'rejected',
          reason: 'Access denied',
        });
        continue;
      }

      if (existing && incomingVersion <= Number(existing.version ?? 0)) {
        results.push({
          operationId: op.id,
          idempotencyKey: op.idempotencyKey,
          entityType: op.entityType,
          entityId: op.entityId,
          status: 'conflict',
          serverVersion: Number(existing.version),
          serverRecord: existing,
          reason: 'Server has newer or equal version',
        });
        continue;
      }

      const now = new Date().toISOString();
      const saved: Record<string, unknown> = {
        ...existing,
        ...op.payload,
        id: op.entityId,
        userId,
        version: incomingVersion,
        updatedAt: now,
        deletedAt:
          op.action === 'delete'
            ? (op.payload.deletedAt ?? now)
            : (op.payload.deletedAt ?? null),
      };
      bucket.set(op.entityId, saved);

      const result: SyncPushResultItem = {
        operationId: op.id,
        idempotencyKey: op.idempotencyKey,
        entityType: op.entityType,
        entityId: op.entityId,
        status: 'applied',
        serverVersion: incomingVersion,
      };
      this.processed.set(op.idempotencyKey, { userId, result });
      results.push(result);
    }

    return { serverTimestamp: new Date().toISOString(), results };
  }

  async pullChangesSince(userId: string, sinceIso: string | null) {
    const changes = {} as Record<SyncEntityType, Record<string, unknown>[]>;
    for (const type of SYNC_ENTITY_ORDER) {
      const bucket = this.store.get(type)!;
      changes[type] = Array.from(bucket.values()).filter((rec) => {
        if (rec.userId !== userId) return false;
        if (!sinceIso) return true;
        return String(rec.updatedAt) > sinceIso;
      });
    }
    return { serverTimestamp: new Date().toISOString(), changes };
  }
}

const TEST_CONFIG: ServerConfig = {
  port: 0,
  nodeEnv: 'test',
  jwtAccessSecret: 'sync-test-access-secret',
  jwtRefreshSecret: 'sync-test-refresh-secret',
  accessTokenTtlSeconds: 900,
  refreshTokenTtlDays: 30,
  corsOrigin: '*',
  googleClientId: null,
};

test('sync endpoints handle idempotent push, conflict detection, tombstones, and user-isolated pull', async () => {
  const authRepo = new InMemoryAuthRepo();
  const syncRepo = new InMemorySyncRepo();
  const app = createApp({
    config: TEST_CONFIG,
    authRepo,
    syncRepo,
    disableRateLimit: true,
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    const registerUser = async (email: string) => {
      const res = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: 'Password123!', displayName: email }),
      });
      return (await res.json()) as { accessToken: string; user: { id: string } };
    };

    const userA = await registerUser('usera@example.com');
    const userB = await registerUser('userb@example.com');

    const actId = crypto.randomUUID();
    const idemp1 = crypto.randomUUID();

    // 1. Push create operation
    const push1 = await fetch(`${baseUrl}/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.accessToken}`,
      },
      body: JSON.stringify({
        operations: [
          {
            id: crypto.randomUUID(),
            entityType: 'activities',
            entityId: actId,
            action: 'create',
            payload: { title: 'Morning Run', version: 1, frequency: 'daily' },
            idempotencyKey: idemp1,
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    });
    assert.equal(push1.status, 200);
    const push1Body = (await push1.json()) as { results: SyncPushResultItem[] };
    assert.equal(push1Body.results[0].status, 'applied');

    // 2. Retrying same idempotencyKey returns duplicate
    const pushDup = await fetch(`${baseUrl}/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.accessToken}`,
      },
      body: JSON.stringify({
        operations: [
          {
            id: crypto.randomUUID(),
            entityType: 'activities',
            entityId: actId,
            action: 'create',
            payload: { title: 'Morning Run', version: 1 },
            idempotencyKey: idemp1,
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    });
    const pushDupBody = (await pushDup.json()) as { results: SyncPushResultItem[] };
    assert.equal(pushDupBody.results[0].status, 'duplicate');

    // 3. Stale version update returns conflict with serverRecord
    const pushConflict = await fetch(`${baseUrl}/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.accessToken}`,
      },
      body: JSON.stringify({
        operations: [
          {
            id: crypto.randomUUID(),
            entityType: 'activities',
            entityId: actId,
            action: 'update',
            payload: { title: 'Stale Edit', version: 1 },
            idempotencyKey: crypto.randomUUID(),
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    });
    const conflictBody = (await pushConflict.json()) as {
      results: SyncPushResultItem[];
    };
    assert.equal(conflictBody.results[0].status, 'conflict');
    assert.equal(conflictBody.results[0].serverVersion, 1);

    // 4. User B cannot pull or overwrite User A's activity
    const pullB = await fetch(`${baseUrl}/sync/pull`, {
      headers: { Authorization: `Bearer ${userB.accessToken}` },
    });
    const pullBBody = (await pullB.json()) as {
      changes: Record<SyncEntityType, unknown[]>;
    };
    assert.equal(pullBBody.changes.activities.length, 0);

    // 5. Soft delete tombstone propagates in pull for User A
    const pushDel = await fetch(`${baseUrl}/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.accessToken}`,
      },
      body: JSON.stringify({
        operations: [
          {
            id: crypto.randomUUID(),
            entityType: 'activities',
            entityId: actId,
            action: 'delete',
            payload: { version: 2, deletedAt: new Date().toISOString() },
            idempotencyKey: crypto.randomUUID(),
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    });
    const delBody = (await pushDel.json()) as { results: SyncPushResultItem[] };
    assert.equal(delBody.results[0].status, 'applied');

    const pullA = await fetch(`${baseUrl}/sync/pull`, {
      headers: { Authorization: `Bearer ${userA.accessToken}` },
    });
    const pullABody = (await pullA.json()) as {
      changes: Record<SyncEntityType, { deletedAt: string | null }[]>;
    };
    assert.equal(pullABody.changes.activities.length, 1);
    assert.ok(pullABody.changes.activities[0].deletedAt);

    // 6. Goal tree (phases + steps) and scheduled_rest_days sync with user isolation
    const resId = crypto.randomUUID();
    const phaseId = crypto.randomUUID();
    const stepId = crypto.randomUUID();
    const restId = crypto.randomUUID();
    const pushRoadmap = await fetch(`${baseUrl}/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.accessToken}`,
      },
      body: JSON.stringify({
        operations: [
          {
            id: crypto.randomUUID(),
            entityType: 'resolutions',
            entityId: resId,
            action: 'create',
            payload: { title: 'Learn Java', targetValue: 100, targetUnit: '%', version: 1 },
            idempotencyKey: crypto.randomUUID(),
            createdAt: new Date().toISOString(),
          },
          {
            id: crypto.randomUUID(),
            entityType: 'resolution_phases',
            entityId: phaseId,
            action: 'create',
            payload: { resolutionId: resId, title: 'Foundations', sortOrder: 0, version: 1 },
            idempotencyKey: crypto.randomUUID(),
            createdAt: new Date().toISOString(),
          },
          {
            id: crypto.randomUUID(),
            entityType: 'resolution_steps',
            entityId: stepId,
            action: 'create',
            payload: {
              resolutionId: resId,
              phaseId,
              title: 'Variables',
              mode: 'numeric',
              targetValue: 5,
              targetUnit: 'hrs',
              version: 1,
            },
            idempotencyKey: crypto.randomUUID(),
            createdAt: new Date().toISOString(),
          },
          {
            id: crypto.randomUUID(),
            entityType: 'scheduled_rest_days',
            entityId: restId,
            action: 'create',
            payload: { restDate: '2027-01-03', dayType: 'rest', note: 'Recovery', version: 1 },
            idempotencyKey: crypto.randomUUID(),
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    });
    assert.equal(pushRoadmap.status, 200);
    const roadmapBody = (await pushRoadmap.json()) as { results: SyncPushResultItem[] };
    assert.ok(roadmapBody.results.every((r) => r.status === 'applied'));

    const pullA2 = await fetch(`${baseUrl}/sync/pull`, {
      headers: { Authorization: `Bearer ${userA.accessToken}` },
    });
    const pullA2Body = (await pullA2.json()) as {
      changes: Record<SyncEntityType, unknown[]>;
    };
    assert.equal(pullA2Body.changes.resolution_phases.length, 1);
    assert.equal(pullA2Body.changes.resolution_steps.length, 1);
    assert.equal(pullA2Body.changes.scheduled_rest_days.length, 1);

    const pullB2 = await fetch(`${baseUrl}/sync/pull`, {
      headers: { Authorization: `Bearer ${userB.accessToken}` },
    });
    const pullB2Body = (await pullB2.json()) as {
      changes: Record<SyncEntityType, unknown[]>;
    };
    assert.equal(pullB2Body.changes.resolution_phases.length, 0);
    assert.equal(pullB2Body.changes.resolution_steps.length, 0);
    assert.equal(pullB2Body.changes.scheduled_rest_days.length, 0);
  } finally {
    server.close();
  }
});
