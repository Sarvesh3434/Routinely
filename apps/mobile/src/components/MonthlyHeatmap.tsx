import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import type { MonthCalendarCell } from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import { FadeSlideIn, ScalePressable } from './AnimatedPrimitives';
import { Card } from './Card';
import { getHeatmapCellColor } from './heatmapColors';

const WEEKDAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function MonthlyDayCell({
  cell,
  isToday,
  isSelected,
  compact,
  onSelectDate,
}: {
  cell: MonthCalendarCell;
  isToday: boolean;
  isSelected: boolean;
  compact?: boolean;
  onSelectDate: (dateStr: string) => void;
}) {
  const { colors } = useTheme();
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(isSelected ? 1.07 : 1, { damping: 16 }) }],
  }));

  if (!cell.date || !cell.summary || cell.dayNumber === null) {
    return (
      <View
        style={[styles.cellWrapper, compact && styles.compactCellWrapper]}
      />
    );
  }

  const bgColor = getHeatmapCellColor(colors, cell.summary.cellState);
  const highIntensity =
    cell.summary.cellState === 'level_3' ||
    cell.summary.cellState === 'level_4';

  return (
    <Pressable
      onPress={() => onSelectDate(cell.date!)}
      style={[styles.cellWrapper, compact && styles.compactCellWrapper]}
    >
      <Animated.View
        style={[
          styles.dayCellFill,
          animStyle,
          {
            backgroundColor: bgColor,
            borderColor: isSelected
              ? colors.textPrimary
              : isToday
                ? colors.accent
                : colors.borderSubtle,
            borderWidth: isSelected ? 2 : isToday ? 1.5 : 1,
            opacity: cell.summary.cellState === 'future' ? 0.55 : 1,
          },
        ]}
      >
        <Text
          style={[
            typography.caption,
            {
              color: highIntensity
                ? '#FFFFFF'
                : isToday
                  ? colors.accent
                  : colors.textPrimary,
              fontWeight: isToday || isSelected ? '700' : '500',
            },
          ]}
        >
          {cell.dayNumber}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

interface MonthlyHeatmapProps {
  year: number;
  monthIndex: number;
  cells: MonthCalendarCell[];
  todayStr: string;
  selectedDate: string;
  compact?: boolean;
  onSelectDate: (dateStr: string) => void;
  onPreviousMonth: () => void;
  onNextMonth: () => void;
}

export function MonthlyHeatmap({
  year,
  monthIndex,
  cells,
  todayStr,
  selectedDate,
  compact = false,
  onSelectDate,
  onPreviousMonth,
  onNextMonth,
}: MonthlyHeatmapProps) {
  const { colors } = useTheme();

  const activeDaysCount = useMemo(
    () =>
      cells.filter(
        (c) => c.summary && c.summary.completedCount > 0
      ).length,
    [cells]
  );

  const monthTitle = useMemo(() => {
    const fmt = new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
    });
    return fmt.format(new Date(year, monthIndex, 1));
  }, [year, monthIndex]);

  const rows = useMemo(() => {
    const chunked: MonthCalendarCell[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      chunked.push(cells.slice(i, i + 7));
    }
    return chunked;
  }, [cells]);

  return (
    <Card>
      <View style={styles.headerRow}>
        <View>
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            {monthTitle}
          </Text>
          <Text style={[typography.micro, { color: colors.textMuted }]}>
            {activeDaysCount} active {activeDaysCount === 1 ? 'day' : 'days'}
          </Text>
        </View>
        <View style={styles.navRow}>
          <ScalePressable
            onPress={onPreviousMonth}
            scaleTo={0.9}
            accessibilityLabel="Previous month"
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
            onPress={onNextMonth}
            scaleTo={0.9}
            accessibilityLabel="Next month"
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

      <View style={styles.weekdayHeaderRow}>
        {WEEKDAY_HEADERS.map((label, idx) => (
          <View key={idx} style={styles.weekdayHeaderCell}>
            <Text style={[typography.micro, { color: colors.textMuted }]}>
              {label}
            </Text>
          </View>
        ))}
      </View>

      <FadeSlideIn key={`${year}-${monthIndex}`} offsetY={6}>
        <View style={styles.grid}>
          {rows.map((row, rIdx) => (
            <View key={rIdx} style={styles.gridRow}>
              {row.map((cell) => (
                <MonthlyDayCell
                  key={cell.key}
                  cell={cell}
                  isToday={cell.date === todayStr}
                  isSelected={cell.date === selectedDate}
                  compact={compact}
                  onSelectDate={onSelectDate}
                />
              ))}
            </View>
          ))}
        </View>
      </FadeSlideIn>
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
  weekdayHeaderRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  weekdayHeaderCell: {
    flex: 1,
    alignItems: 'center',
  },
  grid: {
    gap: spacing.xs,
  },
  gridRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  cellWrapper: {
    flex: 1,
    aspectRatio: 1,
    maxHeight: 54,
  },
  compactCellWrapper: {
    maxHeight: 42,
  },
  dayCellFill: {
    flex: 1,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
