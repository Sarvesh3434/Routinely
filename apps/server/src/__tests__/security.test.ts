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

class SecurityMemoryAuthRepo implements AuthRepository {
  private users = new Map<string, StoredUser>();
  private sessions = new Map<string, StoredSession>();

  async findUserByEmail(email: string) {
    return Array.from(this.users.values()).find((u) => u.email === email) ?? null;
  }
  async findUserById(id: string) {
    return this.users.get(id) ?? null;
  }
  async findUserByGoogleSub() {
    return null;
  }
  async createUser(params: {
    email: string;
    passwordHash: string | null;
    displayName: string;
    emailVerified?: boolean;
  }) {
    const now = new Date();
    const user: StoredUser = {
      id: crypto.randomUUID(),
      email: params.email,
      passwordHash: params.passwordHash,
      googleSub: null,
      displayName: params.displayName,
      avatarUrl: null,
      emailVerified: Boolean(params.emailVerified),
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    return user;
  }
  async markEmailVerified() {}
  async updatePasswordHash() {}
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
  async rotateSessionToken() {}
  async revokeSession() {}
  async revokeAllUserSessions() {}
  async createAuthToken(params: {
    userId: string;
    type: 'email_verification' | 'password_reset';
    tokenHash: string;
    expiresAt: Date;
  }): Promise<StoredAuthToken> {
    return { id: crypto.randomUUID(), ...params, usedAt: null };
  }
  async findValidAuthToken() {
    return null;
  }
  async markAuthTokenUsed() {}
}

class SecurityMemorySyncRepo implements SyncRepository {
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
      const bucket = this.store.get(op.entityType)!;
      const existing = bucket.get(op.entityId);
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

      // Always overwrite payload userId with authenticated userId
      const saved = {
        ...op.payload,
        id: op.entityId,
        userId,
        version: Number(op.payload.version ?? 1),
        updatedAt: new Date().toISOString(),
      };
      bucket.set(op.entityId, saved);
      results.push({
        operationId: op.id,
        idempotencyKey: op.idempotencyKey,
        entityType: op.entityType,
        entityId: op.entityId,
        status: 'applied',
        serverVersion: saved.version,
      });
    }
    return { serverTimestamp: new Date().toISOString(), results };
  }

  async pullChangesSince(userId: string) {
    const changes = {} as Record<SyncEntityType, Record<string, unknown>[]>;
    for (const type of SYNC_ENTITY_ORDER) {
      changes[type] = Array.from(this.store.get(type)!.values()).filter(
        (r) => r.userId === userId
      );
    }
    return { serverTimestamp: new Date().toISOString(), changes };
  }
}

const TEST_CONFIG: ServerConfig = {
  port: 0,
  nodeEnv: 'test',
  jwtAccessSecret: 'security-test-secret-12345',
  jwtRefreshSecret: 'security-test-refresh-12345',
  accessTokenTtlSeconds: 900,
  refreshTokenTtlDays: 30,
  corsOrigin: '*',
  googleClientId: null,
};

test('security: helmet headers, token validation, payload validation, and strict user isolation', async () => {
  const app = createApp({
    config: TEST_CONFIG,
    authRepo: new SecurityMemoryAuthRepo(),
    syncRepo: new SecurityMemorySyncRepo(),
    disableRateLimit: true,
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    // 1. Helmet headers present
    const health = await fetch(`${baseUrl}/health`);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('cross-origin-resource-policy'), 'cross-origin');

    // 2. Protected endpoints reject missing or forged tokens
    const syncUnauth = await fetch(`${baseUrl}/sync/pull`);
    assert.equal(syncUnauth.status, 401);

    const forgedRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: 'Bearer invalid.jwt.signature' },
    });
    assert.equal(forgedRes.status, 401);

    // 3. Input validation rejects invalid payloads
    const badReg = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'not-an-email',
        password: '123',
        displayName: '',
      }),
    });
    assert.equal(badReg.status, 400);

    // 4. Register User A and User B
    const regA = (await (
      await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'alice-sec@example.com',
          password: 'Password123!',
          displayName: 'Alice',
        }),
      })
    ).json()) as { accessToken: string; user: { id: string } };

    const regB = (await (
      await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'bob-sec@example.com',
          password: 'Password123!',
          displayName: 'Bob',
        }),
      })
    ).json()) as { accessToken: string; user: { id: string } };

    const aliceActId = crypto.randomUUID();
    await fetch(`${baseUrl}/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regA.accessToken}`,
      },
      body: JSON.stringify({
        operations: [
          {
            id: crypto.randomUUID(),
            entityType: 'activities',
            entityId: aliceActId,
            action: 'create',
            payload: { title: 'Alice Private Habit', version: 1 },
            idempotencyKey: crypto.randomUUID(),
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    });

    // 5. Bob tries to overwrite Alice's activity or spoof userId in payload
    const spoofId = crypto.randomUUID();
    const bobPushRes = await fetch(`${baseUrl}/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regB.accessToken}`,
      },
      body: JSON.stringify({
        operations: [
          {
            id: crypto.randomUUID(),
            entityType: 'activities',
            entityId: aliceActId,
            action: 'update',
            payload: { userId: regA.user.id, title: 'Hijacked', version: 2 },
            idempotencyKey: crypto.randomUUID(),
            createdAt: new Date().toISOString(),
          },
          {
            id: crypto.randomUUID(),
            entityType: 'activities',
            entityId: spoofId,
            action: 'create',
            payload: { userId: regA.user.id, title: 'Spoofed Owner', version: 1 },
            idempotencyKey: crypto.randomUUID(),
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    });
    const bobPushBody = (await bobPushRes.json()) as {
      results: SyncPushResultItem[];
    };
    assert.equal(bobPushBody.results[0].status, 'rejected');

    // Spoofed record must belong to Bob, NEVER Alice
    const alicePull = (await (
      await fetch(`${baseUrl}/sync/pull`, {
        headers: { Authorization: `Bearer ${regA.accessToken}` },
      })
    ).json()) as { changes: { activities: { id: string; title: string }[] } };

    assert.equal(alicePull.changes.activities.length, 1);
    assert.equal(alicePull.changes.activities[0].title, 'Alice Private Habit');
  } finally {
    server.close();
  }
});
