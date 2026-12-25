import React, { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { Shield } from 'lucide-react-native';
import { radius, spacing, typography, useTheme } from '../theme';
import { showNotice } from '../utils/alerts';

WebBrowser.maybeCompleteAuthSession();

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';
const ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '';

interface GoogleOAuthButtonProps {
  onIdToken: (idToken: string) => Promise<void>;
  disabled?: boolean;
}

function ConfiguredGoogleButton({
  onIdToken,
  disabled,
}: GoogleOAuthButtonProps) {
  const { colors } = useTheme();
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: WEB_CLIENT_ID || undefined,
    androidClientId: ANDROID_CLIENT_ID || undefined,
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const idToken = response.params?.id_token;
      if (idToken) {
        void onIdToken(idToken);
      }
    }
  }, [onIdToken, response]);

  return (
    <Pressable
      disabled={disabled || !request}
      onPress={() => void promptAsync()}
      style={[
        styles.button,
        {
          backgroundColor: colors.surfaceSubtle,
          borderColor: colors.border,
          opacity: disabled || !request ? 0.6 : 1,
        },
      ]}
    >
      <Shield size={17} color={colors.accent} />
      <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
        Continue with Google OAuth
      </Text>
    </Pressable>
  );
}

export function GoogleOAuthButton({
  onIdToken,
  disabled,
}: GoogleOAuthButtonProps) {
  const { colors } = useTheme();
  const isConfigured = Platform.select({
    web: Boolean(WEB_CLIENT_ID),
    android: Boolean(ANDROID_CLIENT_ID),
    default: false,
  });

  if (isConfigured) {
    return (
      <ConfiguredGoogleButton onIdToken={onIdToken} disabled={disabled} />
    );
  }

  return (
    <View style={styles.unconfiguredWrap}>
      <Pressable
        disabled={disabled}
        onPress={() =>
          showNotice(
            'Google OAuth Setup',
            'Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID / EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID and server GOOGLE_CLIENT_ID in .env to enable live Google OAuth sign-in.'
          )
        }
        style={[
          styles.button,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.borderSubtle,
          },
        ]}
      >
        <Shield size={17} color={colors.accent} />
        <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
          Continue with Google OAuth
        </Text>
      </Pressable>
      <Text style={[typography.micro, { color: colors.textMuted }]}>
        Add Google OAuth Client IDs in .env to sign in with your Google account.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  unconfiguredWrap: {
    gap: 6,
  },
  button: {
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
});
