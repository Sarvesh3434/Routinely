import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import {
  AlertTriangle,
  Bell,
  ChevronRight,
  Cloud,
  Database,
  Download,
  LogOut,
  Moon,
  Palette,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react-native';
import {
  calculateStreaks,
  computeOverallAnalytics,
  toLocalDateString,
  type AccentTheme,
  type ThemeMode,
} from '@routinely/shared';
import { Card, ColorPalettePicker, ScreenContainer } from '../../src/components';
import { getDatabaseContext } from '../../src/database';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { useAppBootstrap } from '../../src/hooks/AppBootstrapContext';
import { useAuth } from '../../src/hooks/AuthContext';
import { useSync } from '../../src/hooks/SyncContext';
import {
  ACCENT_PALETTES,
  radius,
  spacing,
  typography,
  useTheme,
} from '../../src/theme';
import {
  buildExportJson,
  buildLogsCsv,
  exportAndShareTextFile,
} from '../../src/utils/exportData';
import { exportAndSharePdfReport } from '../../src/utils/exportPdf';
import { confirmAction, showNotice } from '../../src/utils/alerts';

const THEME_OPTIONS: { value: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { value: 'system', label: 'System', Icon: Smartphone },
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
];

export default function SettingsScreen() {
  const { colors, mode, setMode } = useTheme();
  const {
    userId,
    profile,
    pendingSyncCount,
    categoryCount,
    persistThemeMode,
    persistAccentTheme,
    persistCustomAccentHex,
    saveDisplayName,
  } = useAppBootstrap();
  const { hasSessionTokens, signOut } = useAuth();
  const {
    activities,
    categories,
    logs,
    restDates,
    resolutions,
    resolutionSteps,
    reminders,
    refreshAll,
  } = useActivities();
  const { refresh: refreshBootstrap } = useAppBootstrap();
  const {
    isOnline,
    isSyncing,
    lastSyncedAt,
    lastSyncError,
    conflicts,
    syncNow,
    keepLocalConflict,
    useServerConflict,
  } = useSync();

  const [displayNameDraft, setDisplayNameDraft] = useState(
    profile?.displayName ?? ''
  );
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setDisplayNameDraft(profile?.displayName ?? '');
  }, [profile?.displayName]);

  const handleSelectTheme = async (nextMode: ThemeMode) => {
    setMode(nextMode);
    await persistThemeMode(nextMode);
  };

  const handleSaveName = async () => {
    const trimmed = displayNameDraft.trim();
    if (!trimmed) return;
    await saveDisplayName(trimmed);
    showNotice('Saved', 'Display name updated locally.');
  };

  const handleExport = async (format: 'pdf' | 'json' | 'csv') => {
    if (!userId) return;
    setExporting(true);
    try {
      const today = new Date();
      const dateTag = toLocalDateString(today);
      if (format === 'pdf') {
        const analytics = computeOverallAnalytics({
          items: activities,
          logs,
          categories,
          todayStr: dateTag,
          selectedYear: today.getFullYear(),
        });
        const streaks = calculateStreaks({
          items: activities,
          logs,
          todayStr: dateTag,
          restDates,
        });
        await exportAndSharePdfReport({
          displayName: profile?.displayName ?? 'Routinely User',
          generatedDate: dateTag,
          currentStreak: streaks.currentStreak,
          longestStreak: streaks.longestStreak,
          totalCompleted: analytics.totalCompleted,
          overallCompletionPct: analytics.overallCompletionPct,
          activities: activities.map((a) => a.activity),
          resolutions: resolutions.map((r) => r.resolution),
          resolutionSteps,
          logs,
        });
      } else if (format === 'json') {
        const content = buildExportJson({
          userId,
          categories,
          activities: activities.map((a) => a.activity),
          logs,
          resolutions: resolutions.map((r) => r.resolution),
        });
        await exportAndShareTextFile({
          filename: `routinely-backup-${dateTag}.json`,
          content,
          mimeType: 'application/json',
        });
      } else {
        const content = buildLogsCsv({
          activities: activities.map((a) => a.activity),
          logs,
        });
        await exportAndShareTextFile({
          filename: `routinely-logs-${dateTag}.csv`,
          content,
          mimeType: 'text/csv',
        });
      }
    } catch (err) {
      showNotice(
        'Export Failed',
        err instanceof Error ? err.message : 'Unable to export data'
      );
    } finally {
      setExporting(false);
    }
  };

  const isSignedInCloud = Boolean(profile && !profile.isLocalOnly);
  const activeRemindersCount = reminders.filter((r) => r.enabled).length;

  const handleResetLocalData = () => {
    if (!userId) return;
    confirmAction({
      title: 'Delete All Local Data?',
      message:
        'This permanently clears your activities, logs, roadmaps, rest days, reminders, and pending sync queue from this device/browser.',
      confirmLabel: 'Delete All',
      destructive: true,
      onConfirm: () => {
        void (async () => {
          const { db } = await getDatabaseContext();
          const tablesToClear = [
            'activity_log_revisions',
            'activity_logs',
            'activity_target_history',
            'activity_schedules',
            'resolution_activities',
            'resolution_steps',
            'resolution_phases',
            'resolutions',
            'notifications',
            'activities',
            'scheduled_rest_days',
            'daily_checkins',
            'sync_operations',
          ];
          await db.withTransactionAsync(async () => {
            for (const table of tablesToClear) {
              await db.runAsync(`DELETE FROM ${table} WHERE user_id = ?`, userId);
            }
            await db.runAsync(
              `UPDATE sync_metadata
               SET last_synced_at = NULL, last_sync_attempt_at = NULL, last_sync_error = NULL
               WHERE user_id = ?`,
              userId
            );
          });
          await Promise.all([refreshAll(), refreshBootstrap()]);
          showNotice('Cleared', 'All local test data has been deleted.');
        })();
      },
    });
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
          Settings
        </Text>
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          Account, reminders, appearance, sync, and data export.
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
                ? `${profile?.email ?? 'Authenticated'} · Works offline anytime & syncs automatically`
                : 'Works offline on your device without internet. Sign in with Google or email to sync.'}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/profile')}
            accessibilityLabel="View Profile"
            style={[
              styles.profileLinkBtn,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <Text style={[typography.micro, { color: colors.accent }]}>
              Profile
            </Text>
            <ChevronRight size={14} color={colors.accent} />
          </Pressable>
        </View>

        <View style={styles.nameEditRow}>
          <TextInput
            value={displayNameDraft}
            onChangeText={setDisplayNameDraft}
            placeholder="Display name"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.nameInput,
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
              styles.saveNameBtn,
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
              Sign In with Google or Email
            </Text>
          </Pressable>
        )}
      </Card>

      <Pressable onPress={() => router.push('/reminders')}>
        <Card>
          <View style={styles.reminderRow}>
            <Bell size={19} color={colors.accent} />
            <View style={styles.statusBody}>
              <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
                Notifications & Reminders
              </Text>
              <Text
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {activeRemindersCount} active offline reminder
                {activeRemindersCount === 1 ? '' : 's'}
              </Text>
            </View>
            <Text style={[typography.caption, { color: colors.accent }]}>
              Manage →
            </Text>
          </View>
        </Card>
      </Pressable>

      <Card>
        <View style={styles.syncHeader}>
          <View style={styles.syncTitleRow}>
            {isOnline ? (
              <Wifi size={18} color={colors.accent} />
            ) : (
              <WifiOff size={18} color={colors.warning} />
            )}
            <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
              Cloud Synchronization
            </Text>
          </View>
          <View
            style={[
              styles.onlineChip,
              { backgroundColor: colors.surfaceSubtle },
            ]}
          >
            <Text
              style={[
                typography.micro,
                { color: isOnline ? colors.accent : colors.warning },
              ]}
            >
              {isOnline ? 'ONLINE' : 'OFFLINE'}
            </Text>
          </View>
        </View>

        <Text
          style={[
            typography.caption,
            { color: colors.textSecondary, marginTop: spacing.xs },
          ]}
        >
          Pending queue: {pendingSyncCount} · Last synced:{' '}
          {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : 'Never'}
        </Text>

        {lastSyncError ? (
          <Text
            style={[
              typography.micro,
              { color: colors.danger, marginTop: spacing.xs },
            ]}
          >
            Last sync note: {lastSyncError}
          </Text>
        ) : null}

        {isSignedInCloud ? (
          <Pressable
            disabled={!isOnline || isSyncing}
            onPress={() => void syncNow()}
            style={[
              styles.syncNowBtn,
              {
                backgroundColor: colors.accentSoft,
                borderColor: colors.accent,
                opacity: !isOnline || isSyncing ? 0.55 : 1,
              },
            ]}
          >
            <RefreshCw size={15} color={colors.accent} />
            <Text style={[typography.caption, { color: colors.accent }]}>
              {isSyncing ? 'Synchronizing...' : 'Sync Now'}
            </Text>
          </Pressable>
        ) : null}
      </Card>

      {conflicts.length > 0 ? (
        <Card style={{ borderColor: colors.warning }}>
          <View style={styles.syncTitleRow}>
            <AlertTriangle size={18} color={colors.warning} />
            <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
              Sync Conflicts ({conflicts.length})
            </Text>
          </View>
          <View style={styles.conflictList}>
            {conflicts.map((c) => (
              <View
                key={c.operationId}
                style={[
                  styles.conflictItem,
                  { borderTopColor: colors.borderSubtle },
                ]}
              >
                <Text
                  style={[typography.caption, { color: colors.textPrimary }]}
                >
                  {c.entityType} · {c.reason}
                </Text>
                <View style={styles.conflictButtons}>
                  <Pressable
                    onPress={() => void keepLocalConflict(c)}
                    style={[
                      styles.conflictBtn,
                      {
                        backgroundColor: colors.accentSoft,
                        borderColor: colors.accent,
                      },
                    ]}
                  >
                    <Text style={[typography.micro, { color: colors.accent }]}>
                      Keep Mine
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void useServerConflict(c)}
                    style={[
                      styles.conflictBtn,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[typography.micro, { color: colors.textPrimary }]}
                    >
                      Use Cloud
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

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

        <View
          style={[
            styles.paletteSection,
            { borderTopColor: colors.borderSubtle },
          ]}
        >
          <ColorPalettePicker
            onSelectPreset={persistAccentTheme}
            onSelectCustomHex={persistCustomAccentHex}
          />
        </View>
      </Card>

      <Card>
        <View style={styles.syncTitleRow}>
          <Download size={18} color={colors.accent} />
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            Export Data (Offline)
          </Text>
        </View>
        <Text
          style={[
            typography.caption,
            { color: colors.textSecondary, marginTop: spacing.xs },
          ]}
        >
          Export a formatted PDF report (easy to view/share on mobile without Excel), or backup raw JSON/CSV offline.
        </Text>
        <Pressable
          disabled={exporting}
          onPress={() => void handleExport('pdf')}
          style={[
            styles.primaryBtn,
            {
              backgroundColor: colors.accent,
              opacity: exporting ? 0.65 : 1,
            },
          ]}
        >
          <Text style={[typography.bodyMedium, { color: colors.accentText }]}>
            {exporting ? 'Preparing Report...' : 'Export PDF Report'}
          </Text>
        </Pressable>
        <View style={styles.exportRow}>
          <Pressable
            disabled={exporting}
            onPress={() => void handleExport('json')}
            style={[
              styles.exportBtn,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <Text style={[typography.caption, { color: colors.textPrimary }]}>
              Export JSON Backup
            </Text>
          </Pressable>
          <Pressable
            disabled={exporting}
            onPress={() => void handleExport('csv')}
            style={[
              styles.exportBtn,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <Text style={[typography.caption, { color: colors.textPrimary }]}>
              Export CSV Logs
            </Text>
          </Pressable>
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
        <Pressable
          onPress={handleResetLocalData}
          style={[
            styles.outlineBtn,
            {
              marginTop: spacing.md,
              borderColor: colors.danger,
              backgroundColor: colors.surfaceSubtle,
              justifyContent: 'center',
            },
          ]}
        >
          <Trash2 size={15} color={colors.danger} />
          <Text style={[typography.caption, { color: colors.danger }]}>
            Clear All Local Test Data
          </Text>
        </Pressable>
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
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  statusBody: {
    flex: 1,
    gap: 2,
  },
  nameEditRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  nameInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 4,
    fontSize: 14,
  },
  saveNameBtn: {
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: 'center',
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
  syncHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  syncTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  onlineChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  syncNowBtn: {
    marginTop: spacing.md,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
  },
  conflictList: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  conflictItem: {
    borderTopWidth: 1,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  conflictButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  conflictBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  exportRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  exportBtn: {
    flex: 1,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  paletteSection: {
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    gap: spacing.sm,
  },
  paletteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  paletteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 4,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  paletteSwatch: {
    width: 14,
    height: 14,
    borderRadius: radius.full,
  },
});
