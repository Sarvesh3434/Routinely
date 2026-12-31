import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Edit3,
  FolderPlus,
  LayoutTemplate,
  Link2,
  Plus,
  Target,
  Trash2,
} from 'lucide-react-native';
import {
  ROADMAP_TEMPLATES,
  toLocalDateString,
  type ResolutionPhase,
  type ResolutionRoadmapTree,
  type ResolutionStep,
  type RoadmapPaceStatus,
  type RoadmapStepMode,
  type RoadmapStepRollup,
} from '@routinely/shared';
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

function getPaceColors(
  pace: RoadmapPaceStatus,
  colors: ReturnType<typeof useTheme>['colors']
): { bg: string; fg: string } | null {
  switch (pace) {
    case 'ahead':
    case 'completed':
      return { bg: colors.accentSoft, fg: colors.success };
    case 'on_track':
      return { bg: colors.accentSoft, fg: colors.accent };
    case 'behind':
      return { bg: colors.surfaceSubtle, fg: colors.warning };
    case 'overdue':
      return { bg: colors.surfaceSubtle, fg: colors.danger };
    default:
      return null;
  }
}

interface PhaseModalState {
  resolutionId: string;
  phase: ResolutionPhase | null; // null = creating
}

interface StepModalState {
  resolutionId: string;
  phases: ResolutionPhase[];
  step: ResolutionStep | null; // null = creating
  defaultPhaseId: string | null;
  loggedValue: number;
}

interface BulkModalState {
  resolutionId: string;
  phases: ResolutionPhase[];
}

export default function ResolutionsScreen() {
  const { colors } = useTheme();
  const {
    resolutions,
    activities,
    getProgressForResolution,
    getRoadmapTree,
    editResolution,
    removeResolution,
    addResolutionPhase,
    editResolutionPhase,
    removeResolutionPhase,
    reorderPhases,
    addResolutionStep,
    editResolutionStep,
    setResolutionStepCompleted,
    removeResolutionStep,
    reorderSteps,
    applyRoadmapTemplate,
    bulkAddStepsFromText,
  } = useActivities();

  const todayStr = useMemo(() => toLocalDateString(new Date()), []);
  const activityById = useMemo(
    () => new Map(activities.map((a) => [a.activity.id, a.activity])),
    [activities]
  );

  const [collapsedPhases, setCollapsedPhases] = useState<Record<string, boolean>>({});
  const [phaseModal, setPhaseModal] = useState<PhaseModalState | null>(null);
  const [phaseTitle, setPhaseTitle] = useState('');
  const [phaseLabel, setPhaseLabel] = useState('');
  const [phaseStart, setPhaseStart] = useState('');
  const [phaseDue, setPhaseDue] = useState('');

  const [stepModal, setStepModal] = useState<StepModalState | null>(null);
  const [stepTitle, setStepTitle] = useState('');
  const [stepLabel, setStepLabel] = useState('');
  const [stepPhaseId, setStepPhaseId] = useState<string | null>(null);
  const [stepMode, setStepMode] = useState<RoadmapStepMode>('numeric');
  const [stepTarget, setStepTarget] = useState('5');
  const [stepUnit, setStepUnit] = useState('hrs');
  const [stepStart, setStepStart] = useState('');
  const [stepDue, setStepDue] = useState('');
  const [stepNotes, setStepNotes] = useState('');
  const [stepUrl, setStepUrl] = useState('');

  const [templateResolutionId, setTemplateResolutionId] = useState<string | null>(null);
  const [bulkModal, setBulkModal] = useState<BulkModalState | null>(null);
  const [bulkText, setBulkText] = useState('');
  const [bulkPhaseId, setBulkPhaseId] = useState<string | null>(null);
  const [bulkUnit, setBulkUnit] = useState('hrs');
  const [saving, setSaving] = useState(false);

  const openPhaseEditor = (resolutionId: string, phase: ResolutionPhase | null) => {
    setPhaseModal({ resolutionId, phase });
    setPhaseTitle(phase?.title ?? '');
    setPhaseLabel(phase?.targetLabel ?? '');
    setPhaseStart(phase?.startDate ?? '');
    setPhaseDue(phase?.dueDate ?? '');
  };

  const openStepEditor = (params: StepModalState) => {
    setStepModal(params);
    setStepTitle(params.step?.title ?? '');
    setStepLabel(params.step?.targetLabel ?? '');
    setStepPhaseId(params.step ? params.step.phaseId : params.defaultPhaseId);
    setStepMode(params.step?.mode ?? 'numeric');
    setStepTarget(String(params.step?.targetValue ?? 5));
    setStepUnit(params.step?.targetUnit ?? 'hrs');
    setStepStart(params.step?.startDate ?? '');
    setStepDue(params.step?.dueDate ?? '');
    setStepNotes(params.step?.notes ?? '');
    setStepUrl(params.step?.resourceUrl ?? '');
  };

  const savePhaseModal = async () => {
    if (!phaseModal || !phaseTitle.trim()) return;
    setSaving(true);
    try {
      if (phaseModal.phase) {
        await editResolutionPhase(phaseModal.phase.id, {
          title: phaseTitle.trim(),
          targetLabel: phaseLabel.trim() || null,
          startDate: phaseStart.trim() || null,
          dueDate: phaseDue.trim() || null,
        });
      } else {
        await addResolutionPhase({
          resolutionId: phaseModal.resolutionId,
          title: phaseTitle.trim(),
          targetLabel: phaseLabel.trim() || null,
          startDate: phaseStart.trim() || null,
          dueDate: phaseDue.trim() || null,
        });
      }
      setPhaseModal(null);
    } finally {
      setSaving(false);
    }
  };

  const saveStepModal = async () => {
    if (!stepModal || !stepTitle.trim()) return;
    const parsedTarget = Math.max(0.25, Number(stepTarget) || 1);
    setSaving(true);
    try {
      if (stepModal.step) {
        await editResolutionStep(stepModal.step.id, {
          phaseId: stepPhaseId,
          title: stepTitle.trim(),
          targetLabel: stepLabel.trim() || null,
          mode: stepMode,
          targetValue: stepMode === 'checkbox' ? 1 : parsedTarget,
          targetUnit:
            stepMode === 'checkbox' ? 'done' : stepUnit.trim() || 'hrs',
          startDate: stepStart.trim() || null,
          dueDate: stepDue.trim() || null,
          notes: stepNotes.trim() || null,
          resourceUrl: stepUrl.trim() || null,
        });
      } else {
        await addResolutionStep({
          resolutionId: stepModal.resolutionId,
          phaseId: stepPhaseId,
          title: stepTitle.trim(),
          targetLabel: stepLabel.trim() || null,
          mode: stepMode,
          targetValue: stepMode === 'checkbox' ? 1 : parsedTarget,
          targetUnit:
            stepMode === 'checkbox' ? 'done' : stepUnit.trim() || 'hrs',
          startDate: stepStart.trim() || null,
          dueDate: stepDue.trim() || null,
          notes: stepNotes.trim() || null,
          resourceUrl: stepUrl.trim() || null,
        });
      }
      setStepModal(null);
    } finally {
      setSaving(false);
    }
  };

  const handleCarryOver = async () => {
    if (!stepModal?.step) return;
    const s = stepModal.step;
    const remaining = Math.max(
      0,
      Number((s.targetValue - stepModal.loggedValue).toFixed(2))
    );
    if (remaining <= 0) return;
    setSaving(true);
    try {
      await editResolutionStep(s.id, {
        targetValue: Math.max(0.25, stepModal.loggedValue || s.targetValue),
        isCompleted: true,
      });
      await addResolutionStep({
        resolutionId: s.resolutionId,
        phaseId: s.phaseId,
        title: `${s.title} (Carryover)`,
        targetLabel: 'Next week',
        mode: 'numeric',
        targetValue: remaining,
        targetUnit: s.targetUnit,
      });
      setStepModal(null);
    } finally {
      setSaving(false);
    }
  };

  const handleBulkImport = async () => {
    if (!bulkModal || !bulkText.trim()) return;
    setSaving(true);
    try {
      await bulkAddStepsFromText({
        resolutionId: bulkModal.resolutionId,
        phaseId: bulkPhaseId,
        rawText: bulkText,
        defaultUnit: bulkUnit.trim() || 'hrs',
      });
      setBulkText('');
      setBulkModal(null);
    } finally {
      setSaving(false);
    }
  };

  const togglePhaseCollapse = (phaseId: string) => {
    setCollapsedPhases((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));
  };

  const movePhase = async (
    phases: ResolutionPhase[],
    idx: number,
    delta: -1 | 1
  ) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= phases.length) return;
    const copy = [...phases];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    await reorderPhases(copy.map((p) => p.id));
  };

  const moveStep = async (
    steps: ResolutionStep[],
    idx: number,
    delta: -1 | 1
  ) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= steps.length) return;
    const copy = [...steps];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    await reorderSteps(copy.map((s) => s.id));
  };

  const renderStepRow = (
    rollup: RoadmapStepRollup,
    idx: number,
    siblings: RoadmapStepRollup[],
    tree: ResolutionRoadmapTree,
    resolutionId: string,
    phases: ResolutionPhase[]
  ) => {
    const { step } = rollup;
    const isFocus = tree.activeFocusStep?.step.id === step.id;
    const paceColors = getPaceColors(rollup.pace, colors);
    const done = rollup.isEffectivelyComplete;

    return (
      <View key={step.id} style={styles.timelineRow}>
        <View style={styles.timelineRail}>
          <View
            style={[
              styles.timelineNode,
              {
                backgroundColor: done
                  ? colors.borderSubtle
                  : isFocus
                    ? colors.accent
                    : colors.surface,
                borderColor: done
                  ? colors.border
                  : isFocus
                    ? colors.accent
                    : colors.border,
              },
            ]}
          />
          {idx < siblings.length - 1 ? (
            <View
              style={[
                styles.timelineLine,
                { backgroundColor: colors.borderSubtle },
              ]}
            />
          ) : null}
        </View>

        <View
          style={[
            styles.stepCard,
            {
              backgroundColor: done
                ? colors.surfaceSubtle
                : isFocus
                  ? colors.surface
                  : colors.surface,
              borderColor: isFocus ? colors.accent : colors.borderSubtle,
              opacity: done ? 0.72 : 1,
            },
          ]}
        >
          <View style={styles.stepTop}>
            <ScalePressable
              scaleTo={0.88}
              onPress={() =>
                void setResolutionStepCompleted(step.id, !step.isCompleted)
              }
              accessibilityRole="checkbox"
              accessibilityState={{ checked: step.isCompleted || done }}
              style={[
                styles.stepCheck,
                {
                  backgroundColor: done
                    ? colors.borderSubtle
                    : colors.surfaceSubtle,
                  borderColor: colors.border,
                },
              ]}
            >
              {done ? <Check size={13} color={colors.textMuted} /> : null}
            </ScalePressable>

            <View style={styles.stepBody}>
              <View style={styles.stepTitleLine}>
                <Text
                  style={[
                    typography.caption,
                    {
                      color: done ? colors.textMuted : colors.textPrimary,
                      fontWeight: isFocus ? '700' : '600',
                      textDecorationLine: done ? 'line-through' : 'none',
                      flexShrink: 1,
                    },
                  ]}
                >
                  {step.title}
                </Text>
                {isFocus ? (
                  <View
                    style={[
                      styles.microBadge,
                      { backgroundColor: colors.accentSoft },
                    ]}
                  >
                    <Text style={[typography.micro, { color: colors.accent }]}>
                      FOCUS
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.stepMetaRow}>
                {step.targetLabel ? (
                  <Text style={[typography.micro, { color: colors.textMuted }]}>
                    {step.targetLabel}
                  </Text>
                ) : null}
                {step.dueDate ? (
                  <Text style={[typography.micro, { color: colors.textMuted }]}>
                    Due {step.dueDate}
                  </Text>
                ) : null}
                {paceColors && rollup.paceLabel && !done ? (
                  <View
                    style={[
                      styles.microBadge,
                      { backgroundColor: paceColors.bg },
                    ]}
                  >
                    <Text style={[typography.micro, { color: paceColors.fg }]}>
                      {rollup.paceLabel}
                    </Text>
                  </View>
                ) : null}
              </View>

              {step.mode === 'numeric' ? (
                <View style={styles.stepBarWrap}>
                  <AnimatedProgressBar
                    percentage={rollup.percentage}
                    color={done ? colors.textMuted : colors.accent}
                    trackColor={colors.surfaceSubtle}
                    height={5}
                    style={{ flex: 1 }}
                  />
                  <Text
                    style={[
                      typography.micro,
                      { color: done ? colors.textMuted : colors.textSecondary },
                    ]}
                  >
                    {rollup.loggedValue}/{rollup.effectiveTarget} {step.targetUnit} ·{' '}
                    {rollup.percentage}%
                  </Text>
                </View>
              ) : null}

              {step.notes ? (
                <Text
                  numberOfLines={2}
                  style={[typography.micro, { color: colors.textSecondary, marginTop: 2 }]}
                >
                  {step.notes}
                </Text>
              ) : null}

              {step.resourceUrl ? (
                <View style={styles.urlRow}>
                  <Link2 size={11} color={colors.accent} />
                  <Text
                    numberOfLines={1}
                    style={[typography.micro, { color: colors.accent, flex: 1 }]}
                  >
                    {step.resourceUrl}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.stepActions}>
              <ScalePressable
                scaleTo={0.86}
                disabled={idx === 0}
                onPress={() =>
                  void moveStep(
                    siblings.map((s) => s.step),
                    idx,
                    -1
                  )
                }
                style={{ opacity: idx === 0 ? 0.28 : 0.8, padding: 3 }}
              >
                <ArrowUp size={13} color={colors.textMuted} />
              </ScalePressable>
              <ScalePressable
                scaleTo={0.86}
                disabled={idx === siblings.length - 1}
                onPress={() =>
                  void moveStep(
                    siblings.map((s) => s.step),
                    idx,
                    1
                  )
                }
                style={{
                  opacity: idx === siblings.length - 1 ? 0.28 : 0.8,
                  padding: 3,
                }}
              >
                <ArrowDown size={13} color={colors.textMuted} />
              </ScalePressable>
              <ScalePressable
                scaleTo={0.86}
                onPress={() =>
                  openStepEditor({
                    resolutionId,
                    phases,
                    step,
                    defaultPhaseId: step.phaseId,
                    loggedValue: rollup.loggedValue,
                  })
                }
                style={{ padding: 3 }}
              >
                <Edit3 size={13} color={colors.textSecondary} />
              </ScalePressable>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
            Goal Roadmap
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Daily logs roll up automatically → Weeks → Months → Long-Term Goal
          </Text>
        </View>
        <ScalePressable
          scaleTo={0.95}
          onPress={() => router.push('/resolutions/new')}
          style={[styles.newBtn, { backgroundColor: colors.accent }]}
        >
          <Plus size={16} color={colors.accentText} />
          <Text style={[typography.caption, { color: colors.accentText }]}>
            New Goal
          </Text>
        </ScalePressable>
      </View>

      {resolutions.length === 0 ? (
        <Card>
          <View style={styles.emptyState}>
            <Target size={32} color={colors.accent} />
            <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
              No resolutions yet
            </Text>
            <Text
              style={[
                typography.body,
                { color: colors.textSecondary, textAlign: 'center' },
              ]}
            >
              Create a long-term goal like "Learn Java", link your daily study
              habit, and break it into monthly phases and weekly targets.
            </Text>
          </View>
        </Card>
      ) : (
        <View style={styles.listGap}>
          {resolutions.map((item, idx) => {
            const summary = getProgressForResolution(item, todayStr);
            const tree = getRoadmapTree(item.resolution.id);
            const hasSteps = Boolean(tree?.hasSteps);
            const displayPct = hasSteps ? tree!.percentage : summary.overallPct;
            const phases = tree?.phases.map((p) => p.phase) ?? [];
            const linkedNames = item.links
              .map((l) => activityById.get(l.activityId)?.title)
              .filter(Boolean) as string[];

            return (
              <FadeSlideIn
                key={item.resolution.id}
                delayMs={Math.min(idx * 45, 180)}
              >
                <Card>
                  <View style={styles.cardHeader}>
                    <View style={styles.cardTitleCol}>
                      <Text
                        style={[typography.titleMd, { color: colors.textPrimary }]}
                      >
                        {item.resolution.title}
                      </Text>
                      {item.resolution.description ? (
                        <Text
                          style={[
                            typography.caption,
                            { color: colors.textSecondary },
                          ]}
                        >
                          {item.resolution.description}
                        </Text>
                      ) : null}
                      {linkedNames.length > 0 ? (
                        <Text
                          style={[typography.micro, { color: colors.accent }]}
                        >
                          Auto-rolling from: {linkedNames.join(', ')}
                        </Text>
                      ) : null}
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                      <ScalePressable
                        scaleTo={0.92}
                        accessibilityLabel={`Edit ${item.resolution.title}`}
                        onPress={() =>
                          router.push(`/resolutions/${item.resolution.id}`)
                        }
                        style={[
                          styles.editBtn,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            borderColor: colors.borderSubtle,
                          },
                        ]}
                      >
                        <Edit3 size={16} color={colors.textSecondary} />
                      </ScalePressable>
                      <ScalePressable
                        scaleTo={0.92}
                        accessibilityLabel={`Delete ${item.resolution.title}`}
                        onPress={() =>
                          confirmAction({
                            title: 'Delete Resolution?',
                            message: `Remove "${item.resolution.title}" and its roadmap phases/steps? Your daily habit logs will stay safe.`,
                            confirmLabel: 'Delete',
                            destructive: true,
                            onConfirm: () => {
                              void removeResolution(item.resolution.id);
                            },
                          })
                        }
                        style={[
                          styles.editBtn,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            borderColor: colors.borderSubtle,
                          },
                        ]}
                      >
                        <Trash2 size={16} color={colors.danger} />
                      </ScalePressable>
                    </View>
                  </View>

                  <View style={styles.progressWrap}>
                    <AnimatedProgressBar
                      percentage={displayPct}
                      color={displayPct >= 100 ? colors.success : colors.accent}
                      trackColor={colors.surfaceSubtle}
                      height={9}
                    />
                    <View style={styles.progressMeta}>
                      <Text
                        style={[
                          typography.caption,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {hasSteps
                          ? tree!.commonUnit
                            ? `${tree!.completedUnits} / ${tree!.totalUnits} ${tree!.commonUnit} (${tree!.completedStepCount}/${tree!.totalStepCount} weeks)`
                            : `${tree!.completedStepCount} / ${tree!.totalStepCount} roadmap steps completed`
                          : `${item.resolution.currentValue} / ${item.resolution.targetValue} ${item.resolution.targetUnit}`}
                        {item.resolution.targetDate
                          ? ` · Target ${item.resolution.targetDate}`
                          : ''}
                      </Text>
                      <Text
                        style={[
                          typography.caption,
                          {
                            color:
                              displayPct >= 100
                                ? colors.success
                                : colors.accent,
                            fontWeight: '700',
                          },
                        ]}
                      >
                        {displayPct}%
                      </Text>
                    </View>
                  </View>

                  {!hasSteps ? (
                    <View style={styles.milestoneActions}>
                      {[1, 10].map((inc) => (
                        <ScalePressable
                          key={inc}
                          scaleTo={0.93}
                          onPress={() =>
                            void editResolution(item.resolution.id, {
                              currentValue: Math.min(
                                item.resolution.targetValue,
                                Number(
                                  (item.resolution.currentValue + inc).toFixed(2)
                                )
                              ),
                            })
                          }
                          style={[
                            styles.incBtn,
                            {
                              backgroundColor: colors.accentSoft,
                              borderColor: colors.accent,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              typography.caption,
                              { color: colors.accent },
                            ]}
                          >
                            +{inc}
                          </Text>
                        </ScalePressable>
                      ))}
                    </View>
                  ) : null}

                  <View
                    style={[
                      styles.toolbarRow,
                      { borderTopColor: colors.borderSubtle },
                    ]}
                  >
                    <ScalePressable
                      scaleTo={0.94}
                      onPress={() =>
                        openPhaseEditor(item.resolution.id, null)
                      }
                      style={[
                        styles.toolBtn,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: colors.borderSubtle,
                        },
                      ]}
                    >
                      <FolderPlus size={13} color={colors.textPrimary} />
                      <Text
                        style={[
                          typography.micro,
                          { color: colors.textPrimary },
                        ]}
                      >
                        + Month
                      </Text>
                    </ScalePressable>
                    <ScalePressable
                      scaleTo={0.94}
                      onPress={() =>
                        openStepEditor({
                          resolutionId: item.resolution.id,
                          phases,
                          step: null,
                          defaultPhaseId: phases[phases.length - 1]?.id ?? null,
                          loggedValue: 0,
                        })
                      }
                      style={[
                        styles.toolBtn,
                        {
                          backgroundColor: colors.accentSoft,
                          borderColor: colors.accent,
                        },
                      ]}
                    >
                      <Plus size={13} color={colors.accent} />
                      <Text
                        style={[typography.micro, { color: colors.accent }]}
                      >
                        + Week
                      </Text>
                    </ScalePressable>
                    <ScalePressable
                      scaleTo={0.94}
                      onPress={() => {
                        setBulkModal({
                          resolutionId: item.resolution.id,
                          phases,
                        });
                        setBulkPhaseId(phases[phases.length - 1]?.id ?? null);
                      }}
                      style={[
                        styles.toolBtn,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: colors.borderSubtle,
                        },
                      ]}
                    >
                      <ClipboardList size={13} color={colors.textPrimary} />
                      <Text
                        style={[
                          typography.micro,
                          { color: colors.textPrimary },
                        ]}
                      >
                        Bulk
                      </Text>
                    </ScalePressable>
                    <ScalePressable
                      scaleTo={0.94}
                      onPress={() =>
                        setTemplateResolutionId(item.resolution.id)
                      }
                      style={[
                        styles.toolBtn,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: colors.borderSubtle,
                        },
                      ]}
                    >
                      <LayoutTemplate size={13} color={colors.textPrimary} />
                      <Text
                        style={[
                          typography.micro,
                          { color: colors.textPrimary },
                        ]}
                      >
                        Template
                      </Text>
                    </ScalePressable>
                  </View>

                  {tree && tree.phases.length > 0 ? (
                    <View style={styles.phasesWrap}>
                      {tree.phases.map((pRollup, pIdx) => {
                        const isCollapsed = Boolean(
                          collapsedPhases[pRollup.phase.id]
                        );
                        const paceColors = getPaceColors(pRollup.pace, colors);
                        return (
                          <View
                            key={pRollup.phase.id}
                            style={[
                              styles.phaseCard,
                              {
                                backgroundColor: colors.surfaceSubtle,
                                borderColor: colors.borderSubtle,
                              },
                            ]}
                          >
                            <View style={styles.phaseHeader}>
                              <Pressable
                                style={styles.phaseTitlePress}
                                onPress={() =>
                                  togglePhaseCollapse(pRollup.phase.id)
                                }
                              >
                                {isCollapsed ? (
                                  <ChevronDown
                                    size={16}
                                    color={colors.textSecondary}
                                  />
                                ) : (
                                  <ChevronUp
                                    size={16}
                                    color={colors.textSecondary}
                                  />
                                )}
                                <View style={{ flex: 1 }}>
                                  <Text
                                    style={[
                                      typography.titleSm,
                                      { color: colors.textPrimary },
                                    ]}
                                  >
                                    {pRollup.phase.targetLabel
                                      ? `${pRollup.phase.targetLabel}: `
                                      : ''}
                                    {pRollup.phase.title}
                                  </Text>
                                  <View style={styles.stepMetaRow}>
                                    <Text
                                      style={[
                                        typography.micro,
                                        { color: colors.textSecondary },
                                      ]}
                                    >
                                      {pRollup.commonUnit
                                        ? `${pRollup.completedUnits}/${pRollup.totalUnits} ${pRollup.commonUnit}`
                                        : `${pRollup.completedStepCount}/${pRollup.totalStepCount} steps`}{' '}
                                      · {pRollup.percentage}%
                                    </Text>
                                    {paceColors && pRollup.paceLabel ? (
                                      <View
                                        style={[
                                          styles.microBadge,
                                          { backgroundColor: paceColors.bg },
                                        ]}
                                      >
                                        <Text
                                          style={[
                                            typography.micro,
                                            { color: paceColors.fg },
                                          ]}
                                        >
                                          {pRollup.paceLabel}
                                        </Text>
                                      </View>
                                    ) : null}
                                  </View>
                                </View>
                              </Pressable>

                              <View style={styles.stepActions}>
                                <ScalePressable
                                  scaleTo={0.86}
                                  disabled={pIdx === 0}
                                  onPress={() =>
                                    void movePhase(phases, pIdx, -1)
                                  }
                                  style={{
                                    opacity: pIdx === 0 ? 0.25 : 0.8,
                                    padding: 3,
                                  }}
                                >
                                  <ArrowUp
                                    size={13}
                                    color={colors.textMuted}
                                  />
                                </ScalePressable>
                                <ScalePressable
                                  scaleTo={0.86}
                                  disabled={pIdx === phases.length - 1}
                                  onPress={() =>
                                    void movePhase(phases, pIdx, 1)
                                  }
                                  style={{
                                    opacity:
                                      pIdx === phases.length - 1 ? 0.25 : 0.8,
                                    padding: 3,
                                  }}
                                >
                                  <ArrowDown
                                    size={13}
                                    color={colors.textMuted}
                                  />
                                </ScalePressable>
                                <ScalePressable
                                  scaleTo={0.86}
                                  onPress={() =>
                                    openPhaseEditor(
                                      item.resolution.id,
                                      pRollup.phase
                                    )
                                  }
                                  style={{ padding: 3 }}
                                >
                                  <Edit3
                                    size={13}
                                    color={colors.textSecondary}
                                  />
                                </ScalePressable>
                                <ScalePressable
                                  scaleTo={0.86}
                                  onPress={() =>
                                    openStepEditor({
                                      resolutionId: item.resolution.id,
                                      phases,
                                      step: null,
                                      defaultPhaseId: pRollup.phase.id,
                                      loggedValue: 0,
                                    })
                                  }
                                  style={{ padding: 3 }}
                                >
                                  <Plus size={14} color={colors.accent} />
                                </ScalePressable>
                              </View>
                            </View>

                            <AnimatedProgressBar
                              percentage={pRollup.percentage}
                              color={
                                pRollup.percentage >= 100
                                  ? colors.success
                                  : colors.accent
                              }
                              trackColor={colors.surface}
                              height={6}
                            />

                            {!isCollapsed ? (
                              pRollup.steps.length === 0 ? (
                                <Text
                                  style={[
                                    typography.micro,
                                    { color: colors.textMuted },
                                  ]}
                                >
                                  No weeks in this month yet. Tap + to add one.
                                </Text>
                              ) : (
                                <View style={styles.stepsStack}>
                                  {pRollup.steps.map((s, sIdx) =>
                                    renderStepRow(
                                      s,
                                      sIdx,
                                      pRollup.steps,
                                      tree,
                                      item.resolution.id,
                                      phases
                                    )
                                  )}
                                </View>
                              )
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  ) : null}

                  {tree && tree.unphasedSteps.length > 0 ? (
                    <View style={styles.stepsStack}>
                      {tree.phases.length > 0 ? (
                        <Text
                          style={[
                            typography.micro,
                            { color: colors.textMuted },
                          ]}
                        >
                          Other Roadmap Steps
                        </Text>
                      ) : null}
                      {tree.unphasedSteps.map((s, sIdx) =>
                        renderStepRow(
                          s,
                          sIdx,
                          tree.unphasedSteps,
                          tree,
                          item.resolution.id,
                          phases
                        )
                      )}
                    </View>
                  ) : null}
                </Card>
              </FadeSlideIn>
            );
          })}
        </View>
      )}

      {/* Phase (Month) Editor Modal */}
      <Modal
        visible={phaseModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPhaseModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              {phaseModal?.phase ? 'Edit Month / Phase' : 'Add Month / Phase'}
            </Text>
            <TextInput
              value={phaseTitle}
              onChangeText={setPhaseTitle}
              placeholder="Title (e.g. Foundations)"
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
            <TextInput
              value={phaseLabel}
              onChangeText={setPhaseLabel}
              placeholder="Label (e.g. Month 1)"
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
            <View style={styles.twoCol}>
              <TextInput
                value={phaseStart}
                onChangeText={setPhaseStart}
                placeholder="Start YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    flex: 1,
                    color: colors.textPrimary,
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              />
              <TextInput
                value={phaseDue}
                onChangeText={setPhaseDue}
                placeholder="Due YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    flex: 1,
                    color: colors.textPrimary,
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              />
            </View>
            <View style={styles.modalActions}>
              {phaseModal?.phase ? (
                <ScalePressable
                  scaleTo={0.94}
                  onPress={() => {
                    const target = phaseModal.phase!;
                    confirmAction({
                      title: 'Delete Month?',
                      message:
                        'Weekly steps inside will be kept under "Other Roadmap Steps". Daily activity logs are never deleted.',
                      confirmLabel: 'Delete',
                      destructive: true,
                      onConfirm: () => {
                        void removeResolutionPhase(target.id);
                        setPhaseModal(null);
                      },
                    });
                  }}
                  style={[
                    styles.modalDeleteBtn,
                    { borderColor: colors.danger },
                  ]}
                >
                  <Trash2 size={15} color={colors.danger} />
                </ScalePressable>
              ) : null}
              <ScalePressable
                scaleTo={0.96}
                onPress={() => setPhaseModal(null)}
                style={[
                  styles.modalBtn,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textPrimary }]}>
                  Cancel
                </Text>
              </ScalePressable>
              <ScalePressable
                scaleTo={0.96}
                disabled={saving || !phaseTitle.trim()}
                onPress={() => void savePhaseModal()}
                style={[
                  styles.modalBtn,
                  { backgroundColor: colors.accent, opacity: saving ? 0.6 : 1 },
                ]}
              >
                <Text style={[typography.caption, { color: colors.accentText }]}>
                  Save
                </Text>
              </ScalePressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Step (Week) Editor Modal */}
      <Modal
        visible={stepModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setStepModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView
            contentContainerStyle={{ justifyContent: 'center', flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={[
                styles.modalSheet,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                {stepModal?.step ? 'Edit Week / Mini-Task' : 'Add Week / Mini-Task'}
              </Text>

              <TextInput
                value={stepTitle}
                onChangeText={setStepTitle}
                placeholder="Topic (e.g. Variables, Objects)"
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
              <TextInput
                value={stepLabel}
                onChangeText={setStepLabel}
                placeholder="Label (e.g. Week 1)"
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

              <View style={styles.chipRow}>
                {(['numeric', 'checkbox'] as const).map((m) => {
                  const active = stepMode === m;
                  return (
                    <ScalePressable
                      key={m}
                      scaleTo={0.95}
                      onPress={() => setStepMode(m)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? colors.accentSoft
                            : colors.surfaceSubtle,
                          borderColor: active
                            ? colors.accent
                            : colors.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.micro,
                          {
                            color: active
                              ? colors.accent
                              : colors.textSecondary,
                          },
                        ]}
                      >
                        {m === 'numeric' ? 'Numeric Target (hrs/units)' : 'Checkbox Only'}
                      </Text>
                    </ScalePressable>
                  );
                })}
              </View>

              {stepMode === 'numeric' ? (
                <View style={styles.twoCol}>
                  <TextInput
                    value={stepTarget}
                    onChangeText={setStepTarget}
                    keyboardType="decimal-pad"
                    placeholder="Target (5)"
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.input,
                      {
                        flex: 1,
                        color: colors.textPrimary,
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.borderSubtle,
                      },
                    ]}
                  />
                  <TextInput
                    value={stepUnit}
                    onChangeText={setStepUnit}
                    placeholder="Unit (hrs)"
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.input,
                      {
                        flex: 1,
                        color: colors.textPrimary,
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.borderSubtle,
                      },
                    ]}
                  />
                </View>
              ) : null}

              {stepModal && stepModal.phases.length > 0 ? (
                <View>
                  <Text
                    style={[
                      typography.micro,
                      { color: colors.textSecondary, marginTop: spacing.xs },
                    ]}
                  >
                    Assign to Month / Phase
                  </Text>
                  <View style={styles.chipRow}>
                    <ScalePressable
                      scaleTo={0.94}
                      onPress={() => setStepPhaseId(null)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor:
                            stepPhaseId === null
                              ? colors.accentSoft
                              : colors.surfaceSubtle,
                          borderColor:
                            stepPhaseId === null
                              ? colors.accent
                              : colors.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.micro,
                          {
                            color:
                              stepPhaseId === null
                                ? colors.accent
                                : colors.textSecondary,
                          },
                        ]}
                      >
                        Unphased
                      </Text>
                    </ScalePressable>
                    {stepModal.phases.map((p) => {
                      const active = stepPhaseId === p.id;
                      return (
                        <ScalePressable
                          key={p.id}
                          scaleTo={0.94}
                          onPress={() => setStepPhaseId(p.id)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active
                                ? colors.accentSoft
                                : colors.surfaceSubtle,
                              borderColor: active
                                ? colors.accent
                                : colors.borderSubtle,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              typography.micro,
                              {
                                color: active
                                  ? colors.accent
                                  : colors.textSecondary,
                              },
                            ]}
                          >
                            {p.title}
                          </Text>
                        </ScalePressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <View style={styles.twoCol}>
                <TextInput
                  value={stepStart}
                  onChangeText={setStepStart}
                  placeholder="Start YYYY-MM-DD"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.input,
                    {
                      flex: 1,
                      color: colors.textPrimary,
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.borderSubtle,
                    },
                  ]}
                />
                <TextInput
                  value={stepDue}
                  onChangeText={setStepDue}
                  placeholder="Due YYYY-MM-DD"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.input,
                    {
                      flex: 1,
                      color: colors.textPrimary,
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.borderSubtle,
                    },
                  ]}
                />
              </View>

              <TextInput
                value={stepNotes}
                onChangeText={setStepNotes}
                placeholder="Notes (optional)"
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
              <TextInput
                value={stepUrl}
                onChangeText={setStepUrl}
                placeholder="Resource URL (tutorial, docs, book)"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                style={[
                  styles.input,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              />

              {stepModal?.step &&
              stepModal.step.mode === 'numeric' &&
              !stepModal.step.isCompleted &&
              stepModal.loggedValue < stepModal.step.targetValue ? (
                <ScalePressable
                  scaleTo={0.96}
                  onPress={() => void handleCarryOver()}
                  style={[
                    styles.carryBtn,
                    {
                      backgroundColor: colors.accentSoft,
                      borderColor: colors.accent,
                    },
                  ]}
                >
                  <Text style={[typography.micro, { color: colors.accent }]}>
                    Finish early & carry leftover (
                    {Number(
                      (
                        stepModal.step.targetValue - stepModal.loggedValue
                      ).toFixed(2)
                    )}{' '}
                    {stepModal.step.targetUnit}) to next week
                  </Text>
                </ScalePressable>
              ) : null}

              <View style={styles.modalActions}>
                {stepModal?.step ? (
                  <ScalePressable
                    scaleTo={0.94}
                    onPress={() => {
                      const target = stepModal.step!;
                      confirmAction({
                        title: 'Delete Mini-Task?',
                        message:
                          'Any daily activity logs will remain completely safe and unlinked.',
                        confirmLabel: 'Delete',
                        destructive: true,
                        onConfirm: () => {
                          void removeResolutionStep(target.id);
                          setStepModal(null);
                        },
                      });
                    }}
                    style={[
                      styles.modalDeleteBtn,
                      { borderColor: colors.danger },
                    ]}
                  >
                    <Trash2 size={15} color={colors.danger} />
                  </ScalePressable>
                ) : null}
                <ScalePressable
                  scaleTo={0.96}
                  onPress={() => setStepModal(null)}
                  style={[
                    styles.modalBtn,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderWidth: 1,
                      borderColor: colors.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[typography.caption, { color: colors.textPrimary }]}
                  >
                    Cancel
                  </Text>
                </ScalePressable>
                <ScalePressable
                  scaleTo={0.96}
                  disabled={saving || !stepTitle.trim()}
                  onPress={() => void saveStepModal()}
                  style={[
                    styles.modalBtn,
                    { backgroundColor: colors.accent, opacity: saving ? 0.6 : 1 },
                  ]}
                >
                  <Text
                    style={[typography.caption, { color: colors.accentText }]}
                  >
                    Save
                  </Text>
                </ScalePressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Bulk Paste Modal */}
      <Modal
        visible={bulkModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setBulkModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              Bulk Paste Roadmap Steps
            </Text>
            <Text style={[typography.micro, { color: colors.textSecondary }]}>
              One step per line. Examples:{'\n'}
              Week 1: Variables - 5 hrs{'\n'}
              Objects (6 hrs){'\n'}
              Final Review
            </Text>
            <TextInput
              value={bulkText}
              onChangeText={setBulkText}
              multiline
              numberOfLines={6}
              placeholder={'Week 1: Variables - 5 hrs\nWeek 2: Loops - 5 hrs\nWeek 3: Classes - 6 hrs'}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  height: 130,
                  textAlignVertical: 'top',
                  color: colors.textPrimary,
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.borderSubtle,
                },
              ]}
            />
            <View style={styles.twoCol}>
              <TextInput
                value={bulkUnit}
                onChangeText={setBulkUnit}
                placeholder="Default unit (hrs)"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    flex: 1,
                    color: colors.textPrimary,
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              />
            </View>
            <View style={styles.modalActions}>
              <ScalePressable
                scaleTo={0.96}
                onPress={() => setBulkModal(null)}
                style={[
                  styles.modalBtn,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderWidth: 1,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textPrimary }]}>
                  Cancel
                </Text>
              </ScalePressable>
              <ScalePressable
                scaleTo={0.96}
                disabled={saving || !bulkText.trim()}
                onPress={() => void handleBulkImport()}
                style={[
                  styles.modalBtn,
                  { backgroundColor: colors.accent, opacity: saving ? 0.6 : 1 },
                ]}
              >
                <Text style={[typography.caption, { color: colors.accentText }]}>
                  Import Steps
                </Text>
              </ScalePressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Starter Templates Modal */}
      <Modal
        visible={templateResolutionId !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setTemplateResolutionId(null)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              Apply Roadmap Template
            </Text>
            <Text style={[typography.micro, { color: colors.textSecondary }]}>
              Adds ready-made months and weekly milestones you can freely edit.
            </Text>
            <View style={styles.templateList}>
              {ROADMAP_TEMPLATES.map((tpl) => (
                <ScalePressable
                  key={tpl.id}
                  scaleTo={0.97}
                  onPress={async () => {
                    if (!templateResolutionId) return;
                    setSaving(true);
                    try {
                      await applyRoadmapTemplate(templateResolutionId, tpl);
                      setTemplateResolutionId(null);
                    } finally {
                      setSaving(false);
                    }
                  }}
                  style={[
                    styles.templateCard,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[typography.titleSm, { color: colors.textPrimary }]}
                  >
                    {tpl.title}
                  </Text>
                  <Text
                    style={[typography.micro, { color: colors.textSecondary }]}
                  >
                    {tpl.description} · {tpl.phases.length} phases
                  </Text>
                </ScalePressable>
              ))}
            </View>
            <ScalePressable
              scaleTo={0.96}
              onPress={() => setTemplateResolutionId(null)}
              style={[
                styles.modalBtn,
                {
                  flex: undefined,
                  backgroundColor: colors.surfaceSubtle,
                  borderWidth: 1,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <Text style={[typography.caption, { color: colors.textPrimary }]}>
                Close
              </Text>
            </ScalePressable>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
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
    height: 38,
    borderRadius: radius.full,
  },
  emptyState: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  listGap: {
    gap: spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  cardTitleCol: {
    flex: 1,
    gap: 3,
  },
  editBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressWrap: {
    marginTop: spacing.md,
    gap: spacing.xs + 2,
  },
  progressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  milestoneActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  incBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  toolbarRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    borderTopWidth: 1,
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 3,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  phasesWrap: {
    marginTop: spacing.md,
    gap: spacing.md,
  },
  phaseCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  phaseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  phaseTitlePress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  stepsStack: {
    marginTop: spacing.xs,
    gap: spacing.xs,
  },
  timelineRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  timelineRail: {
    width: 14,
    alignItems: 'center',
    paddingTop: 12,
  },
  timelineNode: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
    borderWidth: 2,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    marginTop: 3,
    minHeight: 16,
  },
  stepCard: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.sm + 2,
  },
  stepTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  stepCheck: {
    width: 22,
    height: 22,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepBody: {
    flex: 1,
    gap: 3,
  },
  stepTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  stepMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  microBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.full,
  },
  stepBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 3,
  },
  urlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  stepActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalSheet: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.sm,
    maxWidth: 500,
    width: '100%',
    alignSelf: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 14,
  },
  twoCol: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    marginTop: 4,
  },
  chip: {
    paddingHorizontal: spacing.sm + 3,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  carryBtn: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.sm,
    alignItems: 'center',
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  modalBtn: {
    flex: 1,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDeleteBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  templateList: {
    gap: spacing.sm,
    marginVertical: spacing.xs,
  },
  templateCard: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: 3,
  },
});
