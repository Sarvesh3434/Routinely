import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import type { MonthCalendarCell } from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import { Card } from './Card';
import { getHeatmapCellColor } from './heatmapColors';

const WEEKDAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

interface MonthlyHeatmapProps {
  year: number;
  monthIndex: number;
  cells: MonthCalendarCell[];
  todayStr: string;
  selectedDate: string;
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
  onSelectDate,
  onPreviousMonth,
  onNextMonth,
}: MonthlyHeatmapProps) {
  const { colors } = useTheme();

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
        <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
          {monthTitle}
        </Text>
        <View style={styles.navRow}>
          <Pressable
            onPress={onPreviousMonth}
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
          </Pressable>
          <Pressable
            onPress={onNextMonth}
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
          </Pressable>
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

      <View style={styles.grid}>
        {rows.map((row, rIdx) => (
          <View key={rIdx} style={styles.gridRow}>
            {row.map((cell) => {
              if (!cell.date || !cell.summary || cell.dayNumber === null) {
                return <View key={cell.key} style={styles.cellWrapper} />;
              }

              const isToday = cell.date === todayStr;
              const isSelected = cell.date === selectedDate;
              const bgColor = getHeatmapCellColor(
                colors,
                cell.summary.cellState
              );
              const highIntensity =
                cell.summary.cellState === 'level_3' ||
                cell.summary.cellState === 'level_4';

              return (
                <Pressable
                  key={cell.key}
                  onPress={() => onSelectDate(cell.date!)}
                  style={[
                    styles.cellWrapper,
                    styles.dayCell,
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
                </Pressable>
              );
            })}
          </View>
        ))}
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
  },
  dayCell: {
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
