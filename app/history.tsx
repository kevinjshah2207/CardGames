import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Pressable } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { radius, spacing, type ThemeColors } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/use-theme';
import { confirmAction } from '@/lib/confirm';
import { useGameStore } from '@/lib/store';
import { getLeaderboard } from '@/lib/scoring';
import { Game } from '@/lib/types';

export default function HistoryScreen() {
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const games = useGameStore((s) => s.games);
  const deleteGame = useGameStore((s) => s.deleteGame);

  const handleDelete = (gameId: string, label: string) => {
    confirmAction(`Delete ${label}?`, 'This cannot be undone.', 'Delete', () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      deleteGame(gameId);
    }, true);
  };

  return (
    <>
      <Stack.Screen options={{ title: 'History' }} />
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        {games.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>📜</Text>
            <Text style={styles.emptyText}>No games recorded yet</Text>
          </View>
        ) : (
          <FlatList
            data={games}
            keyExtractor={(g) => g.id}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <GameHistoryItem
                game={item}
                onPress={() => router.push(`/game/${item.id}`)}
                onDelete={() => handleDelete(item.id, item.players.map((p) => p.name).join(', '))}
              />
            )}
          />
        )}
      </SafeAreaView>
    </>
  );
}

function GameHistoryItem({ game, onPress, onDelete }: {
  game: Game;
  onPress: () => void;
  onDelete: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const lb = getLeaderboard(game.players, game.rounds);
  const winner = lb[0];
  const date = new Date(game.createdAt);

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.cardLeft}>
        <View style={styles.cardTopRow}>
          <Text style={styles.cardPlayers}>{game.players.map((p) => p.name).join(', ')}</Text>
          <View style={[styles.badge, game.status === 'active' ? styles.badgeActive : styles.badgeDone]}>
            <Text style={[styles.badgeText, game.status === 'active' ? styles.badgeActiveText : styles.badgeDoneText]}>
              {game.status === 'active' ? 'Active' : 'Done'}
            </Text>
          </View>
        </View>
        <Text style={styles.cardMeta}>
          {date.toLocaleDateString()} · {game.rounds.length} rounds
          {winner && game.rounds.length > 0 ? `  ·  🏆 ${winner.name} (${winner.total}pts)` : ''}
        </Text>
      </View>
      <Pressable style={styles.deleteBtn} hitSlop={6} onPress={onDelete}>
        <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
      </Pressable>
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  list: { padding: spacing.md, gap: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  deleteBtn: { paddingLeft: spacing.sm, paddingVertical: 4 },
  cardLeft: { flex: 1 },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  cardPlayers: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.textPrimary, marginRight: spacing.sm },
  badge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  badgeActive: { backgroundColor: colors.success + '22' },
  badgeDone: { backgroundColor: colors.border },
  badgeText: { fontSize: 12, fontWeight: '700' },
  badgeActiveText: { color: colors.success },
  badgeDoneText: { color: colors.textMuted },
  cardMeta: { fontSize: 13, color: colors.textSecondary },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  emptyIcon: { fontSize: 48 },
  emptyText: { fontSize: 16, color: colors.textSecondary },
});
