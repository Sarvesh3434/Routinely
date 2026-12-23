import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Database, Moon, Smartphone, Sun, WifiOff } from 'lucide-react-native';
import type { ThemeMode } from '@routinely/shared';
import { Card, ScreenContainer } from '../../src/components';
import { useAppBootstrap } from '../../src/hooks/AppBootstrapContext';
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

  const handleSelectTheme = async (nextMode: ThemeMode) => {
    setMode(nextMode);
    await persistThemeMode(nextMode);
  };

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
          <WifiOff size={18} color={colors.accent} />
          <View style={styles.statusBody}>
            <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
              {profile?.isLocalOnly
                ? 'Local-Only Mode Active'
                : 'Cloud Account Connected'}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              All data is stored locally in SQLite. Account linking & sync
              arrive in Phases 5–6.
            </Text>
          </View>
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
                Local User ID: {profile.id}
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
});
