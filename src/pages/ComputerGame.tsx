import { useEffect, useRef, useState } from 'react';
import { useGameRecorder } from '../history/history';
import type { ReactNode } from 'react';
import { Chess } from 'chess.js';
import type { Color, PieceSymbol, Square } from 'chess.js';
import { ArrowUpDown, Flag, RotateCcw, Settings2, Undo2 } from 'lucide-react';
import { Board } from '../components/board/Board';
import { MoveList } from '../components/board/MoveList';
import { PromotionPicker } from '../components/board/PromotionPicker';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { COLOR_NAME, describeResult } from '../chess/result';
import { LEVELS, getLevel } from '../chess/levels';
import type { Level } from '../chess/levels';
import type { PieceItem } from '../chess/types';
import { UciEngine } from '../engine/uci';
import { useChessGame } from '../hooks/useChessGame';
import { cn } from '../utils/cn';
import { AnalysisPanel } from '../components/analysis/AnalysisPanel';

interface TimeControl {
  id: string;
  label: string;
  base: number; // detik, 0 = tanpa jam
  inc: number; // detik per langkah
}

const TIME_CONTROLS: TimeControl[] = [
  { id: 'none', label: 'Tanpa jam', base: 0, inc: 0 },
  { id: '3', label: '3 menit', base: 180, inc: 0 },
  { id: '5', label: '5 menit', base: 300, inc: 0 },
  { id: '5+3', label: '5 | 3', base: 300, inc: 3 },
  { id: '10', label: '10 menit', base: 600, inc: 0 },
  { id: '15+10', label: '15 | 10', base: 900, inc: 10 },
];

interface Run {
  player: Color;
  level: Level;
  tc: TimeControl;
}

type ColorPref = 'w' | 'b' | 'r';
type EngineState = 'idle' | 'loading' | 'ready' | 'error';

function fmt(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function PlayerBar({
  color,
  label,
  active,
  time,
}: {
  color: Color;
  label: string;
  active: boolean;
  time: number | null;
}) {
  return (
    <div className="flex items-center gap-3 px-1">
      <span
        className={cn(
          'h-3 w-3 rounded-full border',
          color === 'w' ? 'border-ivory bg-ivory' : 'border-stone bg-charcoal',
        )}
      />
      <span className="text-sm font-medium">{label}</span>
      {active && (
        <span className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-medium text-forest">
          Giliran
        </span>
      )}
      {time !== null && (
        <span
          className={cn(
            'ml-auto rounded-md px-2 py-1 font-mono text-sm tabular-nums',
            active ? 'bg-ivory text-charcoal' : 'bg-olive text-stone',
            time < 20000 && 'text-red-500',
          )}
        >
          {fmt(time)}
        </span>
      )}
    </div>
  );
}

function Choice({
  selected,
  onClick,
  children,
  className,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-lg border px-3 py-2.5 text-left text-sm transition-colors',
        selected
          ? 'border-gold bg-gold text-forest'
          : 'border-gold/30 bg-forest text-ivory',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function ComputerGame() {
  const game = useChessGame();
  const [phase, setPhase] = useState<'setup' | 'play'>('setup');
  const [colorPref, setColorPref] = useState<ColorPref>('w');
  const [levelId, setLevelId] = useState(3);
  const [tcId, setTcId] = useState('none');
  const [run, setRun] = useState<Run | null>(null);
  const [orientation, setOrientation] = useState<Color>('w');
  const [promo, setPromo] = useState<{
    from: Square;
    to: Square;
    color: Color;
  } | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [engineState, setEngineState] = useState<EngineState>('idle');
  const [engineError, setEngineError] = useState('');
  const [times, setTimes] = useState({ w: 0, b: 0 });
  const [timeoutLoser, setTimeoutLoser] = useState<Color | null>(null);

  const engineRef = useRef<UciEngine | null>(null);
  const reqRef = useRef(0);
  const lastTickRef = useRef(0);
  const prevLenRef = useRef(0);

  const player: Color = run?.player ?? 'w';
  const computer: Color = player === 'w' ? 'b' : 'w';
  const timed = run !== null && run.tc.base > 0;
  const over = game.result !== null || timeoutLoser !== null;
  const engineFailed = engineState === 'error';
  const h = game.history.length;
    useGameRecorder({
    mode: 'computer',
    moves: game.history.map((m) => m.san),
    ended: over,
    me: run ? run.player : null,
    opponent: run ? `Komputer ${run.level.name}` : 'Komputer',
    hints: { timeoutLoser, resignLoser: player },
  });

  // Matikan mesin saat halaman ditutup.
  useEffect(() => {
    return () => {
      engineRef.current?.terminate();
      engineRef.current = null;
    };
  }, []);

  const ensureEngine = () => {
    if (engineRef.current) return;
    const eng = new UciEngine();
    engineRef.current = eng;
    setEngineState('loading');
    setEngineError('');
    eng.ready
      .then(() => {
        if (engineRef.current === eng) setEngineState('ready');
      })
      .catch((e: unknown) => {
        if (engineRef.current === eng) {
          setEngineError(e instanceof Error ? e.message : String(e));
          setEngineState('error');
        }
      });
  };

  const retryEngine = () => {
    engineRef.current?.terminate();
    engineRef.current = null;
    ensureEngine();
  };

  const startGame = () => {
    const chosen: Color =
      colorPref === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : colorPref;
    const level = getLevel(levelId);
    const tc = TIME_CONTROLS.find((t) => t.id === tcId) ?? TIME_CONTROLS[0];
    game.reset();
    setRun({ player: chosen, level, tc });
    setOrientation(chosen);
    setPromo(null);
    setThinking(false);
    setConfirmResign(false);
    setTimeoutLoser(null);
    setTimes({ w: tc.base * 1000, b: tc.base * 1000 });
    prevLenRef.current = 0;
    lastTickRef.current = Date.now();
    ensureEngine();
    setPhase('play');
  };

  const backToSetup = () => {
    reqRef.current++;
    engineRef.current?.stop();
    setThinking(false);
    setPhase('setup');
  };

  // Giliran komputer: minta langkah ke mesin.
  useEffect(() => {
    if (phase !== 'play' || !run || over || engineFailed) return;
    if (game.turn !== computer) return;
    const eng = engineRef.current;
    if (!eng) return;
    const id = ++reqRef.current;
    const c = new Chess();
    for (const m of game.history) c.move(m.san);
    setThinking(true);
    eng
      .bestMove(c.fen(), run.level)
      .then((mv) => {
        if (reqRef.current !== id) return;
        setThinking(false);
        if (mv) {
          game.play(
            mv.from as Square,
            mv.to as Square,
            mv.promotion as PieceSymbol | undefined,
          );
        }
      })
      .catch(() => {
        if (reqRef.current === id) setThinking(false);
      });
    return () => {
      reqRef.current++;
      eng.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, run, over, engineFailed, game.turn, h, game.gameKey]);

  // Jam: kurangi waktu pemain yang sedang jalan (mulai setelah langkah pertama).
  useEffect(() => {
    if (phase !== 'play' || !timed || over || h < 1) return;
    lastTickRef.current = Date.now();
    const side: Color = game.turn;
    const t = setInterval(() => {
      const now = Date.now();
      const dt = now - lastTickRef.current;
      lastTickRef.current = now;
      setTimes((p) => ({ ...p, [side]: Math.max(0, p[side] - dt) }));
    }, 200);
    return () => clearInterval(t);
  }, [phase, timed, over, game.turn, h]);

  // Tambahan waktu (increment) setelah tiap langkah.
  useEffect(() => {
    if (run && run.tc.inc > 0 && h > prevLenRef.current && !over) {
      const mover = game.history[h - 1].color;
      setTimes((p) => ({ ...p, [mover]: p[mover] + run.tc.inc * 1000 }));
    }
    prevLenRef.current = h;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h]);

  // Waktu habis.
  useEffect(() => {
    if (phase !== 'play' || !timed || over || h < 1) return;
    if (times[game.turn] <= 0) setTimeoutLoser(game.turn);
  }, [phase, timed, over, h, times, game.turn]);

  // Berapa langkah yang dibatalkan supaya kembali ke giliran pemain.
  let undoN = 0;
  if (run && !timed && !thinking) {
    for (const n of [1, 2]) {
      if (n <= h && ((h - n) % 2 === 0 ? 'w' : 'b') === player) {
        undoN = n;
        break;
      }
    }
  }
  const doUndo = () => {
    for (let i = 0; i < undoN; i++) game.undo();
  };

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

  const doResign = () => {
    game.resign(player);
    setConfirmResign(false);
  };

  // ---------- Layar pengaturan ----------
  if (phase === 'setup') {
    return (
      <div className="mx-auto max-w-xl animate-rise space-y-5">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-gold">
            Lawan Komputer
          </p>
          <h1 className="mt-1 text-3xl font-semibold">Atur permainan</h1>
        </div>

        <Card>
          <h2 className="mb-3 text-xl font-semibold">Warna</h2>
          <div className="grid grid-cols-3 gap-2">
            <Choice selected={colorPref === 'w'} onClick={() => setColorPref('w')}>
              Putih
            </Choice>
            <Choice selected={colorPref === 'b'} onClick={() => setColorPref('b')}>
              Hitam
            </Choice>
            <Choice selected={colorPref === 'r'} onClick={() => setColorPref('r')}>
              Acak
            </Choice>
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-xl font-semibold">Level</h2>
          <div className="grid gap-2">
            {LEVELS.map((l) => (
              <Choice
                key={l.id}
                selected={levelId === l.id}
                onClick={() => setLevelId(l.id)}
              >
                <span className="font-medium">
                  {l.id}. {l.name}
                </span>
                <span className="block text-xs opacity-80">{l.blurb}</span>
              </Choice>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-xl font-semibold">Waktu</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {TIME_CONTROLS.map((t) => (
              <Choice key={t.id} selected={tcId === t.id} onClick={() => setTcId(t.id)}>
                {t.label}
              </Choice>
            ))}
          </div>
          <p className="mt-3 text-xs text-stone">
            Format “5 | 3” = 5 menit, tambah 3 detik tiap langkah. Undo dimatikan
            pada permainan berjam.
          </p>
        </Card>

        <Button onClick={startGame} className="w-full">
          Mulai bermain
        </Button>
      </div>
    );
  }

  // ---------- Layar permainan ----------
  const levelName = run?.level.name ?? '';
  const statusText = timeoutLoser
    ? `${COLOR_NAME[timeoutLoser]} kehabisan waktu`
    : game.result
      ? describeResult(game.result)
      : thinking
        ? 'Komputer berpikir…'
        : game.inCheck
          ? `Skak! Giliran ${COLOR_NAME[game.turn]}`
          : game.turn === player
            ? 'Giliranmu'
            : `Giliran ${COLOR_NAME[game.turn]}`;

  const top: Color = orientation === 'w' ? 'b' : 'w';
  const bottom: Color = orientation;
  const labelFor = (c: Color) =>
    c === player ? `Kamu · ${COLOR_NAME[c]}` : `Komputer ${levelName} · ${COLOR_NAME[c]}`;

  return (
    <div className="mx-auto max-w-xl animate-rise space-y-3">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-gold">
          Lawan Komputer · {levelName}
        </p>
        <h1 className="mt-1 text-3xl font-semibold">Kamu vs mesin</h1>
      </div>

      {engineState === 'loading' && (
        <Card className="py-3">
          <p className="text-sm text-stone">Memuat mesin Stockfish (±2 MB)…</p>
        </Card>
      )}
      {engineState === 'error' && (
        <Card className="py-3">
          <p className="text-sm text-ivory">Mesin gagal dimuat.</p>
          <p className="mt-1 break-words text-xs text-stone">{engineError}</p>
          <div className="mt-3">
            <Button variant="secondary" onClick={retryEngine}>
              Coba lagi
            </Button>
          </div>
        </Card>
      )}

      <PlayerBar
        color={top}
        label={labelFor(top)}
        active={!over && game.turn === top}
        time={timed ? times[top] : null}
      />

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
              !over &&
              promo === null &&
              game.turn === player &&
              p.color === player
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

      <PlayerBar
        color={bottom}
        label={labelFor(bottom)}
        active={!over && game.turn === bottom}
        time={timed ? times[bottom] : null}
      />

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
          <div className="mt-3 flex gap-3">
            <Button onClick={startGame}>Main lagi</Button>
            <Button variant="ghost" onClick={backToSetup}>
              Ganti pengaturan
            </Button>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Button onClick={startGame} className="col-span-2 sm:col-span-4">
          <RotateCcw size={16} /> Ulang
        </Button>
        <Button variant="secondary" onClick={doUndo} disabled={undoN === 0}>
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
          onClick={() => setConfirmResign(true)}
          disabled={over || h === 0}
        >
          <Flag size={16} /> Menyerah
        </Button>
        <Button variant="secondary" onClick={backToSetup}>
          <Settings2 size={16} /> Atur
        </Button>
      </div>

      <Card>
        <h2 className="mb-3 text-xl font-semibold">Langkah</h2>
        <MoveList moves={game.history.map((m) => m.san)} />
      </Card>

            <AnalysisPanel history={game.history} />

      <Modal
        open={confirmResign}
        title="Menyerah?"
        onClose={() => setConfirmResign(false)}
      >
        <p>Kamu menyerah dan komputer menang?</p>
        <div className="mt-5 flex gap-3">
          <Button onClick={doResign}>Ya</Button>
          <Button variant="ghost" onClick={() => setConfirmResign(false)}>
            Batal
          </Button>
        </div>
      </Modal>
    </div>
  );
}
