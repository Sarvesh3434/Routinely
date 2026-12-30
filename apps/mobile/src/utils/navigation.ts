import { router, type Href } from 'expo-router';

/**
 * Safely navigates back if there is navigation history; otherwise replaces
 * the route with a fallback tab path (prevents GO_BACK warnings on Web reloads).
 */
export function safeGoBack(fallback: Href = '/(tabs)'): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
