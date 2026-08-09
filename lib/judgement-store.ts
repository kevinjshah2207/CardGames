import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { JudgementSession, JudgementPlayer, JudgementBid, JudgementHands, JudgementGame } from './judgement-types';
import {
  getGameSequence, getTrumpForGame, getDealerIndex,
  computeJudgementScores, getJudgementCumulatives, recomputeJudgementGames,
} from './judgement-scoring';
import { getDealerId, reorderSeats } from './dealer';

interface JudgementStore {
  sessions: JudgementSession[];
  createSession: (playerNames: string[], firstDealerIndex: number, startFromMax: boolean, exactBidBonus?: number) => string;
  addGame: (sessionId: string, bids: JudgementBid[], handsWon: JudgementHands[]) => void;
  updateGame: (sessionId: string, gameIndex: number, bids: JudgementBid[], handsWon: JudgementHands[]) => void;
  deleteLastGame: (sessionId: string) => void;
  deleteSession: (sessionId: string) => void;
  getSession: (sessionId: string) => JudgementSession | undefined;
  renamePlayer: (sessionId: string, playerId: string, name: string) => void;
  addPlayer: (sessionId: string, name: string, startingScore?: number) => void;
  removePlayer: (sessionId: string, playerId: string) => void;
  movePlayer: (sessionId: string, playerId: string, direction: 'up' | 'down') => void;
}

function uuid(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export const useJudgementStore = create<JudgementStore>()(
  persist(
    (set, get) => ({
      sessions: [],

      createSession: (playerNames, firstDealerIndex, startFromMax, exactBidBonus) => {
        const id = uuid();
        const players: JudgementPlayer[] = playerNames.map(name => ({
          id: uuid(),
          name: name.trim(),
        }));
        const maxCards = Math.floor(52 / players.length);
        const session: JudgementSession = {
          id,
          players,
          startFromMax,
          maxCards,
          firstDealerIndex,
          firstDealerId: players[firstDealerIndex]?.id,
          games: [],
          status: 'active',
          createdAt: Date.now(),
          exactBidBonus,
        };
        set(s => ({ sessions: [session, ...s.sessions] }));
        return id;
      },

      addGame: (sessionId, bids, handsWon) => {
        set(s => ({
          sessions: s.sessions.map(session => {
            if (session.id !== sessionId) return session;
            const gameIndex = session.games.length;
            const sequence = getGameSequence(session.startFromMax, session.maxCards);
            const cardCount = sequence[gameIndex];
            const trumpSuit = getTrumpForGame(gameIndex);
            const dealerIndex = getDealerIndex(session.firstDealerIndex, gameIndex, session.players.length);
            const dealerId = getDealerId(session.players, session.firstDealerId, session.firstDealerIndex, gameIndex);
            const prevCumulatives = getJudgementCumulatives(session.games, session.players);
            const scores = computeJudgementScores(bids, handsWon, prevCumulatives, session.exactBidBonus);
            const game: JudgementGame = { gameIndex, cardCount, trumpSuit, dealerIndex, dealerId, bids, handsWon, scores };
            const newGames = [...session.games, game];
            const done = newGames.length >= sequence.length;
            return {
              ...session,
              games: newGames,
              status: done ? 'completed' : 'active',
              ...(done ? { completedAt: Date.now() } : {}),
            };
          }),
        }));
      },

      updateGame: (sessionId, gameIndex, bids, handsWon) => {
        set(s => ({
          sessions: s.sessions.map(session => {
            if (session.id !== sessionId) return session;
            const games = session.games.map(g =>
              g.gameIndex === gameIndex ? { ...g, bids, handsWon } : g
            );
            return {
              ...session,
              games: recomputeJudgementGames(games, session.players, session.exactBidBonus),
            };
          }),
        }));
      },

      deleteLastGame: (sessionId) => {
        set(s => ({
          sessions: s.sessions.map(session => {
            if (session.id !== sessionId || session.games.length === 0) return session;
            const games = recomputeJudgementGames(
              session.games.slice(0, -1), session.players, session.exactBidBonus
            );
            return { ...session, games, status: 'active', completedAt: undefined };
          }),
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
      name: 'judgement-sessions',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      migrate: (persisted: any) => ({
        ...persisted,
        sessions: (persisted?.sessions ?? []).map((session: JudgementSession) => ({
          ...session,
          firstDealerId: session.players[session.firstDealerIndex]?.id,
          games: session.games.map(g => ({
            ...g,
            dealerId: session.players[g.dealerIndex]?.id,
          })),
        })),
      }),
    }
  )
);
