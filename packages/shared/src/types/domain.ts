export type UUID = string;

export type ThemeMode = 'light' | 'dark' | 'system';

export type AccentTheme =
  | 'emerald'
  | 'ocean'
  | 'coral'
  | 'violet'
  | 'teal'
  | 'amber'
  | 'indigo'
  | 'crimson'
  | 'sky'
  | 'slate';

export type ActivityFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export type TrackingType =
  | 'checkbox'
  | 'quantity'
  | 'duration'
  | 'numeric'
  | 'count';

export type ActivityStatus = 'active' | 'paused' | 'archived';

export type SyncStatus = 'pending' | 'synced' | 'conflict';

export type SyncOperationAction = 'create' | 'update' | 'delete';

export type HeatmapLevel = 0 | 1 | 2 | 3 | 4;

export type HeatmapCellState =
  | 'future'
  | 'unscheduled'
  | 'level_0'
  | 'level_1'
  | 'level_2'
  | 'level_3'
  | 'level_4';

export interface BaseSyncEntity {
  id: UUID;
  userId: UUID;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  syncStatus: SyncStatus;
}

export interface UserProfile {
  id: UUID;
  email: string | null;
  displayName: string;
  avatarUrl: string | null;
  isLocalOnly: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettings extends BaseSyncEntity {
  themeMode: ThemeMode;
  accentTheme: AccentTheme;
  customAccentHex: string | null;
  weekStartsOn: 1; // 1 = Monday
  dailyReminderEnabled: boolean;
  dailyReminderTime: string | null; // HH:mm
  timezone: string;
}

export interface Category extends BaseSyncEntity {
  name: string;
  color: string;
  icon: string;
  isDefault: boolean;
  sortOrder: number;
}

export interface Activity extends BaseSyncEntity {
  categoryId: UUID | null;
  title: string;
  description: string | null;
  frequency: ActivityFrequency;
  trackingType: TrackingType;
  targetValue: number;
  targetUnit: string;
  status: ActivityStatus;
  startDate: string; // YYYY-MM-DD
  endDate: string | null; // YYYY-MM-DD
  color: string | null;
  sortOrder: number;
}

export interface ActivitySchedule extends BaseSyncEntity {
  activityId: UUID;
  /** ISO weekdays: 1 (Monday) .. 7 (Sunday) */
  weekdays: number[];
  intervalCount: number;
  dayOfMonth: number | null;
}

export interface ActivityTargetHistory extends BaseSyncEntity {
  activityId: UUID;
  targetValue: number;
  targetUnit: string;
  effectiveFrom: string; // YYYY-MM-DD
  effectiveTo: string | null; // YYYY-MM-DD
}

export interface ActivityLog extends BaseSyncEntity {
  activityId: UUID;
  roadmapStepId?: UUID | null;
  logDate: string; // YYYY-MM-DD local calendar date
  value: number;
  targetValueSnapshot: number;
  targetUnitSnapshot: string;
  isCompleted: boolean;
  note: string | null;
}

export interface ActivityLogRevision extends BaseSyncEntity {
  activityLogId: UUID;
  previousValue: number;
  newValue: number;
  previousCompleted: boolean;
  newCompleted: boolean;
  reason: string | null;
}

export interface Resolution extends BaseSyncEntity {
  title: string;
  description: string | null;
  targetDate: string | null; // YYYY-MM-DD
  targetValue: number;
  targetUnit: string;
  currentValue: number;
  status: ActivityStatus;
}

export interface ResolutionActivity extends BaseSyncEntity {
  resolutionId: UUID;
  activityId: UUID;
  weight: number;
}

export type RoadmapStepMode = 'numeric' | 'checkbox';

export interface ResolutionPhase extends BaseSyncEntity {
  resolutionId: UUID;
  title: string;
  targetLabel: string | null; // e.g. "Month 1"
  startDate: string | null; // YYYY-MM-DD
  dueDate: string | null; // YYYY-MM-DD
  sortOrder: number;
}

export interface ResolutionStep extends BaseSyncEntity {
  resolutionId: UUID;
  phaseId: UUID | null;
  title: string;
  targetLabel: string | null; // e.g. "Week 1"
  mode: RoadmapStepMode;
  targetValue: number;
  targetUnit: string;
  startDate: string | null; // YYYY-MM-DD
  dueDate: string | null; // YYYY-MM-DD
  notes: string | null;
  resourceUrl: string | null;
  isCompleted: boolean;
  completedAt: string | null;
  sortOrder: number;
}

export type RestDayType = 'rest' | 'cheat';

export interface ScheduledRestDay extends BaseSyncEntity {
  restDate: string; // YYYY-MM-DD
  dayType: RestDayType;
  note: string | null;
}

export interface NotificationRule extends BaseSyncEntity {
  activityId: UUID | null;
  title: string;
  body: string;
  timeOfDay: string; // HH:mm
  weekdays: number[];
  enabled: boolean;
  localNotificationId: string | null;
}

export interface SyncOperation {
  id: UUID;
  userId: UUID;
  entityType: string;
  entityId: UUID;
  action: SyncOperationAction;
  payloadJson: string;
  idempotencyKey: UUID;
  retryCount: number;
  lastError: string | null;
  status: 'pending' | 'in_flight' | 'failed' | 'completed';
  createdAt: string;
  updatedAt: string;
}
