import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, KeyboardAvoidingView, Platform, Pressable
} from 'react-native';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { radius, spacing, type ThemeColors } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/use-theme';
import { confirmAction } from '@/lib/confirm';
import { useGameStore } from '@/lib/store';
import { computeRoundScores, getCumulatives, isDeclarerWin, signed } from '@/lib/scoring';
import { Button } from '@/components/Button';

export default function RoundScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { id, roundId } = useLocalSearchParams<{ id: string; roundId?: string }>();
  const router = useRouter();
  const game = useGameStore((s) => s.getGame(id));
  const addRound = useGameStore((s) => s.addRound);
  const updateRound = useGameStore((s) => s.updateRound);
  const deleteRound = useGameStore((s) => s.deleteRound);

  const editingRound = roundId ? game?.rounds.find((r) => r.id === roundId) : undefined;

  const [declarerId, setDeclarerId] = useState<string | null>(editingRound?.declarerId ?? null);
  const [totals, setTotals] = useState<Record<string, string>>(() =>
    editingRound
      ? Object.fromEntries(editingRound.entries.map((e) => [e.playerId, String(e.handTotal)]))
      : {}
  );

  if (!game) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.textSecondary }}>Game not found</Text>
      </View>
    );
  }

  const roundIndex = editingRound ? game.rounds.findIndex((r) => r.id === editingRound.id) : -1;

  // Editing keeps the exact roster the round was played with, even if players
  // have since left or joined.
  const activePlayers = editingRound
    ? editingRound.entries
        .map((e) => game.players.find((p) => p.id === e.playerId))
        .filter((p): p is NonNullable<typeof p> => !!p)
    : game.players.filter((p) => p.active !== false);

  const setTotal = (playerId: string, val: string) => {
    setTotals((t) => ({ ...t, [playerId]: val.replace(/[^0-9]/g, '') }));
  };

  // Live preview — only compute when all entries are filled and declarer is set
  const allFilled = activePlayers.every(
    (p) => totals[p.id] !== undefined && totals[p.id] !== ''
  );

  const entries = useMemo(() => {
    if (!allFilled) return null;
    return activePlayers.map((p) => ({
      playerId: p.id,
      handTotal: parseInt(totals[p.id], 10),
    }));
  }, [activePlayers, totals, allFilled]);

  const preview = useMemo(() => {
    if (!declarerId || !entries) return null;
    try {
      const priorRounds = roundIndex >= 0 ? game.rounds.slice(0, roundIndex) : game.rounds;
      const prevCumulatives = getCumulatives(priorRounds, activePlayers);
      return computeRoundScores({
        entries, declarerId, previousCumulatives: prevCumulatives,
        lossMultiplier: game.lossMultiplier, declareWinBonus: game.declareWinBonus,
      });
    } catch {
      return null;
    }
  }, [declarerId, entries, game, roundIndex]);

  const previewMap = useMemo(() => {
    if (!preview) return {};
    return Object.fromEntries(preview.map((s) => [s.playerId, s]));
  }, [preview]);

  const declarerPreview = declarerId ? previewMap[declarerId] : null;
  const declarerWon = declarerId && entries ? isDeclarerWin(entries, declarerId) : null;

  const canConfirm = !!declarerId && allFilled;

  const handleConfirm = () => {
    if (!declarerId || !entries) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (editingRound) updateRound(game.id, editingRound.id, declarerId, entries);
    else addRound(game.id, declarerId, entries);
    router.back();
  };

  const handleDelete = () => {
    if (!editingRound) return;
    confirmAction(
      `Delete Round ${roundIndex + 1}?`,
      'Later rounds will be renumbered and every total recalculated.',
      'Delete',
      () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        deleteRound(game.id, editingRound.id);
        router.back();
      },
      true
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: editingRound ? `Edit Round ${roundIndex + 1}` : 'Enter Round',
          headerRight: editingRound
            ? () => (
                <Pressable onPress={handleDelete} hitSlop={8}>
                  <Ionicons name="trash-outline" size={22} color={colors.danger} />
                </Pressable>
              )
            : undefined,
        }}
      />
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
            {/* Declarer selection */}
            <Text style={styles.sectionLabel}>Who declared?</Text>
            <View style={styles.declarerRow}>
              {activePlayers.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={[
                    styles.declarerChip,
                    declarerId === p.id && styles.declarerChipActive,
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setDeclarerId(p.id);
                  }}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.declarerChipText,
                      declarerId === p.id && styles.declarerChipTextActive,
                    ]}
                  >
                    {p.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Hand totals */}
            <Text style={[styles.sectionLabel, { marginTop: spacing.lg }]}>Hand totals</Text>
            <Text style={styles.hint}>J=0  ·  A=1  ·  2–10=face  ·  Q/K=10</Text>

            {activePlayers.map((p) => {
              const ps = previewMap[p.id];
              const isDeclarer = p.id === declarerId;
              return (
                <View key={p.id} style={styles.entryRow}>
                  <View style={styles.entryLeft}>
                    <Text style={[styles.entryName, isDeclarer && styles.entryNameDeclarer]}>
                      {p.name}{isDeclarer ? ' 🎯' : ''}
                    </Text>
                    {ps && (
                      <View style={styles.previewPill}>
                        <Text style={[
                          styles.previewDelta,
                          ps.roundScore <= 0 ? styles.green : undefined,
                          isDeclarer && !declarerWon ? styles.red : undefined,
                        ]}>
                          {signed(ps.roundScore)} → {ps.cumulativeScore}
                        </Text>
                      </View>
                    )}
                  </View>
                  <TextInput
                    style={[
                      styles.totalInput,
                      isDeclarer && styles.totalInputDeclarer,
                    ]}
                    value={totals[p.id] ?? ''}
                    onChangeText={(v) => setTotal(p.id, v)}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    maxLength={3}
                  />
                </View>
              );
            })}

            {/* Live result summary */}
            {preview && declarerWon !== null && (
              <View style={[styles.resultBanner, declarerWon ? styles.resultWin : styles.resultLose]}>
                <Text style={[styles.resultText, declarerWon ? styles.resultWinText : styles.resultLoseText]}>
                  {declarerWon
                    ? `✅ ${game.players.find((p) => p.id === declarerId)?.name} wins the declare!${
                        declarerPreview && declarerPreview.roundScore < 0
                          ? ` Bonus: ${declarerPreview.roundScore} pts`
                          : ''
                      }`
                    : `❌ ${game.players.find((p) => p.id === declarerId)?.name} loses the declare — penalty: ${declarerPreview?.roundScore} pts`}
                </Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Button
              label={editingRound ? 'Save Changes' : 'Confirm Round'}
              onPress={handleConfirm}
              disabled={!canConfirm}
              style={styles.confirmBtn}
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
  container: { padding: spacing.md, paddingBottom: 20 },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  hint: { fontSize: 12, color: colors.textMuted, marginBottom: spacing.sm, marginTop: -4 },
  declarerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  declarerChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  declarerChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  declarerChipText: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  declarerChipTextActive: { color: colors.onAccent },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  entryLeft: { flex: 1 },
  entryName: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  entryNameDeclarer: { color: colors.primaryLight },
  previewPill: { marginTop: 2 },
  previewDelta: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  green: { color: colors.success },
  red: { color: colors.danger },
  totalInput: {
    width: 72,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  totalInputDeclarer: { borderColor: colors.primary },
  resultBanner: {
    marginTop: spacing.md,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  resultWin: { backgroundColor: colors.success + '20' },
  resultLose: { backgroundColor: colors.danger + '20' },
  resultText: { fontSize: 15, fontWeight: '700', textAlign: 'center' },
  resultWinText: { color: colors.success },
  resultLoseText: { color: colors.danger },
  footer: { padding: spacing.md, paddingBottom: spacing.lg },
  confirmBtn: { width: '100%' },
});
