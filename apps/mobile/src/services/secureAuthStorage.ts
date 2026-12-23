import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEYS = {
  ACCESS_TOKEN: 'routinely_access_token',
  REFRESH_TOKEN: 'routinely_refresh_token',
  ACTIVE_USER_ID: 'routinely_active_user_id',
} as const;

export interface StoredAuthTokens {
  accessToken: string | null;
  refreshToken: string | null;
  activeUserId: string | null;
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
    return;
  }
  await SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
    return null;
  }
  return SecureStore.getItemAsync(key);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveAuthSessionTokens(params: {
  accessToken: string;
  refreshToken: string;
  userId: string;
}): Promise<void> {
  await Promise.all([
    setItem(KEYS.ACCESS_TOKEN, params.accessToken),
    setItem(KEYS.REFRESH_TOKEN, params.refreshToken),
    setItem(KEYS.ACTIVE_USER_ID, params.userId),
  ]);
}

export async function loadAuthSessionTokens(): Promise<StoredAuthTokens> {
  const [accessToken, refreshToken, activeUserId] = await Promise.all([
    getItem(KEYS.ACCESS_TOKEN),
    getItem(KEYS.REFRESH_TOKEN),
    getItem(KEYS.ACTIVE_USER_ID),
  ]);
  return { accessToken, refreshToken, activeUserId };
}

export async function clearAuthSessionTokens(): Promise<void> {
  await Promise.all([
    deleteItem(KEYS.ACCESS_TOKEN),
    deleteItem(KEYS.REFRESH_TOKEN),
    deleteItem(KEYS.ACTIVE_USER_ID),
  ]);
}
