import type { Color, Square } from 'chess.js';

const FILES = 'abcdefgh';

export function squareToCoords(square: Square, orientation: Color) {
  const file = FILES.indexOf(square[0]);
  const rank = Number(square[1]);
  return orientation === 'w'
    ? { col: file, row: 8 - rank }
    : { col: 7 - file, row: rank - 1 };
}

export function coordsToSquare(
  col: number,
  row: number,
  orientation: Color,
): Square {
  const file = orientation === 'w' ? col : 7 - col;
  const rank = orientation === 'w' ? 8 - row : row + 1;
  return `${FILES[file]}${rank}` as Square;
}
