import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  Cloud,
  Database,
  LogOut,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  WifiOff,
} from 'lucide-react-native';
import type { ThemeMode } from '@routinely/shared';
import { Card, ScreenContainer } from '../../src/components';
import { useAppBootstrap } from '../../src/hooks/AppBootstrapContext';
import { useAuth } from '../../src/hooks/AuthContext';
import { radius, spacing, typography, useTheme } from '../../src/theme';

const THEME_OPTIONS: { value: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { value: 'system', label: 'System', Icon: Smartphone },
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
];

export default function SettingsScreen() {
  const { colors, mode, setMode } = useTheme();
  const { profile, pendingSyncCount, categoryCount, persistThemeMode } =
    useAppBootstrap();
  const { hasSessionTokens, signOut } = useAuth();

  const handleSelectTheme = async (nextMode: ThemeMode) => {
    setMode(nextMode);
    await persistThemeMode(nextMode);
  };

  const isSignedInCloud = Boolean(profile && !profile.isLocalOnly);

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
          Settings
        </Text>
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          Appearance, offline storage, and account sync preferences.
        </Text>
      </View>

      <Card>
        <View style={styles.statusRow}>
          {isSignedInCloud ? (
            <Cloud size={20} color={colors.accent} />
          ) : (
            <WifiOff size={20} color={colors.accent} />
          )}
          <View style={styles.statusBody}>
            <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
              {isSignedInCloud
                ? profile?.displayName || 'Connected Account'
                : 'Local-Only Mode Active'}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {isSignedInCloud
                ? `${profile?.email ?? 'Authenticated'} · Offline session retained in SecureStore`
                : 'Using Routinely offline without an account. Connect anytime to sync to the cloud.'}
            </Text>
          </View>
        </View>

        {isSignedInCloud ? (
          <View style={styles.accountActions}>
            <View
              style={[
                styles.tokenBadge,
                {
                  backgroundColor: colors.accentSoft,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <ShieldCheck size={14} color={colors.accent} />
              <Text style={[typography.micro, { color: colors.accent }]}>
                {hasSessionTokens
                  ? 'SecureStore Session Active'
                  : 'Offline Profile Cached'}
              </Text>
            </View>
            <Pressable
              onPress={() => void signOut()}
              style={[
                styles.outlineBtn,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceSubtle,
                },
              ]}
            >
              <LogOut size={15} color={colors.danger} />
              <Text style={[typography.caption, { color: colors.danger }]}>
                Sign Out
              </Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => router.push('/auth')}
            style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
          >
            <Text style={[typography.bodyMedium, { color: colors.accentText }]}>
              Sign In or Create Cloud Account
            </Text>
          </Pressable>
        )}
      </Card>

      <Card>
        <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
          Appearance
        </Text>
        <Text
          style={[
            typography.caption,
            { color: colors.textSecondary, marginTop: spacing.xs },
          ]}
        >
          Saved locally in SQLite and queued for cloud sync.
        </Text>
        <View style={styles.themeRow}>
          {THEME_OPTIONS.map(({ value, label, Icon }) => {
            const selected = mode === value;
            return (
              <Pressable
                key={value}
                onPress={() => void handleSelectTheme(value)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[
                  styles.themeOption,
                  {
                    backgroundColor: selected
                      ? colors.accentSoft
                      : colors.surfaceSubtle,
                    borderColor: selected ? colors.accent : colors.borderSubtle,
                  },
                ]}
              >
                <Icon
                  size={18}
                  color={selected ? colors.accent : colors.textSecondary}
                />
                <Text
                  style={[
                    typography.caption,
                    {
                      color: selected ? colors.accent : colors.textPrimary,
                      fontWeight: selected ? '700' : '500',
                    },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <View style={styles.statusRow}>
          <Database size={18} color={colors.textSecondary} />
          <View style={styles.statusBody}>
            <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
              Local Store Diagnostics
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Seeded categories: {categoryCount} · Pending sync operations:{' '}
              {pendingSyncCount}
            </Text>
            {profile ? (
              <Text
                style={[
                  typography.micro,
                  { color: colors.textMuted, marginTop: 4 },
                ]}
              >
                Active User ID: {profile.id}
              </Text>
            ) : null}
          </View>
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  themeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  themeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    minHeight: 44,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  statusBody: {
    flex: 1,
    gap: 2,
  },
  primaryBtn: {
    marginTop: spacing.md,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  tokenBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.md,
    borderWidth: 1,
  },
});
