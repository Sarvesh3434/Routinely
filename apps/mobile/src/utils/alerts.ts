import { Alert, Platform } from 'react-native';

export function confirmAction(params: {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}): void {
  if (Platform.OS === 'web') {
    if (
      typeof window !== 'undefined' &&
      window.confirm(`${params.title}\n\n${params.message}`)
    ) {
      params.onConfirm();
    }
    return;
  }

  Alert.alert(params.title, params.message, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: params.confirmLabel ?? 'Confirm',
      style: params.destructive ? 'destructive' : 'default',
      onPress: params.onConfirm,
    },
  ]);
}

export function showNotice(title: string, message: string): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.alert(`${title}: ${message}`);
    }
    return;
  }
  Alert.alert(title, message);
}
