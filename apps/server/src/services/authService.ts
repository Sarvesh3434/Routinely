import type {
  AuthSessionResponse,
  AuthUserDTO,
  ForgotPasswordInput,
  LoginInput,
  RefreshTokenInput,
  RegisterInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from '@routinely/shared';
import type { ServerConfig } from '../config/env';
import type { AuthRepository, StoredUser } from '../repositories/authRepository';
import {
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  signAccessToken,
  verifyPassword,
} from '../utils/crypto';

export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
  }
}

function toAuthUserDTO(user: StoredUser): AuthUserDTO {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly config: ServerConfig
  ) {}

  private async issueSession(
    user: StoredUser,
    userAgent: string | null
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const accessToken = signAccessToken(
      { userId: user.id, email: user.email },
      this.config.jwtAccessSecret,
      this.config.accessTokenTtlSeconds
    );
    const refreshToken = generateOpaqueToken(48);
    const expiresAt = new Date(
      Date.now() + this.config.refreshTokenTtlDays * 24 * 60 * 60 * 1000
    );

    await this.repo.createSession({
      userId: user.id,
      refreshTokenHash: sha256Hex(refreshToken),
      userAgent,
      expiresAt,
    });

    return { accessToken, refreshToken };
  }

  async register(
    input: RegisterInput,
    userAgent: string | null
  ): Promise<AuthSessionResponse> {
    const existing = await this.repo.findUserByEmail(input.email);
    if (existing) {
      throw new HttpError(409, 'An account with this email already exists');
    }

    const passwordHash = await hashPassword(input.password);
    const user = await this.repo.createUser({
      email: input.email,
      passwordHash,
      displayName: input.displayName,
      emailVerified: false,
    });

    const verificationToken = generateOpaqueToken(24);
    await this.repo.createAuthToken({
      userId: user.id,
      type: 'email_verification',
      tokenHash: sha256Hex(verificationToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const tokens = await this.issueSession(user, userAgent);

    return {
      user: toAuthUserDTO(user),
      ...tokens,
      ...(this.config.nodeEnv !== 'production'
        ? { verificationTokenPreview: verificationToken }
        : {}),
    };
  }

  async login(
    input: LoginInput,
    userAgent: string | null
  ): Promise<AuthSessionResponse> {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user || !user.passwordHash) {
      throw new HttpError(401, 'Invalid email or password');
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw new HttpError(401, 'Invalid email or password');
    }

    const tokens = await this.issueSession(user, userAgent);
    return {
      user: toAuthUserDTO(user),
      ...tokens,
    };
  }

  async refresh(input: RefreshTokenInput): Promise<AuthSessionResponse> {
    const tokenHash = sha256Hex(input.refreshToken);
    const session = await this.repo.findSessionByTokenHash(tokenHash);

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new HttpError(401, 'Session expired or revoked');
    }

    const user = await this.repo.findUserById(session.userId);
    if (!user) {
      throw new HttpError(401, 'User account no longer exists');
    }

    const nextRefreshToken = generateOpaqueToken(48);
    const nextExpiresAt = new Date(
      Date.now() + this.config.refreshTokenTtlDays * 24 * 60 * 60 * 1000
    );

    await this.repo.rotateSessionToken({
      sessionId: session.id,
      nextRefreshTokenHash: sha256Hex(nextRefreshToken),
      nextExpiresAt,
    });

    const accessToken = signAccessToken(
      { userId: user.id, email: user.email },
      this.config.jwtAccessSecret,
      this.config.accessTokenTtlSeconds
    );

    return {
      user: toAuthUserDTO(user),
      accessToken,
      refreshToken: nextRefreshToken,
    };
  }

  async logout(refreshToken: string): Promise<void> {
    const session = await this.repo.findSessionByTokenHash(
      sha256Hex(refreshToken)
    );
    if (session && !session.revokedAt) {
      await this.repo.revokeSession(session.id);
    }
  }

  async verifyEmail(input: VerifyEmailInput): Promise<{ verified: true }> {
    const tokenRecord = await this.repo.findValidAuthToken(
      sha256Hex(input.token),
      'email_verification'
    );
    if (!tokenRecord) {
      throw new HttpError(400, 'Invalid or expired verification token');
    }

    await this.repo.markEmailVerified(tokenRecord.userId);
    await this.repo.markAuthTokenUsed(tokenRecord.id);
    return { verified: true };
  }

  async resendVerification(
    userId: string
  ): Promise<{ sent: true; verificationTokenPreview?: string }> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new HttpError(404, 'User not found');
    }
    if (user.emailVerified) {
      return { sent: true };
    }

    const verificationToken = generateOpaqueToken(24);
    await this.repo.createAuthToken({
      userId: user.id,
      type: 'email_verification',
      tokenHash: sha256Hex(verificationToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    return {
      sent: true,
      ...(this.config.nodeEnv !== 'production'
        ? { verificationTokenPreview: verificationToken }
        : {}),
    };
  }

  async forgotPassword(
    input: ForgotPasswordInput
  ): Promise<{ accepted: true; resetTokenPreview?: string }> {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user) {
      // Avoid user enumeration
      return { accepted: true };
    }

    const resetToken = generateOpaqueToken(24);
    await this.repo.createAuthToken({
      userId: user.id,
      type: 'password_reset',
      tokenHash: sha256Hex(resetToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
    });

    return {
      accepted: true,
      ...(this.config.nodeEnv !== 'production'
        ? { resetTokenPreview: resetToken }
        : {}),
    };
  }

  async resetPassword(input: ResetPasswordInput): Promise<{ reset: true }> {
    const tokenRecord = await this.repo.findValidAuthToken(
      sha256Hex(input.token),
      'password_reset'
    );
    if (!tokenRecord) {
      throw new HttpError(400, 'Invalid or expired reset token');
    }

    const newHash = await hashPassword(input.newPassword);
    await this.repo.updatePasswordHash(tokenRecord.userId, newHash);
    await this.repo.markAuthTokenUsed(tokenRecord.id);
    await this.repo.revokeAllUserSessions(tokenRecord.userId);

    return { reset: true };
  }

  async getCurrentUser(userId: string): Promise<AuthUserDTO> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new HttpError(404, 'User not found');
    }
    return toAuthUserDTO(user);
  }

  async googleLogin(
    idToken: string,
    userAgent: string | null
  ): Promise<AuthSessionResponse> {
    if (!this.config.googleClientId) {
      throw new HttpError(
        501,
        'Google authentication is not configured on this server'
      );
    }

    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    if (!res.ok) {
      throw new HttpError(401, 'Invalid Google ID token');
    }

    const payload = (await res.json()) as {
      aud?: string;
      sub?: string;
      email?: string;
      email_verified?: string;
      name?: string;
      picture?: string;
    };

    const allowedAudiences = this.config.googleClientId
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);

    if (
      !payload.aud ||
      !allowedAudiences.includes(payload.aud) ||
      !payload.sub ||
      !payload.email
    ) {
      throw new HttpError(401, 'Google token audience mismatch');
    }

    const normalizedEmail = payload.email.toLowerCase();
    let user =
      (await this.repo.findUserByGoogleSub(payload.sub)) ??
      (await this.repo.findUserByEmail(normalizedEmail));

    if (!user) {
      user = await this.repo.createUser({
        email: normalizedEmail,
        passwordHash: null,
        googleSub: payload.sub,
        displayName: payload.name || normalizedEmail.split('@')[0],
        avatarUrl: payload.picture ?? null,
        emailVerified: payload.email_verified === 'true',
      });
    }

    const tokens = await this.issueSession(user, userAgent);
    return {
      user: toAuthUserDTO(user),
      ...tokens,
    };
  }
}
