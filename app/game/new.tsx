import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, KeyboardAvoidingView, Platform, Alert, Switch
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { radius, spacing, type ThemeColors } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/use-theme';
import { useGameStore } from '@/lib/store';
import { Button } from '@/components/Button';

export default function NewGameScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const createGame = useGameStore((s) => s.createGame);
  const [players, setPlayers] = useState<string[]>(['', '']);
  const [multiplierRaw, setMultiplierRaw] = useState('2');
  const [winBonus, setWinBonus] = useState(true);
  const inputRefs = useRef<(TextInput | null)[]>([]);

  const addPlayer = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPlayers((p) => [...p, '']);
    setTimeout(() => inputRefs.current[players.length]?.focus(), 100);
  };

  const removePlayer = (index: number) => {
    if (players.length <= 2) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPlayers((p) => p.filter((_, i) => i !== index));
  };

  const updatePlayer = (index: number, name: string) => {
    setPlayers((p) => p.map((n, i) => (i === index ? name : n)));
  };

  const filledPlayers = players.filter((n) => n.trim().length > 0);
  const showSettings = filledPlayers.length >= 2;
  const multiplier = parseInt(multiplierRaw, 10) || 2;

  const startGame = () => {
    if (filledPlayers.length < 2) {
      Alert.alert('Need players', 'Add at least 2 player names to start.');
      return;
    }
    const id = createGame(filledPlayers, multiplier, winBonus);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace(`/game/${id}`);
  };

  return (
    <>
      <Stack.Screen options={{ title: 'New Game' }} />
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={88}
        >
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.container}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.heading}>Who's playing?</Text>
            {players.length > 5 && (
              <View style={styles.deckHint}>
                <Text style={styles.deckHintText}>🃏 6+ players — remember to use 2 decks!</Text>
              </View>
            )}

            {players.map((name, i) => (
              <View key={i} style={styles.playerRow}>
                <View style={styles.playerIndex}>
                  <Text style={styles.playerIndexText}>{i + 1}</Text>
                </View>
                <TextInput
                  ref={(r) => { inputRefs.current[i] = r; }}
                  style={styles.input}
                  value={name}
                  onChangeText={(t) => updatePlayer(i, t)}
                  placeholder={`Player ${i + 1}`}
                  placeholderTextColor={colors.textMuted}
                  returnKeyType={i === players.length - 1 ? 'done' : 'next'}
                  onSubmitEditing={() => {
                    if (i === players.length - 1) addPlayer();
                    else inputRefs.current[i + 1]?.focus();
                  }}
                  autoFocus={i === 0}
                  maxLength={20}
                />
                {players.length > 2 && (
                  <TouchableOpacity onPress={() => removePlayer(i)} style={styles.removeBtn} activeOpacity={0.7}>
                    <Text style={styles.removeIcon}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}

            <TouchableOpacity style={styles.addBtn} onPress={addPlayer} activeOpacity={0.7}>
              <Text style={styles.addBtnText}>＋  Add Player</Text>
            </TouchableOpacity>

            {showSettings && (
              <View style={styles.settings}>
                <Text style={styles.settingsHeading}>Settings</Text>
                <Text style={styles.settingsLabel}>Declare-loss penalty</Text>
                <Text style={styles.settingsHint}>
                  When the declarer loses, they pay this × the highest hand total. Default 2×.
                </Text>
                <View style={styles.multiplierRow}>
                  <TextInput
                    style={styles.multiplierInput}
                    value={multiplierRaw}
                    onChangeText={(v) => setMultiplierRaw(v.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
                    placeholder="2"
                    placeholderTextColor={colors.textMuted}
                    maxLength={2}
                  />
                  <Text style={styles.multiplierSuffix}>× highest hand</Text>
                </View>

                <View style={styles.settingsDivider} />

                <View style={styles.toggleRow}>
                  <View style={styles.toggleText}>
                    <Text style={styles.settingsLabel}>Declarer win bonus</Text>
                    <Text style={styles.settingsHintTight}>
                      A winning declarer scores minus their hand total instead of 0.
                    </Text>
                  </View>
                  <Switch
                    value={winBonus}
                    onValueChange={(v) => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setWinBonus(v);
                    }}
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor={colors.onAccent}
                  />
                </View>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Button
              label={`Start Game  (${filledPlayers.length} players)`}
              onPress={startGame}
              disabled={filledPlayers.length < 2}
              style={styles.startBtn}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  scroll: { flex: 1 },
  container: { padding: spacing.md, paddingTop: spacing.lg },
  heading: { fontSize: 26, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.lg },
  deckHint: {
    backgroundColor: colors.accent + '22',
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  deckHintText: { fontSize: 14, color: colors.accent, fontWeight: '600' },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  playerIndex: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerIndexText: { fontSize: 14, fontWeight: '700', color: colors.textSecondary },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.textPrimary,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  removeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.danger + '22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeIcon: { fontSize: 13, color: colors.danger, fontWeight: '700' },
  addBtn: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  addBtnText: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  settings: {
    marginTop: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  settingsHeading: { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.md },
  settingsLabel: {
    fontSize: 13, fontWeight: '700', color: colors.textMuted,
    textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4,
  },
  settingsHint: { fontSize: 13, color: colors.textMuted, marginBottom: spacing.sm },
  multiplierRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  multiplierInput: {
    width: 64,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  multiplierSuffix: { fontSize: 14, color: colors.textSecondary, fontWeight: '600' },
  settingsDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  toggleText: { flex: 1 },
  settingsHintTight: { fontSize: 13, color: colors.textMuted },
  footer: { padding: spacing.md, paddingBottom: spacing.lg },
  startBtn: { width: '100%' },
});
