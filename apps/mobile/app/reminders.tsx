import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Bell, Plus, Trash2 } from 'lucide-react-native';
import { createNotificationRuleInputSchema } from '@routinely/shared';
import { Card, ScreenContainer } from '../src/components';
import { useActivities } from '../src/hooks/ActivitiesContext';
import { radius, spacing, typography, useTheme } from '../src/theme';
import { confirmAction } from '../src/utils/alerts';

const WEEKDAYS = [
  { value: 1, label: 'M' },
  { value: 2, label: 'T' },
  { value: 3, label: 'W' },
  { value: 4, label: 'T' },
  { value: 5, label: 'F' },
  { value: 6, label: 'S' },
  { value: 7, label: 'S' },
];

export default function RemindersScreen() {
  const { colors } = useTheme();
  const { activities, reminders, addReminder, editReminder, removeReminder } =
    useActivities();

  const [activityId, setActivityId] = useState<string | null>(null);
  const [title, setTitle] = useState('Daily Routinely Check-in');
  const [timeOfDay, setTimeOfDay] = useState('20:00');
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activityTitleById = useMemo(
    () => new Map(activities.map((a) => [a.activity.id, a.activity.title])),
    [activities]
  );

  const toggleWeekday = (day: number) => {
    setWeekdays((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev;
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  };

  const handleSelectActivity = (nextActivityId: string | null) => {
    setActivityId(nextActivityId);
    if (nextActivityId) {
      const actTitle = activityTitleById.get(nextActivityId);
      if (actTitle) {
        setTitle(`Reminder: ${actTitle}`);
      }
    } else {
      setTitle('Daily Routinely Check-in');
    }
  };

  const handleCreate = async () => {
    setError(null);
    const candidate = {
      activityId,
      title: title.trim(),
      body: activityId
        ? `Stay consistent with ${activityTitleById.get(activityId) ?? 'your habit'}`
        : 'Log your completed habits for today!',
      timeOfDay: timeOfDay.trim(),
      weekdays,
      enabled: true,
    };

    const parsed = createNotificationRuleInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid reminder settings');
      return;
    }

    setSaving(true);
    try {
      await addReminder(parsed.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to schedule reminder'
      );
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (id: string, ruleTitle: string) => {
    confirmAction({
      title: 'Delete Reminder',
      message: `Remove "${ruleTitle}"?`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => void removeReminder(id),
    });
  };

  const formatWeekdays = (days: number[]): string => {
    if (days.length === 7) return 'Every day';
    const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return days.map((d) => names[d - 1]).join(', ');
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
          Offline Reminders
        </Text>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          Scheduled locally on your device — triggers even without internet.
        </Text>
      </View>

      {error ? (
        <Card style={{ borderColor: colors.danger }}>
          <Text style={[typography.caption, { color: colors.danger }]}>
            {error}
          </Text>
        </Card>
      ) : null}

      <Card>
        <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
          Add Reminder
        </Text>

        <Text
          style={[
            typography.caption,
            { color: colors.textSecondary, marginTop: spacing.md },
          ]}
        >
          Scope (General Daily/Weekly or Specific Activity)
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipScroll}
        >
          <Pressable
            onPress={() => handleSelectActivity(null)}
            style={[
              styles.chip,
              {
                backgroundColor:
                  activityId === null ? colors.accentSoft : colors.surfaceSubtle,
                borderColor:
                  activityId === null ? colors.accent : colors.borderSubtle,
              },
            ]}
          >
            <Text
              style={[
                typography.caption,
                {
                  color:
                    activityId === null ? colors.accent : colors.textPrimary,
                },
              ]}
            >
              General Check-in
            </Text>
          </Pressable>
          {activities
            .filter((a) => a.activity.status === 'active')
            .map((item) => {
              const selected = activityId === item.activity.id;
              return (
                <Pressable
                  key={item.activity.id}
                  onPress={() => handleSelectActivity(item.activity.id)}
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
        </ScrollView>

        <Text
          style={[
            typography.caption,
            { color: colors.textSecondary, marginTop: spacing.md },
          ]}
        >
          Title
        </Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Reminder title"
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
          Time (24-hour HH:mm)
        </Text>
        <TextInput
          value={timeOfDay}
          onChangeText={setTimeOfDay}
          placeholder="20:00"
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
          Repeat Days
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
                    borderColor: active ? colors.accent : colors.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.caption,
                    {
                      color: active ? colors.accentText : colors.textSecondary,
                    },
                  ]}
                >
                  {day.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          disabled={saving}
          onPress={() => void handleCreate()}
          style={[
            styles.addBtn,
            { backgroundColor: colors.accent, opacity: saving ? 0.6 : 1 },
          ]}
        >
          <Plus size={16} color={colors.accentText} />
          <Text style={[typography.bodyMedium, { color: colors.accentText }]}>
            {saving ? 'Scheduling...' : 'Schedule Local Reminder'}
          </Text>
        </Pressable>
      </Card>

      <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
        Configured Reminders ({reminders.length})
      </Text>

      {reminders.length === 0 ? (
        <Card>
          <View style={styles.empty}>
            <Bell size={24} color={colors.accent} />
            <Text style={[typography.body, { color: colors.textSecondary }]}>
              No reminders configured yet.
            </Text>
          </View>
        </Card>
      ) : (
        <View style={styles.listGap}>
          {reminders.map((rule) => (
            <Card key={rule.id}>
              <View style={styles.ruleRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={[typography.titleSm, { color: colors.textPrimary }]}
                  >
                    {rule.timeOfDay} · {rule.title}
                  </Text>
                  <Text
                    style={[typography.caption, { color: colors.textSecondary }]}
                  >
                    {formatWeekdays(rule.weekdays)}
                    {rule.activityId
                      ? ` · ${activityTitleById.get(rule.activityId) ?? 'Activity'}`
                      : ''}
                  </Text>
                </View>
                <Switch
                  value={rule.enabled}
                  onValueChange={(next) =>
                    void editReminder(rule.id, { enabled: next })
                  }
                  trackColor={{
                    false: colors.surfaceSubtle,
                    true: colors.accentSoft,
                  }}
                  thumbColor={rule.enabled ? colors.accent : colors.textMuted}
                />
                <Pressable
                  onPress={() => confirmDelete(rule.id, rule.title)}
                  style={styles.deleteBtn}
                >
                  <Trash2 size={17} color={colors.danger} />
                </Pressable>
              </View>
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 4,
  },
  chipScroll: {
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  input: {
    marginTop: spacing.xs + 2,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 15,
  },
  weekdayRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  weekdayPill: {
    flex: 1,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    marginTop: spacing.lg,
    height: 46,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  listGap: {
    gap: spacing.md,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  deleteBtn: {
    padding: spacing.xs,
  },
});
