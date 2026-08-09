import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { radius, spacing, type ThemeColors } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/use-theme';
import { confirmAction } from '@/lib/confirm';
import { useJudgementStore } from '@/lib/judgement-store';
import { Button } from '@/components/Button';

export default function EditPlayersScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const session = useJudgementStore((s) => s.getSession(id));
  const renamePlayer = useJudgementStore((s) => s.renamePlayer);
  const addPlayer = useJudgementStore((s) => s.addPlayer);
  const removePlayer = useJudgementStore((s) => s.removePlayer);
  const movePlayer = useJudgementStore((s) => s.movePlayer);

  const [names, setNames] = useState<Record<string, string>>({});
  const [newName, setNewName] = useState('');
  const [newScore, setNewScore] = useState('');

  if (!session) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundText}>Session not found</Text>
      </View>
    );
  }

  const activePlayers = session.players.filter((p) => p.active !== false);
  const inactivePlayers = session.players.filter((p) => p.active === false);

  const nameFor = (playerId: string, fallback: string) => names[playerId] ?? fallback;

  const commitRename = (playerId: string, fallback: string) => {
    const value = nameFor(playerId, fallback).trim();
    if (value && value !== fallback) renamePlayer(session.id, playerId, value);
  };

  const handleRemove = (playerId: string, name: string) => {
    if (activePlayers.length <= 2) {
      confirmAction('Can’t Remove', 'A session needs at least 2 active players. Start a new session if you need fewer.', 'OK', () => {});
      return;
    }
    confirmAction(
      `Remove ${name}?`,
      'They’ll be hidden from future games, but their past scores stay in the history.',
      'Remove',
      () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        removePlayer(session.id, playerId);
      },
      true
    );
  };

  const handleMove = (playerId: string, direction: 'up' | 'down') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    movePlayer(session.id, playerId, direction);
  };

  const handleAdd = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const startingScore = newScore.trim() ? parseInt(newScore, 10) : undefined;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    addPlayer(session.id, trimmed, startingScore);
    setNewName('');
    setNewScore('');
  };

  const goStartNewSession = () => {
    router.push('/judgement/new');
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Edit Players' }} />
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={88}
        >
          <ScrollView style={styles.scroll} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
            <Text style={styles.sectionLabel}>Players</Text>
            <Text style={styles.orderHint}>Order sets the seating, so it drives the deal rotation and bidding order.</Text>
            {activePlayers.map((p, i) => (
              <View key={p.id} style={styles.playerRow}>
                <View style={styles.orderBtns}>
                  <TouchableOpacity
                    onPress={() => handleMove(p.id, 'up')}
                    disabled={i === 0}
                    style={[styles.orderBtn, i === 0 && styles.orderBtnDisabled]}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.orderIcon}>▲</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleMove(p.id, 'down')}
                    disabled={i === activePlayers.length - 1}
                    style={[styles.orderBtn, i === activePlayers.length - 1 && styles.orderBtnDisabled]}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.orderIcon}>▼</Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={styles.input}
                  value={nameFor(p.id, p.name)}
                  onChangeText={(t) => setNames((n) => ({ ...n, [p.id]: t }))}
                  onEndEditing={() => commitRename(p.id, p.name)}
                  onSubmitEditing={() => commitRename(p.id, p.name)}
                  placeholderTextColor={colors.textMuted}
                  maxLength={20}
                />
                <TouchableOpacity
                  onPress={() => handleRemove(p.id, p.name)}
                  style={styles.removeBtn}
                  activeOpacity={0.7}
                >
                  <Text style={styles.removeIcon}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}

            {inactivePlayers.length > 0 && (
              <>
                <Text style={[styles.sectionLabel, { marginTop: spacing.lg }]}>Left the session</Text>
                {inactivePlayers.map((p) => (
                  <View key={p.id} style={styles.inactiveRow}>
                    <Text style={styles.inactiveName}>{p.name}</Text>
                    <Text style={styles.inactiveTag}>left</Text>
                  </View>
                ))}
              </>
            )}

            <Text style={[styles.sectionLabel, { marginTop: spacing.lg }]}>Add a Player</Text>
            <View style={styles.addRow}>
              <TextInput
                style={styles.input}
                value={newName}
                onChangeText={setNewName}
                placeholder="Player name"
                placeholderTextColor={colors.textMuted}
                maxLength={20}
              />
            </View>
            <View style={styles.addRow}>
              <TextInput
                style={[styles.input, styles.scoreInput]}
                value={newScore}
                onChangeText={(v) => setNewScore(v.replace(/[^0-9]/g, ''))}
                placeholder="Starting score (optional, default 0)"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
              />
            </View>
            <TouchableOpacity style={styles.addBtn} onPress={handleAdd} activeOpacity={0.7} disabled={!newName.trim()}>
              <Text style={styles.addBtnText}>＋  Add Player</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.newGameLink} onPress={goStartNewSession} activeOpacity={0.7}>
              <Text style={styles.newGameLinkText}>Prefer a clean slate? Start a New Session →</Text>
            </TouchableOpacity>
          </ScrollView>

          <View style={styles.footer}>
            <Button label="Done" onPress={() => router.back()} style={styles.doneBtn} />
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
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  notFoundText: { color: colors.textSecondary },
  sectionLabel: {
    fontSize: 13, fontWeight: '700', color: colors.textMuted,
    textTransform: 'uppercase', letterSpacing: 1, marginBottom: spacing.sm,
  },
  orderHint: { fontSize: 12, color: colors.textMuted, marginBottom: spacing.sm, marginTop: -4 },
  orderBtns: { gap: 2 },
  orderBtn: {
    width: 30, height: 20, borderRadius: 6,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center', justifyContent: 'center',
  },
  orderBtnDisabled: { opacity: 0.25 },
  orderIcon: { fontSize: 9, color: colors.textSecondary },
  playerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, gap: spacing.sm },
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
  scoreInput: { fontSize: 15 },
  removeBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: colors.danger + '22',
    alignItems: 'center', justifyContent: 'center',
  },
  removeIcon: { fontSize: 13, color: colors.danger, fontWeight: '700' },
  inactiveRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 10, paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceAlt, borderRadius: radius.md, marginBottom: spacing.sm,
  },
  inactiveName: { fontSize: 15, color: colors.textMuted, textDecorationLine: 'line-through' },
  inactiveTag: { fontSize: 11, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase' },
  addRow: { marginBottom: spacing.sm },
  addBtn: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  addBtnText: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  newGameLink: { marginTop: spacing.lg, alignItems: 'center', paddingVertical: 6 },
  newGameLinkText: { fontSize: 14, color: colors.primary, fontWeight: '600' },
  footer: { padding: spacing.md, paddingBottom: spacing.lg },
  doneBtn: { width: '100%' },
});
