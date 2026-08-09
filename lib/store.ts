import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Game, Player, Round, RoundEntry } from './types';
import { computeRoundScores, getCumulatives, isDeclarerWin, recomputeRounds } from './scoring';
import { reorderSeats } from './dealer';

interface GameStore {
  games: Game[];
  createGame: (playerNames: string[], lossMultiplier?: number, declareWinBonus?: boolean) => string;
  addRound: (gameId: string, declarerId: string, entries: RoundEntry[]) => void;
  updateRound: (gameId: string, roundId: string, declarerId: string, entries: RoundEntry[]) => void;
  deleteRound: (gameId: string, roundId: string) => void;
  completeGame: (gameId: string) => void;
  deleteGame: (gameId: string) => void;
  getGame: (gameId: string) => Game | undefined;
  renamePlayer: (gameId: string, playerId: string, name: string) => void;
  addPlayer: (gameId: string, name: string, startingScore?: number) => void;
  removePlayer: (gameId: string, playerId: string) => void;
  movePlayer: (gameId: string, playerId: string, direction: 'up' | 'down') => void;
}

function uuid(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      games: [],

      createGame: (playerNames, lossMultiplier, declareWinBonus) => {
        const id = uuid();
        const players: Player[] = playerNames.map((name) => ({ id: uuid(), name: name.trim() }));
        const game: Game = {
          id, players, rounds: [], status: 'active', createdAt: Date.now(),
          lossMultiplier, declareWinBonus: declareWinBonus ?? true,
        };
        set((s) => ({ games: [game, ...s.games] }));
        return id;
      },

      addRound: (gameId, declarerId, entries) => {
        set((s) => ({
          games: s.games.map((g) => {
            if (g.id !== gameId) return g;
            const prevCumulatives = getCumulatives(g.rounds, g.players);
            const scores = computeRoundScores({
              entries, declarerId, previousCumulatives: prevCumulatives,
              lossMultiplier: g.lossMultiplier, declareWinBonus: g.declareWinBonus,
            });
            const round: Round = {
              id: uuid(), declarerId, entries, scores,
              declarerWon: isDeclarerWin(entries, declarerId),
            };
            return { ...g, rounds: [...g.rounds, round] };
          }),
        }));
      },

      updateRound: (gameId, roundId, declarerId, entries) => {
        set((s) => ({
          games: s.games.map((g) => {
            if (g.id !== gameId) return g;
            const rounds = g.rounds.map((r) =>
              r.id === roundId ? { ...r, declarerId, entries } : r
            );
            return { ...g, rounds: recomputeRounds(rounds, g.players, g) };
          }),
        }));
      },

      deleteRound: (gameId, roundId) => {
        set((s) => ({
          games: s.games.map((g) => {
            if (g.id !== gameId) return g;
            const rounds = g.rounds.filter((r) => r.id !== roundId);
            return { ...g, rounds: recomputeRounds(rounds, g.players, g) };
          }),
        }));
      },

      renamePlayer: (gameId, playerId, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((s) => ({
          games: s.games.map((g) =>
            g.id !== gameId
              ? g
              : { ...g, players: g.players.map((p) => (p.id === playerId ? { ...p, name: trimmed } : p)) }
          ),
        }));
      },

      addPlayer: (gameId, name, startingScore) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((s) => ({
          games: s.games.map((g) =>
            g.id !== gameId
              ? g
              : { ...g, players: [...g.players, { id: uuid(), name: trimmed, startingScore }] }
          ),
        }));
      },

      removePlayer: (gameId, playerId) => {
        set((s) => ({
          games: s.games.map((g) =>
            g.id !== gameId
              ? g
              : { ...g, players: g.players.map((p) => (p.id === playerId ? { ...p, active: false } : p)) }
          ),
        }));
      },

      movePlayer: (gameId, playerId, direction) => {
        set((s) => ({
          games: s.games.map((g) =>
            g.id !== gameId ? g : { ...g, players: reorderSeats(g.players, playerId, direction) }
          ),
        }));
      },

      completeGame: (gameId) => {
        set((s) => ({
          games: s.games.map((g) =>
            g.id === gameId ? { ...g, status: 'completed', completedAt: Date.now() } : g
          ),
        }));
      },

      deleteGame: (gameId) => {
        set((s) => ({ games: s.games.filter((g) => g.id !== gameId) }));
      },

      getGame: (gameId) => get().games.find((g) => g.id === gameId),
    }),
    {
      name: 'declare-games',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      migrate: (persisted: any) => ({
        ...persisted,
        games: (persisted?.games ?? []).map((g: Game) => ({
          ...g,
          rounds: g.rounds.map((r) => ({
            ...r,
            declarerWon: isDeclarerWin(r.entries, r.declarerId),
          })),
        })),
      }),
    }
  )
);
