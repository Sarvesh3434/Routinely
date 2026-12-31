import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import {
  Check,
  Edit3,
  ListChecks,
  Plus,
  Target,
  Trash2,
} from 'lucide-react-native';
import { toLocalDateString, type ResolutionStep } from '@routinely/shared';
import {
  AnimatedProgressBar,
  Card,
  FadeSlideIn,
  ScalePressable,
  ScreenContainer,
} from '../../src/components';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { radius, spacing, typography, useTheme } from '../../src/theme';
import { confirmAction } from '../../src/utils/alerts';

function ResolutionRoadmapSection({
  resolutionId,
  steps,
  onAddStep,
  onToggleStep,
  onDeleteStep,
}: {
  resolutionId: string;
  steps: ResolutionStep[];
  onAddStep: (input: {
    resolutionId: string;
    title: string;
    targetLabel?: string | null;
  }) => Promise<unknown>;
  onToggleStep: (stepId: string, isCompleted: boolean) => Promise<void>;
  onDeleteStep: (stepId: string) => Promise<void>;
}) {
  const { colors } = useTheme();
  const [titleDraft, setTitleDraft] = useState('');
  const [weekDraft, setWeekDraft] = useState('');
  const [adding, setAdding] = useState(false);

  const handleAdd = async () => {
    const trimmed = titleDraft.trim();
    if (!trimmed) return;
    setAdding(true);
    try {
      await onAddStep({
        resolutionId,
        title: trimmed,
        targetLabel: weekDraft.trim() ? weekDraft.trim() : null,
      });
      setTitleDraft('');
      setWeekDraft('');
    } finally {
      setAdding(false);
    }
  };

  const completedCount = steps.filter((s) => s.isCompleted).length;
  const nextStep = steps.find((s) => !s.isCompleted) ?? null;

  return (
    <View
      style={[
        styles.roadmapWrap,
        { borderTopColor: colors.borderSubtle },
      ]}
    >
      <View style={styles.roadmapHeader}>
        <View style={styles.roadmapTitleRow}>
          <ListChecks size={15} color={colors.accent} />
          <Text style={[typography.micro, { color: colors.textSecondary }]}>
            Roadmap Mini-Tasks
            {steps.length > 0 ? ` (${completedCount}/${steps.length})` : ''}
          </Text>
        </View>
        {nextStep ? (
          <Text
            numberOfLines={1}
            style={[typography.micro, { color: colors.accent, maxWidth: '52%' }]}
          >
            Next: {nextStep.title}
          </Text>
        ) : steps.length > 0 ? (
          <Text style={[typography.micro, { color: colors.success }]}>
            All steps complete!
          </Text>
        ) : null}
      </View>

      {steps.length > 0 ? (
        <View style={styles.stepList}>
          {steps.map((step) => (
            <View
              key={step.id}
              style={[
                styles.stepRow,
                {
                  backgroundColor: step.isCompleted
                    ? colors.surfaceSubtle
                    : colors.surface,
                  borderColor: colors.borderSubtle,
                  opacity: step.isCompleted ? 0.7 : 1,
                },
              ]}
            >
              <ScalePressable
                scaleTo={0.88}
                onPress={() => void onToggleStep(step.id, !step.isCompleted)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: step.isCompleted }}
                style={[
                  styles.stepCheck,
                  {
                    backgroundColor: step.isCompleted
                      ? colors.borderSubtle
                      : colors.surfaceSubtle,
                    borderColor: colors.border,
                  },
                ]}
              >
                {step.isCompleted ? (
                  <Check size={13} color={colors.textMuted} />
                ) : null}
              </ScalePressable>

              <View style={styles.stepBody}>
                <Text
                  style={[
                    typography.caption,
                    {
                      color: step.isCompleted
                        ? colors.textMuted
                        : colors.textPrimary,
                      textDecorationLine: step.isCompleted
                        ? 'line-through'
                        : 'none',
                    },
                  ]}
                >
                  {step.title}
                </Text>
                {step.targetLabel ? (
                  <Text
                    style={[
                      typography.micro,
                      { color: colors.textMuted },
                    ]}
                  >
                    {step.targetLabel}
                    {step.isCompleted && step.completedAt
                      ? ` · Done ${step.completedAt.slice(0, 10)}`
                      : ''}
                  </Text>
                ) : step.isCompleted && step.completedAt ? (
                  <Text style={[typography.micro, { color: colors.textMuted }]}>
                    Done {step.completedAt.slice(0, 10)}
                  </Text>
                ) : null}
              </View>

              <ScalePressable
                scaleTo={0.88}
                onPress={() => void onDeleteStep(step.id)}
                accessibilityLabel={`Delete ${step.title}`}
                style={styles.deleteStepBtn}
              >
                <Trash2 size={13} color={colors.textMuted} />
              </ScalePressable>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.addStepRow}>
        <TextInput
          value={titleDraft}
          onChangeText={setTitleDraft}
          onSubmitEditing={() => void handleAdd()}
          placeholder="Add mini-task (e.g. Variables, Objects)"
          placeholderTextColor={colors.textMuted}
          style={[
            styles.stepInput,
            {
              color: colors.textPrimary,
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderSubtle,
            },
          ]}
        />
        <TextInput
          value={weekDraft}
          onChangeText={setWeekDraft}
          onSubmitEditing={() => void handleAdd()}
          placeholder="Week 1"
          placeholderTextColor={colors.textMuted}
          style={[
            styles.weekInput,
            {
              color: colors.textPrimary,
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderSubtle,
            },
          ]}
        />
        <ScalePressable
          disabled={adding || !titleDraft.trim()}
          scaleTo={0.9}
          onPress={() => void handleAdd()}
          accessibilityLabel="Add mini-task"
          style={[
            styles.addStepBtn,
            {
              backgroundColor: titleDraft.trim()
                ? colors.accent
                : colors.surfaceSubtle,
              opacity: adding ? 0.6 : 1,
            },
          ]}
        >
          <Plus
            size={16}
            color={titleDraft.trim() ? colors.accentText : colors.textMuted}
          />
        </ScalePressable>
      </View>
    </View>
  );
}

export default function ResolutionsListScreen() {
  const { colors } = useTheme();
  const {
    activities,
    resolutions,
    resolutionSteps,
    editResolution,
    removeResolution,
    addResolutionStep,
    setResolutionStepCompleted,
    removeResolutionStep,
    getProgressForResolution,
  } = useActivities();

  const todayStr = useMemo(() => toLocalDateString(new Date()), []);
  const activityTitleById = useMemo(
    () => new Map(activities.map((a) => [a.activity.id, a.activity.title])),
    [activities]
  );

  const stepsByResolution = useMemo(() => {
    const map = new Map<string, ResolutionStep[]>();
    for (const step of resolutionSteps) {
      const list = map.get(step.resolutionId);
      if (list) list.push(step);
      else map.set(step.resolutionId, [step]);
    }
    return map;
  }, [resolutionSteps]);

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
            Break long goals into weekly mini-tasks with checkboxes.
          </Text>
        </View>
        <ScalePressable
          scaleTo={0.94}
          onPress={() => router.push('/resolutions/new')}
          style={[styles.newBtn, { backgroundColor: colors.accent }]}
        >
          <Plus size={16} color={colors.accentText} />
          <Text style={[typography.caption, { color: colors.accentText }]}>
            New
          </Text>
        </ScalePressable>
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
              Create goals like &quot;Learn Java&quot; and add weekly
              mini-tasks like Variables → Objects → Classes.
            </Text>
          </View>
        </Card>
      ) : (
        <View style={styles.listGap}>
          {resolutions.map((item, idx) => {
            const { resolution, links } = item;
            const summary = getProgressForResolution(item, todayStr);
            const steps = stepsByResolution.get(resolution.id) ?? [];
            const hasSteps = steps.length > 0;
            const completedSteps = steps.filter((s) => s.isCompleted).length;
            const displayPct = hasSteps
              ? Math.round((completedSteps / steps.length) * 100)
              : summary.overallPct;
            const isDone = hasSteps
              ? completedSteps === steps.length
              : summary.isAchieved;
            const stepSize = resolution.targetUnit === '%' ? 10 : 1;

            return (
              <FadeSlideIn key={resolution.id} delayMs={Math.min(idx * 40, 160)}>
                <Card>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text
                        style={[
                          typography.titleSm,
                          {
                            color: isDone
                              ? colors.textMuted
                              : colors.textPrimary,
                            textDecorationLine: isDone
                              ? 'line-through'
                              : 'none',
                          },
                        ]}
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
                    {!hasSteps ? (
                      <ScalePressable
                        scaleTo={0.92}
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
                        <Text
                          style={[typography.micro, { color: colors.accent }]}
                        >
                          {stepSize}
                        </Text>
                      </ScalePressable>
                    ) : null}
                  </View>

                  <View style={styles.progressWrap}>
                    <AnimatedProgressBar
                      percentage={displayPct}
                      color={isDone ? colors.success : colors.accent}
                      trackColor={colors.surfaceSubtle}
                      height={7}
                    />
                    <View style={styles.progressLabels}>
                      <Text
                        style={[
                          typography.caption,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {hasSteps
                          ? `${completedSteps}/${steps.length} mini-tasks completed`
                          : `${resolution.currentValue} / ${resolution.targetValue} ${resolution.targetUnit}`}
                        {resolution.targetDate
                          ? ` · Due ${resolution.targetDate}`
                          : ''}
                      </Text>
                      <Text
                        style={[
                          typography.caption,
                          {
                            color: isDone ? colors.success : colors.accent,
                            fontWeight: '700',
                          },
                        ]}
                      >
                        {hasSteps ? `${completedSteps}/${steps.length}` : `${displayPct}%`}
                      </Text>
                    </View>
                  </View>

                  <ResolutionRoadmapSection
                    resolutionId={resolution.id}
                    steps={steps}
                    onAddStep={addResolutionStep}
                    onToggleStep={setResolutionStepCompleted}
                    onDeleteStep={removeResolutionStep}
                  />

                  {links.length > 0 ? (
                    <View style={styles.linksSection}>
                      <Text
                        style={[typography.micro, { color: colors.textMuted }]}
                      >
                        Linked habits ({links.length}) ·{' '}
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
              </FadeSlideIn>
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
    height: 36,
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
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  stepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: spacing.sm + 2,
    height: 30,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  progressWrap: {
    marginTop: spacing.md,
    gap: 6,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  roadmapWrap: {
    marginTop: spacing.md,
    paddingTop: spacing.sm + 2,
    borderTopWidth: 1,
    gap: spacing.sm,
  },
  roadmapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  roadmapTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepList: {
    gap: 6,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  stepCheck: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBody: {
    flex: 1,
    gap: 1,
  },
  deleteStepBtn: {
    padding: 4,
  },
  addStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  stepInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 3,
    fontSize: 13,
  },
  weekInput: {
    width: 78,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 3,
    fontSize: 12,
  },
  addStepBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linksSection: {
    marginTop: spacing.md,
    gap: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  linkChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.lg,
    borderTopWidth: 1,
    marginTop: spacing.md,
    paddingTop: spacing.sm + 2,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
