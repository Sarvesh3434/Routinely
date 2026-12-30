import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityForm } from '../../src/components';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { useTheme } from '../../src/theme';
import { safeGoBack } from '../../src/utils/navigation';

export default function NewActivityScreen() {
  const { colors } = useTheme();
  const { categories, resolutions, addActivity, addCategory, addReminder } =
    useActivities();

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ActivityForm
        categories={categories}
        resolutions={resolutions.map((r) => r.resolution)}
        submitLabel="Create Activity"
        onCreateCategory={(name, color) =>
          addCategory({ name, color, icon: 'tag' })
        }
        onSubmit={async (payload, reminder) => {
          const created = await addActivity(payload);
          if (reminder.enabled) {
            await addReminder({
              activityId: created.activity.id,
              title: `Reminder: ${created.activity.title}`,
              body: `Time for ${created.activity.title}`,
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
