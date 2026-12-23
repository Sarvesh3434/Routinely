import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from '@routinely/shared';
import {
  bindCloudAccountToLocalDb,
  ensureLocalGuestWorkspace,
  getDatabaseContext,
  setActiveUserId,
} from '../database';
import { authApi } from '../services/apiClient';
import {
  clearAuthSessionTokens,
  loadAuthSessionTokens,
  saveAuthSessionTokens,
} from '../services/secureAuthStorage';
import { generateUuid } from '../utils/id';
import { useAppBootstrap } from './AppBootstrapContext';

interface AuthContextValue {
  hasSessionTokens: boolean;
  accessToken: string | null;
  signIn: (input: LoginInput) => Promise<void>;
  signUp: (input: RegisterInput) => Promise<{ verificationTokenPreview?: string }>;
  signInWithGoogle: (idToken: string) => Promise<void>;
  signOut: () => Promise<void>;
  verifyEmail: (input: VerifyEmailInput) => Promise<void>;
  resendVerification: () => Promise<{ verificationTokenPreview?: string }>;
  forgotPassword: (
    input: ForgotPasswordInput
  ) => Promise<{ resetTokenPreview?: string }>;
  resetPassword: (input: ResetPasswordInput) => Promise<void>;
  refreshSessionIfNeeded: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { ready, userId, refresh: refreshBootstrap } = useAppBootstrap();
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const tokens = await loadAuthSessionTokens();
      if (mounted) {
        setAccessToken(tokens.accessToken);
        setRefreshToken(tokens.refreshToken);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [ready, userId]);

  const applyAuthenticatedSession = useCallback(
    async (session: {
      user: Parameters<typeof bindCloudAccountToLocalDb>[2];
      accessToken: string;
      refreshToken: string;
    }) => {
      const { db, activeUserId } = await getDatabaseContext();
      const boundUserId = await bindCloudAccountToLocalDb(
        db,
        activeUserId,
        session.user,
        generateUuid
      );
      setActiveUserId(boundUserId);
      await saveAuthSessionTokens({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        userId: boundUserId,
      });
      setAccessToken(session.accessToken);
      setRefreshToken(session.refreshToken);
      await refreshBootstrap();
    },
    [refreshBootstrap]
  );

  const signUp = useCallback(
    async (input: RegisterInput) => {
      const session = await authApi.register(input);
      await applyAuthenticatedSession(session);
      return {
        verificationTokenPreview: session.verificationTokenPreview,
      };
    },
    [applyAuthenticatedSession]
  );

  const signIn = useCallback(
    async (input: LoginInput) => {
      const session = await authApi.login(input);
      await applyAuthenticatedSession(session);
    },
    [applyAuthenticatedSession]
  );

  const signInWithGoogle = useCallback(
    async (idToken: string) => {
      const session = await authApi.googleLogin(idToken);
      await applyAuthenticatedSession(session);
    },
    [applyAuthenticatedSession]
  );

  const signOut = useCallback(async () => {
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch {
        // Allow offline sign-out even if server is unreachable.
      }
    }
    const { db } = await getDatabaseContext();
    const guestId = await ensureLocalGuestWorkspace(db, generateUuid);
    setActiveUserId(guestId);
    await clearAuthSessionTokens();
    setAccessToken(null);
    setRefreshToken(null);
    await refreshBootstrap();
  }, [refreshBootstrap, refreshToken]);

  const refreshSessionIfNeeded = useCallback(async (): Promise<
    string | null
  > => {
    if (!refreshToken) return accessToken;
    try {
      const next = await authApi.refresh(refreshToken);
      await saveAuthSessionTokens({
        accessToken: next.accessToken,
        refreshToken: next.refreshToken,
        userId: next.user.id,
      });
      setAccessToken(next.accessToken);
      setRefreshToken(next.refreshToken);
      return next.accessToken;
    } catch {
      return accessToken;
    }
  }, [accessToken, refreshToken]);

  const verifyEmail = useCallback(async (input: VerifyEmailInput) => {
    await authApi.verifyEmail(input);
  }, []);

  const resendVerification = useCallback(async () => {
    if (!accessToken) {
      throw new Error('Must be signed in to resend verification');
    }
    const res = await authApi.resendVerification(accessToken);
    return { verificationTokenPreview: res.verificationTokenPreview };
  }, [accessToken]);

  const forgotPassword = useCallback(async (input: ForgotPasswordInput) => {
    const res = await authApi.forgotPassword(input);
    return { resetTokenPreview: res.resetTokenPreview };
  }, []);

  const resetPassword = useCallback(async (input: ResetPasswordInput) => {
    await authApi.resetPassword(input);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      hasSessionTokens: Boolean(accessToken && refreshToken),
      accessToken,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      verifyEmail,
      resendVerification,
      forgotPassword,
      resetPassword,
      refreshSessionIfNeeded,
    }),
    [
      accessToken,
      refreshToken,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      verifyEmail,
      resendVerification,
      forgotPassword,
      resetPassword,
      refreshSessionIfNeeded,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
