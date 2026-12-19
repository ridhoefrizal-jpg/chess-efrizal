import type { Color, PieceSymbol } from 'chess.js';
import { Modal } from '../ui/Modal';
import { PieceSvg } from './PieceSvg';

const CHOICES: { type: PieceSymbol; label: string }[] = [
  { type: 'q', label: 'Menteri' },
  { type: 'r', label: 'Benteng' },
  { type: 'b', label: 'Gajah' },
  { type: 'n', label: 'Kuda' },
];

interface PromotionDialogProps {
  open: boolean;
  color: Color;
  onChoose: (piece: PieceSymbol) => void;
  onCancel: () => void;
}

export function PromotionDialog({
  open,
  color,
  onChoose,
  onCancel,
}: PromotionDialogProps) {
  return (
    <Modal open={open} title="Promosi bidak" onClose={onCancel}>
      <p className="mb-4 text-charcoal/80">Pilih bidak pengganti pion.</p>
      <div className="grid grid-cols-4 gap-2">
        {CHOICES.map((c) => (
          <button
            key={c.type}
            type="button"
            onClick={() => onChoose(c.type)}
            className="flex touch-manipulation flex-col items-center rounded-xl bg-board-dark p-2 transition-colors hover:bg-board-dark/80"
          >
            <span className="block h-14 w-14">
              <PieceSvg type={c.type} color={color} />
            </span>
            <span className="mt-1 text-xs text-ivory">{c.label}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
