import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { createApp } from '../app';
import type { ServerConfig } from '../config/env';
import type {
  AuthRepository,
  StoredAuthToken,
  StoredSession,
  StoredUser,
} from '../repositories/authRepository';

class InMemoryAuthRepository implements AuthRepository {
  private users = new Map<string, StoredUser>();
  private sessions = new Map<string, StoredSession>();
  private authTokens = new Map<string, StoredAuthToken>();

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    for (const user of this.users.values()) {
      if (user.email === email) return user;
    }
    return null;
  }

  async findUserById(id: string): Promise<StoredUser | null> {
    return this.users.get(id) ?? null;
  }

  async findUserByGoogleSub(sub: string): Promise<StoredUser | null> {
    for (const user of this.users.values()) {
      if (user.googleSub === sub) return user;
    }
    return null;
  }

  async createUser(params: {
    email: string;
    passwordHash: string | null;
    googleSub?: string | null;
    displayName: string;
    emailVerified?: boolean;
  }): Promise<StoredUser> {
    const now = new Date();
    const user: StoredUser = {
      id: crypto.randomUUID(),
      email: params.email,
      passwordHash: params.passwordHash,
      googleSub: params.googleSub ?? null,
      displayName: params.displayName,
      avatarUrl: null,
      emailVerified: params.emailVerified ?? false,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    return user;
  }

  async markEmailVerified(userId: string): Promise<void> {
    const user = this.users.get(userId);
    if (user) {
      user.emailVerified = true;
      user.updatedAt = new Date();
    }
  }

  async updatePasswordHash(
    userId: string,
    passwordHash: string
  ): Promise<void> {
    const user = this.users.get(userId);
    if (user) {
      user.passwordHash = passwordHash;
      user.updatedAt = new Date();
    }
  }

  async createSession(params: {
    userId: string;
    refreshTokenHash: string;
    userAgent: string | null;
    expiresAt: Date;
  }): Promise<StoredSession> {
    const session: StoredSession = {
      id: crypto.randomUUID(),
      userId: params.userId,
      refreshTokenHash: params.refreshTokenHash,
      userAgent: params.userAgent,
      expiresAt: params.expiresAt,
      revokedAt: null,
    };
    this.sessions.set(session.id, session);
    return session;
  }

  async findSessionByTokenHash(
    tokenHash: string
  ): Promise<StoredSession | null> {
    for (const s of this.sessions.values()) {
      if (s.refreshTokenHash === tokenHash) return s;
    }
    return null;
  }

  async rotateSessionToken(params: {
    sessionId: string;
    nextRefreshTokenHash: string;
    nextExpiresAt: Date;
  }): Promise<void> {
    const s = this.sessions.get(params.sessionId);
    if (s) {
      s.refreshTokenHash = params.nextRefreshTokenHash;
      s.expiresAt = params.nextExpiresAt;
    }
  }

  async revokeSession(sessionId: string): Promise<void> {
    const s = this.sessions.get(sessionId);
    if (s) {
      s.revokedAt = new Date();
    }
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    for (const s of this.sessions.values()) {
      if (s.userId === userId && !s.revokedAt) {
        s.revokedAt = new Date();
      }
    }
  }

  async createAuthToken(params: {
    userId: string;
    type: 'email_verification' | 'password_reset';
    tokenHash: string;
    expiresAt: Date;
  }): Promise<StoredAuthToken> {
    const token: StoredAuthToken = {
      id: crypto.randomUUID(),
      userId: params.userId,
      type: params.type,
      tokenHash: params.tokenHash,
      expiresAt: params.expiresAt,
      usedAt: null,
    };
    this.authTokens.set(token.id, token);
    return token;
  }

  async findValidAuthToken(
    tokenHash: string,
    type: 'email_verification' | 'password_reset'
  ): Promise<StoredAuthToken | null> {
    for (const t of this.authTokens.values()) {
      if (
        t.tokenHash === tokenHash &&
        t.type === type &&
        !t.usedAt &&
        t.expiresAt >= new Date()
      ) {
        return t;
      }
    }
    return null;
  }

  async markAuthTokenUsed(tokenId: string): Promise<void> {
    const t = this.authTokens.get(tokenId);
    if (t) {
      t.usedAt = new Date();
    }
  }
}

const TEST_CONFIG: ServerConfig = {
  port: 0,
  nodeEnv: 'test',
  jwtAccessSecret: 'test-access-secret-123456',
  jwtRefreshSecret: 'test-refresh-secret-123456',
  accessTokenTtlSeconds: 900,
  refreshTokenTtlDays: 30,
  corsOrigin: '*',
  googleClientId: null,
};

test('auth lifecycle: register, verify email, /me, refresh rotation, password reset, logout', async () => {
  const repo = new InMemoryAuthRepository();
  const app = createApp({
    config: TEST_CONFIG,
    authRepo: repo,
    disableRateLimit: true,
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);

    // 1. Register
    const regRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sarvesh@example.com',
        password: 'StrongPassword123!',
        displayName: 'Sarvesh',
      }),
    });
    assert.equal(regRes.status, 201);
    const regBody = (await regRes.json()) as {
      user: { id: string; email: string; emailVerified: boolean };
      accessToken: string;
      refreshToken: string;
      verificationTokenPreview: string;
    };
    assert.equal(regBody.user.email, 'sarvesh@example.com');
    assert.equal(regBody.user.emailVerified, false);
    assert.ok(regBody.accessToken);
    assert.ok(regBody.refreshToken);

    // 2. Duplicate registration blocked
    const dupRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sarvesh@example.com',
        password: 'StrongPassword123!',
        displayName: 'Sarvesh',
      }),
    });
    assert.equal(dupRes.status, 409);

    // 3. Protected /me rejects missing token and accepts valid Bearer token
    const unauthMe = await fetch(`${baseUrl}/auth/me`);
    assert.equal(unauthMe.status, 401);

    const meRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${regBody.accessToken}` },
    });
    assert.equal(meRes.status, 200);
    const meBody = (await meRes.json()) as { user: { id: string } };
    assert.equal(meBody.user.id, regBody.user.id);

    // 4. Verify email
    const verifyRes = await fetch(`${baseUrl}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: regBody.verificationTokenPreview }),
    });
    assert.equal(verifyRes.status, 200);

    // 5. Refresh token rotation invalidates old refresh token
    const refreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: regBody.refreshToken }),
    });
    assert.equal(refreshRes.status, 200);
    const refreshBody = (await refreshRes.json()) as {
      accessToken: string;
      refreshToken: string;
    };
    assert.notEqual(refreshBody.refreshToken, regBody.refreshToken);

    const reuseOldRefresh = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: regBody.refreshToken }),
    });
    assert.equal(reuseOldRefresh.status, 401);

    // 6. Forgot & reset password revokes existing sessions
    const forgotRes = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sarvesh@example.com' }),
    });
    assert.equal(forgotRes.status, 200);
    const forgotBody = (await forgotRes.json()) as {
      resetTokenPreview: string;
    };

    const resetRes = await fetch(`${baseUrl}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: forgotBody.resetTokenPreview,
        newPassword: 'NewStrongPassword999!',
      }),
    });
    assert.equal(resetRes.status, 200);

    const revokedRefresh = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: refreshBody.refreshToken }),
    });
    assert.equal(revokedRefresh.status, 401);

    // 7. Login with new password & logout
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sarvesh@example.com',
        password: 'NewStrongPassword999!',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = (await loginRes.json()) as { refreshToken: string };

    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: loginBody.refreshToken }),
    });
    assert.equal(logoutRes.status, 204);
  } finally {
    server.close();
  }
});
