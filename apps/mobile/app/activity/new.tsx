import React from 'react';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityForm } from '../../src/components';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { useTheme } from '../../src/theme';

export default function NewActivityScreen() {
  const { colors } = useTheme();
  const { categories, resolutions, addActivity, addCategory } = useActivities();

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
        onSubmit={async (payload) => {
          await addActivity(payload);
          router.back();
        }}
        onCancel={() => router.back()}
      />
    </SafeAreaView>
  );
}
