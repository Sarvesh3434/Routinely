import type { HeatmapCellState } from '@routinely/shared';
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
