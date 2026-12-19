import type { Color, PieceSymbol, Square } from 'chess.js';

export interface PieceItem {
  id: number;
  type: PieceSymbol;
  color: Color;
  square: Square;
}

export interface LegalTarget {
  square: Square;
  capture: boolean;
}

export type GameOutcome =
  | 'checkmate'
  | 'stalemate'
  | 'insufficient'
  | 'threefold'
  | 'fifty-move'
  | 'resign'
  | 'agreement';

export interface GameResult {
  outcome: GameOutcome;
  winner: Color | null;
}
