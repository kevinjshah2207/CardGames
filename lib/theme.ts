export const darkColors = {
  bg: '#0F0F14',
  surface: '#1A1A24',
  surfaceAlt: '#22222F',
  border: '#2E2E3E',
  primary: '#7C6AF7',
  primaryLight: '#9B8FFF',
  accent: '#F7A26A',
  success: '#4CAF81',
  danger: '#E05A5A',
  textPrimary: '#F0EFF8',
  textSecondary: '#8A89A0',
  textMuted: '#4A4960',
  gold: '#F5C842',
  onAccent: '#FFFFFF',
};

export type ThemeColors = typeof darkColors;

export const lightColors: ThemeColors = {
  bg: '#F5F4FA',
  surface: '#FFFFFF',
  surfaceAlt: '#EDECF5',
  border: '#DDDCE8',
  primary: '#6A57E8',
  primaryLight: '#5A46D6',
  accent: '#C9702F',
  success: '#2E8A60',
  danger: '#C94444',
  textPrimary: '#1C1B26',
  textSecondary: '#5C5B72',
  textMuted: '#8B8AA0',
  gold: '#A87E14',
  onAccent: '#FFFFFF',
};

// Kept so modules that only need a palette at import time (never re-rendered)
// still resolve; screens should read colors from useTheme instead.
export const colors = darkColors;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const fonts = {
  regular: 'Inter_400Regular',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extraBold: 'Inter_800ExtraBold',
};
