import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Edit3, Plus, Target, Trash2 } from 'lucide-react-native';
import { toLocalDateString } from '@routinely/shared';
import { Card, ScreenContainer } from '../../src/components';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { radius, spacing, typography, useTheme } from '../../src/theme';
import { confirmAction } from '../../src/utils/alerts';

export default function ResolutionsListScreen() {
  const { colors } = useTheme();
  const {
    activities,
    resolutions,
    editResolution,
    removeResolution,
    getProgressForResolution,
  } = useActivities();

  const todayStr = useMemo(() => toLocalDateString(new Date()), []);
  const activityTitleById = useMemo(
    () => new Map(activities.map((a) => [a.activity.id, a.activity.title])),
    [activities]
  );

  const confirmDelete = (id: string, title: string) => {
    confirmAction({
      title: 'Delete Resolution',
      message: `Delete "${title}"?`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => void removeResolution(id),
    });
  };

  return (
    <ScreenContainer>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            Resolutions & Goals
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Long-term milestones powered by linked habits.
          </Text>
        </View>
        <Pressable
          onPress={() => router.push('/resolutions/new')}
          style={[styles.newBtn, { backgroundColor: colors.accent }]}
        >
          <Plus size={16} color={colors.accentText} />
          <Text style={[typography.caption, { color: colors.accentText }]}>
            New
          </Text>
        </Pressable>
      </View>

      {resolutions.length === 0 ? (
        <Card>
          <View style={styles.empty}>
            <Target size={28} color={colors.accent} />
            <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
              No resolutions yet
            </Text>
            <Text
              style={[
                typography.body,
                styles.centered,
                { color: colors.textSecondary },
              ]}
            >
              Create goals like &quot;Read 12 books&quot; or &quot;Learn
              Java&quot; and link multiple activities to track progress.
            </Text>
          </View>
        </Card>
      ) : (
        <View style={styles.listGap}>
          {resolutions.map((item) => {
            const { resolution, links } = item;
            const summary = getProgressForResolution(item, todayStr);
            const stepSize = resolution.targetUnit === '%' ? 10 : 1;

            return (
              <Card key={resolution.id}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text
                      style={[typography.titleSm, { color: colors.textPrimary }]}
                    >
                      {resolution.title}
                    </Text>
                    {resolution.description ? (
                      <Text
                        style={[
                          typography.caption,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {resolution.description}
                      </Text>
                    ) : null}
                  </View>
                  <Pressable
                    onPress={() =>
                      void editResolution(resolution.id, {
                        currentValue: Math.min(
                          resolution.targetValue,
                          Number(
                            (resolution.currentValue + stepSize).toFixed(2)
                          )
                        ),
                      })
                    }
                    style={[
                      styles.stepBtn,
                      {
                        backgroundColor: colors.accentSoft,
                        borderColor: colors.accent,
                      },
                    ]}
                  >
                    <Plus size={14} color={colors.accent} />
                    <Text style={[typography.micro, { color: colors.accent }]}>
                      {stepSize}
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.progressWrap}>
                  <View
                    style={[
                      styles.track,
                      { backgroundColor: colors.surfaceSubtle },
                    ]}
                  >
                    <View
                      style={[
                        styles.fill,
                        {
                          backgroundColor: summary.isAchieved
                            ? colors.success
                            : colors.accent,
                          width: `${summary.overallPct}%`,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.progressLabels}>
                    <Text
                      style={[
                        typography.caption,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {resolution.currentValue} / {resolution.targetValue}{' '}
                      {resolution.targetUnit}
                      {resolution.targetDate
                        ? ` · Due ${resolution.targetDate}`
                        : ''}
                    </Text>
                    <Text
                      style={[
                        typography.caption,
                        {
                          color: summary.isAchieved
                            ? colors.success
                            : colors.accent,
                          fontWeight: '700',
                        },
                      ]}
                    >
                      {summary.overallPct}%
                    </Text>
                  </View>
                </View>

                {links.length > 0 ? (
                  <View style={styles.linksSection}>
                    <Text
                      style={[typography.micro, { color: colors.textMuted }]}
                    >
                      Linked activities ({links.length}) ·{' '}
                      {summary.totalLinkedCompletions} completions
                    </Text>
                    <View style={styles.chipRow}>
                      {links.map((link) => (
                        <View
                          key={link.id}
                          style={[
                            styles.linkChip,
                            { backgroundColor: colors.surfaceSubtle },
                          ]}
                        >
                          <Text
                            style={[
                              typography.micro,
                              { color: colors.textPrimary },
                            ]}
                          >
                            {activityTitleById.get(link.activityId) ??
                              'Activity'}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                <View
                  style={[
                    styles.cardActions,
                    { borderTopColor: colors.borderSubtle },
                  ]}
                >
                  <Pressable
                    onPress={() =>
                      router.push(`/resolutions/${resolution.id}`)
                    }
                    style={styles.actionItem}
                  >
                    <Edit3 size={15} color={colors.textSecondary} />
                    <Text
                      style={[
                        typography.caption,
                        { color: colors.textSecondary },
                      ]}
                    >
                      Edit & Link
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      confirmDelete(resolution.id, resolution.title)
                    }
                    style={styles.actionItem}
                  >
                    <Trash2 size={15} color={colors.danger} />
                    <Text
                      style={[typography.caption, { color: colors.danger }]}
                    >
                      Delete
                    </Text>
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </View>
      )}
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
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  centered: {
    textAlign: 'center',
  },
  listGap: {
    gap: spacing.md,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  stepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.sm + 2,
    height: 34,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  progressWrap: {
    marginTop: spacing.md,
    gap: spacing.xs + 2,
  },
  track: {
    height: 7,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.full,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  linksSection: {
    marginTop: spacing.md,
    gap: spacing.xs + 2,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  linkChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: spacing.md,
    paddingTop: spacing.sm + 2,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
  },
});
