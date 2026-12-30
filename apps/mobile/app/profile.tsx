import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  Award,
  Bell,
  CheckCircle2,
  Cloud,
  Flame,
  LogIn,
  LogOut,
  Palette,
  RefreshCw,
  Target,
  TrendingUp,
  Wifi,
  WifiOff,
} from 'lucide-react-native';
import {
  computeMilestones,
  computeOverallAnalytics,
  toLocalDateString,
} from '@routinely/shared';
import { Card, ScreenContainer } from '../src/components';
import { useActivities } from '../src/hooks/ActivitiesContext';
import { useAppBootstrap } from '../src/hooks/AppBootstrapContext';
import { useAuth } from '../src/hooks/AuthContext';
import { useSync } from '../src/hooks/SyncContext';
import {
  ACCENT_PALETTES,
  radius,
  spacing,
  typography,
  useTheme,
} from '../src/theme';
import { showNotice } from '../src/utils/alerts';

export default function ProfileScreen() {
  const { colors, accentTheme, setAccentTheme } = useTheme();
  const {
    profile,
    pendingSyncCount,
    saveDisplayName,
    persistAccentTheme,
  } = useAppBootstrap();
  const { signOut } = useAuth();
  const { activities, categories, logs, resolutions, reminders } =
    useActivities();
  const { isOnline, isSyncing, lastSyncedAt, syncNow } = useSync();

  const [nameDraft, setNameDraft] = useState(profile?.displayName ?? '');

  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => toLocalDateString(today), [today]);

  const analytics = useMemo(
    () =>
      computeOverallAnalytics({
        items: activities,
        logs,
        categories,
        todayStr,
        selectedYear: today.getFullYear(),
      }),
    [activities, logs, categories, todayStr, today]
  );

  const milestones = useMemo(
    () =>
      computeMilestones({
        items: activities,
        logs,
        resolutions: resolutions.map((r) => r.resolution),
        todayStr,
      }),
    [activities, logs, resolutions, todayStr]
  );

  const unlockedBadges = useMemo(
    () => milestones.filter((m) => m.unlocked),
    [milestones]
  );

  const initials = useMemo(() => {
    const raw = (profile?.displayName || 'User').trim();
    const parts = raw.split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return raw.slice(0, 2).toUpperCase();
  }, [profile?.displayName]);

  const isSignedInCloud = Boolean(profile && !profile.isLocalOnly);

  const handleSaveName = async () => {
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    await saveDisplayName(trimmed);
    showNotice('Profile Updated', 'Your display name has been saved.');
  };

  return (
    <ScreenContainer>
      <Card>
        <View style={styles.profileTop}>
          {profile?.avatarUrl ? (
            <Image
              source={{ uri: profile.avatarUrl }}
              style={styles.avatarImage}
            />
          ) : (
            <View
              style={[
                styles.avatarCircle,
                {
                  backgroundColor: colors.accentSoft,
                  borderColor: colors.accent,
                },
              ]}
            >
              <Text style={[typography.titleMd, { color: colors.accent }]}>
                {initials}
              </Text>
            </View>
          )}

          <View style={styles.profileInfo}>
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              {profile?.displayName || 'Routinely User'}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {isSignedInCloud
                ? profile?.email
                : 'Offline ready · Sign in to sync across devices'}
            </Text>
            <View style={styles.badgesRow}>
              <View
                style={[
                  styles.statusPill,
                  { backgroundColor: colors.surfaceSubtle },
                ]}
              >
                {isOnline ? (
                  <Wifi size={12} color={colors.accent} />
                ) : (
                  <WifiOff size={12} color={colors.warning} />
                )}
                <Text
                  style={[
                    typography.micro,
                    { color: isOnline ? colors.accent : colors.warning },
                  ]}
                >
                  {isOnline
                    ? isSignedInCloud
                      ? 'Online & Synced'
                      : 'Online (Guest)'
                    : 'Offline Ready'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.nameRow}>
          <TextInput
            value={nameDraft}
            onChangeText={setNameDraft}
            placeholder="Your display name"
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
          <Pressable
            onPress={() => void handleSaveName()}
            style={[
              styles.saveBtn,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <Text style={[typography.caption, { color: colors.textPrimary }]}>
              Save
            </Text>
          </Pressable>
        </View>

        <View style={styles.authRow}>
          {isSignedInCloud ? (
            <>
              <Pressable
                disabled={!isOnline || isSyncing}
                onPress={() => void syncNow()}
                style={[
                  styles.primaryAction,
                  {
                    backgroundColor: colors.accentSoft,
                    borderColor: colors.accent,
                    borderWidth: 1,
                    opacity: !isOnline || isSyncing ? 0.6 : 1,
                  },
                ]}
              >
                <RefreshCw size={15} color={colors.accent} />
                <Text style={[typography.caption, { color: colors.accent }]}>
                  {isSyncing ? 'Syncing...' : `Sync Now (${pendingSyncCount})`}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => void signOut()}
                style={[
                  styles.secondaryAction,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <LogOut size={15} color={colors.danger} />
                <Text style={[typography.caption, { color: colors.danger }]}>
                  Sign Out
                </Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              onPress={() => router.push('/auth')}
              style={[
                styles.primaryAction,
                { backgroundColor: colors.accent },
              ]}
            >
              <LogIn size={16} color={colors.accentText} />
              <Text
                style={[typography.bodyMedium, { color: colors.accentText }]}
              >
                Sign In with OAuth or Email
              </Text>
            </Pressable>
          )}
        </View>

        {lastSyncedAt ? (
          <Text
            style={[
              typography.micro,
              { color: colors.textMuted, marginTop: spacing.sm },
            ]}
          >
            Last cloud sync: {new Date(lastSyncedAt).toLocaleString()}
          </Text>
        ) : null}
      </Card>

      <View style={styles.statsGrid}>
        <Card style={styles.statCard}>
          <CheckCircle2 size={18} color={colors.accent} />
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            {analytics.totalCompleted}
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Total Completed
          </Text>
        </Card>
        <Card style={styles.statCard}>
          <TrendingUp size={18} color={colors.accent} />
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            {analytics.overallCompletionPct}%
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Completion Rate
          </Text>
        </Card>
        <Card style={styles.statCard}>
          <Flame size={18} color={colors.warning} />
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            {analytics.streaks.currentStreak}d
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Current Streak
          </Text>
        </Card>
        <Card style={styles.statCard}>
          <Award size={18} color={colors.success} />
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            {analytics.streaks.longestStreak}d
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Longest Streak
          </Text>
        </Card>
      </View>

      <Card>
        <View style={styles.sectionHeader}>
          <Award size={17} color={colors.accent} />
          <Text style={[typography.titleSm, { color: colors.textPrimary, flex: 1 }]}>
            Milestones
          </Text>
          <Text style={[typography.caption, { color: colors.accent }]}>
            {unlockedBadges.length}/{milestones.length} unlocked
          </Text>
        </View>
        <View style={styles.paletteRow}>
          {milestones.map((badge) => (
            <View
              key={badge.id}
              style={[
                styles.paletteChip,
                {
                  backgroundColor: badge.unlocked
                    ? colors.accentSoft
                    : colors.surfaceSubtle,
                  borderColor: badge.unlocked
                    ? colors.accent
                    : colors.borderSubtle,
                  opacity: badge.unlocked ? 1 : 0.6,
                },
              ]}
            >
              <Text
                style={[
                  typography.micro,
                  {
                    color: badge.unlocked ? colors.accent : colors.textMuted,
                    fontWeight: badge.unlocked ? '700' : '500',
                  },
                ]}
              >
                {badge.title} ({badge.current}/{badge.target})
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <View style={styles.sectionHeader}>
          <Palette size={17} color={colors.accent} />
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            Quick Color Theme
          </Text>
        </View>
        <View style={styles.paletteRow}>
          {ACCENT_PALETTES.map((p) => {
            const active = accentTheme === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => {
                  setAccentTheme(p.id);
                  void persistAccentTheme(p.id);
                }}
                style={[
                  styles.paletteChip,
                  {
                    backgroundColor: active
                      ? colors.accentSoft
                      : colors.surfaceSubtle,
                    borderColor: active ? colors.accent : colors.borderSubtle,
                  },
                ]}
              >
                <View
                  style={[styles.swatch, { backgroundColor: p.swatch }]}
                />
                <Text
                  style={[
                    typography.micro,
                    { color: active ? colors.accent : colors.textPrimary },
                  ]}
                >
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
          Quick Shortcuts
        </Text>
        <View style={styles.shortcutsList}>
          <Pressable
            onPress={() => router.push('/resolutions')}
            style={[
              styles.shortcutRow,
              { borderTopColor: colors.borderSubtle },
            ]}
          >
            <Target size={17} color={colors.accent} />
            <Text
              style={[
                typography.bodyMedium,
                { color: colors.textPrimary, flex: 1 },
              ]}
            >
              Resolutions & Long-Term Goals ({resolutions.length})
            </Text>
            <Text style={[typography.caption, { color: colors.accent }]}>
              Open →
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/reminders')}
            style={[
              styles.shortcutRow,
              { borderTopColor: colors.borderSubtle },
            ]}
          >
            <Bell size={17} color={colors.accent} />
            <Text
              style={[
                typography.bodyMedium,
                { color: colors.textPrimary, flex: 1 },
              ]}
            >
              Offline Reminders ({reminders.filter((r) => r.enabled).length})
            </Text>
            <Text style={[typography.caption, { color: colors.accent }]}>
              Open →
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/settings')}
            style={[
              styles.shortcutRow,
              { borderTopColor: colors.borderSubtle },
            ]}
          >
            <Cloud size={17} color={colors.accent} />
            <Text
              style={[
                typography.bodyMedium,
                { color: colors.textPrimary, flex: 1 },
              ]}
            >
              Appearance, Sync & Export Settings
            </Text>
            <Text style={[typography.caption, { color: colors.accent }]}>
              Open →
            </Text>
          </Pressable>
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatarImage: {
    width: 60,
    height: 60,
    borderRadius: radius.full,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    flex: 1,
    gap: 3,
  },
  badgesRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  nameRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 4,
    fontSize: 15,
  },
  saveBtn: {
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: 'center',
  },
  authRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  primaryAction: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryAction: {
    paddingHorizontal: spacing.md,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  statCard: {
    width: '47.5%',
    gap: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  paletteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  paletteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  swatch: {
    width: 12,
    height: 12,
    borderRadius: radius.full,
  },
  shortcutsList: {
    marginTop: spacing.sm,
  },
  shortcutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
  },
});
