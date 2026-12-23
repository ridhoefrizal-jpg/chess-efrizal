import { useCallback, useEffect, useRef, useState } from 'react';
import { useGameRecorder } from '../history/history';
import type { ReactNode } from 'react';
import type { Color, PieceSymbol, Square } from 'chess.js';
import { ArrowUpDown, Check, Copy, Flag, LogIn, LogOut, Plus } from 'lucide-react';
import { Board } from '../components/board/Board';
import { MoveList } from '../components/board/MoveList';
import { PromotionPicker } from '../components/board/PromotionPicker';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { COLOR_NAME, describeResult } from '../chess/result';
import type { PieceItem } from '../chess/types';
import { useChessGame } from '../hooks/useChessGame';
import { supabase } from '../lib/supabase';
import type { GameRow } from '../lib/supabase';
import { cn } from '../utils/cn';

const STORE_KEY = 'efrizal-chess-online-game';

function readStored(): string | null {
  try {
    return localStorage.getItem(STORE_KEY);
  } catch {
    return null;
  }
}

function writeStored(id: string | null) {
  try {
    if (id) localStorage.setItem(STORE_KEY, id);
    else localStorage.removeItem(STORE_KEY);
  } catch {
    // penyimpanan browser tidak tersedia: abaikan
  }
}

// Ambil pesan error dari respons Edge Function (isinya JSON {error: "..."}).
async function errorText(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const j = (await ctx.json()) as { error?: unknown };
      if (j && j.error) return String(j.error);
    } catch {
      // lanjut ke pesan umum
    }
  }
  return error instanceof Error ? error.message : String(error);
}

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

function tcLabel(baseMs: number, incMs: number): string {
  if (!baseMs) return 'Tanpa jam';
  const m = Math.round(baseMs / 60000);
  return incMs ? `${m} | ${Math.round(incMs / 1000)}` : `${m} menit`;
}

function fmt(ms: number): string {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function Choice({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-lg border px-3 py-2.5 text-left text-sm transition-colors',
        selected ? 'border-gold bg-gold text-forest' : 'border-gold/30 bg-forest text-ivory',
      )}
    >
      {children}
    </button>
  );
}

function describeOnline(result: string, me: Color | null): { title: string; detail: string } {
  const [head, ...rest] = result.split('-');
  const why = rest.join('-');
  if (head === 'draw') {
    const detail =
      why === 'stalemate'
        ? 'Pat (stalemate)'
        : why === 'insufficient'
          ? 'Materi tidak cukup'
          : why === 'repetition'
            ? 'Posisi berulang tiga kali'
            : why === '50move'
              ? 'Aturan 50 langkah'
              : 'Remis';
    return { title: 'Remis', detail };
  }
  const winner: Color = head === 'b' ? 'b' : 'w';
  const loser: Color = winner === 'w' ? 'b' : 'w';
  const detail =
    why === 'resign'
      ? `${COLOR_NAME[loser]} menyerah`
      : why === 'timeout'
        ? `${COLOR_NAME[loser]} kehabisan waktu`
        : 'Skakmat';
  const title = me === null ? `${COLOR_NAME[winner]} menang` : winner === me ? 'Kamu menang' : 'Kamu kalah';
  return { title, detail };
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

export function OnlineGame() {
  const game = useChessGame();
  const [auth, setAuth] = useState<'loading' | 'ready' | 'error'>('loading');
  const [authError, setAuthError] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const [g, setG] = useState<GameRow | null>(null);
  const [resume, setResume] = useState<GameRow | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [orientation, setOrientation] = useState<Color>('w');
  const [promo, setPromo] = useState<{ from: Square; to: Square; color: Color } | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tick, setTick] = useState(0);
  const [tcId, setTcId] = useState('none');
  const [now, setNow] = useState(() => Date.now());

  const rebuild = useRef(false);
  const offsetRef = useRef(0); // selisih jam server - jam perangkat (ms)
  const claimRef = useRef<{ key: string; at: number } | null>(null);
  const statusRef = useRef<string | null>(null);
  statusRef.current = g?.status ?? null;

  // ---------- Login anonim ----------
  const startAuth = useCallback(async () => {
    setAuth('loading');
    setAuthError('');
    try {
      const { data: s } = await supabase.auth.getSession();
      let uid = s.session?.user.id ?? null;
      if (!uid) {
        const { data, error: e } = await supabase.auth.signInAnonymously();
        if (e) throw e;
        uid = data.user?.id ?? null;
      }
      if (!uid) throw new Error('Gagal masuk');
      try {
        const t0 = Date.now();
        const { data: st } = await supabase.rpc('server_now');
        const t1 = Date.now();
        if (typeof st === 'string') offsetRef.current = Date.parse(st) - (t0 + t1) / 2;
      } catch {
        // tanpa sinkron: pakai jam perangkat apa adanya
      }
      setUserId(uid);
      setAuth('ready');
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : String(e));
      setAuth('error');
    }
  }, []);

  useEffect(() => {
    void startAuth();
  }, [startAuth]);

  // Gabungkan baris terbaru dari server (hanya kalau lebih baru).
  const merge = useCallback((row: GameRow) => {
    setG((prev) => {
      if (!prev || prev.id !== row.id) return prev;
      return Date.parse(row.updated_at) > Date.parse(prev.updated_at) ? row : prev;
    });
  }, []);

  // ---------- Game terakhir yang belum selesai ----------
  useEffect(() => {
    if (auth !== 'ready' || g) return;
    const id = readStored();
    if (!id) {
      setResume(null);
      return;
    }
    let cancelled = false;
    supabase
      .from('games')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const row = data as GameRow | null;
        if (row && row.status !== 'finished') {
          setResume(row);
        } else {
          writeStored(null);
          setResume(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [auth, g]);

  // ---------- Update realtime + polling cadangan ----------
  const gameId = g?.id ?? null;
  useEffect(() => {
    if (!gameId) return;
    const channel = supabase
      .channel(`game-${gameId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${gameId}` },
        (payload) => merge(payload.new as unknown as GameRow),
      )
      .subscribe();
    const poll = setInterval(() => {
      if (statusRef.current === 'finished') return;
      supabase
        .from('games')
        .select('*')
        .eq('id', gameId)
        .maybeSingle()
        .then(({ data }) => {
          if (data) merge(data as GameRow);
        });
    }, 3000);
    return () => {
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [gameId, merge]);

  // ---------- Samakan papan lokal dengan langkah di server ----------
  // Satu langkah per putaran supaya aman terhadap pembaruan state.
  useEffect(() => {
    if (!g || g.status === 'waiting') return;
    if (rebuild.current) {
      rebuild.current = false;
      game.reset();
      return;
    }
    const server = g.moves;
    const local = game.history;
    const common = Math.min(local.length, server.length);
    for (let i = 0; i < common; i++) {
      if (local[i].san !== server[i].san) {
        game.reset();
        return;
      }
    }
    if (local.length < server.length) {
      const m = server[local.length];
      game.play(
        m.from as Square,
        m.to as Square,
        (m.promotion ?? undefined) as PieceSymbol | undefined,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g?.id, g?.moves.length, g?.status, game.history.length, tick]);

  const me: Color | null =
    g && userId ? (g.white_id === userId ? 'w' : g.black_id === userId ? 'b' : null) : null;
  const finished = g?.status === 'finished';
  const over = finished || game.result !== null;
    useGameRecorder({
    mode: 'online',
    moves: g ? g.moves.map((m) => m.san) : [],
    ended: finished,
    me,
    opponent: 'Online',
    hints: { serverResult: g?.result ?? null },
  });

  // ---------- Jam ----------
  const timed = !!g && g.base_ms > 0;
  const serverTurn: Color = g && g.moves.length % 2 === 1 ? 'b' : 'w';
  const clockRunning =
    !!g && timed && g.status === 'active' && g.moves.length >= 1 && g.turn_started_at !== null;
  const timeLeft = (c: Color): number | null => {
    if (!g || !timed) return null;
    const stored = c === 'w' ? g.white_ms : g.black_ms;
    if (!clockRunning || c !== serverTurn || !g.turn_started_at) return stored;
    const elapsed = now + offsetRef.current - Date.parse(g.turn_started_at);
    return Math.max(0, stored - Math.max(0, elapsed));
  };
  const myLeft = me ? timeLeft(me) : null;
  const flagged = clockRunning && (timeLeft(serverTurn) ?? 1) <= 0;

  // Detak jam untuk tampilan.
  useEffect(() => {
    if (!clockRunning) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [clockRunning]);

  // Waktu habis: laporkan ke server (server yang memastikan benar-benar habis).
  useEffect(() => {
    if (!g || !flagged) return;
    const key = `${g.id}:${g.moves.length}`;
    const last = claimRef.current;
    if (last && last.key === key && Date.now() - last.at < 2000) return;
    claimRef.current = { key, at: Date.now() };
    void supabase.functions.invoke('make-move', {
      body: { game_id: g.id, action: 'timeout' },
    }).then(({ data }) => {
      const row = (data as { game?: GameRow } | null)?.game;
      if (row) merge(row);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flagged, now, g?.id, g?.moves.length]);

  // ---------- Aksi lobi ----------
  const enterRoom = (row: GameRow) => {
    game.reset();
    setG(row);
    writeStored(row.id);
    setResume(null);
    setError('');
    setPromo(null);
    setConfirmResign(false);
    setOrientation(row.white_id === userId ? 'w' : 'b');
  };

  const leaveRoom = () => {
    if (g?.status === 'finished') writeStored(null);
    setG(null);
    setPromo(null);
    setConfirmResign(false);
    setError('');
  };

  const createRoom = async () => {
    setBusy(true);
    setError('');
    const tc = TIME_CONTROLS.find((t) => t.id === tcId) ?? TIME_CONTROLS[0];
    const { data, error: e } = await supabase.rpc('create_game', {
      p_base: tc.base,
      p_inc: tc.inc,
    });
    setBusy(false);
    if (e) {
      setError(e.message);
      return;
    }
    const row = (Array.isArray(data) ? data[0] : data) as GameRow | null;
    if (!row) {
      setError('Server tidak mengirim data game.');
      return;
    }
    enterRoom(row);
  };

  const joinRoom = async () => {
    const code = joinCode.trim();
    if (code.length < 4) {
      setError('Masukkan kode room.');
      return;
    }
    setBusy(true);
    setError('');
    const { data, error: e } = await supabase.rpc('join_game', { p_code: code });
    setBusy(false);
    if (e) {
      setError(e.message);
      return;
    }
    const row = (Array.isArray(data) ? data[0] : data) as GameRow | null;
    if (!row) {
      setError('Server tidak mengirim data game.');
      return;
    }
    enterRoom(row);
  };

  const copyCode = async () => {
    if (!g) return;
    try {
      await navigator.clipboard.writeText(g.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // iOS kadang menolak: kode tetap bisa disalin manual
    }
  };

  // ---------- Langkah ----------
  const resync = async (id: string) => {
    rebuild.current = true;
    const { data } = await supabase.from('games').select('*').eq('id', id).maybeSingle();
    if (data) merge(data as GameRow);
    setTick((t) => t + 1);
  };

  const sendMove = async (id: string, from: Square, to: Square, promotion?: PieceSymbol) => {
    const { data, error: e } = await supabase.functions.invoke('make-move', {
      body: { game_id: id, from, to, promotion },
    });
    if (e) {
      setError(await errorText(e));
      await resync(id);
      return;
    }
    const row = (data as { game?: GameRow } | null)?.game;
    if (row) merge(row);
  };

  const submitMove = (from: Square, to: Square, promotion?: PieceSymbol): boolean => {
    if (!g) return false;
    const ok = game.play(from, to, promotion) !== null;
    if (!ok) return false;
    setError('');
    void sendMove(g.id, from, to, promotion);
    return true;
  };

  const handleMove = (from: Square, to: Square): boolean => {
    if (game.needsPromotion(from, to)) {
      setPromo({ from, to, color: game.turn });
      return false;
    }
    return submitMove(from, to);
  };

  const choosePromotion = (piece: PieceSymbol) => {
    if (promo) submitMove(promo.from, promo.to, piece);
    setPromo(null);
  };

  const doResign = async () => {
    if (!g) return;
    setConfirmResign(false);
    const { data, error: e } = await supabase.functions.invoke('make-move', {
      body: { game_id: g.id, action: 'resign' },
    });
    if (e) {
      setError(await errorText(e));
      return;
    }
    const row = (data as { game?: GameRow } | null)?.game;
    if (row) merge(row);
  };

  // ---------- Tampilan: login ----------
  if (auth !== 'ready') {
    const anonHint = /anonymous/i.test(authError);
    const netHint = /fetch|network/i.test(authError);
    return (
      <div className="mx-auto max-w-xl animate-rise space-y-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-gold">Online</p>
          <h1 className="mt-1 text-3xl font-semibold">Main online</h1>
        </div>
        <Card>
          {auth === 'loading' ? (
            <p className="text-sm text-stone">Menyambungkan ke server…</p>
          ) : (
            <>
              <p className="text-sm text-ivory">Gagal tersambung ke server.</p>
              <p className="mt-1 break-words text-xs text-stone">{authError}</p>
              {anonHint && (
                <p className="mt-2 text-xs text-stone">
                  Nyalakan “Allow anonymous sign-ins” di Supabase: Authentication → Sign In /
                  Providers.
                </p>
              )}
              {netHint && (
                <p className="mt-2 text-xs text-stone">
                  Cek koneksi internet. Kalau tetap gagal, periksa alamat project Supabase di
                  src/lib/supabase.ts.
                </p>
              )}
              <div className="mt-3">
                <Button variant="secondary" onClick={() => void startAuth()}>
                  Coba lagi
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>
    );
  }

  // ---------- Tampilan: lobi ----------
  if (!g) {
    return (
      <div className="mx-auto max-w-xl animate-rise space-y-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-gold">Online</p>
          <h1 className="mt-1 text-3xl font-semibold">Main online</h1>
        </div>

        {resume && (
          <Card tone="olive">
            <h2 className="text-xl font-semibold">Lanjutkan game</h2>
            <p className="mt-2 text-sm text-stone">
              Room {resume.code} · {tcLabel(resume.base_ms, resume.inc_ms)} ·{' '}
              {resume.status === 'waiting' ? 'menunggu lawan' : 'sedang berjalan'}
            </p>
            <div className="mt-4">
              <Button onClick={() => enterRoom(resume)}>Lanjutkan</Button>
            </div>
          </Card>
        )}

        <Card>
          <h2 className="text-xl font-semibold">Buat room</h2>
          <p className="mt-2 text-sm text-stone">
            Kamu jadi Putih. Kirim kode room ke temanmu.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {TIME_CONTROLS.map((t) => (
              <Choice key={t.id} selected={tcId === t.id} onClick={() => setTcId(t.id)}>
                {t.label}
              </Choice>
            ))}
          </div>
          <p className="mt-2 text-xs text-stone">
            Format “5 | 3” = 5 menit, tambah 3 detik tiap langkah. Jam mulai berjalan setelah
            langkah pertama Putih.
          </p>
          <div className="mt-4">
            <Button onClick={() => void createRoom()} disabled={busy}>
              <Plus size={16} /> Buat room baru
            </Button>
          </div>
        </Card>

        <Card>
          <h2 className="text-xl font-semibold">Gabung room</h2>
          <p className="mt-2 text-sm text-stone">Masukkan kode dari temanmu. Kamu jadi Hitam.</p>
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            maxLength={6}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            placeholder="KODE"
            className="mt-3 w-full rounded-lg border border-gold/30 bg-forest px-3 py-2.5 text-center font-mono text-base uppercase tracking-[0.4em] text-ivory outline-none focus:border-gold"
          />
          <div className="mt-3">
            <Button variant="secondary" onClick={() => void joinRoom()} disabled={busy}>
              <LogIn size={16} /> Gabung
            </Button>
          </div>
        </Card>

        {error && (
          <Card className="py-3">
            <p className="break-words text-sm text-ivory">{error}</p>
          </Card>
        )}

        <p className="text-xs text-stone">
          Tanpa akun: perangkat ini masuk secara anonim. Menghapus data browser membuat kamu
          kehilangan akses ke game yang sedang berjalan.
        </p>
      </div>
    );
  }

  // ---------- Tampilan: menunggu lawan ----------
  if (g.status === 'waiting') {
    return (
      <div className="mx-auto max-w-xl animate-rise space-y-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-gold">Online · Room</p>
          <h1 className="mt-1 text-3xl font-semibold">Menunggu lawan</h1>
        </div>
        <Card>
          <p className="text-sm text-stone">Kirim kode ini ke temanmu:</p>
          <p className="mt-3 text-center font-mono text-4xl font-semibold tracking-[0.35em] text-gold">
            {g.code}
          </p>
          <div className="mt-4 flex gap-3">
            <Button onClick={() => void copyCode()}>
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Tersalin' : 'Salin kode'}
            </Button>
            <Button variant="ghost" onClick={leaveRoom}>
              <LogOut size={16} /> Keluar
            </Button>
          </div>
          <p className="mt-4 text-xs text-stone">
            Waktu: {tcLabel(g.base_ms, g.inc_ms)}. Halaman ini terbarui otomatis begitu lawan
            bergabung. Kamu bermain sebagai Putih.
          </p>
        </Card>
      </div>
    );
  }

  // ---------- Tampilan: permainan ----------
  const top: Color = orientation === 'w' ? 'b' : 'w';
  const bottom: Color = orientation;
  const labelFor = (c: Color) =>
    me === null ? COLOR_NAME[c] : c === me ? `Kamu · ${COLOR_NAME[c]}` : `Lawan · ${COLOR_NAME[c]}`;

  const online = g.result ? describeOnline(g.result, me) : null;
  const statusText = online
    ? `${online.title} — ${online.detail}`
    : game.result
      ? describeResult(game.result)
      : game.inCheck
        ? `Skak! Giliran ${COLOR_NAME[game.turn]}`
        : game.turn === me
          ? 'Giliranmu'
          : `Menunggu ${COLOR_NAME[game.turn]}`;

  return (
    <div className="mx-auto max-w-xl animate-rise space-y-3">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-gold">
          Online · Room {g.code} · {tcLabel(g.base_ms, g.inc_ms)}
        </p>
        <h1 className="mt-1 text-3xl font-semibold">Kamu vs lawan</h1>
      </div>

      <PlayerBar
        color={top}
        label={labelFor(top)}
        active={!over && game.turn === top}
        time={timeLeft(top)}
      />

      <div className="rounded-xl border border-gold/20 bg-olive p-2 shadow-xl shadow-black/30">
        <div className="relative mx-auto w-full max-w-[min(100%,75vh)]">
          <Board
            pieces={game.pieces}
            orientation={orientation}
            gameKey={game.gameKey}
            lastMove={game.lastMove}
            checkSquare={game.checkSquare}
            checkmate={game.result?.outcome === 'checkmate' || !!g.result?.endsWith('checkmate')}
            canMovePiece={(p: PieceItem) =>
              !over &&
              !flagged &&
              (myLeft === null || myLeft > 0) &&
              promo === null &&
              me !== null &&
              game.turn === me &&
              p.color === me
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
        time={timeLeft(bottom)}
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
        {finished && (
          <div className="mt-3">
            <Button onClick={leaveRoom}>Kembali ke lobi</Button>
          </div>
        )}
      </Card>

      {error && (
        <Card className="py-3">
          <p className="break-words text-sm text-ivory">{error}</p>
        </Card>
      )}

      <div className="grid grid-cols-3 gap-2">
        <Button
          variant="secondary"
          onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
        >
          <ArrowUpDown size={16} /> Putar
        </Button>
        <Button
          variant="secondary"
          onClick={() => setConfirmResign(true)}
          disabled={finished || me === null}
        >
          <Flag size={16} /> Menyerah
        </Button>
        <Button variant="secondary" onClick={leaveRoom}>
          <LogOut size={16} /> Keluar
        </Button>
      </div>

      <Card>
        <h2 className="mb-3 text-xl font-semibold">Langkah</h2>
        <MoveList moves={game.history.map((m) => m.san)} />
      </Card>

      <Modal open={confirmResign} title="Menyerah?" onClose={() => setConfirmResign(false)}>
        <p>Kamu menyerah dan lawan menang?</p>
        <div className="mt-5 flex gap-3">
          <Button onClick={() => void doResign()}>Ya</Button>
          <Button variant="ghost" onClick={() => setConfirmResign(false)}>
            Batal
          </Button>
        </div>
      </Modal>
    </div>
  );
}
