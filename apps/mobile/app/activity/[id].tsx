import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityForm } from '../../src/components';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { typography, useTheme } from '../../src/theme';

export default function EditActivityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { activities, categories, resolutions, editActivity, addCategory } =
    useActivities();

  const targetItem = useMemo(
    () => activities.find((item) => item.activity.id === id) ?? null,
    [activities, id]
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
        }}
        onCreateCategory={(name, color) =>
          addCategory({ name, color, icon: 'tag' })
        }
        onSubmit={async (payload) => {
          await editActivity(activity.id, payload);
          router.back();
        }}
        onCancel={() => router.back()}
      />
    </SafeAreaView>
  );
}
