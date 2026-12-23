import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  AppBootstrapProvider,
  useAppBootstrap,
} from '../src/hooks/AppBootstrapContext';
import { ThemeProvider, useTheme } from '../src/theme';

function RootNavigator() {
  const { resolvedScheme, colors, setMode } = useTheme();
  const bootstrap = useAppBootstrap();

  useEffect(() => {
    if (bootstrap.settings?.themeMode) {
      setMode(bootstrap.settings.themeMode);
    }
  }, [bootstrap.settings?.themeMode, setMode]);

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
    <>
      <StatusBar style={resolvedScheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </>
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
