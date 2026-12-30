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
  customAccentHex: string | null;
  resolvedScheme: 'light' | 'dark';
  colors: ThemeColors;
  setMode: (nextMode: ThemeMode) => void;
  setAccentTheme: (nextAccent: AccentTheme) => void;
  setCustomAccentHex: (hex: string | null) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  children: React.ReactNode;
  initialMode?: ThemeMode;
  initialAccentTheme?: AccentTheme;
  initialCustomAccentHex?: string | null;
  onModeChange?: (mode: ThemeMode) => void;
}

export function ThemeProvider({
  children,
  initialMode = 'system',
  initialAccentTheme = 'ocean',
  initialCustomAccentHex = null,
  onModeChange,
}: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(initialMode);
  const [accentTheme, setAccentThemeState] =
    useState<AccentTheme>(initialAccentTheme);
  const [customAccentHex, setCustomAccentHexState] = useState<string | null>(
    initialCustomAccentHex
  );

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

  const setCustomAccentHex = useCallback((hex: string | null) => {
    setCustomAccentHexState(hex);
  }, []);

  const resolvedScheme: 'light' | 'dark' =
    mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      accentTheme,
      customAccentHex,
      resolvedScheme,
      colors: getThemeColors(resolvedScheme, accentTheme, customAccentHex),
      setMode,
      setAccentTheme,
      setCustomAccentHex,
    }),
    [
      mode,
      accentTheme,
      customAccentHex,
      resolvedScheme,
      setMode,
      setAccentTheme,
      setCustomAccentHex,
    ]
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
