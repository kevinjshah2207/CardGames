import type { ThemeColors } from './theme';

export type Suit = 'spades' | 'diamonds' | 'clubs' | 'hearts';
export type Rank = 'A' | 'K' | 'Q' | 'J' | '10' | '9' | '8' | '7' | '6' | '5' | '4' | '3' | '2';

export const SUITS: Suit[] = ['spades', 'diamonds', 'clubs', 'hearts'];
export const RANKS: Rank[] = ['A', 'K', 'Q', 'J', '10', '9', '8', '7', '6', '5', '4', '3', '2'];

export const SUIT_LABEL: Record<Suit, string> = {
  spades: '♠ Spades',
  diamonds: '♦ Diamonds',
  clubs: '♣ Clubs',
  hearts: '♥ Hearts',
};

export const SUIT_SYMBOL: Record<Suit, string> = {
  spades: '♠',
  diamonds: '♦',
  clubs: '♣',
  hearts: '♥',
};

export function getSuitColor(suit: Suit, colors: ThemeColors): string {
  return suit === 'diamonds' || suit === 'hearts' ? colors.danger : colors.textPrimary;
}

export interface PartnerCard {
  rank: Rank;
  suit: Suit;
  copyPreference?: 'first' | 'second';
}

export function cardLabel(card: PartnerCard): string {
  return `${card.rank}${SUIT_SYMBOL[card.suit]}`;
}

export interface TOSPlayer {
  id: string;
  name: string;
  active?: boolean;
  startingScore?: number;
}

export interface TOSScore {
  playerId: string;
  gameScore: number;
  cumulativeScore: number;
}

export interface TOSPendingGame {
  gameIndex: number;
  dealerIndex: number;
  dealerId?: string;
  bidderId: string;
  finalBid: number;
  trumpSuit: Suit;
  partnerCards: PartnerCard[];
}

export interface TOSGame extends TOSPendingGame {
  partnerPlayerIds: string[];
  biddingTeamPoints: number;
  scores: TOSScore[];
}

export interface TOSSession {
  id: string;
  players: TOSPlayer[];
  firstDealerIndex: number;
  firstDealerId?: string;
  twoDecks: boolean;
  games: TOSGame[];
  pendingGame?: TOSPendingGame;
  status: 'active' | 'completed';
  createdAt: number;
  completedAt?: number;
  totalPoints?: number;
  minBid?: number;
  partnersNeeded?: number;
}
