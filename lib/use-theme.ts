import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { darkColors, lightColors, type ThemeColors } from './theme';
import { useSettingsStore } from './settings-store';

export function useTheme(): { colors: ThemeColors; mode: 'light' | 'dark' } {
  const themeMode = useSettingsStore((s) => s.themeMode);
  const system = useColorScheme();
  const mode = themeMode === 'system' ? (system === 'light' ? 'light' : 'dark') : themeMode;
  return { colors: mode === 'light' ? lightColors : darkColors, mode };
}

export function useThemedStyles<T>(factory: (colors: ThemeColors) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [factory, colors]);
}
