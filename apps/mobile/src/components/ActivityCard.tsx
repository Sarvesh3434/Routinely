import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import {
  Archive,
  Check,
  Edit3,
  Pause,
  Play,
  Plus,
  Timer,
  Target,
  Trash2,
} from 'lucide-react-native';
import type { Activity, Category, PeriodProgress } from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import { AnimatedProgressBar, ScalePressable } from './AnimatedPrimitives';
import { Card } from './Card';

interface ActivityCardProps {
  activity: Activity;
  category: Category | null;
  progress: PeriodProgress;
  focusLabel?: string | null;
  showPercentage?: boolean;
  showManagementActions?: boolean;
  onQuickToggleOrIncrement: () => void;
  onToggleComplete?: () => void;
  onOpenLogModal: () => void;
  onOpenTimer?: () => void;
  onEdit?: () => void;
  onTogglePause?: () => void;
  onToggleArchive?: () => void;
  onDelete?: () => void;
}

export function ActivityCard({
  activity,
  category,
  progress,
  focusLabel,
  showPercentage = false,
  showManagementActions = false,
  onQuickToggleOrIncrement,
  onToggleComplete,
  onOpenLogModal,
  onOpenTimer,
  onEdit,
  onTogglePause,
  onToggleArchive,
  onDelete,
}: ActivityCardProps) {
  const { colors } = useTheme();
  const isCheckbox = activity.trackingType === 'checkbox';
  const checkScale = useSharedValue(1);

  useEffect(() => {
    if (progress.isCompleted) {
      checkScale.value = withSequence(
        withSpring(1.16, { damping: 10, stiffness: 300 }),
        withSpring(1, { damping: 14, stiffness: 240 })
      );
    }
  }, [checkScale, progress.isCompleted]);

  const checkAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  return (
    <Card
      style={
        progress.isCompleted
          ? {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderSubtle,
              opacity: 0.72,
            }
          : undefined
      }
    >
      <View style={styles.topRow}>
        <View style={styles.infoCol}>
          <View style={styles.badgeRow}>
            {category ? (
              <View
                style={[
                  styles.badge,
                  { backgroundColor: colors.surfaceSubtle },
                ]}
              >
                <View
                  style={[styles.dot, { backgroundColor: category.color }]}
                />
                <Text
                  style={[typography.micro, { color: colors.textSecondary }]}
                >
                  {category.name}
                </Text>
              </View>
            ) : null}
            <View
              style={[
                styles.badge,
                { backgroundColor: colors.surfaceSubtle },
              ]}
            >
              <Text style={[typography.micro, { color: colors.textSecondary }]}>
                {activity.frequency.toUpperCase()}
              </Text>
            </View>
            {activity.status !== 'active' ? (
              <View
                style={[
                  styles.badge,
                  { backgroundColor: colors.surfaceSubtle },
                ]}
              >
                <Text style={[typography.micro, { color: colors.warning }]}>
                  {activity.status.toUpperCase()}
                </Text>
              </View>
            ) : null}
          </View>

          <Text
            style={[
              typography.titleSm,
              {
                color: progress.isCompleted
                  ? colors.textMuted
                  : colors.textPrimary,
                textDecorationLine: progress.isCompleted
                  ? 'line-through'
                  : 'none',
              },
            ]}
          >
            {activity.title}
          </Text>
          {activity.description ? (
            <Text
              numberOfLines={2}
              style={[
                typography.caption,
                {
                  color: progress.isCompleted
                    ? colors.textMuted
                    : colors.textSecondary,
                  textDecorationLine: progress.isCompleted
                    ? 'line-through'
                    : 'none',
                },
              ]}
            >
              {activity.description}
            </Text>
          ) : null}
          {focusLabel ? (
            <View
              style={[
                styles.focusPill,
                { backgroundColor: colors.accentSoft },
              ]}
            >
              <Target size={11} color={colors.accent} />
              <Text
                numberOfLines={1}
                style={[typography.micro, { color: colors.accent, flexShrink: 1 }]}
              >
                {focusLabel}
              </Text>
            </View>
          ) : null}
        </View>

        {activity.status === 'active' ? (
          <View style={styles.numericActions}>
            {onOpenTimer && activity.trackingType === 'duration' ? (
              <ScalePressable
                onPress={onOpenTimer}
                scaleTo={0.92}
                accessibilityLabel={`Start focus timer for ${activity.title}`}
                style={[
                  styles.logBtn,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.borderSubtle,
                    paddingHorizontal: spacing.sm + 2,
                  },
                ]}
              >
                <Timer size={15} color={colors.accent} />
              </ScalePressable>
            ) : null}
            {!isCheckbox ? (
              <>
                <ScalePressable
                  onPress={onQuickToggleOrIncrement}
                  scaleTo={0.92}
                  style={[
                    styles.stepBtn,
                    {
                      backgroundColor: progress.isCompleted
                        ? colors.surfaceSubtle
                        : colors.accentSoft,
                      borderColor: progress.isCompleted
                        ? colors.borderSubtle
                        : colors.accent,
                    },
                  ]}
                >
                  <Plus
                    size={16}
                    color={
                      progress.isCompleted ? colors.textMuted : colors.accent
                    }
                  />
                  <Text
                    style={[
                      typography.caption,
                      {
                        color: progress.isCompleted
                          ? colors.textMuted
                          : colors.accent,
                      },
                    ]}
                  >
                    1
                  </Text>
                </ScalePressable>
                <ScalePressable
                  onPress={onOpenLogModal}
                  scaleTo={0.92}
                  style={[
                    styles.logBtn,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[typography.caption, { color: colors.textPrimary }]}
                  >
                    Log
                  </Text>
                </ScalePressable>
              </>
            ) : null}

            <ScalePressable
              onPress={onToggleComplete ?? onQuickToggleOrIncrement}
              scaleTo={0.9}
              accessibilityRole="checkbox"
              accessibilityLabel={`Mark ${activity.title} complete`}
              accessibilityState={{ checked: progress.isCompleted }}
            >
              <Animated.View
                style={[
                  styles.checkButton,
                  checkAnimatedStyle,
                  {
                    backgroundColor: progress.isCompleted
                      ? colors.borderSubtle
                      : colors.surfaceSubtle,
                    borderColor: progress.isCompleted
                      ? colors.border
                      : colors.border,
                    opacity: progress.isCompleted ? 0.78 : 1,
                  },
                ]}
              >
                {progress.isCompleted ? (
                  <Check size={20} color={colors.textMuted} />
                ) : null}
              </Animated.View>
            </ScalePressable>
          </View>
        ) : null}
      </View>

      <View style={styles.progressSection}>
        <AnimatedProgressBar
          percentage={progress.percentage}
          color={progress.isCompleted ? colors.textMuted : colors.accent}
          trackColor={colors.surfaceSubtle}
          height={7}
        />
        <View style={styles.progressLabels}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {isCheckbox
              ? progress.isCompleted
                ? `Completed · ${progress.periodLabel}`
                : `Pending · ${progress.periodLabel}`
              : `${progress.currentValue} / ${progress.targetValue} ${progress.targetUnit} · ${progress.periodLabel}`}
          </Text>
          <Text
            style={[
              typography.caption,
              {
                color: progress.isCompleted
                  ? colors.success
                  : colors.textSecondary,
                fontWeight: '700',
              },
            ]}
          >
            {showPercentage
              ? `${progress.percentage}%`
              : isCheckbox
                ? progress.isCompleted
                  ? '1/1'
                  : '0/1'
                : `${progress.currentValue}/${progress.targetValue}`}
          </Text>
        </View>
      </View>

      {showManagementActions ? (
        <View
          style={[
            styles.managementRow,
            { borderTopColor: colors.borderSubtle },
          ]}
        >
          {onEdit ? (
            <Pressable onPress={onEdit} style={styles.mgmtBtn}>
              <Edit3 size={15} color={colors.textSecondary} />
              <Text
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                Edit
              </Text>
            </Pressable>
          ) : null}
          {onTogglePause && activity.status !== 'archived' ? (
            <Pressable onPress={onTogglePause} style={styles.mgmtBtn}>
              {activity.status === 'paused' ? (
                <Play size={15} color={colors.accent} />
              ) : (
                <Pause size={15} color={colors.warning} />
              )}
              <Text
                style={[
                  typography.caption,
                  {
                    color:
                      activity.status === 'paused'
                        ? colors.accent
                        : colors.textSecondary,
                  },
                ]}
              >
                {activity.status === 'paused' ? 'Resume' : 'Pause'}
              </Text>
            </Pressable>
          ) : null}
          {onToggleArchive ? (
            <Pressable onPress={onToggleArchive} style={styles.mgmtBtn}>
              <Archive size={15} color={colors.textSecondary} />
              <Text
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {activity.status === 'archived' ? 'Restore' : 'Archive'}
              </Text>
            </Pressable>
          ) : null}
          {onDelete ? (
            <Pressable onPress={onDelete} style={styles.mgmtBtn}>
              <Trash2 size={15} color={colors.danger} />
              <Text style={[typography.caption, { color: colors.danger }]}>
                Delete
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  infoCol: {
    flex: 1,
    gap: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: 2,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  focusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginTop: 2,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  checkButton: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numericActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  stepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: spacing.sm + 2,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  logBtn: {
    paddingHorizontal: spacing.md,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressSection: {
    marginTop: spacing.md,
    gap: spacing.xs + 2,
  },
  progressTrack: {
    height: 6,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  managementRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: spacing.md,
    paddingTop: spacing.sm + 2,
    gap: spacing.sm,
  },
  mgmtBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
});
