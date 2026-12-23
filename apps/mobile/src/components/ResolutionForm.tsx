import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check } from 'lucide-react-native';
import {
  createResolutionInputSchema,
  type CreateResolutionInput,
} from '@routinely/shared';
import type { ActivityWithSchedule } from '../database';
import { radius, spacing, typography, useTheme } from '../theme';
import { Card } from './Card';

export interface ResolutionFormValues {
  title: string;
  description: string;
  targetDate: string;
  targetValue: string;
  targetUnit: string;
  currentValue: string;
  linkedActivityIds: string[];
}

interface ResolutionFormProps {
  activities: ActivityWithSchedule[];
  initialValues?: Partial<ResolutionFormValues>;
  submitLabel: string;
  onSubmit: (payload: CreateResolutionInput) => Promise<void>;
  onCancel: () => void;
}

export function ResolutionForm({
  activities,
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
}: ResolutionFormProps) {
  const { colors } = useTheme();
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [description, setDescription] = useState(
    initialValues?.description ?? ''
  );
  const [targetDate, setTargetDate] = useState(
    initialValues?.targetDate ?? ''
  );
  const [targetValue, setTargetValue] = useState(
    initialValues?.targetValue ?? '100'
  );
  const [targetUnit, setTargetUnit] = useState(
    initialValues?.targetUnit ?? '%'
  );
  const [currentValue, setCurrentValue] = useState(
    initialValues?.currentValue ?? '0'
  );
  const [linkedActivityIds, setLinkedActivityIds] = useState<string[]>(
    initialValues?.linkedActivityIds ?? []
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const toggleActivity = (activityId: string) => {
    setLinkedActivityIds((prev) =>
      prev.includes(activityId)
        ? prev.filter((id) => id !== activityId)
        : [...prev, activityId]
    );
  };

  const handleSubmit = async () => {
    setError(null);
    const parsedTarget = Number(targetValue.trim());
    const parsedCurrent = Number(currentValue.trim() || '0');

    const candidate: CreateResolutionInput = {
      title: title.trim(),
      description: description.trim() ? description.trim() : null,
      targetDate: targetDate.trim() ? targetDate.trim() : null,
      targetValue: Number.isFinite(parsedTarget) ? parsedTarget : 0,
      targetUnit: targetUnit.trim() || '%',
      currentValue: Number.isFinite(parsedCurrent) ? parsedCurrent : 0,
      linkedActivityIds,
    };

    const parsed = createResolutionInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid resolution fields');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(parsed.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save resolution'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {error ? (
        <Card style={{ borderColor: colors.danger }}>
          <Text style={[typography.caption, { color: colors.danger }]}>
            {error}
          </Text>
        </Card>
      ) : null}

      <Card>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          Resolution / Goal Title *
        </Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="e.g., Read 12 books, Learn Java"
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

        <Text
          style={[
            typography.caption,
            { color: colors.textSecondary, marginTop: spacing.md },
          ]}
        >
          Description
        </Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Why this resolution matters and milestones"
          placeholderTextColor={colors.textMuted}
          multiline
          style={[
            styles.input,
            styles.textArea,
            {
              color: colors.textPrimary,
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderSubtle,
            },
          ]}
        />
      </Card>

      <Card>
        <View style={styles.rowInputs}>
          <View style={styles.flexHalf}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Target Value *
            </Text>
            <TextInput
              value={targetValue}
              onChangeText={setTargetValue}
              keyboardType="decimal-pad"
              placeholder="12"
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
          </View>
          <View style={styles.flexHalf}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Unit *
            </Text>
            <TextInput
              value={targetUnit}
              onChangeText={setTargetUnit}
              placeholder="books, projects, %"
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
          </View>
        </View>

        <View style={[styles.rowInputs, { marginTop: spacing.md }]}>
          <View style={styles.flexHalf}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Current Progress
            </Text>
            <TextInput
              value={currentValue}
              onChangeText={setCurrentValue}
              keyboardType="decimal-pad"
              placeholder="0"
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
          </View>
          <View style={styles.flexHalf}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Target Date (Optional)
            </Text>
            <TextInput
              value={targetDate}
              onChangeText={setTargetDate}
              placeholder="YYYY-MM-DD"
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
          </View>
        </View>
      </Card>

      <Card>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          Link Activities ({linkedActivityIds.length} selected)
        </Text>
        {activities.length === 0 ? (
          <Text
            style={[
              typography.caption,
              { color: colors.textMuted, marginTop: spacing.sm },
            ]}
          >
            Create activities first to link them to this resolution.
          </Text>
        ) : (
          <View style={[styles.chipWrap, { marginTop: spacing.sm }]}>
            {activities.map((item) => {
              const selected = linkedActivityIds.includes(item.activity.id);
              return (
                <Pressable
                  key={item.activity.id}
                  onPress={() => toggleActivity(item.activity.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected
                        ? colors.accentSoft
                        : colors.surfaceSubtle,
                      borderColor: selected
                        ? colors.accent
                        : colors.borderSubtle,
                    },
                  ]}
                >
                  {selected ? <Check size={13} color={colors.accent} /> : null}
                  <Text
                    style={[
                      typography.caption,
                      { color: selected ? colors.accent : colors.textPrimary },
                    ]}
                  >
                    {item.activity.title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </Card>

      <View style={styles.footerActions}>
        <Pressable
          onPress={onCancel}
          style={[
            styles.actionBtn,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
            },
          ]}
        >
          <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
            Cancel
          </Text>
        </Pressable>
        <Pressable
          disabled={submitting}
          onPress={() => void handleSubmit()}
          style={[
            styles.actionBtn,
            {
              backgroundColor: colors.accent,
              opacity: submitting ? 0.6 : 1,
            },
          ]}
        >
          <Text style={[typography.bodyMedium, { color: colors.accentText }]}>
            {submitting ? 'Saving...' : submitLabel}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  input: {
    marginTop: spacing.xs + 2,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 15,
  },
  textArea: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  rowInputs: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  flexHalf: {
    flex: 1,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  footerActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
