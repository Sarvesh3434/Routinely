import type {
  AuthSessionResponse,
  AuthUserDTO,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  SyncPullResponse,
  SyncPushOperationInput,
  SyncPushResponse,
  VerifyEmailInput,
} from '@routinely/shared';

const DEFAULT_API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { accessToken?: string } = {}
): Promise<T> {
  const { accessToken, headers, ...rest } = options;
  let res: Response;
  try {
    res = await fetch(`${DEFAULT_API_BASE_URL}${path}`, {
      ...rest,
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(
      0,
      `Could not reach the Routinely server at ${DEFAULT_API_BASE_URL}. Make sure "npm run server" is running.`
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!res.ok) {
    throw new ApiError(
      res.status,
      data.error || `Request failed with status ${res.status}`
    );
  }

  return data;
}

export const authApi = {
  register(input: RegisterInput): Promise<AuthSessionResponse> {
    return requestJson<AuthSessionResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  login(input: LoginInput): Promise<AuthSessionResponse> {
    return requestJson<AuthSessionResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  refresh(refreshToken: string): Promise<AuthSessionResponse> {
    return requestJson<AuthSessionResponse>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },

  logout(refreshToken: string): Promise<void> {
    return requestJson<void>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },

  verifyEmail(input: VerifyEmailInput): Promise<{ verified: true }> {
    return requestJson<{ verified: true }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  resendVerification(
    accessToken: string
  ): Promise<{ sent: true; verificationTokenPreview?: string }> {
    return requestJson<{ sent: true; verificationTokenPreview?: string }>(
      '/auth/resend-verification',
      {
        method: 'POST',
        accessToken,
      }
    );
  },

  googleLogin(idToken: string): Promise<AuthSessionResponse> {
    return requestJson<AuthSessionResponse>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
  },

  forgotPassword(
    input: ForgotPasswordInput
  ): Promise<{ accepted: true; resetTokenPreview?: string }> {
    return requestJson<{ accepted: true; resetTokenPreview?: string }>(
      '/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
  },

  resetPassword(input: ResetPasswordInput): Promise<{ reset: true }> {
    return requestJson<{ reset: true }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  getMe(accessToken: string): Promise<{ user: AuthUserDTO }> {
    return requestJson<{ user: AuthUserDTO }>('/auth/me', {
      method: 'GET',
      accessToken,
    });
  },
};

export const syncApi = {
  push(
    accessToken: string,
    operations: SyncPushOperationInput[]
  ): Promise<SyncPushResponse> {
    return requestJson<SyncPushResponse>('/sync/push', {
      method: 'POST',
      accessToken,
      body: JSON.stringify({ operations }),
    });
  },

  pull(
    accessToken: string,
    since: string | null
  ): Promise<SyncPullResponse> {
    const query = since ? `?since=${encodeURIComponent(since)}` : '';
    return requestJson<SyncPullResponse>(`/sync/pull${query}`, {
      method: 'GET',
      accessToken,
    });
  },
};
