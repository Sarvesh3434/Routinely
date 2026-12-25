import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';
import type { ChartPoint } from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import { FadeSlideIn, ScalePressable } from './AnimatedPrimitives';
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

const PLOT_HEIGHT = 104;

function AnimatedChartBar({
  point,
  index,
  isSelected,
  compactLabel,
  onSelect,
}: {
  point: ChartPoint;
  index: number;
  isSelected: boolean;
  compactLabel: boolean;
  onSelect: () => void;
}) {
  const { colors } = useTheme();
  const targetHeight = Math.max(
    point.value > 0 ? 6 : 3,
    Math.round((Math.max(0, Math.min(100, point.value)) / 100) * PLOT_HEIGHT)
  );

  const height = useSharedValue(3);
  const scale = useSharedValue(1);

  useEffect(() => {
    height.value = withDelay(
      Math.min(index * 22, 180),
      withSpring(targetHeight, { damping: 16, stiffness: 160 })
    );
  }, [index, height, targetHeight]);

  useEffect(() => {
    scale.value = withSpring(isSelected ? 1.08 : 1, {
      damping: 14,
      stiffness: 260,
    });
  }, [isSelected, scale]);

  const barStyle = useAnimatedStyle(() => ({
    height: height.value,
    transform: [{ scaleX: scale.value }],
  }));

  const barFill =
    point.value === 0
      ? colors.surfaceSubtle
      : isSelected
        ? colors.success
        : colors.accent;

  return (
    <Pressable
      onPress={onSelect}
      accessibilityRole="button"
      accessibilityLabel={`${point.label}: ${point.value}%`}
      style={styles.barColumn}
    >
      <View style={styles.barSlot}>
        <Animated.View
          style={[
            styles.barPill,
            barStyle,
            {
              backgroundColor: barFill,
              borderColor: isSelected ? colors.textPrimary : 'transparent',
              borderWidth: isSelected ? 1 : 0,
            },
          ]}
        />
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.barLabel,
          {
            fontSize: compactLabel ? 9 : 10,
            color: isSelected ? colors.textPrimary : colors.textMuted,
            fontWeight: isSelected ? '700' : '500',
          },
        ]}
      >
        {point.label}
      </Text>
    </Pressable>
  );
}

export function ProgressChart({ charts }: ProgressChartProps) {
  const { colors } = useTheme();
  const [range, setRange] = useState<ChartRange>('daily');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const data = charts[range];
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
          <View
            style={[
              styles.valuePill,
              { backgroundColor: colors.accentSoft },
            ]}
          >
            <Text style={[typography.caption, { color: colors.accent }]}>
              {activePoint.label}: {activePoint.value}%
            </Text>
          </View>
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
            <ScalePressable
              key={item.value}
              scaleTo={0.95}
              onPress={() => {
                setRange(item.value);
                setSelectedIndex(null);
              }}
              style={styles.rangeTabWrap}
            >
              <View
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
                      color: selected
                        ? colors.textPrimary
                        : colors.textSecondary,
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </View>
            </ScalePressable>
          );
        })}
      </View>

      <FadeSlideIn key={range} offsetY={6}>
        <View style={styles.chartBody}>
          <View style={styles.yAxis}>
            <Text style={[styles.axisTick, { color: colors.textMuted }]}>
              100%
            </Text>
            <Text style={[styles.axisTick, { color: colors.textMuted }]}>
              50%
            </Text>
            <Text style={[styles.axisTick, { color: colors.textMuted }]}>
              0%
            </Text>
          </View>

          <View style={styles.plotArea}>
            <View pointerEvents="none" style={styles.gridLines}>
              {[0, 1, 2].map((lineIdx) => (
                <View
                  key={lineIdx}
                  style={[
                    styles.gridLine,
                    { borderBottomColor: colors.borderSubtle },
                  ]}
                />
              ))}
            </View>

            <View style={styles.barsRow}>
              {data.map((point, index) => (
                <AnimatedChartBar
                  key={`${range}-${point.label}-${index}`}
                  point={point}
                  index={index}
                  isSelected={selectedIndex === index}
                  compactLabel={data.length > 10}
                  onSelect={() => setSelectedIndex(index)}
                />
              ))}
            </View>
          </View>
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
  valuePill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  rangeTabs: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 3,
    gap: 4,
    marginBottom: spacing.md,
  },
  rangeTabWrap: {
    flex: 1,
  },
  rangeTab: {
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chartBody: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  yAxis: {
    width: 30,
    height: PLOT_HEIGHT,
    justifyContent: 'space-between',
  },
  axisTick: {
    fontSize: 10,
    lineHeight: 12,
  },
  plotArea: {
    flex: 1,
    position: 'relative',
  },
  gridLines: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: PLOT_HEIGHT,
    justifyContent: 'space-between',
  },
  gridLine: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  barSlot: {
    width: '100%',
    height: PLOT_HEIGHT,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barPill: {
    width: '62%',
    maxWidth: 26,
    minWidth: 6,
    borderRadius: 5,
  },
  barLabel: {
    textAlign: 'center',
  },
});
