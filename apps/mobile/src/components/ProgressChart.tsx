import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import type { ChartPoint } from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import { Card } from './Card';

type ChartRange = 'daily' | 'weekly' | 'monthly' | 'yearly';

interface ProgressChartProps {
  charts: {
    daily: ChartPoint[];
    weekly: ChartPoint[];
    monthly: ChartPoint[];
    yearly: ChartPoint[];
  };
}

const RANGES: { value: ChartRange; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

export function ProgressChart({ charts }: ProgressChartProps) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [range, setRange] = useState<ChartRange>('daily');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const data = charts[range];
  const chartWidth = Math.max(240, windowWidth - spacing.lg * 4);
  const chartHeight = 148;
  const plotTop = 14;
  const plotBottom = 118;
  const plotHeight = plotBottom - plotTop;
  const leftAxisWidth = 28;
  const plotWidth = chartWidth - leftAxisWidth - 8;

  const slotWidth = data.length > 0 ? plotWidth / data.length : plotWidth;
  const barWidth = Math.max(10, Math.min(26, slotWidth * 0.56));

  const activePoint =
    selectedIndex !== null && data[selectedIndex]
      ? data[selectedIndex]
      : data[data.length - 1] ?? null;

  return (
    <Card>
      <View style={styles.headerRow}>
        <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
          Progress Trend
        </Text>
        {activePoint ? (
          <Text style={[typography.caption, { color: colors.accent }]}>
            {activePoint.label}: {activePoint.value}%
          </Text>
        ) : null}
      </View>

      <View
        style={[
          styles.rangeTabs,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.borderSubtle,
          },
        ]}
      >
        {RANGES.map((item) => {
          const selected = range === item.value;
          return (
            <Pressable
              key={item.value}
              onPress={() => {
                setRange(item.value);
                setSelectedIndex(null);
              }}
              style={[
                styles.rangeTab,
                selected && {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <Text
                style={[
                  typography.micro,
                  {
                    color: selected ? colors.textPrimary : colors.textSecondary,
                  },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Svg width={chartWidth} height={chartHeight}>
        {[0, 50, 100].map((tick) => {
          const y = plotBottom - (tick / 100) * plotHeight;
          return (
            <React.Fragment key={tick}>
              <Line
                x1={leftAxisWidth}
                y1={y}
                x2={chartWidth - 4}
                y2={y}
                stroke={colors.borderSubtle}
                strokeDasharray="3,3"
                strokeWidth={1}
              />
              <SvgText
                x={0}
                y={y + 4}
                fontSize={10}
                fill={colors.textMuted}
              >
                {tick}%
              </SvgText>
            </React.Fragment>
          );
        })}

        {data.map((point, index) => {
          const barHeight = Math.max(
            point.value > 0 ? 4 : 2,
            (point.value / 100) * plotHeight
          );
          const x =
            leftAxisWidth + index * slotWidth + (slotWidth - barWidth) / 2;
          const y = plotBottom - barHeight;
          const isSelected = selectedIndex === index;
          const barFill =
            point.value === 0
              ? colors.surfaceSubtle
              : isSelected
                ? colors.success
                : colors.accent;

          return (
            <React.Fragment key={`${range}-${point.label}-${index}`}>
              <Rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={4}
                fill={barFill}
                onPress={() => setSelectedIndex(index)}
              />
              <SvgText
                x={x + barWidth / 2}
                y={chartHeight - 8}
                fontSize={data.length > 10 ? 9 : 10}
                fill={isSelected ? colors.textPrimary : colors.textMuted}
                textAnchor="middle"
              >
                {point.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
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
  rangeTabs: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 3,
    gap: 4,
    marginBottom: spacing.md,
  },
  rangeTab: {
    flex: 1,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
});
