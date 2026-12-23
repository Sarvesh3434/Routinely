import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart3 } from 'lucide-react-native';
import { Card, ScreenContainer } from '../../src/components';
import { radius, spacing, typography, useTheme } from '../../src/theme';

export default function AnalyticsScreen() {
  const { colors } = useTheme();
  const levels = [
    colors.heatmap.level0,
    colors.heatmap.level1,
    colors.heatmap.level2,
    colors.heatmap.level3,
    colors.heatmap.level4,
  ];

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
          Analytics
        </Text>
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          Monthly and yearly GitHub-style contribution heatmaps & trends.
        </Text>
      </View>

      <Card>
        <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
          Contribution Intensity Scale
        </Text>
        <Text
          style={[
            typography.caption,
            { color: colors.textSecondary, marginTop: spacing.xs },
          ]}
        >
          Calculated from scheduled activity completion ratios.
        </Text>
        <View style={styles.legendRow}>
          <Text style={[typography.micro, { color: colors.textMuted }]}>
            Less
          </Text>
          {levels.map((bg, idx) => (
            <View
              key={idx}
              style={[
                styles.legendCell,
                { backgroundColor: bg, borderColor: colors.borderSubtle },
              ]}
            />
          ))}
          <Text style={[typography.micro, { color: colors.textMuted }]}>
            More
          </Text>
        </View>
      </Card>

      <Card>
        <View style={styles.placeholder}>
          <BarChart3 size={28} color={colors.accent} />
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            Monthly & Yearly Heatmaps in Phase 4
          </Text>
          <Text
            style={[
              typography.body,
              styles.centeredText,
              { color: colors.textSecondary },
            ]}
          >
            Includes 12-month contribution calendar, longest/current streaks,
            category breakdowns, and progress charts.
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
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  legendCell: {
    width: 18,
    height: 18,
    borderRadius: radius.sm - 2,
    borderWidth: 1,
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
