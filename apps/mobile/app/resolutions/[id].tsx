import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Trash2 } from 'lucide-react-native';
import { ResolutionForm } from '../../src/components/ResolutionForm';
import { useActivities } from '../../src/hooks/ActivitiesContext';
import { radius, spacing, typography, useTheme } from '../../src/theme';
import { confirmAction } from '../../src/utils/alerts';
import { safeGoBack } from '../../src/utils/navigation';

export default function EditResolutionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { activities, resolutions, editResolution, removeResolution } =
    useActivities();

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

  const handleDelete = () => {
    confirmAction({
      title: 'Delete Resolution?',
      message: `Remove "${target.resolution.title}" and its roadmap phases/steps? Your daily habit logs will stay safe.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => {
        void (async () => {
          await removeResolution(target.resolution.id);
          safeGoBack('/resolutions');
        })();
      },
    });
  };

  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <View style={styles.formWrap}>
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
      </View>

      <View
        style={[
          styles.deleteBar,
          { borderTopColor: colors.borderSubtle, backgroundColor: colors.background },
        ]}
      >
        <Pressable
          onPress={handleDelete}
          accessibilityLabel={`Delete ${target.resolution.title}`}
          style={[
            styles.deleteBtn,
            {
              borderColor: colors.danger,
              backgroundColor: colors.surfaceSubtle,
            },
          ]}
        >
          <Trash2 size={16} color={colors.danger} />
          <Text style={[typography.bodyMedium, { color: colors.danger }]}>
            Delete Resolution
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  formWrap: {
    flex: 1,
  },
  deleteBar: {
    borderTopWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  deleteBtn: {
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
  },
});
