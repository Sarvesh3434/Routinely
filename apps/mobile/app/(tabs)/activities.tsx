import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { CheckSquare, Plus, Target } from 'lucide-react-native';
import { toLocalDateString, type ActivityStatus } from '@routinely/shared';
import {
  ActivityCard,
  Card,
  ProgressLogModal,
  ScreenContainer,
} from '../../src/components';
import type { ActivityWithSchedule } from '../../src/database';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { radius, spacing, typography, useTheme } from '../../src/theme';
import { confirmAction } from '../../src/utils/alerts';
import {
  computeQuickIncrementValue,
  computeToggleCompleteValue,
} from '../../src/utils/activityActions';

const STATUS_TABS: { value: ActivityStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'archived', label: 'Archived' },
];

export default function ActivitiesScreen() {
  const { colors } = useTheme();
  const {
    activities,
    categories,
    changeActivityStatus,
    removeActivity,
    logProgress,
    getProgressForActivity,
  } = useActivities();

  const [statusFilter, setStatusFilter] = useState<ActivityStatus>('active');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [modalItem, setModalItem] = useState<ActivityWithSchedule | null>(null);

  const todayStr = useMemo(() => toLocalDateString(new Date()), []);

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filteredActivities = useMemo(() => {
    return activities.filter((item) => {
      if (item.activity.status !== statusFilter) return false;
      if (categoryFilter && item.activity.categoryId !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [activities, statusFilter, categoryFilter]);

  const handleQuickToggleOrIncrement = async (item: ActivityWithSchedule) => {
    const progress = getProgressForActivity(item, todayStr);
    await logProgress({
      activityId: item.activity.id,
      logDate: todayStr,
      value: computeQuickIncrementValue(item, progress),
      isExplicit: item.activity.trackingType === 'checkbox',
    });
  };

  const handleToggleComplete = async (item: ActivityWithSchedule) => {
    const progress = getProgressForActivity(item, todayStr);
    await logProgress({
      activityId: item.activity.id,
      logDate: todayStr,
      value: computeToggleCompleteValue(item, progress),
    });
  };

  const confirmDelete = (item: ActivityWithSchedule) => {
    confirmAction({
      title: 'Delete Activity',
      message: `Delete "${item.activity.title}"? Historical records will stay isolated from active tracking.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => void removeActivity(item.activity.id),
    });
  };

  const modalProgress = modalItem
    ? getProgressForActivity(modalItem, todayStr)
    : null;

  return (
    <ScreenContainer>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
            Activities
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {activities.length} total offline habits & routines
          </Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/resolutions')}
            style={[
              styles.resBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <Target size={16} color={colors.accent} />
            <Text style={[typography.caption, { color: colors.textPrimary }]}>
              Goals
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/activity/new')}
            style={[styles.newBtn, { backgroundColor: colors.accent }]}
          >
            <Plus size={18} color={colors.accentText} />
            <Text style={[typography.caption, { color: colors.accentText }]}>
              New
            </Text>
          </Pressable>
        </View>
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
        {STATUS_TABS.map((tab) => {
          const selected = statusFilter === tab.value;
          return (
            <Pressable
              key={tab.value}
              onPress={() => setStatusFilter(tab.value)}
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
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryScroll}
      >
        <Pressable
          onPress={() => setCategoryFilter(null)}
          style={[
            styles.categoryChip,
            {
              backgroundColor:
                categoryFilter === null ? colors.accentSoft : colors.surface,
              borderColor:
                categoryFilter === null ? colors.accent : colors.borderSubtle,
            },
          ]}
        >
          <Text
            style={[
              typography.caption,
              {
                color:
                  categoryFilter === null ? colors.accent : colors.textPrimary,
              },
            ]}
          >
            All Categories
          </Text>
        </Pressable>
        {categories.map((cat) => {
          const selected = categoryFilter === cat.id;
          return (
            <Pressable
              key={cat.id}
              onPress={() => setCategoryFilter(selected ? null : cat.id)}
              style={[
                styles.categoryChip,
                {
                  backgroundColor: selected
                    ? colors.accentSoft
                    : colors.surface,
                  borderColor: selected ? colors.accent : colors.borderSubtle,
                },
              ]}
            >
              <View style={[styles.dot, { backgroundColor: cat.color }]} />
              <Text
                style={[
                  typography.caption,
                  { color: selected ? colors.accent : colors.textPrimary },
                ]}
              >
                {cat.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {filteredActivities.length === 0 ? (
        <Card>
          <View style={styles.placeholder}>
            <CheckSquare size={26} color={colors.accent} />
            <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
              No {statusFilter} activities
            </Text>
            <Text
              style={[
                typography.body,
                styles.centeredText,
                { color: colors.textSecondary },
              ]}
            >
              {statusFilter === 'active'
                ? 'Tap "New" above to create a daily, weekly, monthly, or yearly habit.'
                : `Activities you ${statusFilter === 'paused' ? 'pause' : 'archive'} will appear here.`}
            </Text>
          </View>
        </Card>
      ) : (
        <View style={styles.listGap}>
          {filteredActivities.map((item) => (
            <ActivityCard
              key={item.activity.id}
              activity={item.activity}
              category={
                item.activity.categoryId
                  ? (categoryById.get(item.activity.categoryId) ?? null)
                  : null
              }
              progress={getProgressForActivity(item, todayStr)}
              showManagementActions
              onQuickToggleOrIncrement={() =>
                void handleQuickToggleOrIncrement(item)
              }
              onToggleComplete={() => void handleToggleComplete(item)}
              onOpenLogModal={() => setModalItem(item)}
              onEdit={() => router.push(`/activity/${item.activity.id}`)}
              onTogglePause={() =>
                void changeActivityStatus(
                  item.activity.id,
                  item.activity.status === 'paused' ? 'active' : 'paused'
                )
              }
              onToggleArchive={() =>
                void changeActivityStatus(
                  item.activity.id,
                  item.activity.status === 'archived' ? 'active' : 'archived'
                )
              }
              onDelete={() => confirmDelete(item)}
            />
          ))}
        </View>
      )}

      <ProgressLogModal
        visible={modalItem !== null}
        activity={modalItem?.activity ?? null}
        progress={modalProgress}
        logDate={todayStr}
        onClose={() => setModalItem(null)}
        onSave={async (value, note) => {
          if (!modalItem) return;
          await logProgress({
            activityId: modalItem.activity.id,
            logDate: todayStr,
            value,
            note,
          });
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  resBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.full,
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
  categoryScroll: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  listGap: {
    gap: spacing.md,
  },
  placeholder: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  centeredText: {
    textAlign: 'center',
  },
});
