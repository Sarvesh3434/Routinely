import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import type { AccentTheme, ThemeMode } from '@routinely/shared';
import { getThemeColors, type ThemeColors } from './tokens';

interface ThemeContextValue {
  mode: ThemeMode;
  accentTheme: AccentTheme;
  resolvedScheme: 'light' | 'dark';
  colors: ThemeColors;
  setMode: (nextMode: ThemeMode) => void;
  setAccentTheme: (nextAccent: AccentTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  children: React.ReactNode;
  initialMode?: ThemeMode;
  initialAccentTheme?: AccentTheme;
  onModeChange?: (mode: ThemeMode) => void;
}

export function ThemeProvider({
  children,
  initialMode = 'system',
  initialAccentTheme = 'ocean',
  onModeChange,
}: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(initialMode);
  const [accentTheme, setAccentThemeState] =
    useState<AccentTheme>(initialAccentTheme);

  const setMode = useCallback(
    (nextMode: ThemeMode) => {
      setModeState(nextMode);
      onModeChange?.(nextMode);
    },
    [onModeChange]
  );

  const setAccentTheme = useCallback((nextAccent: AccentTheme) => {
    setAccentThemeState(nextAccent);
  }, []);

  const resolvedScheme: 'light' | 'dark' =
    mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      accentTheme,
      resolvedScheme,
      colors: getThemeColors(resolvedScheme, accentTheme),
      setMode,
      setAccentTheme,
    }),
    [mode, accentTheme, resolvedScheme, setMode, setAccentTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
