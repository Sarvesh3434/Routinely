import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Pause, Play, RotateCcw, Timer, X } from 'lucide-react-native';
import type { Activity } from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import { AnimatedProgressBar, ScalePressable } from './AnimatedPrimitives';

type TimerMode = 'pomodoro' | 'stopwatch';
const POMODORO_SECONDS = 25 * 60;

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface FocusTimerModalProps {
  visible: boolean;
  activity: Activity | null;
  onClose: () => void;
  onLogElapsed: (elapsedMinutes: number) => Promise<void>;
}

export function FocusTimerModal({
  visible,
  activity,
  onClose,
  onLogElapsed,
}: FocusTimerModalProps) {
  const { colors } = useTheme();
  const [mode, setMode] = useState<TimerMode>('pomodoro');
  const [running, setRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [saving, setSaving] = useState(false);

  const sheetScale = useSharedValue(0.94);
  const sheetOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setRunning(false);
      setElapsedSeconds(0);
      sheetOpacity.value = withTiming(1, { duration: 180 });
      sheetScale.value = withSpring(1, { damping: 18, stiffness: 250 });
    } else {
      setRunning(false);
      sheetOpacity.value = 0;
      sheetScale.value = 0.94;
    }
  }, [sheetOpacity, sheetScale, visible]);

  useEffect(() => {
    if (!visible || !running) return;
    const id = setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (mode === 'pomodoro' && next >= POMODORO_SECONDS) {
          setRunning(false);
          return POMODORO_SECONDS;
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [mode, running, visible]);

  const sheetStyle = useAnimatedStyle(() => ({
    opacity: sheetOpacity.value,
    transform: [{ scale: sheetScale.value }],
  }));

  if (!activity) return null;

  const displaySeconds =
    mode === 'pomodoro'
      ? Math.max(0, POMODORO_SECONDS - elapsedSeconds)
      : elapsedSeconds;
  const progressPct =
    mode === 'pomodoro'
      ? Math.round((elapsedSeconds / POMODORO_SECONDS) * 100)
      : Math.min(100, Math.round((elapsedSeconds / (30 * 60)) * 100));
  const elapsedMinutes = Math.max(
    elapsedSeconds > 0 ? 1 : 0,
    Math.round(elapsedSeconds / 60)
  );

  const handleSave = async () => {
    if (elapsedSeconds <= 0) {
      onClose();
      return;
    }
    setSaving(true);
    setRunning(false);
    try {
      await onLogElapsed(elapsedMinutes);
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
            sheetStyle,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={styles.titleRow}>
              <Timer size={18} color={colors.accent} />
              <Text
                numberOfLines={1}
                style={[typography.titleSm, { color: colors.textPrimary, flex: 1 }]}
              >
                Focus · {activity.title}
              </Text>
            </View>
            <ScalePressable onPress={onClose} scaleTo={0.9}>
              <X size={20} color={colors.textSecondary} />
            </ScalePressable>
          </View>

          <View
            style={[
              styles.modeRow,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            {(
              [
                { key: 'pomodoro', label: 'Pomodoro (25m)' },
                { key: 'stopwatch', label: 'Stopwatch' },
              ] as const
            ).map((opt) => {
              const selected = mode === opt.key;
              return (
                <ScalePressable
                  key={opt.key}
                  scaleTo={0.96}
                  onPress={() => {
                    setRunning(false);
                    setElapsedSeconds(0);
                    setMode(opt.key);
                  }}
                  style={[
                    styles.modeTab,
                    selected && {
                      backgroundColor: colors.surface,
                      borderColor: colors.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.micro,
                      {
                        color: selected
                          ? colors.textPrimary
                          : colors.textSecondary,
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </ScalePressable>
              );
            })}
          </View>

          <View style={styles.clockBox}>
            <Text style={[styles.clockText, { color: colors.textPrimary }]}>
              {formatClock(displaySeconds)}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {elapsedSeconds === 0
                ? 'Press start when ready'
                : `${elapsedMinutes} min recorded so far`}
            </Text>
            <AnimatedProgressBar
              percentage={progressPct}
              color={colors.accent}
              trackColor={colors.surfaceSubtle}
              height={8}
              style={{ marginTop: spacing.md }}
            />
          </View>

          <View style={styles.controlsRow}>
            <ScalePressable
              scaleTo={0.92}
              onPress={() => {
                setRunning(false);
                setElapsedSeconds(0);
              }}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <RotateCcw size={18} color={colors.textPrimary} />
            </ScalePressable>

            <ScalePressable
              scaleTo={0.94}
              onPress={() => setRunning((r) => !r)}
              style={[
                styles.playBtn,
                { backgroundColor: running ? colors.warning : colors.accent },
              ]}
            >
              {running ? (
                <Pause size={20} color="#FFFFFF" />
              ) : (
                <Play size={20} color={colors.accentText} />
              )}
              <Text
                style={[
                  typography.bodyMedium,
                  { color: running ? '#FFFFFF' : colors.accentText },
                ]}
              >
                {running ? 'Pause' : 'Start Focus'}
              </Text>
            </ScalePressable>
          </View>

          <ScalePressable
            disabled={saving}
            scaleTo={0.96}
            onPress={() => void handleSave()}
            style={[
              styles.saveBtn,
              {
                backgroundColor:
                  elapsedSeconds > 0 ? colors.success : colors.surfaceSubtle,
                borderColor:
                  elapsedSeconds > 0 ? colors.success : colors.borderSubtle,
                opacity: saving ? 0.6 : 1,
              },
            ]}
          >
            <Text
              style={[
                typography.bodyMedium,
                {
                  color: elapsedSeconds > 0 ? '#FFFFFF' : colors.textSecondary,
                },
              ]}
            >
              {saving
                ? 'Logging...'
                : elapsedSeconds > 0
                  ? `Finish & Log ${elapsedMinutes} min`
                  : 'Close Timer'}
            </Text>
          </ScalePressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  modeRow: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  clockBox: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  clockText: {
    fontSize: 52,
    fontWeight: '700',
    letterSpacing: 1,
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    flex: 1,
    height: 48,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  saveBtn: {
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
