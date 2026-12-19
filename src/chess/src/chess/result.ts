import type { Chess, Color } from 'chess.js';
import type { GameResult } from './types';

export const COLOR_NAME: Record<Color, string> = { w: 'Putih', b: 'Hitam' };

export function computeResult(chess: Chess): GameResult | null {
  if (chess.isCheckmate()) {
    return {
      outcome: 'checkmate',
      winner: chess.turn() === 'w' ? 'b' : 'w',
    };
  }
  if (chess.isStalemate()) return { outcome: 'stalemate', winner: null };
  if (chess.isInsufficientMaterial()) {
    return { outcome: 'insufficient', winner: null };
  }
  if (chess.isThreefoldRepetition()) {
    return { outcome: 'threefold', winner: null };
  }
  if (chess.isDraw()) return { outcome: 'fifty-move', winner: null };
  return null;
}

export function describeResult(result: GameResult): string {
  const winner = result.winner ? COLOR_NAME[result.winner] : '';
  switch (result.outcome) {
    case 'checkmate':
      return `Skakmat. ${winner} menang`;
    case 'stalemate':
      return 'Remis: stalemate (tidak ada langkah legal)';
    case 'insufficient':
      return 'Remis: material tidak cukup untuk skakmat';
    case 'threefold':
      return 'Remis: posisi berulang tiga kali';
    case 'fifty-move':
      return 'Remis: aturan 50 langkah';
    case 'resign':
      return `${winner} menang karena lawan menyerah`;
    case 'agreement':
      return 'Remis: disepakati kedua pemain';
  }
}
