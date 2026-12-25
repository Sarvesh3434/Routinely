import type { PrismaClient } from '@prisma/client';
import crypto from 'node:crypto';

export interface StoredUser {
  id: string;
  email: string;
  passwordHash: string | null;
  googleSub: string | null;
  displayName: string;
  avatarUrl: string | null;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredSession {
  id: string;
  userId: string;
  refreshTokenHash: string;
  userAgent: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface StoredAuthToken {
  id: string;
  userId: string;
  type: 'email_verification' | 'password_reset';
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

export interface AuthRepository {
  findUserByEmail(email: string): Promise<StoredUser | null>;
  findUserById(id: string): Promise<StoredUser | null>;
  findUserByGoogleSub(sub: string): Promise<StoredUser | null>;
  createUser(params: {
    email: string;
    passwordHash: string | null;
    googleSub?: string | null;
    displayName: string;
    avatarUrl?: string | null;
    emailVerified?: boolean;
  }): Promise<StoredUser>;
  markEmailVerified(userId: string): Promise<void>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
  createSession(params: {
    userId: string;
    refreshTokenHash: string;
    userAgent: string | null;
    expiresAt: Date;
  }): Promise<StoredSession>;
  findSessionByTokenHash(tokenHash: string): Promise<StoredSession | null>;
  rotateSessionToken(params: {
    sessionId: string;
    nextRefreshTokenHash: string;
    nextExpiresAt: Date;
  }): Promise<void>;
  revokeSession(sessionId: string): Promise<void>;
  revokeAllUserSessions(userId: string): Promise<void>;
  createAuthToken(params: {
    userId: string;
    type: 'email_verification' | 'password_reset';
    tokenHash: string;
    expiresAt: Date;
  }): Promise<StoredAuthToken>;
  findValidAuthToken(
    tokenHash: string,
    type: 'email_verification' | 'password_reset'
  ): Promise<StoredAuthToken | null>;
  markAuthTokenUsed(tokenId: string): Promise<void>;
}

export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findUserByEmail(email: string): Promise<StoredUser | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findUserById(id: string): Promise<StoredUser | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findUserByGoogleSub(googleSub: string): Promise<StoredUser | null> {
    return this.prisma.user.findUnique({ where: { googleSub } });
  }

  async createUser(params: {
    email: string;
    passwordHash: string | null;
    googleSub?: string | null;
    displayName: string;
    avatarUrl?: string | null;
    emailVerified?: boolean;
  }): Promise<StoredUser> {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: params.email,
          passwordHash: params.passwordHash,
          googleSub: params.googleSub ?? null,
          displayName: params.displayName,
          avatarUrl: params.avatarUrl ?? null,
          emailVerified: params.emailVerified ?? false,
        },
      });

      await tx.userSettings.create({
        data: {
          id: crypto.randomUUID(),
          userId: user.id,
          themeMode: 'system',
          weekStartsOn: 1,
          dailyReminderEnabled: false,
          timezone: 'UTC',
        },
      });

      await tx.syncMetadata.create({
        data: {
          userId: user.id,
        },
      });

      return user;
    });
  }

  async markEmailVerified(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { emailVerified: true },
    });
  }

  async updatePasswordHash(
    userId: string,
    passwordHash: string
  ): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  }

  createSession(params: {
    userId: string;
    refreshTokenHash: string;
    userAgent: string | null;
    expiresAt: Date;
  }): Promise<StoredSession> {
    return this.prisma.userSession.create({
      data: {
        userId: params.userId,
        refreshTokenHash: params.refreshTokenHash,
        userAgent: params.userAgent,
        expiresAt: params.expiresAt,
      },
    });
  }

  findSessionByTokenHash(tokenHash: string): Promise<StoredSession | null> {
    return this.prisma.userSession.findUnique({
      where: { refreshTokenHash: tokenHash },
    });
  }

  async rotateSessionToken(params: {
    sessionId: string;
    nextRefreshTokenHash: string;
    nextExpiresAt: Date;
  }): Promise<void> {
    await this.prisma.userSession.update({
      where: { id: params.sessionId },
      data: {
        refreshTokenHash: params.nextRefreshTokenHash,
        expiresAt: params.nextExpiresAt,
      },
    });
  }

  async revokeSession(sessionId: string): Promise<void> {
    await this.prisma.userSession.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async createAuthToken(params: {
    userId: string;
    type: 'email_verification' | 'password_reset';
    tokenHash: string;
    expiresAt: Date;
  }): Promise<StoredAuthToken> {
    const row = await this.prisma.authToken.create({
      data: {
        userId: params.userId,
        type: params.type,
        tokenHash: params.tokenHash,
        expiresAt: params.expiresAt,
      },
    });
    return {
      ...row,
      type: row.type as StoredAuthToken['type'],
    };
  }

  async findValidAuthToken(
    tokenHash: string,
    type: 'email_verification' | 'password_reset'
  ): Promise<StoredAuthToken | null> {
    const row = await this.prisma.authToken.findUnique({
      where: { tokenHash },
    });
    if (!row || row.type !== type || row.usedAt || row.expiresAt < new Date()) {
      return null;
    }
    return {
      ...row,
      type: row.type as 'email_verification' | 'password_reset',
    };
  }

  async markAuthTokenUsed(tokenId: string): Promise<void> {
    await this.prisma.authToken.update({
      where: { id: tokenId },
      data: { usedAt: new Date() },
    });
  }
}
