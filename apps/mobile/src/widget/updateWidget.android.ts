import { requestWidgetUpdate } from 'react-native-android-widget';
import {
  buildTodayWidgetElement,
  TODAY_WIDGET_NAME,
} from './widgetTaskHandler';

export async function refreshTodayWidget(): Promise<void> {
  try {
    await requestWidgetUpdate({
      widgetName: TODAY_WIDGET_NAME,
      renderWidget: () => buildTodayWidgetElement(),
      widgetNotFound: () => {
        // User has not placed the widget on their home screen yet.
      },
    });
  } catch {
    // Ignore widget update failures so app tracking stays resilient.
  }
}
