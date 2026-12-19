import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { useCallback, useRef, useState } from 'react';
import { computeResult } from '../chess/result';
import { applyMove, piecesFromChess } from '../chess/tracking';
import type { GameResult, LegalTarget, PieceItem } from '../chess/types';

export function useChessGame() {
  const [chess] = useState(() => new Chess());
  const idRef = useRef(1);
  const [pieces, setPieces] = useState<PieceItem[]>(() =>
    piecesFromChess(chess, idRef),
  );
  const [history, setHistory] = useState<Move[]>([]);
  const [manualResult, setManualResult] = useState<GameResult | null>(null);
  const [gameKey, setGameKey] = useState(0);

  const turn: Color = chess.turn();
  const result = manualResult ?? computeResult(chess);
  const inCheck = chess.isCheck();
  const checkSquare: Square | null = inCheck
    ? (pieces.find((p) => p.type === 'k' && p.color === turn)?.square ?? null)
    : null;
  const lastMove = history.length ? history[history.length - 1] : null;

  const getLegalTargets = useCallback(
    (from: Square): LegalTarget[] => {
      const seen = new Map<Square, LegalTarget>();
      for (const m of chess.moves({ square: from, verbose: true })) {
        seen.set(m.to, {
          square: m.to,
          capture: m.flags.includes('c') || m.flags.includes('e'),
        });
      }
      return Array.from(seen.values());
    },
    [chess],
  );

  const needsPromotion = useCallback(
    (from: Square, to: Square): boolean =>
      chess
        .moves({ square: from, verbose: true })
        .some((m) => m.to === to && Boolean(m.promotion)),
    [chess],
  );

  const play = useCallback(
    (from: Square, to: Square, promotion?: PieceSymbol): Move | null => {
      if (manualResult || computeResult(chess)) return null;
      try {
        const move = chess.move({ from, to, promotion });
        setPieces((prev) => applyMove(prev, move));
        setHistory((h) => [...h, move]);
        return move;
      } catch {
        return null;
      }
    },
    [chess, manualResult],
  );

  const resign = useCallback((loser: Color) => {
    setManualResult({
      outcome: 'resign',
      winner: loser === 'w' ? 'b' : 'w',
    });
  }, []);

  const agreeDraw = useCallback(() => {
    setManualResult({ outcome: 'agreement', winner: null });
  }, []);

  const undo = useCallback(() => {
    const undone = chess.undo();
    if (!undone) return;
    setHistory((h) => h.slice(0, -1));
    setPieces(piecesFromChess(chess, idRef));
    setManualResult(null);
    setGameKey((k) => k + 1);
  }, [chess]);

  const reset = useCallback(() => {
    chess.reset();
    setHistory([]);
    setPieces(piecesFromChess(chess, idRef));
    setManualResult(null);
    setGameKey((k) => k + 1);
  }, [chess]);

  return {
    pieces,
    history,
    turn,
    result,
    inCheck,
    checkSquare,
    lastMove,
    gameKey,
    getLegalTargets,
    needsPromotion,
    play,
    resign,
    agreeDraw,
    undo,
    reset,
  };
}
