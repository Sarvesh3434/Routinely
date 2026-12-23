import React from 'react';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ResolutionForm } from '../../src/components/ResolutionForm';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { useTheme } from '../../src/theme';

export default function NewResolutionScreen() {
  const { colors } = useTheme();
  const { activities, addResolution } = useActivities();

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ResolutionForm
        activities={activities}
        submitLabel="Create Resolution"
        onSubmit={async (payload) => {
          await addResolution(payload);
          router.back();
        }}
        onCancel={() => router.back()}
      />
    </SafeAreaView>
  );
}
