import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { NotificationRule } from '@routinely/shared';

const REMINDER_CHANNEL_ID = 'routinely-reminders';

let handlerConfigured = false;

export function configureForegroundNotifications(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  handlerConfigured = true;
}

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: 'Habit Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;

  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

function parseScheduledIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === 'string');
    }
  } catch {
    return [raw];
  }
  return [];
}

export async function cancelLocalReminder(
  localNotificationId: string | null
): Promise<void> {
  if (Platform.OS === 'web') return;
  const ids = parseScheduledIds(localNotificationId);
  for (const id of ids) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // Ignore already-cancelled IDs
    }
  }
}

export async function scheduleLocalReminder(
  rule: NotificationRule
): Promise<string | null> {
  await cancelLocalReminder(rule.localNotificationId);

  if (!rule.enabled || Platform.OS === 'web') {
    return null;
  }

  const granted = await ensureNotificationPermissions();
  if (!granted) {
    return null;
  }

  const [hourStr, minuteStr] = rule.timeOfDay.split(':');
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) {
    return null;
  }

  const scheduledIds: string[] = [];

  if (rule.weekdays.length === 7) {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: rule.title,
        body: rule.body || 'Time to log your progress in Routinely!',
        data: { ruleId: rule.id, activityId: rule.activityId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: Platform.OS === 'android' ? REMINDER_CHANNEL_ID : undefined,
      },
    });
    scheduledIds.push(id);
  } else {
    for (const isoWeekday of rule.weekdays) {
      // Expo WeeklyTriggerInput uses 1 = Sunday .. 7 = Saturday.
      const expoWeekday = isoWeekday === 7 ? 1 : isoWeekday + 1;
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: rule.title,
          body: rule.body || 'Time to log your progress in Routinely!',
          data: { ruleId: rule.id, activityId: rule.activityId },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: expoWeekday,
          hour,
          minute,
          channelId:
            Platform.OS === 'android' ? REMINDER_CHANNEL_ID : undefined,
        },
      });
      scheduledIds.push(id);
    }
  }

  return scheduledIds.length > 0 ? JSON.stringify(scheduledIds) : null;
}
