import type { Chess, Move, Square } from 'chess.js';
import type { PieceItem } from './types';

export function piecesFromChess(
  chess: Chess,
  idRef: { current: number },
): PieceItem[] {
  const out: PieceItem[] = [];
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell) {
        out.push({
          id: idRef.current++,
          type: cell.type,
          color: cell.color,
          square: cell.square,
        });
      }
    }
  }
  return out;
}

export function applyMove(pieces: PieceItem[], move: Move): PieceItem[] {
  const enPassant = move.flags.includes('e');
  const capturedSquare = (
    enPassant ? `${move.to[0]}${move.from[1]}` : move.to
  ) as Square;

  let next = move.captured
    ? pieces.filter((p) => p.square !== capturedSquare)
    : pieces;

  next = next.map((p) =>
    p.square === move.from
      ? { ...p, square: move.to, type: move.promotion ?? p.type }
      : p,
  );

  const kingSide = move.flags.includes('k');
  const queenSide = move.flags.includes('q');
  if (kingSide || queenSide) {
    const rank = move.color === 'w' ? '1' : '8';
    const rookFrom = `${kingSide ? 'h' : 'a'}${rank}` as Square;
    const rookTo = `${kingSide ? 'f' : 'd'}${rank}` as Square;
    next = next.map((p) =>
      p.square === rookFrom && p.type === 'r' ? { ...p, square: rookTo } : p,
    );
  }

  return next;
}
