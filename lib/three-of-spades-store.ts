import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TOSSession, TOSPlayer, TOSGame, TOSPendingGame, Suit, PartnerCard } from './three-of-spades-types';
import { computeTOSScores, getTOSCumulatives, getDealerIndex } from './three-of-spades-scoring';

interface TOSStore {
  sessions: TOSSession[];
  createSession: (playerNames: string[], firstDealerIndex: number, totalPoints?: number, minBid?: number, partnersNeeded?: number) => string;
  startGame: (sessionId: string, bidderId: string, finalBid: number, trumpSuit: Suit, partnerCards: PartnerCard[]) => void;
  finalizeGame: (sessionId: string, partnerPlayerIds: string[], biddingTeamPoints: number) => void;
  completeSession: (sessionId: string) => void;
  deleteSession: (sessionId: string) => void;
  getSession: (sessionId: string) => TOSSession | undefined;
  renamePlayer: (sessionId: string, playerId: string, name: string) => void;
  addPlayer: (sessionId: string, name: string, startingScore?: number) => void;
  removePlayer: (sessionId: string, playerId: string) => void;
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
            const pending: TOSPendingGame = { gameIndex, dealerIndex, bidderId, finalBid, trumpSuit, partnerCards };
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
    }),
    {
      name: 'three-of-spades-sessions',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
