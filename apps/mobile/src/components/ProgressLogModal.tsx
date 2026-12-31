import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { Activity, PeriodProgress } from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import { AnimatedProgressBar, ScalePressable } from './AnimatedPrimitives';

export interface RoadmapStepOption {
  id: string;
  label: string;
}

interface ProgressLogModalProps {
  visible: boolean;
  activity: Activity | null;
  progress: PeriodProgress | null;
  logDate: string;
  roadmapStepOptions?: RoadmapStepOption[];
  onClose: () => void;
  onSave: (
    value: number,
    note: string | null,
    roadmapStepId?: string | null
  ) => Promise<void>;
}

export function ProgressLogModal({
  visible,
  activity,
  progress,
  logDate,
  roadmapStepOptions = [],
  onClose,
  onSave,
}: ProgressLogModalProps) {
  const { colors } = useTheme();
  const [valueStr, setValueStr] = useState('0');
  const [note, setNote] = useState('');
  const [roadmapStepId, setRoadmapStepId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const sheetScale = useSharedValue(0.94);
  const sheetTranslateY = useSharedValue(18);
  const sheetOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible && progress) {
      setValueStr(String(progress.todayValue));
      setNote(progress.todayLog?.note ?? '');
      setRoadmapStepId(progress.todayLog?.roadmapStepId ?? null);
      sheetOpacity.value = withTiming(1, { duration: 180 });
      sheetScale.value = withSpring(1, { damping: 18, stiffness: 260 });
      sheetTranslateY.value = withSpring(0, { damping: 20, stiffness: 240 });
    } else {
      sheetOpacity.value = 0;
      sheetScale.value = 0.94;
      sheetTranslateY.value = 18;
    }
  }, [visible, progress, sheetOpacity, sheetScale, sheetTranslateY]);

  const sheetAnimStyle = useAnimatedStyle(() => ({
    opacity: sheetOpacity.value,
    transform: [
      { translateY: sheetTranslateY.value },
      { scale: sheetScale.value },
    ],
  }));

  if (!activity || !progress) return null;

  const currentNumeric = Number(valueStr);
  const safeCurrent = Number.isFinite(currentNumeric) ? currentNumeric : 0;
  const previewPct =
    activity.targetValue > 0
      ? Math.min(100, Math.round((safeCurrent / activity.targetValue) * 100))
      : 0;

  const applyDelta = (delta: number) => {
    const next = Math.max(0, Number((safeCurrent + delta).toFixed(2)));
    setValueStr(String(next));
  };

  const quickIncrements =
    activity.targetValue <= 5 ? [0.5, 1] : [1, 5, 10];

  const handleSave = async () => {
    const parsed = Number(valueStr.trim());
    if (!Number.isFinite(parsed) || parsed < 0) return;
    setSaving(true);
    try {
      await onSave(
        parsed,
        note.trim() ? note.trim() : null,
        roadmapStepOptions.length > 0 ? roadmapStepId : undefined
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Animated.View
          style={[
            styles.sheet,
            sheetAnimStyle,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            {activity.title}
          </Text>
          <Text
            style={[
              typography.caption,
              { color: colors.textSecondary, marginTop: 2 },
            ]}
          >
            {logDate} · Target: {activity.targetValue} {activity.targetUnit} (
            {activity.frequency})
          </Text>

          <View style={styles.previewWrap}>
            <AnimatedProgressBar
              percentage={previewPct}
              color={previewPct >= 100 ? colors.success : colors.accent}
              trackColor={colors.surfaceSubtle}
              height={7}
            />
            <Text
              style={[
                typography.micro,
                {
                  color: previewPct >= 100 ? colors.success : colors.accent,
                  minWidth: 36,
                  textAlign: 'right',
                },
              ]}
            >
              {previewPct}%
            </Text>
          </View>

          <Text
            style={[
              typography.caption,
              { color: colors.textSecondary, marginTop: spacing.lg },
            ]}
          >
            Recorded for this day ({activity.targetUnit})
          </Text>
          <TextInput
            value={valueStr}
            onChangeText={setValueStr}
            keyboardType="decimal-pad"
            style={[
              styles.input,
              {
                color: colors.textPrimary,
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          />

          <View style={styles.quickRow}>
            {quickIncrements.map((step) => (
              <ScalePressable
                key={step}
                scaleTo={0.93}
                onPress={() => applyDelta(step)}
                style={[
                  styles.quickChip,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[typography.caption, { color: colors.textPrimary }]}
                >
                  +{step}
                </Text>
              </ScalePressable>
            ))}
            <ScalePressable
              scaleTo={0.93}
              onPress={() => setValueStr(String(activity.targetValue))}
              style={[
                styles.quickChip,
                {
                  backgroundColor: colors.accentSoft,
                  borderColor: colors.accent,
                },
              ]}
            >
              <Text style={[typography.caption, { color: colors.accent }]}>
                Full ({activity.targetValue})
              </Text>
            </ScalePressable>
          </View>

          <Text
            style={[
              typography.caption,
              { color: colors.textSecondary, marginTop: spacing.md },
            ]}
          >
            Note (Optional)
          </Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Add context for this session"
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

          {roadmapStepOptions.length > 0 ? (
            <View style={{ marginTop: spacing.md }}>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                Roadmap Week Assignment
              </Text>
              <View style={styles.quickRow}>
                <ScalePressable
                  scaleTo={0.94}
                  onPress={() => setRoadmapStepId(null)}
                  style={[
                    styles.quickChip,
                    {
                      backgroundColor:
                        roadmapStepId === null
                          ? colors.accentSoft
                          : colors.surfaceSubtle,
                      borderColor:
                        roadmapStepId === null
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
                          roadmapStepId === null
                            ? colors.accent
                            : colors.textSecondary,
                      },
                    ]}
                  >
                    Auto (active week)
                  </Text>
                </ScalePressable>
                {roadmapStepOptions.slice(0, 6).map((opt) => {
                  const active = roadmapStepId === opt.id;
                  return (
                    <ScalePressable
                      key={opt.id}
                      scaleTo={0.94}
                      onPress={() => setRoadmapStepId(opt.id)}
                      style={[
                        styles.quickChip,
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
                        numberOfLines={1}
                        style={[
                          typography.micro,
                          {
                            color: active
                              ? colors.accent
                              : colors.textSecondary,
                            maxWidth: 160,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </ScalePressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.actions}>
            <ScalePressable
              scaleTo={0.96}
              onPress={onClose}
              style={[
                styles.btnWrap,
                styles.btn,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.borderSubtle,
                  borderWidth: 1,
                },
              ]}
            >
              <Text
                style={[typography.bodyMedium, { color: colors.textPrimary }]}
              >
                Cancel
              </Text>
            </ScalePressable>
            <ScalePressable
              scaleTo={0.96}
              disabled={saving}
              onPress={() => void handleSave()}
              style={[
                styles.btnWrap,
                styles.btn,
                {
                  backgroundColor: colors.accent,
                  opacity: saving ? 0.6 : 1,
                },
              ]}
            >
              <Text
                style={[typography.bodyMedium, { color: colors.accentText }]}
              >
                {saving ? 'Saving...' : 'Save Progress'}
              </Text>
            </ScalePressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  previewWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  input: {
    marginTop: spacing.xs + 2,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 16,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  quickChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  btnWrap: {
    flex: 1,
  },
  btn: {
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
