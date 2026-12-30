import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { toLocalDateString } from '@routinely/shared';

function msUntilNextMidnight(): number {
  const now = new Date();
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    250
  );
  return Math.max(1000, nextMidnight.getTime() - now.getTime());
}

/**
 * Returns the live local YYYY-MM-DD date string and automatically flips
 * right at 12:00 AM local time as well as when returning to the app/tab.
 */
export function useTodayDate(): string {
  const [todayStr, setTodayStr] = useState(() => toLocalDateString(new Date()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const syncClock = () => {
      const current = toLocalDateString(new Date());
      setTodayStr((prev) => (prev === current ? prev : current));
    };

    const scheduleMidnightTick = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        syncClock();
        scheduleMidnightTick();
      }, msUntilNextMidnight());
    };

    scheduleMidnightTick();

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        syncClock();
        scheduleMidnightTick();
      }
    });

    const onWebFocus = () => {
      syncClock();
      scheduleMidnightTick();
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('focus', onWebFocus);
      document?.addEventListener('visibilitychange', onWebFocus);
    }

    return () => {
      if (timer) clearTimeout(timer);
      appStateSub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('focus', onWebFocus);
        document?.removeEventListener('visibilitychange', onWebFocus);
      }
    };
  }, []);

  return todayStr;
}
