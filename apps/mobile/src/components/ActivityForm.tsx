import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Bell, Check, Plus, X } from 'lucide-react-native';
import {
  createActivityInputSchema,
  timeOfDaySchema,
  toLocalDateString,
  type ActivityFrequency,
  type Category,
  type CreateActivityInput,
  type Resolution,
  type TrackingType,
} from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import { Card } from './Card';

const FREQUENCIES: { value: ActivityFrequency; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

const TRACKING_TYPES: {
  value: TrackingType;
  label: string;
  defaultUnit: string;
}[] = [
  { value: 'checkbox', label: 'Checkbox', defaultUnit: 'done' },
  { value: 'quantity', label: 'Quantity', defaultUnit: 'litres' },
  { value: 'duration', label: 'Duration', defaultUnit: 'mins' },
  { value: 'numeric', label: 'Numeric', defaultUnit: 'pages' },
  { value: 'count', label: 'Count', defaultUnit: 'times' },
];

const WEEKDAYS = [
  { value: 1, label: 'M' },
  { value: 2, label: 'T' },
  { value: 3, label: 'W' },
  { value: 4, label: 'T' },
  { value: 5, label: 'F' },
  { value: 6, label: 'S' },
  { value: 7, label: 'S' },
];

const CATEGORY_COLORS = [
  '#2EA043',
  '#0969DA',
  '#8250DF',
  '#1B7C83',
  '#BF8700',
  '#CF222E',
];

export interface ActivityFormValues {
  title: string;
  description: string;
  categoryId: string | null;
  frequency: ActivityFrequency;
  trackingType: TrackingType;
  targetValue: string;
  targetUnit: string;
  startDate: string;
  endDate: string;
  weekdays: number[];
  dayOfMonth: string;
  resolutionIds: string[];
  reminderEnabled: boolean;
  reminderTime: string;
}

export interface ActivityFormReminderConfig {
  enabled: boolean;
  timeOfDay: string;
}

interface ActivityFormProps {
  categories: Category[];
  resolutions?: Resolution[];
  initialValues?: Partial<ActivityFormValues>;
  submitLabel: string;
  onSubmit: (
    payload: CreateActivityInput,
    reminder: ActivityFormReminderConfig
  ) => Promise<void>;
  onCreateCategory: (name: string, color: string) => Promise<Category>;
  onCancel: () => void;
}

export function ActivityForm({
  categories,
  resolutions = [],
  initialValues,
  submitLabel,
  onSubmit,
  onCreateCategory,
  onCancel,
}: ActivityFormProps) {
  const { colors } = useTheme();
  const today = toLocalDateString(new Date());

  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [description, setDescription] = useState(
    initialValues?.description ?? ''
  );
  const [categoryId, setCategoryId] = useState<string | null>(
    initialValues?.categoryId ?? categories[0]?.id ?? null
  );
  const [frequency, setFrequency] = useState<ActivityFrequency>(
    initialValues?.frequency ?? 'daily'
  );
  const [trackingType, setTrackingType] = useState<TrackingType>(
    initialValues?.trackingType ?? 'checkbox'
  );
  const [targetValue, setTargetValue] = useState(
    initialValues?.targetValue ?? '1'
  );
  const [targetUnit, setTargetUnit] = useState(
    initialValues?.targetUnit ?? 'times'
  );
  const [startDate, setStartDate] = useState(
    initialValues?.startDate ?? today
  );
  const [endDate, setEndDate] = useState(initialValues?.endDate ?? '');
  const [weekdays, setWeekdays] = useState<number[]>(
    initialValues?.weekdays ?? [1, 2, 3, 4, 5, 6, 7]
  );
  const [dayOfMonth, setDayOfMonth] = useState(
    initialValues?.dayOfMonth ?? ''
  );
  const [resolutionIds, setResolutionIds] = useState<string[]>(
    initialValues?.resolutionIds ?? []
  );
  const [reminderEnabled, setReminderEnabled] = useState(
    initialValues?.reminderEnabled ?? false
  );
  const [reminderTime, setReminderTime] = useState(
    initialValues?.reminderTime ?? '09:00'
  );

  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState(CATEGORY_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleTrackingTypeSelect = (nextType: TrackingType) => {
    setTrackingType(nextType);
    const meta = TRACKING_TYPES.find((item) => item.value === nextType);
    if (meta && nextType !== 'checkbox') {
      if (targetUnit === 'done' || !targetUnit.trim()) {
        setTargetUnit(meta.defaultUnit);
      }
      if (Number(targetValue) <= 1 && nextType !== 'count') {
        setTargetValue(nextType === 'duration' ? '30' : '1');
      }
    }
  };

  const toggleWeekday = (day: number) => {
    setWeekdays((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev;
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  };

  const handleAddCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    try {
      const created = await onCreateCategory(trimmed, newCategoryColor);
      setCategoryId(created.id);
      setNewCategoryName('');
      setShowNewCategory(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to create category'
      );
    }
  };

  const handleSubmit = async () => {
    setError(null);
    const parsedTarget =
      trackingType === 'checkbox' ? 1 : Number(targetValue.trim());
    const parsedDayOfMonth =
      frequency === 'monthly' && dayOfMonth.trim()
        ? Number(dayOfMonth.trim())
        : null;

    const candidate: CreateActivityInput = {
      title: title.trim(),
      description: description.trim() ? description.trim() : null,
      categoryId,
      frequency,
      trackingType,
      targetValue: Number.isFinite(parsedTarget) ? parsedTarget : 0,
      targetUnit:
        trackingType === 'checkbox'
          ? 'done'
          : targetUnit.trim() || 'times',
      startDate: startDate.trim(),
      endDate: endDate.trim() ? endDate.trim() : null,
      weekdays:
        frequency === 'daily' || frequency === 'weekly'
          ? weekdays
          : [1, 2, 3, 4, 5, 6, 7],
      dayOfMonth: parsedDayOfMonth,
      resolutionIds,
    };

    const parsed = createActivityInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check form fields');
      return;
    }

    const trimmedReminderTime = reminderTime.trim() || '09:00';
    if (reminderEnabled) {
      const timeCheck = timeOfDaySchema.safeParse(trimmedReminderTime);
      if (!timeCheck.success) {
        setError(
          timeCheck.error.issues[0]?.message ?? 'Reminder time must be HH:mm'
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      await onSubmit(parsed.data, {
        enabled: reminderEnabled,
        timeOfDay: trimmedReminderTime,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save activity');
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
        <View
          style={[
            styles.errorBanner,
            { backgroundColor: colors.surface, borderColor: colors.danger },
          ]}
        >
          <Text style={[typography.caption, { color: colors.danger }]}>
            {error}
          </Text>
        </View>
      ) : null}

      <Card>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          Activity Title *
        </Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="e.g., Drink 3 litres of water"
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
          placeholder="Optional details or motivation"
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
        <View style={styles.sectionHeader}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Category
          </Text>
          <Pressable
            onPress={() => setShowNewCategory((prev) => !prev)}
            style={styles.inlineLink}
          >
            {showNewCategory ? (
              <X size={14} color={colors.textSecondary} />
            ) : (
              <Plus size={14} color={colors.accent} />
            )}
            <Text
              style={[
                typography.caption,
                { color: showNewCategory ? colors.textSecondary : colors.accent },
              ]}
            >
              {showNewCategory ? 'Close' : 'New Category'}
            </Text>
          </Pressable>
        </View>

        {showNewCategory ? (
          <View
            style={[
              styles.newCategoryBox,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <TextInput
              value={newCategoryName}
              onChangeText={setNewCategoryName}
              placeholder="Category name"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.surface,
                  borderColor: colors.borderSubtle,
                },
              ]}
            />
            <View style={styles.colorRow}>
              {CATEGORY_COLORS.map((swatch) => (
                <Pressable
                  key={swatch}
                  onPress={() => setNewCategoryColor(swatch)}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: swatch,
                      borderColor:
                        newCategoryColor === swatch
                          ? colors.textPrimary
                          : 'transparent',
                      borderWidth: newCategoryColor === swatch ? 2 : 0,
                    },
                  ]}
                />
              ))}
              <Pressable
                onPress={() => void handleAddCategory()}
                style={[styles.miniButton, { backgroundColor: colors.accent }]}
              >
                <Text
                  style={[typography.caption, { color: colors.accentText }]}
                >
                  Add
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View style={styles.chipWrap}>
          {categories.map((cat) => {
            const selected = categoryId === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setCategoryId(cat.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected
                      ? colors.accentSoft
                      : colors.surfaceSubtle,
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
        </View>
      </Card>

      <Card>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          Frequency
        </Text>
        <View style={[styles.chipWrap, { marginTop: spacing.sm }]}>
          {FREQUENCIES.map((item) => {
            const selected = frequency === item.value;
            return (
              <Pressable
                key={item.value}
                onPress={() => setFrequency(item.value)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected
                      ? colors.accentSoft
                      : colors.surfaceSubtle,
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
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text
          style={[
            typography.caption,
            { color: colors.textSecondary, marginTop: spacing.lg },
          ]}
        >
          Tracking Method
        </Text>
        <View style={[styles.chipWrap, { marginTop: spacing.sm }]}>
          {TRACKING_TYPES.map((item) => {
            const selected = trackingType === item.value;
            return (
              <Pressable
                key={item.value}
                onPress={() => handleTrackingTypeSelect(item.value)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected
                      ? colors.accentSoft
                      : colors.surfaceSubtle,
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
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {trackingType !== 'checkbox' ? (
          <View style={styles.rowInputs}>
            <View style={styles.flexHalf}>
              <Text
                style={[
                  typography.caption,
                  { color: colors.textSecondary, marginTop: spacing.lg },
                ]}
              >
                Target Value *
              </Text>
              <TextInput
                value={targetValue}
                onChangeText={setTargetValue}
                keyboardType="decimal-pad"
                placeholder="3"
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
              <Text
                style={[
                  typography.caption,
                  { color: colors.textSecondary, marginTop: spacing.lg },
                ]}
              >
                Target Unit *
              </Text>
              <TextInput
                value={targetUnit}
                onChangeText={setTargetUnit}
                placeholder="litres, mins, pages"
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
        ) : null}
      </Card>

      <Card>
        {(frequency === 'daily' || frequency === 'weekly') && (
          <View style={{ marginBottom: spacing.md }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Scheduled Weekdays (Mon – Sun)
            </Text>
            <View style={styles.weekdayRow}>
              {WEEKDAYS.map((day) => {
                const active = weekdays.includes(day.value);
                return (
                  <Pressable
                    key={day.value}
                    onPress={() => toggleWeekday(day.value)}
                    style={[
                      styles.weekdayPill,
                      {
                        backgroundColor: active
                          ? colors.accent
                          : colors.surfaceSubtle,
                        borderColor: active
                          ? colors.accent
                          : colors.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.caption,
                        {
                          color: active
                            ? colors.accentText
                            : colors.textSecondary,
                        },
                      ]}
                    >
                      {day.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {frequency === 'monthly' && (
          <View style={{ marginBottom: spacing.md }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Optional Day of Month (1–31, blank = any day in month)
            </Text>
            <TextInput
              value={dayOfMonth}
              onChangeText={setDayOfMonth}
              keyboardType="number-pad"
              placeholder="Any day"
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
        )}

        <View style={styles.rowInputs}>
          <View style={styles.flexHalf}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Start Date (YYYY-MM-DD)
            </Text>
            <TextInput
              value={startDate}
              onChangeText={setStartDate}
              placeholder="2026-12-23"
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
              End Date (Optional)
            </Text>
            <TextInput
              value={endDate}
              onChangeText={setEndDate}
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

      {resolutions.length > 0 ? (
        <Card>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Optional Linked Resolutions
          </Text>
          <View style={[styles.chipWrap, { marginTop: spacing.sm }]}>
            {resolutions.map((res) => {
              const selected = resolutionIds.includes(res.id);
              return (
                <Pressable
                  key={res.id}
                  onPress={() =>
                    setResolutionIds((prev) =>
                      prev.includes(res.id)
                        ? prev.filter((r) => r !== res.id)
                        : [...prev, res.id]
                    )
                  }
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
                    {res.title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ) : null}

      <Card>
        <View style={styles.sectionHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Bell size={16} color={colors.accent} />
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Activity Reminder (Offline)
            </Text>
          </View>
          <Switch
            value={reminderEnabled}
            onValueChange={setReminderEnabled}
            trackColor={{
              false: colors.surfaceSubtle,
              true: colors.accentSoft,
            }}
            thumbColor={reminderEnabled ? colors.accent : colors.textMuted}
          />
        </View>
        {reminderEnabled ? (
          <View style={{ marginTop: spacing.xs }}>
            <Text style={[typography.micro, { color: colors.textMuted }]}>
              Reminder Time (24-hour HH:mm)
            </Text>
            <TextInput
              value={reminderTime}
              onChangeText={setReminderTime}
              placeholder="09:00"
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
        ) : null}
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
  errorBanner: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  inlineLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  newCategoryBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  swatch: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
  },
  miniButton: {
    marginLeft: 'auto',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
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
  rowInputs: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  flexHalf: {
    flex: 1,
  },
  weekdayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  weekdayPill: {
    flex: 1,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
