import type {
  Activity,
  ActivityLog,
  Category,
  Resolution,
} from '@routinely/shared';

export interface ExportPayload {
  exportedAt: string;
  app: 'Routinely';
  version: 1;
  userId: string;
  categories: Category[];
  activities: Activity[];
  logs: ActivityLog[];
  resolutions: Resolution[];
}

export function buildExportJson(params: {
  userId: string;
  categories: Category[];
  activities: Activity[];
  logs: ActivityLog[];
  resolutions: Resolution[];
}): string {
  const payload: ExportPayload = {
    exportedAt: new Date().toISOString(),
    app: 'Routinely',
    version: 1,
    userId: params.userId,
    categories: params.categories,
    activities: params.activities,
    logs: params.logs,
    resolutions: params.resolutions,
  };
  return JSON.stringify(payload, null, 2);
}

function escapeCsvCell(
  value: string | number | boolean | null | undefined
): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildLogsCsv(params: {
  activities: Activity[];
  logs: ActivityLog[];
}): string {
  const activityMap = new Map(params.activities.map((a) => [a.id, a]));
  const headers = [
    'log_date',
    'activity_title',
    'frequency',
    'tracking_type',
    'recorded_value',
    'target_value',
    'target_unit',
    'completed',
    'note',
  ];

  const rows = params.logs
    .filter((l) => !l.deletedAt)
    .sort((a, b) => a.logDate.localeCompare(b.logDate))
    .map((log) => {
      const act = activityMap.get(log.activityId);
      return [
        log.logDate,
        act?.title ?? 'Deleted Activity',
        act?.frequency ?? '',
        act?.trackingType ?? '',
        log.value,
        log.targetValueSnapshot,
        log.targetUnitSnapshot,
        log.isCompleted ? 'true' : 'false',
        log.note ?? '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });

  return [headers.join(','), ...rows].join('\n');
}
