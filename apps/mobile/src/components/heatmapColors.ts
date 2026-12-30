import type { HeatmapCellState, RestDayType } from '@routinely/shared';
import type { ThemeColors } from '../theme';

export function getHeatmapCellColor(
  colors: ThemeColors,
  state: HeatmapCellState
): string {
  switch (state) {
    case 'future':
      return colors.heatmap.future;
    case 'unscheduled':
      return colors.heatmap.unscheduled;
    case 'level_0':
      return colors.heatmap.level0;
    case 'level_1':
      return colors.heatmap.level1;
    case 'level_2':
      return colors.heatmap.level2;
    case 'level_3':
      return colors.heatmap.level3;
    case 'level_4':
      return colors.heatmap.level4;
  }
}

export function getRestDayStyle(
  scheme: 'light' | 'dark',
  dayType: RestDayType
): {
  bg: string;
  border: string;
  text: string;
  dot: string;
  badge: 'R' | 'C';
  label: string;
} {
  if (dayType === 'rest') {
    return scheme === 'dark'
      ? {
          bg: '#172554',
          border: '#60A5FA',
          text: '#93C5FD',
          dot: '#60A5FA',
          badge: 'R',
          label: 'Rest Day',
        }
      : {
          bg: '#DBEAFE',
          border: '#3B82F6',
          text: '#1D4ED8',
          dot: '#3B82F6',
          badge: 'R',
          label: 'Rest Day',
        };
  }

  return scheme === 'dark'
    ? {
        bg: '#451A03',
        border: '#FBBF24',
        text: '#FCD34D',
        dot: '#FBBF24',
        badge: 'C',
        label: 'Cheat Day',
      }
    : {
        bg: '#FEF3C7',
        border: '#D97706',
        text: '#B45309',
        dot: '#D97706',
        badge: 'C',
        label: 'Cheat Day',
      };
}
