import type { HeatmapCellState, HeatmapLevel } from '../types/domain';

/**
 * Formats a Date into a local YYYY-MM-DD string without UTC timezone drift.
 */
export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD string into a local midnight Date.
 */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

/**
 * Returns ISO weekday (1 = Monday .. 7 = Sunday) for a local Date.
 */
export function getIsoWeekday(date: Date): number {
  const day = date.getDay();
  return day === 0 ? 7 : day;
}

/**
 * Returns the 7 YYYY-MM-DD dates for the Monday-starting week containing `anchorDate`.
 */
export function getMondayWeekDates(anchorDate: Date): string[] {
  const isoDay = getIsoWeekday(anchorDate);
  const monday = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate() - (isoDay - 1)
  );
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const current = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + i
    );
    dates.push(toLocalDateString(current));
  }
  return dates;
}

/**
 * Maps a completion ratio (0..1) to GitHub-style intensity levels 0..4.
 */
export function completionRatioToLevel(ratio: number): HeatmapLevel {
  if (ratio <= 0) return 0;
  if (ratio < 0.35) return 1;
  if (ratio < 0.65) return 2;
  if (ratio < 1) return 3;
  return 4;
}

/**
 * Resolves the heatmap state for a specific date, distinguishing future dates
 * and unscheduled days from missed (level_0) days.
 */
export function resolveHeatmapCellState(params: {
  date: string;
  today: string;
  scheduledCount: number;
  completionRatio: number;
}): HeatmapCellState {
  if (params.date > params.today) {
    return 'future';
  }
  if (params.scheduledCount <= 0) {
    return 'unscheduled';
  }
  const level = completionRatioToLevel(params.completionRatio);
  return `level_${level}` as HeatmapCellState;
}
