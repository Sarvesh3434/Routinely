import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ActivitiesProvider } from '../src/hooks/ActivitiesContext';
import {
  AppBootstrapProvider,
  useAppBootstrap,
} from '../src/hooks/AppBootstrapContext';
import { AuthProvider } from '../src/hooks/AuthContext';
import { SyncProvider } from '../src/hooks/SyncContext';
import { ThemeProvider, useTheme } from '../src/theme';

function RootNavigator() {
  const {
    resolvedScheme,
    colors,
    setMode,
    setAccentTheme,
    setCustomAccentHex,
  } = useTheme();
  const bootstrap = useAppBootstrap();

  useEffect(() => {
    if (bootstrap.settings?.themeMode) {
      setMode(bootstrap.settings.themeMode);
    }
    if (bootstrap.settings?.accentTheme) {
      setAccentTheme(bootstrap.settings.accentTheme);
    }
    setCustomAccentHex(bootstrap.customAccentHex);
  }, [
    bootstrap.settings?.themeMode,
    bootstrap.settings?.accentTheme,
    bootstrap.customAccentHex,
    setMode,
    setAccentTheme,
    setCustomAccentHex,
  ]);

  if (!bootstrap.ready) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          Initializing Routinely offline store...
        </Text>
      </View>
    );
  }

  if (bootstrap.error) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={[styles.errorTitle, { color: colors.danger }]}>
          Database Initialization Error
        </Text>
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          {bootstrap.error}
        </Text>
      </View>
    );
  }

  return (
    <AuthProvider>
      <ActivitiesProvider>
        <SyncProvider>
          <StatusBar style={resolvedScheme === 'dark' ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              headerShown: false,
              headerStyle: { backgroundColor: colors.surface },
              headerTintColor: colors.textPrimary,
              headerShadowVisible: false,
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="activity/new"
              options={{
                headerShown: true,
                title: 'New Activity',
                presentation: 'modal',
              }}
            />
            <Stack.Screen
              name="activity/[id]"
              options={{
                headerShown: true,
                title: 'Edit Activity',
              }}
            />
            <Stack.Screen
              name="auth"
              options={{
                headerShown: true,
                title: 'Cloud Account',
                presentation: 'modal',
              }}
            />
            <Stack.Screen
              name="resolutions/index"
              options={{
                headerShown: true,
                title: 'Resolutions',
              }}
            />
            <Stack.Screen
              name="resolutions/new"
              options={{
                headerShown: true,
                title: 'New Resolution',
                presentation: 'modal',
              }}
            />
            <Stack.Screen
              name="resolutions/[id]"
              options={{
                headerShown: true,
                title: 'Edit Resolution',
              }}
            />
            <Stack.Screen
              name="reminders"
              options={{
                headerShown: true,
                title: 'Reminders',
              }}
            />
            <Stack.Screen
              name="profile"
              options={{
                headerShown: true,
                title: 'Profile',
              }}
            />
          </Stack>
        </SyncProvider>
      </ActivitiesProvider>
    </AuthProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider initialMode="system">
        <AppBootstrapProvider>
          <RootNavigator />
        </AppBootstrapProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    textAlign: 'center',
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
});
