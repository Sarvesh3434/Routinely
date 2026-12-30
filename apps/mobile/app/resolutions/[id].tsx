import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ResolutionForm } from '../../src/components/ResolutionForm';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { typography, useTheme } from '../../src/theme';
import { safeGoBack } from '../../src/utils/navigation';

export default function EditResolutionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { activities, resolutions, editResolution } = useActivities();

  const target = useMemo(
    () => resolutions.find((r) => r.resolution.id === id) ?? null,
    [id, resolutions]
  );

  if (!target) {
    return (
      <SafeAreaView
        edges={['bottom']}
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View>
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            Resolution not found
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ResolutionForm
        activities={activities}
        submitLabel="Save Resolution"
        initialValues={{
          title: target.resolution.title,
          description: target.resolution.description ?? '',
          targetDate: target.resolution.targetDate ?? '',
          targetValue: String(target.resolution.targetValue),
          targetUnit: target.resolution.targetUnit,
          currentValue: String(target.resolution.currentValue),
          linkedActivityIds: target.links.map((l) => l.activityId),
        }}
        onSubmit={async (payload) => {
          await editResolution(target.resolution.id, payload);
          safeGoBack('/resolutions');
        }}
        onCancel={() => safeGoBack('/resolutions')}
      />
    </SafeAreaView>
  );
}
