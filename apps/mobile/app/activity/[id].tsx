import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityForm } from '../../src/components';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { typography, useTheme } from '../../src/theme';
import { safeGoBack } from '../../src/utils/navigation';

export default function EditActivityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const {
    activities,
    categories,
    resolutions,
    reminders,
    editActivity,
    addCategory,
    addReminder,
    editReminder,
  } = useActivities();

  const targetItem = useMemo(
    () => activities.find((item) => item.activity.id === id) ?? null,
    [activities, id]
  );

  const existingReminder = useMemo(
    () => reminders.find((r) => r.activityId === id) ?? null,
    [id, reminders]
  );

  const linkedResolutionIds = useMemo(
    () =>
      resolutions
        .filter((r) => r.links.some((l) => l.activityId === id))
        .map((r) => r.resolution.id),
    [id, resolutions]
  );

  if (!targetItem) {
    return (
      <SafeAreaView
        edges={['bottom']}
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <View>
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            Activity not found
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const { activity, schedule } = targetItem;

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ActivityForm
        categories={categories}
        resolutions={resolutions.map((r) => r.resolution)}
        submitLabel="Save Changes"
        initialValues={{
          title: activity.title,
          description: activity.description ?? '',
          categoryId: activity.categoryId,
          frequency: activity.frequency,
          trackingType: activity.trackingType,
          targetValue: String(activity.targetValue),
          targetUnit: activity.targetUnit,
          startDate: activity.startDate,
          endDate: activity.endDate ?? '',
          weekdays: schedule?.weekdays ?? [1, 2, 3, 4, 5, 6, 7],
          dayOfMonth: schedule?.dayOfMonth ? String(schedule.dayOfMonth) : '',
          resolutionIds: linkedResolutionIds,
          reminderEnabled: existingReminder?.enabled ?? false,
          reminderTime: existingReminder?.timeOfDay ?? '09:00',
        }}
        onCreateCategory={(name, color) =>
          addCategory({ name, color, icon: 'tag' })
        }
        onSubmit={async (payload, reminder) => {
          await editActivity(activity.id, payload);
          if (existingReminder) {
            await editReminder(existingReminder.id, {
              title: `Reminder: ${payload.title}`,
              timeOfDay: reminder.timeOfDay,
              weekdays: payload.weekdays ?? existingReminder.weekdays,
              enabled: reminder.enabled,
            });
          } else if (reminder.enabled) {
            await addReminder({
              activityId: activity.id,
              title: `Reminder: ${payload.title}`,
              body: `Time for ${payload.title}`,
              timeOfDay: reminder.timeOfDay,
              weekdays: payload.weekdays ?? [1, 2, 3, 4, 5, 6, 7],
              enabled: true,
            });
          }
          safeGoBack('/(tabs)/activities');
        }}
        onCancel={() => safeGoBack('/(tabs)/activities')}
      />
    </SafeAreaView>
  );
}
