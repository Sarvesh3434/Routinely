import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '../src/components';
import { GoogleOAuthButton } from '../src/components/GoogleOAuthButton';
import { useAuth } from '../src/hooks/AuthContext';
import { ApiError } from '../src/services/apiClient';
import { radius, spacing, typography, useTheme } from '../src/theme';
import { safeGoBack } from '../src/utils/navigation';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset' | 'verify';

export default function AuthScreen() {
  const { colors } = useTheme();
  const {
    signIn,
    signUp,
    signInWithGoogle,
    verifyEmail,
    resendVerification,
    forgotPassword,
    resetPassword,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('register');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const res = await signUp({
          displayName: displayName.trim(),
          email: email.trim(),
          password,
        });
        if (res.verificationTokenPreview) {
          setToken(res.verificationTokenPreview);
          setMode('verify');
          setMessage(
            `Account created & local data linked! Verification token preview: ${res.verificationTokenPreview}`
          );
          return;
        }
        safeGoBack();
      } else if (mode === 'login') {
        await signIn({ email: email.trim(), password });
        safeGoBack();
      } else if (mode === 'verify') {
        await verifyEmail({ token: token.trim() });
        setMessage('Email verified! You can return to Settings.');
      } else if (mode === 'forgot') {
        const res = await forgotPassword({ email: email.trim() });
        if (res.resetTokenPreview) {
          setToken(res.resetTokenPreview);
        }
        setMode('reset');
        setMessage(
          res.resetTokenPreview
            ? `Reset token preview: ${res.resetTokenPreview}`
            : 'If an account exists, a reset email has been sent.'
        );
      } else if (mode === 'reset') {
        await resetPassword({ token: token.trim(), newPassword: password });
        setMode('login');
        setPassword('');
        setMessage('Password updated. You can now sign in.');
      }
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Authentication request failed'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.modeTabs}>
          {(
            [
              { key: 'register', label: 'Create Account' },
              { key: 'login', label: 'Sign In' },
            ] as const
          ).map((tab) => {
            const active = mode === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => {
                  setMode(tab.key);
                  setError(null);
                  setMessage(null);
                }}
                style={[
                  styles.modeTab,
                  {
                    backgroundColor: active
                      ? colors.accentSoft
                      : colors.surface,
                    borderColor: active ? colors.accent : colors.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.caption,
                    { color: active ? colors.accent : colors.textPrimary },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {error ? (
          <Card style={{ borderColor: colors.danger }}>
            <Text style={[typography.caption, { color: colors.danger }]}>
              {error}
            </Text>
          </Card>
        ) : null}

        {message ? (
          <Card style={{ borderColor: colors.accent }}>
            <Text style={[typography.caption, { color: colors.accent }]}>
              {message}
            </Text>
          </Card>
        ) : null}

        <Card>
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            {mode === 'register'
              ? 'Connect Cloud Account'
              : mode === 'login'
                ? 'Sign In to Routinely'
                : mode === 'verify'
                  ? 'Verify Email'
                  : mode === 'forgot'
                    ? 'Reset Password'
                    : 'Choose New Password'}
          </Text>
          <Text
            style={[
              typography.caption,
              { color: colors.textSecondary, marginTop: 4, marginBottom: 12 },
            ]}
          >
            View and edit your tasks offline anytime; connecting an account
            syncs your progress across devices automatically.
          </Text>

          {mode === 'register' || mode === 'login' ? (
            <View style={{ marginBottom: spacing.md }}>
              <GoogleOAuthButton
                disabled={submitting}
                onIdToken={async (idToken) => {
                  setError(null);
                  setSubmitting(true);
                  try {
                    await signInWithGoogle(idToken);
                    safeGoBack();
                  } catch (err) {
                    setError(
                      err instanceof ApiError || err instanceof Error
                        ? err.message
                        : 'Google sign-in failed'
                    );
                  } finally {
                    setSubmitting(false);
                  }
                }}
              />
              <View style={styles.dividerRow}>
                <View
                  style={[
                    styles.dividerLine,
                    { backgroundColor: colors.borderSubtle },
                  ]}
                />
                <Text style={[typography.micro, { color: colors.textMuted }]}>
                  OR WITH EMAIL
                </Text>
                <View
                  style={[
                    styles.dividerLine,
                    { backgroundColor: colors.borderSubtle },
                  ]}
                />
              </View>
            </View>
          ) : null}

          {mode === 'register' ? (
            <>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                Display Name
              </Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Your name"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              />
            </>
          ) : null}

          {mode === 'register' || mode === 'login' || mode === 'forgot' ? (
            <>
              <Text
                style={[
                  typography.caption,
                  { color: colors.textSecondary, marginTop: spacing.md },
                ]}
              >
                Email
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              />
            </>
          ) : null}

          {mode === 'verify' || mode === 'reset' ? (
            <>
              <Text
                style={[
                  typography.caption,
                  { color: colors.textSecondary, marginTop: spacing.md },
                ]}
              >
                Token
              </Text>
              <TextInput
                value={token}
                onChangeText={setToken}
                autoCapitalize="none"
                placeholder="Paste token"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              />
            </>
          ) : null}

          {mode === 'register' || mode === 'login' || mode === 'reset' ? (
            <>
              <Text
                style={[
                  typography.caption,
                  { color: colors.textSecondary, marginTop: spacing.md },
                ]}
              >
                {mode === 'reset' ? 'New Password' : 'Password'}
              </Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="Minimum 8 characters"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              />
            </>
          ) : null}

          <Pressable
            disabled={submitting}
            onPress={() => void handleSubmit()}
            style={[
              styles.submitBtn,
              {
                backgroundColor: colors.accent,
                opacity: submitting ? 0.6 : 1,
              },
            ]}
          >
            <Text style={[typography.bodyMedium, { color: colors.accentText }]}>
              {submitting
                ? 'Please wait...'
                : mode === 'register'
                  ? 'Create Account'
                  : mode === 'login'
                    ? 'Sign In'
                    : mode === 'verify'
                      ? 'Verify Email'
                      : mode === 'forgot'
                        ? 'Send Reset Token'
                        : 'Update Password'}
            </Text>
          </Pressable>

          <View style={styles.linksRow}>
            {mode === 'login' ? (
              <Pressable onPress={() => setMode('forgot')}>
                <Text style={[typography.caption, { color: colors.accent }]}>
                  Forgot password?
                </Text>
              </Pressable>
            ) : mode === 'verify' ? (
              <Pressable
                onPress={async () => {
                  try {
                    const res = await resendVerification();
                    if (res.verificationTokenPreview) {
                      setToken(res.verificationTokenPreview);
                    }
                    setMessage('Verification token resent.');
                  } catch (err) {
                    setError(
                      err instanceof Error
                        ? err.message
                        : 'Could not resend token'
                    );
                  }
                }}
              >
                <Text style={[typography.caption, { color: colors.accent }]}>
                  Resend token
                </Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => safeGoBack()}>
              <Text
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                Continue offline
              </Text>
            </Pressable>
          </View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  modeTabs: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modeTab: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  input: {
    marginTop: spacing.xs + 2,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 15,
  },
  submitBtn: {
    marginTop: spacing.xl,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linksRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
});
