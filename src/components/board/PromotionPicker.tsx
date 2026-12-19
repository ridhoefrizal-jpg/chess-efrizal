import type { Color, PieceSymbol, Square } from 'chess.js';
import { squareToCoords } from '../../chess/squares';
import { PieceSvg } from './PieceSvg';

const CHOICES: { type: PieceSymbol; label: string }[] = [
  { type: 'q', label: 'Menteri' },
  { type: 'n', label: 'Kuda' },
  { type: 'r', label: 'Benteng' },
  { type: 'b', label: 'Gajah' },
];

interface PromotionPickerProps {
  square: Square;
  color: Color;
  orientation: Color;
  onChoose: (piece: PieceSymbol) => void;
  onCancel: () => void;
}

export function PromotionPicker({
  square,
  color,
  orientation,
  onChoose,
  onCancel,
}: PromotionPickerProps) {
  const { col, row } = squareToCoords(square, orientation);
  const dir = row < 4 ? 1 : -1;

  return (
    <div
      className="absolute inset-0 z-40 rounded-lg bg-black/55"
      onClick={onCancel}
    >
      {CHOICES.map((c, i) => (
        <button
          key={c.type}
          type="button"
          aria-label={c.label}
          onClick={(e) => {
            e.stopPropagation();
            onChoose(c.type);
          }}
          className="absolute flex touch-manipulation items-center justify-center rounded-md bg-board-dark ring-1 ring-gold/70"
          style={{
            left: `${col * 12.5}%`,
            top: `${(row + dir * i) * 12.5}%`,
            width: '12.5%',
            height: '12.5%',
          }}
        >
          <span className="block h-[90%] w-[90%]">
            <PieceSvg type={c.type} color={color} />
          </span>
        </button>
      ))}
    </div>
  );
}
