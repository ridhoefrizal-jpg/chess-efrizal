import { useState } from 'react';
import { useGameRecorder, pickWinner } from '../history/history';
import type { Color, PieceSymbol, Square } from 'chess.js';
import { ArrowUpDown, Flag, Handshake, RotateCcw, Undo2 } from 'lucide-react';
import { Board } from '../components/board/Board';
import { MoveList } from '../components/board/MoveList';
import { PromotionPicker } from '../components/board/PromotionPicker';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { COLOR_NAME, describeResult } from '../chess/result';
import type { PieceItem } from '../chess/types';
import { useChessGame } from '../hooks/useChessGame';
import { cn } from '../utils/cn';
import { AnalysisPanel } from '../components/analysis/AnalysisPanel';

function PlayerBar({ color, active }: { color: Color; active: boolean }) {
  return (
    <div className="flex items-center gap-3 px-1">
      <span
        className={cn(
          'h-3 w-3 rounded-full border',
          color === 'w' ? 'border-ivory bg-ivory' : 'border-stone bg-charcoal',
        )}
      />
      <span className="text-sm font-medium">{COLOR_NAME[color]}</span>
      {active && (
        <span className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-medium text-forest">
          Giliran
        </span>
      )}
    </div>
  );
}

export function LocalGame() {
  const game = useChessGame();
  useGameRecorder({
  mode: 'local',
  moves: game.history.map((m) => m.san),
  ended: game.result !== null,
  me: null,
  opponent: 'Dua pemain',
  hints: { winnerHint: pickWinner(game.result) },
});
  const [orientation, setOrientation] = useState<Color>('w');
  const [promo, setPromo] = useState<{
    from: Square;
    to: Square;
    color: Color;
  } | null>(null);
  const [confirm, setConfirm] = useState<'resign' | 'draw' | null>(null);

  const over = game.result !== null;
  const top: Color = orientation === 'w' ? 'b' : 'w';
  const bottom: Color = orientation;

  const handleMove = (from: Square, to: Square): boolean => {
    if (game.needsPromotion(from, to)) {
      setPromo({ from, to, color: game.turn });
      return false;
    }
    return game.play(from, to) !== null;
  };

  const choosePromotion = (piece: PieceSymbol) => {
    if (promo) game.play(promo.from, promo.to, piece);
    setPromo(null);
  };

  const doConfirm = () => {
    if (confirm === 'resign') game.resign(game.turn);
    if (confirm === 'draw') game.agreeDraw();
    setConfirm(null);
  };

  const statusText = game.result
    ? describeResult(game.result)
    : game.inCheck
      ? `Skak! Giliran ${COLOR_NAME[game.turn]}`
      : `Giliran ${COLOR_NAME[game.turn]}`;

  return (
    <div className="mx-auto max-w-xl animate-rise space-y-3">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-gold">
          Local Multiplayer
        </p>
        <h1 className="mt-1 text-3xl font-semibold">Dua pemain, satu perangkat</h1>
      </div>

      <PlayerBar color={top} active={!over && game.turn === top} />

      <div className="rounded-xl border border-gold/20 bg-olive p-2 shadow-xl shadow-black/30">
        <div className="relative mx-auto w-full max-w-[min(100%,75vh)]">
          <Board
            pieces={game.pieces}
            orientation={orientation}
            gameKey={game.gameKey}
            lastMove={game.lastMove}
            checkSquare={game.checkSquare}
            checkmate={game.result?.outcome === 'checkmate'}
            canMovePiece={(p: PieceItem) =>
              !over && promo === null && p.color === game.turn
            }
            getLegalTargets={game.getLegalTargets}
            onMove={handleMove}
          />
          {promo && (
            <PromotionPicker
              square={promo.to}
              color={promo.color}
              orientation={orientation}
              onChoose={choosePromotion}
              onCancel={() => setPromo(null)}
            />
          )}
        </div>
      </div>

      <PlayerBar color={bottom} active={!over && game.turn === bottom} />

      <Card tone={over ? 'ivory' : 'olive'} className="py-4">
        <p
          className={cn(
            'font-serif text-xl font-semibold',
            over ? 'text-charcoal' : 'text-ivory',
          )}
        >
          {statusText}
        </p>
        {over && (
          <div className="mt-3">
            <Button onClick={game.reset}>Main lagi</Button>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Button onClick={game.reset} className="col-span-2 sm:col-span-1">
          <RotateCcw size={16} /> Baru
        </Button>
        <Button
          variant="secondary"
          onClick={game.undo}
          disabled={game.history.length === 0}
        >
          <Undo2 size={16} /> Undo
        </Button>
        <Button
          variant="secondary"
          onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
        >
          <ArrowUpDown size={16} /> Putar
        </Button>
        <Button
          variant="secondary"
          onClick={() => setConfirm('draw')}
          disabled={over || game.history.length === 0}
        >
          <Handshake size={16} /> Remis
        </Button>
        <Button
          variant="secondary"
          onClick={() => setConfirm('resign')}
          disabled={over || game.history.length === 0}
        >
          <Flag size={16} /> Menyerah
        </Button>
      </div>

      <Card>
        <h2 className="mb-3 text-xl font-semibold">Langkah</h2>
        <MoveList moves={game.history.map((m) => m.san)} />
      </Card>

            <AnalysisPanel history={game.history} />

      <Modal
        open={confirm !== null}
        title={confirm === 'resign' ? 'Menyerah?' : 'Tawaran remis'}
        onClose={() => setConfirm(null)}
      >
        <p>
          {confirm === 'resign'
            ? `${COLOR_NAME[game.turn]} (yang sedang jalan) menyerah dan lawan menang?`
            : 'Apakah kedua pemain setuju mengakhiri permainan dengan remis?'}
        </p>
        <div className="mt-5 flex gap-3">
          <Button onClick={doConfirm}>Ya</Button>
          <Button variant="ghost" onClick={() => setConfirm(null)}>
            Batal
          </Button>
        </div>
      </Modal>
    </div>
  );
}
