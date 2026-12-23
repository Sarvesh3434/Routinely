import { z } from 'zod';

export const registerInputSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
  displayName: z.string().trim().min(1, 'Name is required').max(80),
});

export const loginInputSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const refreshTokenInputSchema = z.object({
  refreshToken: z.string().min(10, 'Refresh token is required'),
});

export const verifyEmailInputSchema = z.object({
  token: z.string().min(10, 'Verification token is required'),
});

export const forgotPasswordInputSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
});

export const resetPasswordInputSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
});

export const googleAuthInputSchema = z.object({
  idToken: z.string().min(10, 'Google ID token is required'),
});

export interface AuthUserDTO {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSessionResponse {
  user: AuthUserDTO;
  accessToken: string;
  refreshToken: string;
  verificationTokenPreview?: string;
}

export type RegisterInput = z.infer<typeof registerInputSchema>;
export type LoginInput = z.infer<typeof loginInputSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenInputSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailInputSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordInputSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordInputSchema>;
export type GoogleAuthInput = z.infer<typeof googleAuthInputSchema>;
