import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CalendarDays } from 'lucide-react-native';
import { Card, ScreenContainer } from '../../src/components';
import { spacing, typography, useTheme } from '../../src/theme';

export default function CalendarScreen() {
  const { colors } = useTheme();

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
          Calendar
        </Text>
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          Inspect past schedules, completed habits, and edit history.
        </Text>
      </View>

      <Card>
        <View style={styles.placeholder}>
          <CalendarDays size={28} color={colors.accent} />
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            Daily, Weekly & Monthly Views
          </Text>
          <Text
            style={[
              typography.body,
              styles.centeredText,
              { color: colors.textSecondary },
            ]}
          >
            Select any historical date to review or adjust activity records
            with an automatic audit trail in `activity_log_revisions`.
          </Text>
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  placeholder: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  centeredText: {
    textAlign: 'center',
  },
});
