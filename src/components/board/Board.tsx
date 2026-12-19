import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { Color, Square } from 'chess.js';
import { coordsToSquare, squareToCoords } from '../../chess/squares';
import type { LegalTarget, PieceItem } from '../../chess/types';
import { cn } from '../../utils/cn';
import { prefersReducedMotion } from '../../utils/motion';
import { PieceSvg } from './PieceSvg';

interface BoardProps {
  pieces: PieceItem[];
  orientation: Color;
  gameKey: number;
  lastMove: { from: Square; to: Square } | null;
  checkSquare: Square | null;
  checkmate: boolean;
  canMovePiece: (piece: PieceItem) => boolean;
  getLegalTargets: (from: Square) => LegalTarget[];
  /** true jika langkah langsung dijalankan, false jika menunggu (mis. promosi) */
  onMove: (from: Square, to: Square) => boolean;
}

interface DragState {
  id: number;
  from: Square;
  startX: number;
  startY: number;
  active: boolean;
  wasSelected: boolean;
}

function animateMove(
  el: HTMLElement,
  from: PieceItem,
  to: PieceItem,
  orientation: Color,
  size: number,
  store: Map<number, Animation>,
): number {
  const a = squareToCoords(from.square, orientation);
  const b = squareToCoords(to.square, orientation);
  const dx = (a.col - b.col) * size;
  const dy = (a.row - b.row) * size;
  const dist = Math.hypot(a.col - b.col, a.row - b.row);

  store.get(to.id)?.cancel();
  el.style.zIndex = '20';

  let anim: Animation;
  let duration: number;

  if (from.type === 'n' && to.type === 'n') {
    // Kuda: melompat dengan lintasan melengkung
    duration = 440;
    const steps = 18;
    const frames: Keyframe[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const lift = Math.sin(Math.PI * t);
      frames.push({
        transform: `translate(${dx * (1 - t)}px, ${
          dy * (1 - t) - lift * size * 0.9
        }px) scale(${1 + 0.22 * lift})`,
      });
    }
    anim = el.animate(frames, { duration, easing: 'ease-in-out' });
  } else {
    duration = Math.min(180 + dist * 45, 420);
    const easing =
      to.type === 'q'
        ? 'cubic-bezier(0.22, 1, 0.36, 1)'
        : 'cubic-bezier(0.4, 0, 0.2, 1)';
    anim = el.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)` },
        { transform: 'translate(0px, 0px)' },
      ],
      { duration, easing },
    );
  }

  store.set(to.id, anim);
  const cleanup = () => {
    if (store.get(to.id) === anim) {
      store.delete(to.id);
      el.style.zIndex = '';
    }
  };
  anim.onfinish = cleanup;
  anim.oncancel = cleanup;
  return duration;
}

function popPiece(el: HTMLElement, delay: number) {
  el.animate(
    [
      { transform: 'scale(0.55)', opacity: 0.4 },
      { transform: 'scale(1.22)', opacity: 1, offset: 0.6 },
      { transform: 'scale(1)', opacity: 1 },
    ],
    { duration: 380, delay, easing: 'ease-out' },
  );
}

function Ghost({
  piece,
  orientation,
}: {
  piece: PieceItem;
  orientation: Color;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.animate(
      [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(0.6)' },
      ],
      { duration: 280, easing: 'ease-in', fill: 'forwards' },
    );
  }, []);
  const { col, row } = squareToCoords(piece.square, orientation);
  return (
    <div
      ref={ref}
      className="absolute"
      style={{
        left: `${col * 12.5}%`,
        top: `${row * 12.5}%`,
        width: '12.5%',
        height: '12.5%',
        zIndex: 10,
      }}
    >
      <PieceSvg type={piece.type} color={piece.color} />
    </div>
  );
}

export function Board({
  pieces,
  orientation,
  gameKey,
  lastMove,
  checkSquare,
  checkmate,
  canMovePiece,
  getLegalTargets,
  onMove,
}: BoardProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const mateRef = useRef<HTMLDivElement>(null);
  const pieceEls = useRef(new Map<number, HTMLDivElement>());
  const prevPieces = useRef(new Map<number, PieceItem>());
  const prevGameKey = useRef(gameKey);
  const skipAnim = useRef(new Set<number>());
  const anims = useRef(new Map<number, Animation>());
  const drag = useRef<DragState | null>(null);

  const [selected, setSelected] = useState<Square | null>(null);
  const [targets, setTargets] = useState<LegalTarget[]>([]);
  const [hover, setHover] = useState<Square | null>(null);
  const [ghosts, setGhosts] = useState<PieceItem[]>([]);

  const bySquare = useMemo(
    () => new Map(pieces.map((p) => [p.square, p] as const)),
    [pieces],
  );
  const targetMap = useMemo(
    () => new Map(targets.map((t) => [t.square, t] as const)),
    [targets],
  );

  const select = (sq: Square | null) => {
    setSelected(sq);
    setTargets(sq ? getLegalTargets(sq) : []);
  };

  // Bersihkan pilihan setiap posisi berubah
  useEffect(() => {
    setSelected(null);
    setTargets([]);
  }, [pieces, gameKey]);

  // Animasi perpindahan, capture, dan promosi
  useLayoutEffect(() => {
    const prev = prevPieces.current;
    const root = rootRef.current;
    const size = root ? root.getBoundingClientRect().width / 8 : 0;
    const isReset = prevGameKey.current !== gameKey;
    prevGameKey.current = gameKey;
    const newGhosts: PieceItem[] = [];

    if (!isReset && size > 0 && !prefersReducedMotion()) {
      const currentIds = new Set(pieces.map((p) => p.id));
      prev.forEach((old, id) => {
        if (!currentIds.has(id)) newGhosts.push(old);
      });

      for (const p of pieces) {
        const old = prev.get(p.id);
        const el = pieceEls.current.get(p.id);
        if (!old || !el) continue;
        let delay = 0;
        if (old.square !== p.square && !skipAnim.current.has(p.id)) {
          delay = animateMove(el, old, p, orientation, size, anims.current);
        }
        if (old.type !== p.type) popPiece(el, delay);
      }
    }

    skipAnim.current.clear();
    prevPieces.current = new Map(pieces.map((p) => [p.id, p]));

    if (newGhosts.length > 0) {
      const ids = newGhosts.map((g) => g.id);
      setGhosts((g) => [...g, ...newGhosts]);
      window.setTimeout(() => {
        setGhosts((g) => g.filter((x) => !ids.includes(x.id)));
      }, 320);
    }
  }, [pieces, gameKey, orientation]);

  // Animasi skakmat
  useEffect(() => {
    if (!checkmate || prefersReducedMotion()) return;
    const glow = rootRef.current?.animate(
      [
        { boxShadow: '0 0 0 rgba(197,164,109,0)' },
        { boxShadow: '0 0 42px rgba(197,164,109,0.55)', offset: 0.5 },
        { boxShadow: '0 0 20px rgba(197,164,109,0.3)' },
      ],
      { duration: 1400, easing: 'ease-out', fill: 'forwards' },
    );
    const pulse = mateRef.current?.animate(
      [
        { boxShadow: '0 0 0 0 rgba(180,83,74,0.9)' },
        { boxShadow: '0 0 0 22px rgba(180,83,74,0)' },
      ],
      { duration: 900, iterations: 3, easing: 'ease-out' },
    );
    return () => {
      glow?.cancel();
      pulse?.cancel();
    };
  }, [checkmate, gameKey]);

  const squareAt = (clientX: number, clientY: number): Square | null => {
    const root = rootRef.current;
    if (!root) return null;
    const rect = root.getBoundingClientRect();
    const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return coordsToSquare(col, row, orientation);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const sq = squareAt(e.clientX, e.clientY);
    if (!sq) return;
    const piece = bySquare.get(sq);
    const own = piece && canMovePiece(piece) ? piece : null;
    drag.current = {
      id: own ? own.id : -1,
      from: sq,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
      wasSelected: selected === sq,
    };
    rootRef.current?.setPointerCapture(e.pointerId);
    if (own) select(sq);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id < 0) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const el = pieceEls.current.get(d.id);
    if (!d.active && Math.hypot(dx, dy) > 6) {
      d.active = true;
      anims.current.get(d.id)?.cancel();
      if (el) el.style.zIndex = '30';
    }
    if (d.active) {
      if (el) el.style.transform = `translate(${dx}px, ${dy}px) scale(1.12)`;
      setHover(squareAt(e.clientX, e.clientY));
    }
  };

  const finishDrag = (
    e: ReactPointerEvent<HTMLDivElement>,
    cancelled: boolean,
  ) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const root = rootRef.current;
    if (root?.hasPointerCapture(e.pointerId)) {
      root.releasePointerCapture(e.pointerId);
    }
    const sq = cancelled ? null : squareAt(e.clientX, e.clientY);

    if (d.id >= 0 && d.active) {
      const el = pieceEls.current.get(d.id);
      if (el) {
        el.style.transform = '';
        el.style.zIndex = '';
      }
      setHover(null);
      if (sq && getLegalTargets(d.from).some((t) => t.square === sq)) {
        if (onMove(d.from, sq)) skipAnim.current.add(d.id);
      }
      return;
    }

    if (d.id >= 0) {
      if (d.wasSelected && sq === d.from) select(null);
      return;
    }

    if (sq && selected && targetMap.has(sq)) {
      onMove(selected, sq);
    } else {
      select(null);
    }
  };

  const cells = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const sq = coordsToSquare(col, row, orientation);
      const light = (row + col) % 2 === 0;
      const target = targetMap.get(sq);
      const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
      const labelClass = light ? 'text-board-dark' : 'text-board-light';

      cells.push(
        <div
          key={sq}
          className={cn(
            'relative',
            light ? 'bg-board-light' : 'bg-board-dark',
          )}
        >
          {isLast && (
            <div
              className="absolute inset-0"
              style={{ background: 'rgba(197,164,109,0.45)' }}
            />
          )}
          {selected === sq && (
            <div
              className="absolute inset-0"
              style={{ background: 'rgba(197,164,109,0.75)' }}
            />
          )}
          {checkSquare === sq && (
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle, rgba(180,83,74,0.95) 0%, rgba(180,83,74,0.55) 45%, rgba(180,83,74,0) 75%)',
              }}
            />
          )}
          {target && !target.capture && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div
                className="rounded-full"
                style={{
                  width: '30%',
                  height: '30%',
                  background: 'rgba(20,37,30,0.35)',
                }}
              />
            </div>
          )}
          {target && target.capture && (
            <div
              className="absolute rounded-full"
              style={{
                inset: '6%',
                border: '4px solid rgba(20,37,30,0.4)',
              }}
            />
          )}
          {hover === sq && target && (
            <div
              className="absolute inset-0"
              style={{ boxShadow: 'inset 0 0 0 3px rgba(243,239,229,0.9)' }}
            />
          )}
          {col === 0 && (
            <span
              className={cn(
                'absolute left-0.5 top-0.5 text-[10px] font-medium leading-none',
                labelClass,
              )}
            >
              {sq[1]}
            </span>
          )}
          {row === 7 && (
            <span
              className={cn(
                'absolute bottom-0.5 right-1 text-[10px] font-medium leading-none',
                labelClass,
              )}
            >
              {sq[0]}
            </span>
          )}
        </div>,
      );
    }
  }

  const mate = checkmate && checkSquare
    ? squareToCoords(checkSquare, orientation)
    : null;

  return (
    <div
      ref={rootRef}
      role="application"
      aria-label="Papan catur"
      className="relative mx-auto aspect-square w-full max-w-[min(100%,75vh)] select-none rounded-lg"
      style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishDrag(e, false)}
      onPointerCancel={(e) => finishDrag(e, true)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className="absolute inset-0 overflow-hidden rounded-lg"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(8, 1fr)',
          gridTemplateRows: 'repeat(8, 1fr)',
        }}
      >
        {cells}
      </div>

      <div className="pointer-events-none absolute inset-0">
        {mate && (
          <div
            ref={mateRef}
            className="absolute rounded-full"
            style={{
              left: `${mate.col * 12.5}%`,
              top: `${mate.row * 12.5}%`,
              width: '12.5%',
              height: '12.5%',
            }}
          />
        )}
        {pieces.map((p) => {
          const { col, row } = squareToCoords(p.square, orientation);
          return (
            <div
              key={p.id}
              ref={(el) => {
                if (el) pieceEls.current.set(p.id, el);
                else pieceEls.current.delete(p.id);
              }}
              className="absolute"
              style={{
                left: `${col * 12.5}%`,
                top: `${row * 12.5}%`,
                width: '12.5%',
                height: '12.5%',
                willChange: 'transform',
              }}
            >
              <PieceSvg type={p.type} color={p.color} />
            </div>
          );
        })}
        {ghosts.map((g) => (
          <Ghost key={`ghost-${g.id}`} piece={g} orientation={orientation} />
        ))}
      </div>
    </div>
  );
}
