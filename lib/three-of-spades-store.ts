import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TOSSession, TOSPlayer, TOSGame, TOSPendingGame, Suit, PartnerCard } from './three-of-spades-types';
import { computeTOSScores, getTOSCumulatives, getDealerIndex, recomputeTOSGames } from './three-of-spades-scoring';
import { getDealerId, reorderSeats } from './dealer';

export interface TOSGameInput {
  bidderId: string;
  finalBid: number;
  trumpSuit: Suit;
  partnerCards: PartnerCard[];
  partnerPlayerIds: string[];
  biddingTeamPoints: number;
}

interface TOSStore {
  sessions: TOSSession[];
  createSession: (playerNames: string[], firstDealerIndex: number, totalPoints?: number, minBid?: number, partnersNeeded?: number) => string;
  startGame: (sessionId: string, bidderId: string, finalBid: number, trumpSuit: Suit, partnerCards: PartnerCard[]) => void;
  finalizeGame: (sessionId: string, partnerPlayerIds: string[], biddingTeamPoints: number) => void;
  updateGame: (sessionId: string, gameIndex: number, input: TOSGameInput) => void;
  deleteGame: (sessionId: string, gameIndex: number) => void;
  cancelPendingGame: (sessionId: string) => void;
  completeSession: (sessionId: string) => void;
  deleteSession: (sessionId: string) => void;
  getSession: (sessionId: string) => TOSSession | undefined;
  renamePlayer: (sessionId: string, playerId: string, name: string) => void;
  addPlayer: (sessionId: string, name: string, startingScore?: number) => void;
  removePlayer: (sessionId: string, playerId: string) => void;
  movePlayer: (sessionId: string, playerId: string, direction: 'up' | 'down') => void;
}

function uuid(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export const useTOSStore = create<TOSStore>()(
  persist(
    (set, get) => ({
      sessions: [],

      createSession: (playerNames, firstDealerIndex, totalPoints, minBid, partnersNeeded) => {
        const id = uuid();
        const players: TOSPlayer[] = playerNames.map(name => ({ id: uuid(), name: name.trim() }));
        const session: TOSSession = {
          id,
          players,
          firstDealerIndex,
          firstDealerId: players[firstDealerIndex]?.id,
          twoDecks: players.length >= 6,
          games: [],
          status: 'active',
          createdAt: Date.now(),
          totalPoints,
          minBid,
          partnersNeeded,
        };
        set(s => ({ sessions: [session, ...s.sessions] }));
        return id;
      },

      startGame: (sessionId, bidderId, finalBid, trumpSuit, partnerCards) => {
        set(s => ({
          sessions: s.sessions.map(session => {
            if (session.id !== sessionId) return session;
            const gameIndex = session.games.length;
            const dealerIndex = getDealerIndex(session.firstDealerIndex, gameIndex, session.players.length);
            const dealerId = getDealerId(session.players, session.firstDealerId, session.firstDealerIndex, gameIndex);
            const pending: TOSPendingGame = { gameIndex, dealerIndex, dealerId, bidderId, finalBid, trumpSuit, partnerCards };
            return { ...session, pendingGame: pending };
          }),
        }));
      },

      finalizeGame: (sessionId, partnerPlayerIds, biddingTeamPoints) => {
        set(s => ({
          sessions: s.sessions.map(session => {
            if (session.id !== sessionId || !session.pendingGame) return session;
            const pending = session.pendingGame;
            const prevCumulatives = getTOSCumulatives(session.games, session.players);
            const scores = computeTOSScores(
              session.players,
              pending.bidderId,
              partnerPlayerIds,
              pending.finalBid,
              biddingTeamPoints,
              prevCumulatives,
            );
            const game: TOSGame = { ...pending, partnerPlayerIds, biddingTeamPoints, scores };
            return { ...session, games: [...session.games, game], pendingGame: undefined };
          }),
        }));
      },

      updateGame: (sessionId, gameIndex, input) => {
        set(s => ({
          sessions: s.sessions.map(session => {
            if (session.id !== sessionId) return session;
            const games = session.games.map(g =>
              g.gameIndex === gameIndex ? { ...g, ...input } : g
            );
            return { ...session, games: recomputeTOSGames(games, session.players) };
          }),
        }));
      },

      deleteGame: (sessionId, gameIndex) => {
        set(s => ({
          sessions: s.sessions.map(session => {
            if (session.id !== sessionId) return session;
            const games = session.games.filter(g => g.gameIndex !== gameIndex);
            return { ...session, games: recomputeTOSGames(games, session.players) };
          }),
        }));
      },

      cancelPendingGame: (sessionId) => {
        set(s => ({
          sessions: s.sessions.map(session =>
            session.id === sessionId ? { ...session, pendingGame: undefined } : session
          ),
        }));
      },

      completeSession: (sessionId) => {
        set(s => ({
          sessions: s.sessions.map(session =>
            session.id === sessionId
              ? { ...session, status: 'completed', completedAt: Date.now() }
              : session
          ),
        }));
      },

      deleteSession: (sessionId) => {
        set(s => ({ sessions: s.sessions.filter(session => session.id !== sessionId) }));
      },

      getSession: (sessionId) => get().sessions.find(s => s.id === sessionId),

      renamePlayer: (sessionId, playerId, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set(s => ({
          sessions: s.sessions.map(session =>
            session.id !== sessionId
              ? session
              : { ...session, players: session.players.map(p => (p.id === playerId ? { ...p, name: trimmed } : p)) }
          ),
        }));
      },

      addPlayer: (sessionId, name, startingScore) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set(s => ({
          sessions: s.sessions.map(session =>
            session.id !== sessionId
              ? session
              : { ...session, players: [...session.players, { id: uuid(), name: trimmed, startingScore }] }
          ),
        }));
      },

      removePlayer: (sessionId, playerId) => {
        set(s => ({
          sessions: s.sessions.map(session =>
            session.id !== sessionId
              ? session
              : { ...session, players: session.players.map(p => (p.id === playerId ? { ...p, active: false } : p)) }
          ),
        }));
      },

      movePlayer: (sessionId, playerId, direction) => {
        set(s => ({
          sessions: s.sessions.map(session =>
            session.id !== sessionId
              ? session
              : { ...session, players: reorderSeats(session.players, playerId, direction) }
          ),
        }));
      },
    }),
    {
      name: 'three-of-spades-sessions',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      migrate: (persisted: any) => ({
        ...persisted,
        sessions: (persisted?.sessions ?? []).map((session: TOSSession) => ({
          ...session,
          firstDealerId: session.players[session.firstDealerIndex]?.id,
          games: session.games.map(g => ({
            ...g,
            dealerId: session.players[g.dealerIndex]?.id,
          })),
          ...(session.pendingGame
            ? {
                pendingGame: {
                  ...session.pendingGame,
                  dealerId: session.players[session.pendingGame.dealerIndex]?.id,
                },
              }
            : {}),
        })),
      }),
    }
  )
);
