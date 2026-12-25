import type { AccentTheme } from '@routinely/shared';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceSubtle: string;
  border: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  success: string;
  warning: string;
  danger: string;
  tabBarBackground: string;
  tabBarBorder: string;
  heatmap: {
    future: string;
    unscheduled: string;
    level0: string;
    level1: string;
    level2: string;
    level3: string;
    level4: string;
  };
}

export interface AccentPaletteMeta {
  id: AccentTheme;
  label: string;
  swatch: string;
  description: string;
}

export const ACCENT_PALETTES: AccentPaletteMeta[] = [
  {
    id: 'ocean',
    label: 'Oceanic',
    swatch: '#2563EB',
    description: 'Deep navy & electric sky',
  },
  {
    id: 'violet',
    label: 'Amethyst',
    swatch: '#7C3AED',
    description: 'Obsidian & soft violet',
  },
  {
    id: 'teal',
    label: 'Nordic Teal',
    swatch: '#0D9488',
    description: 'Slate & crisp mint',
  },
  {
    id: 'coral',
    label: 'Sunset',
    swatch: '#E11D48',
    description: 'Warm charcoal & rose',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    swatch: '#1F883D',
    description: 'Classic contribution green',
  },
];

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

export const typography = {
  titleLg: { fontSize: 26, fontWeight: '700' as const, lineHeight: 32 },
  titleMd: { fontSize: 20, fontWeight: '700' as const, lineHeight: 26 },
  titleSm: { fontSize: 16, fontWeight: '600' as const, lineHeight: 22 },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 21 },
  bodyMedium: { fontSize: 15, fontWeight: '500' as const, lineHeight: 21 },
  caption: { fontSize: 13, fontWeight: '500' as const, lineHeight: 18 },
  micro: { fontSize: 11, fontWeight: '600' as const, lineHeight: 14 },
} as const;

const LIGHT_PALETTES: Record<AccentTheme, ThemeColors> = {
  emerald: {
    background: '#F6F8FA',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    surfaceSubtle: '#EFF2F5',
    border: '#D0D7DE',
    borderSubtle: '#E6EBF0',
    textPrimary: '#1F2328',
    textSecondary: '#59636E',
    textMuted: '#818B98',
    accent: '#1F883D',
    accentSoft: '#DAFBE1',
    accentText: '#FFFFFF',
    success: '#1A7F37',
    warning: '#9A6700',
    danger: '#CF222E',
    tabBarBackground: '#FFFFFF',
    tabBarBorder: '#E6EBF0',
    heatmap: {
      future: '#F0F3F6',
      unscheduled: '#EAEFF4',
      level0: '#EBEDF0',
      level1: '#9BE9A8',
      level2: '#40C463',
      level3: '#30A14E',
      level4: '#216E39',
    },
  },
  ocean: {
    background: '#F5F7FB',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    surfaceSubtle: '#EBF0F8',
    border: '#CBD5E1',
    borderSubtle: '#E2E8F0',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#64748B',
    accent: '#2563EB',
    accentSoft: '#DBEAFE',
    accentText: '#FFFFFF',
    success: '#1D4ED8',
    warning: '#B45309',
    danger: '#DC2626',
    tabBarBackground: '#FFFFFF',
    tabBarBorder: '#E2E8F0',
    heatmap: {
      future: '#F1F5F9',
      unscheduled: '#E9EEF6',
      level0: '#E2E8F0',
      level1: '#BFDBFE',
      level2: '#60A5FA',
      level3: '#3B82F6',
      level4: '#1D4ED8',
    },
  },
  coral: {
    background: '#FAF7F7',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    surfaceSubtle: '#F3ECEE',
    border: '#E2D4D8',
    borderSubtle: '#EFE6E8',
    textPrimary: '#24181C',
    textSecondary: '#665258',
    textMuted: '#8B747B',
    accent: '#E11D48',
    accentSoft: '#FFE4E6',
    accentText: '#FFFFFF',
    success: '#BE123C',
    warning: '#B45309',
    danger: '#DC2626',
    tabBarBackground: '#FFFFFF',
    tabBarBorder: '#EFE6E8',
    heatmap: {
      future: '#F6F0F2',
      unscheduled: '#EFE8EA',
      level0: '#ECE4E6',
      level1: '#FECDD3',
      level2: '#FB7185',
      level3: '#F43F5E',
      level4: '#BE123C',
    },
  },
  violet: {
    background: '#F7F6FC',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    surfaceSubtle: '#EFEBF9',
    border: '#D8D0EC',
    borderSubtle: '#E8E2F5',
    textPrimary: '#1A1528',
    textSecondary: '#584E72',
    textMuted: '#7E7498',
    accent: '#7C3AED',
    accentSoft: '#EDE9FE',
    accentText: '#FFFFFF',
    success: '#6D28D9',
    warning: '#B45309',
    danger: '#DC2626',
    tabBarBackground: '#FFFFFF',
    tabBarBorder: '#E8E2F5',
    heatmap: {
      future: '#F2EFFA',
      unscheduled: '#ECE8F7',
      level0: '#E8E4F3',
      level1: '#DDD6FE',
      level2: '#A78BFA',
      level3: '#8B5CF6',
      level4: '#6D28D9',
    },
  },
  teal: {
    background: '#F4F9F9',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    surfaceSubtle: '#E7F3F2',
    border: '#CBE0DE',
    borderSubtle: '#DFECEB',
    textPrimary: '#102424',
    textSecondary: '#486564',
    textMuted: '#6D8A89',
    accent: '#0D9488',
    accentSoft: '#CCFBF1',
    accentText: '#FFFFFF',
    success: '#0F766E',
    warning: '#B45309',
    danger: '#DC2626',
    tabBarBackground: '#FFFFFF',
    tabBarBorder: '#DFECEB',
    heatmap: {
      future: '#EDF5F5',
      unscheduled: '#E5F0EF',
      level0: '#E0ECEB',
      level1: '#99F6E4',
      level2: '#2DD4BF',
      level3: '#14B8A6',
      level4: '#0F766E',
    },
  },
};

const DARK_PALETTES: Record<AccentTheme, ThemeColors> = {
  emerald: {
    background: '#0D1117',
    surface: '#161B22',
    surfaceElevated: '#1C2128',
    surfaceSubtle: '#21262D',
    border: '#30363D',
    borderSubtle: '#21262D',
    textPrimary: '#F0F6FC',
    textSecondary: '#9198A1',
    textMuted: '#656D76',
    accent: '#2EA043',
    accentSoft: '#122D1E',
    accentText: '#FFFFFF',
    success: '#3FB950',
    warning: '#D29922',
    danger: '#F85149',
    tabBarBackground: '#161B22',
    tabBarBorder: '#21262D',
    heatmap: {
      future: '#161B22',
      unscheduled: '#1C2128',
      level0: '#21262D',
      level1: '#0E4429',
      level2: '#006D32',
      level3: '#26A641',
      level4: '#39D353',
    },
  },
  ocean: {
    background: '#090F1A',
    surface: '#111A2E',
    surfaceElevated: '#16213A',
    surfaceSubtle: '#1B2845',
    border: '#263659',
    borderSubtle: '#1D2B48',
    textPrimary: '#F1F5F9',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    accent: '#38BDF8',
    accentSoft: '#0C2340',
    accentText: '#08111F',
    success: '#38BDF8',
    warning: '#F59E0B',
    danger: '#F87171',
    tabBarBackground: '#111A2E',
    tabBarBorder: '#1D2B48',
    heatmap: {
      future: '#111A2E',
      unscheduled: '#16213A',
      level0: '#1D2B48',
      level1: '#0F294A',
      level2: '#035388',
      level3: '#0EA5E9',
      level4: '#38BDF8',
    },
  },
  coral: {
    background: '#120E12',
    surface: '#1C151B',
    surfaceElevated: '#241B23',
    surfaceSubtle: '#2B2029',
    border: '#3E2E3B',
    borderSubtle: '#2F232D',
    textPrimary: '#FAF5F7',
    textSecondary: '#B6A3AC',
    textMuted: '#7E6A74',
    accent: '#FB7185',
    accentSoft: '#331420',
    accentText: '#1A080E',
    success: '#FB7185',
    warning: '#F59E0B',
    danger: '#F87171',
    tabBarBackground: '#1C151B',
    tabBarBorder: '#2F232D',
    heatmap: {
      future: '#1C151B',
      unscheduled: '#241B23',
      level0: '#2B2029',
      level1: '#4C1629',
      level2: '#881337',
      level3: '#E11D48',
      level4: '#FB7185',
    },
  },
  violet: {
    background: '#0E0B16',
    surface: '#171224',
    surfaceElevated: '#1E1830',
    surfaceSubtle: '#251E3A',
    border: '#382E57',
    borderSubtle: '#292142',
    textPrimary: '#F5F3FF',
    textSecondary: '#A89EC4',
    textMuted: '#71678F',
    accent: '#A78BFA',
    accentSoft: '#21183D',
    accentText: '#130B26',
    success: '#A78BFA',
    warning: '#F59E0B',
    danger: '#F87171',
    tabBarBackground: '#171224',
    tabBarBorder: '#292142',
    heatmap: {
      future: '#171224',
      unscheduled: '#1E1830',
      level0: '#251E3A',
      level1: '#2E1E59',
      level2: '#4C1D95',
      level3: '#7C3AED',
      level4: '#A78BFA',
    },
  },
  teal: {
    background: '#081112',
    surface: '#101D1E',
    surfaceElevated: '#152628',
    surfaceSubtle: '#1B3032',
    border: '#274346',
    borderSubtle: '#1E3538',
    textPrimary: '#F0FDFA',
    textSecondary: '#8FB2B0',
    textMuted: '#5D807E',
    accent: '#2DD4BF',
    accentSoft: '#0D2C2B',
    accentText: '#061B1A',
    success: '#2DD4BF',
    warning: '#F59E0B',
    danger: '#F87171',
    tabBarBackground: '#101D1E',
    tabBarBorder: '#1E3538',
    heatmap: {
      future: '#101D1E',
      unscheduled: '#152628',
      level0: '#1B3032',
      level1: '#134E4A',
      level2: '#0F766E',
      level3: '#14B8A6',
      level4: '#5EEAD4',
    },
  },
};

export function getThemeColors(
  scheme: 'light' | 'dark',
  accentTheme: AccentTheme = 'ocean'
): ThemeColors {
  const table = scheme === 'dark' ? DARK_PALETTES : LIGHT_PALETTES;
  return table[accentTheme] ?? table.ocean;
}

export const lightColors: ThemeColors = LIGHT_PALETTES.ocean;
export const darkColors: ThemeColors = DARK_PALETTES.ocean;
