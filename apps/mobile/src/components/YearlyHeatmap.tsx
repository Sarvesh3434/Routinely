import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import type { RestDayType, YearlyContributionGrid } from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import { FadeSlideIn, ScalePressable } from './AnimatedPrimitives';
import { Card } from './Card';
import { getHeatmapCellColor, getRestDayStyle } from './heatmapColors';

const CELL_SIZE = 13;
const CELL_GAP = 3;
const COL_WIDTH = CELL_SIZE + CELL_GAP;

interface YearlyHeatmapProps {
  grid: YearlyContributionGrid;
  todayStr: string;
  selectedDate: string;
  restDaysByDate?: Map<string, RestDayType>;
  onSelectDate: (dateStr: string) => void;
  onPreviousYear: () => void;
  onNextYear: () => void;
}

export function YearlyHeatmap({
  grid,
  todayStr,
  selectedDate,
  restDaysByDate,
  onSelectDate,
  onPreviousYear,
  onNextYear,
}: YearlyHeatmapProps) {
  const { colors, resolvedScheme } = useTheme();
  const restLegend = getRestDayStyle(resolvedScheme, 'rest');
  const cheatLegend = getRestDayStyle(resolvedScheme, 'cheat');
  const totalWidth = grid.weeks.length * COL_WIDTH;

  const legendLevels = [
    colors.heatmap.level0,
    colors.heatmap.level1,
    colors.heatmap.level2,
    colors.heatmap.level3,
    colors.heatmap.level4,
  ];

  return (
    <Card>
      <View style={styles.headerRow}>
        <View>
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            {grid.year} Contributions
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Tap any day square to inspect records
          </Text>
        </View>
        <View style={styles.navRow}>
          <ScalePressable
            onPress={onPreviousYear}
            scaleTo={0.9}
            accessibilityLabel="Previous year"
            style={[
              styles.navBtn,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <ChevronLeft size={18} color={colors.textPrimary} />
          </ScalePressable>
          <ScalePressable
            onPress={onNextYear}
            scaleTo={0.9}
            accessibilityLabel="Next year"
            style={[
              styles.navBtn,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <ChevronRight size={18} color={colors.textPrimary} />
          </ScalePressable>
        </View>
      </View>

      <FadeSlideIn key={grid.year} offsetY={6}>
        <View style={styles.graphContainer}>
        <View style={styles.weekdayAxis}>
          <View style={styles.monthSpacer} />
          <Text style={[styles.weekdayLabel, { color: colors.textMuted }]}>
            Mon
          </Text>
          <View style={styles.weekdaySpacer} />
          <Text style={[styles.weekdayLabel, { color: colors.textMuted }]}>
            Wed
          </Text>
          <View style={styles.weekdaySpacer} />
          <Text style={[styles.weekdayLabel, { color: colors.textMuted }]}>
            Fri
          </Text>
          <View style={styles.weekdaySpacer} />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ width: totalWidth }}>
            <View style={styles.monthLabelRow}>
              {grid.monthLabels.map((m) => (
                <Text
                  key={m.monthIndex}
                  style={[
                    styles.monthLabelText,
                    {
                      left: m.weekIndex * COL_WIDTH,
                      color: colors.textMuted,
                    },
                  ]}
                >
                  {m.label}
                </Text>
              ))}
            </View>

            <View style={styles.weeksRow}>
              {grid.weeks.map((week, wIdx) => (
                <View key={wIdx} style={styles.weekCol}>
                  {week.map((cell) => {
                    if (!cell.inYear || !cell.summary) {
                      return <View key={cell.key} style={styles.emptySquare} />;
                    }

                    const isSelected = cell.date === selectedDate;
                    const isToday = cell.date === todayStr;
                    const restType = restDaysByDate?.get(cell.date);
                    const restVisual = restType
                      ? getRestDayStyle(resolvedScheme, restType)
                      : null;
                    const bgColor = restVisual
                      ? restVisual.dot
                      : getHeatmapCellColor(colors, cell.summary.cellState);

                    return (
                      <Pressable
                        key={cell.key}
                        onPress={() => onSelectDate(cell.date)}
                        accessibilityLabel={
                          restVisual
                            ? `${cell.date}: ${restVisual.label}`
                            : `${cell.date}: ${cell.summary.completedCount}/${cell.summary.scheduledCount}`
                        }
                        style={[
                          styles.daySquare,
                          {
                            backgroundColor: bgColor,
                            borderColor: isSelected
                              ? colors.textPrimary
                              : isToday
                                ? colors.accent
                                : 'transparent',
                            borderWidth: isSelected || isToday ? 1.5 : 0,
                          },
                        ]}
                      />
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>
      </FadeSlideIn>

      <View style={styles.legendRow}>
        <View
          style={[
            styles.legendSquare,
            { backgroundColor: restLegend.dot, borderColor: restLegend.border },
          ]}
        />
        <Text
          style={[
            typography.micro,
            { color: restLegend.text, marginRight: 6 },
          ]}
        >
          Rest
        </Text>
        <View
          style={[
            styles.legendSquare,
            {
              backgroundColor: cheatLegend.dot,
              borderColor: cheatLegend.border,
            },
          ]}
        />
        <Text
          style={[
            typography.micro,
            { color: cheatLegend.text, marginRight: 10 },
          ]}
        >
          Cheat
        </Text>
        <Text style={[typography.micro, { color: colors.textMuted }]}>Less</Text>
        {legendLevels.map((bg, idx) => (
          <View
            key={idx}
            style={[
              styles.legendSquare,
              { backgroundColor: bg, borderColor: colors.borderSubtle },
            ]}
          />
        ))}
        <Text style={[typography.micro, { color: colors.textMuted }]}>More</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  navRow: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  graphContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs + 2,
  },
  weekdayAxis: {
    width: 28,
  },
  monthSpacer: {
    height: 18,
  },
  weekdayLabel: {
    fontSize: 10,
    lineHeight: CELL_SIZE,
    height: CELL_SIZE,
    marginBottom: CELL_GAP,
  },
  weekdaySpacer: {
    height: CELL_SIZE,
    marginBottom: CELL_GAP,
  },
  monthLabelRow: {
    height: 18,
    position: 'relative',
  },
  monthLabelText: {
    position: 'absolute',
    fontSize: 10,
    fontWeight: '600',
  },
  weeksRow: {
    flexDirection: 'row',
    gap: CELL_GAP,
  },
  weekCol: {
    gap: CELL_GAP,
  },
  emptySquare: {
    width: CELL_SIZE,
    height: CELL_SIZE,
  },
  daySquare: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    borderRadius: 3,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
    marginTop: spacing.md,
  },
  legendSquare: {
    width: 12,
    height: 12,
    borderRadius: 3,
    borderWidth: 0.5,
  },
});
