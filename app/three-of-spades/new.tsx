import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { radius, spacing, type ThemeColors } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/use-theme';
import { useTOSStore } from '@/lib/three-of-spades-store';
import { TOTAL_POINTS, MIN_BID, getPartnersNeeded } from '@/lib/three-of-spades-scoring';
import { Button } from '@/components/Button';
import { Stepper } from '@/components/Stepper';

export default function NewTOSSession() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const createSession = useTOSStore((s) => s.createSession);

  const [players, setPlayers] = useState<string[]>(['', '']);
  const [firstDealerIndex, setFirstDealerIndex] = useState(0);
  const [totalPointsRaw, setTotalPointsRaw] = useState(String(TOTAL_POINTS));
  const [minBidRaw, setMinBidRaw] = useState(String(MIN_BID));
  const [partnersNeeded, setPartnersNeeded] = useState<number | null>(null);
  const inputRefs = useRef<(TextInput | null)[]>([]);

  const filledPlayers = players.filter((n) => n.trim().length > 0);

  const shuffleDealer = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setFirstDealerIndex(Math.floor(Math.random() * filledPlayers.length));
  };
  const showSettings = filledPlayers.length >= 2;
  const twoDecks = filledPlayers.length >= 6;

  const addPlayer = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPlayers((p) => [...p, '']);
    setTimeout(() => inputRefs.current[players.length]?.focus(), 100);
  };

  const removePlayer = (index: number) => {
    if (players.length <= 2) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPlayers((p) => p.filter((_, i) => i !== index));
    if (firstDealerIndex >= players.length - 1) setFirstDealerIndex(0);
  };

  const updatePlayer = (index: number, name: string) => {
    setPlayers((p) => p.map((n, i) => (i === index ? name : n)));
  };

  const totalPoints = parseInt(totalPointsRaw, 10) || TOTAL_POINTS;
  const minBid = parseInt(minBidRaw, 10) || MIN_BID;
  const suggestedPartners = filledPlayers.length >= 2 ? getPartnersNeeded(filledPlayers.length) : 0;
  const effectivePartners = partnersNeeded ?? suggestedPartners;
  const maxPartners = Math.max(0, filledPlayers.length - 1);

  const startSession = () => {
    if (filledPlayers.length < 2) return;
    const id = createSession(filledPlayers, firstDealerIndex, totalPoints, minBid, partnersNeeded ?? undefined);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace(`/three-of-spades/${id}`);
  };

  return (
    <>
      <Stack.Screen options={{ title: 'New Session' }} />
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={88}
        >
          <ScrollView style={styles.scroll} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
            <Text style={styles.heading}>Who's playing?</Text>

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

                {twoDecks && (
                  <View style={styles.twoDecksHint}>
                    <Text style={styles.twoDecksText}>♠♠  Two decks will be used ({filledPlayers.length} players)</Text>
                  </View>
                )}

                <View style={styles.labelRow}>
                  <Text style={styles.settingsLabel}>First Dealer</Text>
                  <TouchableOpacity onPress={shuffleDealer} activeOpacity={0.7} style={styles.shuffleBtn}>
                    <Ionicons name="shuffle" size={14} color={colors.primaryLight} />
                    <Text style={styles.shuffleText}>Random</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.chipRow}>
                  {filledPlayers.map((name, i) => (
                    <TouchableOpacity
                      key={i}
                      style={[styles.chip, firstDealerIndex === i && styles.chipActive]}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setFirstDealerIndex(i);
                      }}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.chipText, firstDealerIndex === i && styles.chipTextActive]}>
                        {name.trim()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.settingsLabel}>Points</Text>
                <View style={styles.pointsRow}>
                  <View style={styles.pointsField}>
                    <Text style={styles.pointsFieldLabel}>Total points</Text>
                    <TextInput
                      style={styles.pointsInput}
                      value={totalPointsRaw}
                      onChangeText={(v) => setTotalPointsRaw(v.replace(/[^0-9]/g, ''))}
                      keyboardType="number-pad"
                      placeholder={String(TOTAL_POINTS)}
                      placeholderTextColor={colors.textMuted}
                      maxLength={3}
                    />
                  </View>
                  <View style={styles.pointsField}>
                    <Text style={styles.pointsFieldLabel}>Min bid</Text>
                    <TextInput
                      style={styles.pointsInput}
                      value={minBidRaw}
                      onChangeText={(v) => setMinBidRaw(v.replace(/[^0-9]/g, ''))}
                      keyboardType="number-pad"
                      placeholder={String(MIN_BID)}
                      placeholderTextColor={colors.textMuted}
                      maxLength={3}
                    />
                  </View>
                </View>

                <Text style={styles.settingsLabel}>Partners</Text>
                <Text style={styles.pointsFieldLabel}>
                  Suggested for {filledPlayers.length} players: {suggestedPartners}
                </Text>
                <Stepper
                  value={Math.max(0, Math.min(effectivePartners, maxPartners))}
                  min={0}
                  max={maxPartners}
                  onChange={setPartnersNeeded}
                />
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Button
              label={`Start Session  (${filledPlayers.length} players)`}
              onPress={startSession}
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
  container: { padding: spacing.md, paddingTop: spacing.lg, paddingBottom: 20 },
  heading: { fontSize: 26, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.lg },
  playerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, gap: spacing.sm },
  playerIndex: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center', justifyContent: 'center',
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
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: colors.danger + '22',
    alignItems: 'center', justifyContent: 'center',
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
  twoDecksHint: {
    backgroundColor: colors.primary + '18',
    borderRadius: radius.sm,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  twoDecksText: { fontSize: 13, color: colors.primaryLight, fontWeight: '600' },
  settingsLabel: {
    fontSize: 13, fontWeight: '700', color: colors.textMuted,
    textTransform: 'uppercase', letterSpacing: 1,
    marginBottom: spacing.sm, marginTop: spacing.sm,
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  shuffleBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 6 },
  shuffleText: { fontSize: 12, fontWeight: '700', color: colors.primaryLight },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm },
  chip: {
    paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  chipTextActive: { color: colors.onAccent },
  pointsRow: { flexDirection: 'row', gap: spacing.md },
  pointsField: { flex: 1 },
  pointsFieldLabel: { fontSize: 12, color: colors.textMuted, marginBottom: 6 },
  pointsInput: {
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
  footer: { padding: spacing.md, paddingBottom: spacing.lg },
  startBtn: { width: '100%' },
});
