import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { radius, spacing, fonts, type ThemeColors } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/use-theme';
import { useSettingsStore, type ThemeMode } from '@/lib/settings-store';

const MODES: { mode: ThemeMode; label: string; icon: 'phone-portrait-outline' | 'sunny-outline' | 'moon-outline' }[] = [
  { mode: 'system', label: 'System', icon: 'phone-portrait-outline' },
  { mode: 'light', label: 'Light', icon: 'sunny-outline' },
  { mode: 'dark', label: 'Dark', icon: 'moon-outline' },
];

export default function SettingsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const themeMode = useSettingsStore((s) => s.themeMode);
  const setThemeMode = useSettingsStore((s) => s.setThemeMode);

  return (
    <>
      <Stack.Screen options={{ title: 'Settings' }} />
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
          <Text style={styles.sectionLabel}>Appearance</Text>
          <View style={styles.card}>
            {MODES.map(({ mode, label, icon }) => {
              const selected = themeMode === mode;
              return (
                <TouchableOpacity
                  key={mode}
                  style={[styles.row, selected && styles.rowSelected]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setThemeMode(mode);
                  }}
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name={icon}
                    size={20}
                    color={selected ? colors.primaryLight : colors.textSecondary}
                  />
                  <Text style={[styles.rowLabel, selected && styles.rowLabelSelected]}>{label}</Text>
                  {selected && <Ionicons name="checkmark" size={20} color={colors.primaryLight} />}
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.hint}>
            System follows your phone’s light or dark setting.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  container: { padding: spacing.md },
  sectionLabel: {
    fontSize: 13, fontFamily: fonts.bold, color: colors.textMuted,
    textTransform: 'uppercase', letterSpacing: 1, marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
  },
  rowSelected: { backgroundColor: colors.surfaceAlt },
  rowLabel: { flex: 1, fontSize: 16, fontFamily: fonts.semiBold, color: colors.textPrimary },
  rowLabelSelected: { color: colors.primaryLight },
  hint: { fontSize: 13, fontFamily: fonts.regular, color: colors.textMuted, marginTop: spacing.sm },
});
