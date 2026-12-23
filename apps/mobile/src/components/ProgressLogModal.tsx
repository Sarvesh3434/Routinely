import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { Activity, PeriodProgress } from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';

interface ProgressLogModalProps {
  visible: boolean;
  activity: Activity | null;
  progress: PeriodProgress | null;
  logDate: string;
  onClose: () => void;
  onSave: (value: number, note: string | null) => Promise<void>;
}

export function ProgressLogModal({
  visible,
  activity,
  progress,
  logDate,
  onClose,
  onSave,
}: ProgressLogModalProps) {
  const { colors } = useTheme();
  const [valueStr, setValueStr] = useState('0');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible && progress) {
      setValueStr(String(progress.todayValue));
      setNote(progress.todayLog?.note ?? '');
    }
  }, [visible, progress]);

  if (!activity || !progress) return null;

  const currentNumeric = Number(valueStr);
  const safeCurrent = Number.isFinite(currentNumeric) ? currentNumeric : 0;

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
      await onSave(parsed, note.trim() ? note.trim() : null);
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
        <View
          style={[
            styles.sheet,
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
              <Pressable
                key={step}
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
              </Pressable>
            ))}
            <Pressable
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
            </Pressable>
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

          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              style={[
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
            </Pressable>
            <Pressable
              disabled={saving}
              onPress={() => void handleSave()}
              style={[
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
            </Pressable>
          </View>
        </View>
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
  btn: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
