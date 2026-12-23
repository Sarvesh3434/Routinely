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

export const lightColors: ThemeColors = {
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
};

export const darkColors: ThemeColors = {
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
};
