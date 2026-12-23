import React, { useCallback, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ChevronLeft, ChevronRight, History } from 'lucide-react-native';
import {
  addDays,
  computeDaySummary,
  getMondayWeekDates,
  getMonthCalendarCells,
  indexLogsByActivity,
  parseLocalDate,
  toLocalDateString,
  type ActivityLogRevision,
  type DaySummary,
} from '@routinely/shared';
import {
  ActivityCard,
  Card,
  MonthlyHeatmap,
  ProgressLogModal,
  ScreenContainer,
  WeeklyHeatmap,
} from '../../src/components';
import type { ActivityWithSchedule } from '../../src/database';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { radius, spacing, typography, useTheme } from '../../src/theme';

type CalendarViewMode = 'daily' | 'weekly' | 'monthly';
type CalendarRecordFilter = 'all' | 'completed' | 'pending' | 'historical';

export default function CalendarScreen() {
  const { colors } = useTheme();
  const {
    activities,
    categories,
    logs,
    getScheduledForDate,
    getProgressForActivity,
    logProgress,
    fetchLogRevisions,
  } = useActivities();

  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => toLocalDateString(today), [today]);
  const currentMonday = useMemo(() => getMondayWeekDates(today)[0], [today]);

  const [viewMode, setViewMode] = useState<CalendarViewMode>('monthly');
  const [recordFilter, setRecordFilter] = useState<CalendarRecordFilter>('all');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [weekAnchorDate, setWeekAnchorDate] = useState(todayStr);
  const [monthCursor, setMonthCursor] = useState({
    year: today.getFullYear(),
    monthIndex: today.getMonth(),
  });
  const [modalItem, setModalItem] = useState<ActivityWithSchedule | null>(null);
  const [revisionTitle, setRevisionTitle] = useState<string>('');
  const [revisions, setRevisions] = useState<ActivityLogRevision[] | null>(
    null
  );

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );
  const logsByActivity = useMemo(() => indexLogsByActivity(logs), [logs]);

  const getDaySummary = useCallback(
    (dateStr: string): DaySummary =>
      computeDaySummary({
        items: activities,
        logsByActivity,
        dateStr,
        todayStr,
      }),
    [activities, logsByActivity, todayStr]
  );

  const monthCells = useMemo(
    () =>
      getMonthCalendarCells({
        year: monthCursor.year,
        monthIndex: monthCursor.monthIndex,
        items: activities,
        logsByActivity,
        todayStr,
      }),
    [
      monthCursor.year,
      monthCursor.monthIndex,
      activities,
      logsByActivity,
      todayStr,
    ]
  );

  const selectedMonday = useMemo(
    () => getMondayWeekDates(parseLocalDate(weekAnchorDate))[0],
    [weekAnchorDate]
  );
  const canGoNextWeek = selectedMonday < currentMonday;
  const isViewingFuture = selectedDate > todayStr;

  const dayItems = useMemo(() => {
    const includeInactive = recordFilter === 'historical';
    const scheduled = getScheduledForDate(selectedDate, {
      includePausedOrArchived: includeInactive,
    });

    // In Historical mode, also include any activity that has a logged entry on selectedDate.
    const scheduledIds = new Set(scheduled.map((s) => s.activity.id));
    const loggedExtra = includeInactive
      ? activities.filter(
          (item) =>
            !scheduledIds.has(item.activity.id) &&
            (logsByActivity.get(item.activity.id) ?? []).some(
              (l) => l.logDate === selectedDate
            )
        )
      : [];

    const combined = [...scheduled, ...loggedExtra];

    return combined.filter((item) => {
      const progress = getProgressForActivity(item, selectedDate);
      if (recordFilter === 'completed') return progress.isCompleted;
      if (recordFilter === 'pending') return !progress.isCompleted;
      return true;
    });
  }, [
    activities,
    getProgressForActivity,
    getScheduledForDate,
    logsByActivity,
    recordFilter,
    selectedDate,
  ]);

  const formattedSelectedDate = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(parseLocalDate(selectedDate));
  }, [selectedDate]);

  const selectDateAndSyncCursors = (dateStr: string) => {
    setSelectedDate(dateStr);
    setWeekAnchorDate(dateStr);
    const d = parseLocalDate(dateStr);
    setMonthCursor({ year: d.getFullYear(), monthIndex: d.getMonth() });
  };

  const handleQuickToggleOrIncrement = async (item: ActivityWithSchedule) => {
    if (isViewingFuture) return;
    const progress = getProgressForActivity(item, selectedDate);
    if (item.activity.trackingType === 'checkbox') {
      await logProgress({
        activityId: item.activity.id,
        logDate: selectedDate,
        value: progress.todayValue >= 1 ? 0 : 1,
        reason: selectedDate < todayStr ? 'Edited from calendar' : null,
      });
    } else {
      await logProgress({
        activityId: item.activity.id,
        logDate: selectedDate,
        value: Number((progress.todayValue + 1).toFixed(2)),
        reason: selectedDate < todayStr ? 'Edited from calendar' : null,
      });
    }
  };

  const openRevisionHistory = async (
    title: string,
    activityLogId: string
  ) => {
    const list = await fetchLogRevisions(activityLogId);
    setRevisionTitle(title);
    setRevisions(list);
  };

  const modalProgress = modalItem
    ? getProgressForActivity(modalItem, selectedDate)
    : null;

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
          Calendar
        </Text>
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          Browse daily, weekly, and monthly records with full revision history.
        </Text>
      </View>

      <View
        style={[
          styles.segmentedControl,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.borderSubtle,
          },
        ]}
      >
        {(['daily', 'weekly', 'monthly'] as const).map((mode) => {
          const selected = viewMode === mode;
          return (
            <Pressable
              key={mode}
              onPress={() => setViewMode(mode)}
              style={[
                styles.segmentBtn,
                selected && {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <Text
                style={[
                  typography.caption,
                  {
                    color: selected ? colors.textPrimary : colors.textSecondary,
                    fontWeight: selected ? '700' : '500',
                  },
                ]}
              >
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {viewMode === 'daily' ? (
        <Card>
          <View style={styles.dailyNavRow}>
            <Pressable
              onPress={() =>
                selectDateAndSyncCursors(addDays(selectedDate, -1))
              }
              style={[
                styles.navBtn,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <ChevronLeft size={18} color={colors.textPrimary} />
            </Pressable>

            <View style={{ alignItems: 'center', flex: 1 }}>
              <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
                {formattedSelectedDate}
              </Text>
              {selectedDate !== todayStr ? (
                <Pressable
                  onPress={() => selectDateAndSyncCursors(todayStr)}
                  style={{ marginTop: 4 }}
                >
                  <Text style={[typography.micro, { color: colors.accent }]}>
                    Jump to Today
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <Pressable
              onPress={() => selectDateAndSyncCursors(addDays(selectedDate, 1))}
              style={[
                styles.navBtn,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <ChevronRight size={18} color={colors.textPrimary} />
            </Pressable>
          </View>
        </Card>
      ) : null}

      {viewMode === 'weekly' ? (
        <WeeklyHeatmap
          todayStr={todayStr}
          selectedDate={selectedDate}
          weekAnchorDate={weekAnchorDate}
          getDaySummary={getDaySummary}
          onSelectDate={selectDateAndSyncCursors}
          onPreviousWeek={() => {
            const prev = addDays(weekAnchorDate, -7);
            setWeekAnchorDate(prev);
            setSelectedDate(getMondayWeekDates(parseLocalDate(prev))[0]);
          }}
          onNextWeek={() => {
            if (!canGoNextWeek) return;
            const next = addDays(weekAnchorDate, 7);
            const nextMon = getMondayWeekDates(parseLocalDate(next))[0];
            setWeekAnchorDate(next);
            setSelectedDate(nextMon === currentMonday ? todayStr : nextMon);
          }}
          onJumpToToday={() => selectDateAndSyncCursors(todayStr)}
          canGoNextWeek={canGoNextWeek}
        />
      ) : null}

      {viewMode === 'monthly' ? (
        <MonthlyHeatmap
          year={monthCursor.year}
          monthIndex={monthCursor.monthIndex}
          cells={monthCells}
          todayStr={todayStr}
          selectedDate={selectedDate}
          onSelectDate={selectDateAndSyncCursors}
          onPreviousMonth={() =>
            setMonthCursor((prev) =>
              prev.monthIndex === 0
                ? { year: prev.year - 1, monthIndex: 11 }
                : { year: prev.year, monthIndex: prev.monthIndex - 1 }
            )
          }
          onNextMonth={() =>
            setMonthCursor((prev) =>
              prev.monthIndex === 11
                ? { year: prev.year + 1, monthIndex: 0 }
                : { year: prev.year, monthIndex: prev.monthIndex + 1 }
            )
          }
        />
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'completed', label: 'Completed' },
            { key: 'pending', label: 'Pending' },
            { key: 'historical', label: 'Historical' },
          ] as const
        ).map((tab) => {
          const selected = recordFilter === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setRecordFilter(tab.key)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: selected
                    ? colors.accentSoft
                    : colors.surface,
                  borderColor: selected ? colors.accent : colors.borderSubtle,
                },
              ]}
            >
              <Text
                style={[
                  typography.caption,
                  { color: selected ? colors.accent : colors.textPrimary },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
        {formattedSelectedDate}
      </Text>

      {dayItems.length === 0 ? (
        <Card>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            No {recordFilter === 'all' ? 'scheduled' : recordFilter} activities
            for this date.
          </Text>
        </Card>
      ) : (
        <View style={styles.listGap}>
          {dayItems.map((item) => {
            const progress = getProgressForActivity(item, selectedDate);
            return (
              <View key={item.activity.id} style={styles.itemWrapper}>
                <ActivityCard
                  activity={item.activity}
                  category={
                    item.activity.categoryId
                      ? (categoryById.get(item.activity.categoryId) ?? null)
                      : null
                  }
                  progress={progress}
                  onQuickToggleOrIncrement={() =>
                    void handleQuickToggleOrIncrement(item)
                  }
                  onOpenLogModal={() => {
                    if (!isViewingFuture) setModalItem(item);
                  }}
                />
                {progress.todayLog ? (
                  <Pressable
                    onPress={() =>
                      void openRevisionHistory(
                        item.activity.title,
                        progress.todayLog!.id
                      )
                    }
                    style={[
                      styles.auditButton,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.borderSubtle,
                      },
                    ]}
                  >
                    <History size={14} color={colors.textSecondary} />
                    <Text
                      style={[
                        typography.micro,
                        { color: colors.textSecondary },
                      ]}
                    >
                      View Edit Audit Trail
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      <ProgressLogModal
        visible={modalItem !== null}
        activity={modalItem?.activity ?? null}
        progress={modalProgress}
        logDate={selectedDate}
        onClose={() => setModalItem(null)}
        onSave={async (value, note) => {
          if (!modalItem || isViewingFuture) return;
          await logProgress({
            activityId: modalItem.activity.id,
            logDate: selectedDate,
            value,
            note,
            reason:
              selectedDate < todayStr
                ? 'Historical record updated from Calendar'
                : null,
          });
        }}
      />

      <Modal
        visible={revisions !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setRevisions(null)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
              Audit Trail · {revisionTitle}
            </Text>
            <Text
              style={[
                typography.caption,
                { color: colors.textSecondary, marginTop: 2 },
              ]}
            >
              {selectedDate}
            </Text>

            {revisions && revisions.length === 0 ? (
              <Text
                style={[
                  typography.body,
                  { color: colors.textSecondary, marginTop: spacing.md },
                ]}
              >
                No edits recorded yet — original entry intact.
              </Text>
            ) : (
              <ScrollView style={styles.revisionScroll}>
                {revisions?.map((rev) => (
                  <View
                    key={rev.id}
                    style={[
                      styles.revRow,
                      { borderTopColor: colors.borderSubtle },
                    ]}
                  >
                    <Text
                      style={[
                        typography.caption,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {rev.previousValue} → {rev.newValue}
                    </Text>
                    <Text
                      style={[typography.micro, { color: colors.textMuted }]}
                    >
                      {new Date(rev.createdAt).toLocaleString()}
                      {rev.reason ? ` · ${rev.reason}` : ''}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}

            <Pressable
              onPress={() => setRevisions(null)}
              style={[styles.closeBtn, { backgroundColor: colors.accent }]}
            >
              <Text
                style={[typography.bodyMedium, { color: colors.accentText }]}
              >
                Close
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  dailyNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  listGap: {
    gap: spacing.md,
  },
  itemWrapper: {
    gap: 6,
  },
  auditButton: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    maxHeight: '75%',
  },
  revisionScroll: {
    marginTop: spacing.md,
  },
  revRow: {
    borderTopWidth: 1,
    paddingVertical: spacing.sm,
    gap: 2,
  },
  closeBtn: {
    marginTop: spacing.lg,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
