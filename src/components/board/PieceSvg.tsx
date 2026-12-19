import type { Color, PieceSymbol } from 'chess.js';

interface PieceSvgProps {
  type: PieceSymbol;
  color: Color;
  className?: string;
}

export function PieceSvg({ type, color, className }: PieceSvgProps) {
  const fill = color === 'w' ? '#F7F3E8' : '#2B2F28';
  const stroke = color === 'w' ? '#242820' : '#10130F';
  const detail = color === 'w' ? '#242820' : '#D9D3C2';

  let shape;
  switch (type) {
    case 'p':
      shape = (
        <>
          <circle cx="22.5" cy="13.5" r="5.2" />
          <path d="M17.6 19.4h9.8c0 4.6 3.4 6.2 3.4 12.1H14.2c0-5.9 3.4-7.5 3.4-12.1z" />
          <path d="M11.5 38.5v-3.2c0-2 1.4-3.8 3.6-3.8h14.8c2.2 0 3.6 1.8 3.6 3.8v3.2z" />
        </>
      );
      break;
    case 'r':
      shape = (
        <>
          <path d="M12 12h4v3h3.5v-3h6v3H29v-3h4v8l-3 3v11H15V23l-3-3z" />
          <path d="M11 34h23v4.5H11z" />
        </>
      );
      break;
    case 'n':
      shape = (
        <>
          <path d="M12 38C12 31 15 28 19 25C21 23.5 21 22 19.5 21C18 22.5 16 23.5 14.5 23.5C12.5 23.5 10.5 22.5 10.5 20.5C10.5 18.5 14 14.5 17 11L17 7.5L20.5 9.5C24 8.5 28 9.5 31 13C35 18 36 28 34 38Z" />
          <path d="M10.5 35h24v3.5h-24z" />
          <circle cx="19.6" cy="15.2" r="1.15" fill={detail} stroke="none" />
          <circle cx="12.2" cy="20.2" r="0.8" fill={detail} stroke="none" />
        </>
      );
      break;
    case 'b':
      shape = (
        <>
          <circle cx="22.5" cy="8.5" r="2.4" />
          <path d="M22.5 11.2c-4.6 3-7 6.4-7 10 0 2.6 1.6 4.4 3.2 5.4h7.6c1.6-1 3.2-2.8 3.2-5.4 0-3.6-2.4-7-7-10z" />
          <path d="M16.5 26.6h12v3.2h-12z" />
          <path d="M14.5 29.8h16l2 4.2h-20z" />
          <path d="M11 34h23v4.5H11z" />
          <path d="M19.5 14.5l5 5" fill="none" stroke={detail} strokeWidth="1.8" />
        </>
      );
      break;
    case 'q':
      shape = (
        <>
          <circle cx="12.5" cy="14.2" r="2.2" />
          <circle cx="22.5" cy="11" r="2.4" />
          <circle cx="32.5" cy="14.2" r="2.2" />
          <path d="M12.5 16.2l4.5 14.8h11l4.5-14.8-6.5 8.4-3.5-11.4-3.5 11.4z" />
          <path d="M17 31h11l1.8 3.2H15.2z" />
          <path d="M11 34.2h23v4.3H11z" />
        </>
      );
      break;
    case 'k':
      shape = (
        <>
          <path
            d="M22.5 4.5v12.5M18.4 8.4h8.2"
            fill="none"
            stroke={stroke}
            strokeWidth="5"
          />
          <path
            d="M22.5 4.5v12.5M18.4 8.4h8.2"
            fill="none"
            stroke={fill}
            strokeWidth="2.2"
          />
          <path d="M13.2 31c-2.2-9 1.2-14.6 9.3-14.6S33.3 22 31.8 31z" />
          <path d="M13 31h19.5l1.6 3.4H11.4z" />
          <path d="M11 34.2h23v4.3H11z" />
        </>
      );
      break;
  }

  return (
    <svg
      viewBox="0 0 45 45"
      className={className ?? 'h-full w-full'}
      aria-hidden="true"
    >
      <g
        fill={fill}
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {shape}
      </g>
    </svg>
  );
}
