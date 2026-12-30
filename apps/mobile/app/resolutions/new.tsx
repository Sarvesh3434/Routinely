import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ResolutionForm } from '../../src/components/ResolutionForm';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { useTheme } from '../../src/theme';
import { safeGoBack } from '../../src/utils/navigation';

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
          safeGoBack('/resolutions');
        }}
        onCancel={() => safeGoBack('/resolutions')}
      />
    </SafeAreaView>
  );
}
