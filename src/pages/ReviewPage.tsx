import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { Color, Move, PieceSymbol, Square } from 'chess.js';
import {
  ArrowLeft,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { Board } from '../components/board/Board';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { COLOR_NAME } from '../chess/result';
import { explainMove, pvToSan } from '../analysis/explain';
import { KIND_LABEL, formatScore, toWhite, winPercent } from '../analysis/score';
import type { MoveKind } from '../analysis/score';
import { useAnalysis } from '../hooks/useAnalysis';
import { useChessGame } from '../hooks/useChessGame';
import {
  MODE_LABEL,
  REASON_LABEL,
  formatDate,
  getGame,
  resultLabel,
  updateReview,
} from '../history/history';
import type { GameRecord } from '../history/history';
import { KINDS, buildGraph, buildRows, pickIndex, summarize, whiteSeries, xOf } from '../review/review';
import type { ReviewRow } from '../review/review';

const KIND_COLOR: Record<MoveKind, string> = {
  best: '#7FA650',
  excellent: '#96BC4B',
  good: '#8FA37E',
  book: '#B08F5C',
  inaccuracy: '#E6B84C',
  mistake: '#E58F2A',
  blunder: '#CA3431',
};

const GW = 300;
const GH = 90;

export function ReviewPage({ id, onBack }: { id: string; onBack: () => void }) {
  const record = useMemo(() => getGame(id), [id]);
  if (!record) {
    return (
      <div className="mx-auto max-w-xl space-y-3">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft size={16} /> Riwayat
        </Button>
        <Card>
          <p className="text-sm text-stone">Game tidak ditemukan. Mungkin sudah dihapus.</p>
        </Card>
      </div>
    );
  }
  return <ReviewBody record={record} onBack={onBack} />;
}

function ReviewBody({ record, onBack }: { record: GameRecord; onBack: () => void }) {
  const history = useMemo<Move[]>(() => {
    try {
      const c = new Chess();
      for (const san of record.moves) c.move(san);
      return c.history({ verbose: true });
    } catch {
      return [];
    }
  }, [record]);
  const n = history.length;

  const { fens, evals, status, error, done, total } = useAnalysis(history, true);
  const rows = useMemo(() => buildRows(history, fens, evals), [history, fens, evals]);
  const series = useMemo(() => whiteSeries(fens, evals), [fens, evals]);
  const graph = useMemo(() => buildGraph(series, GW, GH), [series]);
  const summary = useMemo(() => summarize(rows, 0), [rows]);

  const game = useChessGame();
  const [ply, setPly] = useState(0);
  const [orientation, setOrientation] = useState<Color>(record.me ?? 'w');

  // Papan menyusul ke posisi yang dipilih, satu langkah per putaran.
  useEffect(() => {
    const len = game.history.length;
    if (len < ply) {
      const m = history[len];
      if (m) game.play(m.from as Square, m.to as Square, m.promotion as PieceSymbol | undefined);
    } else if (len > ply) {
      game.undo();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ply, game.history.length]);

  // Simpan ringkasan sekali, setelah semua langkah selesai dianalisis.
  const saved = useRef(false);
  useEffect(() => {
    if (saved.current || record.review) return;
    if (status !== 'ready' || n === 0 || rows.length < n) return;
    saved.current = true;
    updateReview(record.id, summarize(rows, Date.now()));
  }, [status, n, rows, record]);

  const cur: ReviewRow | undefined = ply > 0 ? rows.find((r: ReviewRow) => r.i === ply - 1) : undefined;
  const curEval = fens[ply] ? evals[fens[ply]] : undefined;
  const turnAt = (fens[ply] ?? '').split(' ')[1] === 'b' ? 'b' : 'w';
  const whiteScore = curEval ? toWhite(curEval.score, turnAt) : null;
  const whiteWin = whiteScore ? winPercent(whiteScore) : 50;
  const pvSan = cur ? pvToSan(cur.fenBefore, cur.eb.pv, 6) : [];

  const moments = useMemo(
    () =>
      rows
        .filter((r: ReviewRow) => r.cls.kind === 'mistake' || r.cls.kind === 'blunder')
        .sort((a: ReviewRow, b: ReviewRow) => b.cls.loss - a.cls.loss)
        .slice(0, 6),
    [rows],
  );

  const moveNo = (i: number) => `${Math.floor(i / 2) + 1}${i % 2 === 0 ? '.' : '…'}`;
  const who = (c: Color) =>
    `${COLOR_NAME[c]}${record.me === c ? ' (kamu)' : ''}`;

  return (
    <div className="mx-auto max-w-xl animate-rise space-y-3">
      <Button variant="ghost" onClick={onBack}>
        <ArrowLeft size={16} /> Riwayat
      </Button>

      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-gold">Game Review</p>
        <h1 className="mt-1 text-3xl font-semibold">{resultLabel(record)}</h1>
        <p className="mt-1 text-xs text-stone">
          {MODE_LABEL[record.mode]} · {record.opponent} · {formatDate(record.at)} ·{' '}
          {REASON_LABEL[record.reason]}
        </p>
      </div>

      {n === 0 && (
        <Card>
          <p className="text-sm text-stone">Data langkah game ini tidak bisa dibaca.</p>
        </Card>
      )}

      {n > 0 && status === 'loading' && (
        <Card className="py-3">
          <p className="text-sm text-stone">Memuat mesin analisis (±2 MB)…</p>
        </Card>
      )}
      {status === 'error' && (
        <Card className="py-3">
          <p className="break-words text-sm text-ivory">Mesin analisis gagal: {error}</p>
        </Card>
      )}
      {n > 0 && status === 'ready' && done < total && (
        <Card className="py-3">
          <p className="text-sm text-stone">
            Menganalisis posisi {done}/{total}… Tetap bisa menelusuri game sambil menunggu.
          </p>
        </Card>
      )}

      {n > 0 && (
        <>
          <div>
            <div className="mb-1 flex justify-between text-xs text-stone">
              <span>Putih {whiteWin.toFixed(0)}%</span>
              <span>{whiteScore ? `Evaluasi ${formatScore(whiteScore)}` : 'Belum dianalisis'}</span>
              <span>Hitam {(100 - whiteWin).toFixed(0)}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-charcoal">
              <div
                className="h-full bg-ivory transition-all duration-500"
                style={{ width: `${whiteWin}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-gold/20 bg-olive p-2 shadow-xl shadow-black/30">
            <div className="relative mx-auto w-full max-w-[min(100%,75vh)]">
              <Board
                pieces={game.pieces}
                orientation={orientation}
                gameKey={game.gameKey}
                lastMove={game.lastMove}
                checkSquare={game.checkSquare}
                checkmate={ply === n && record.reason === 'checkmate'}
                canMovePiece={() => false}
                getLegalTargets={game.getLegalTargets}
                onMove={() => false}
              />
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2">
            <Button variant="secondary" onClick={() => setPly(0)} disabled={ply === 0}>
              <ChevronsLeft size={18} />
            </Button>
            <Button variant="secondary" onClick={() => setPly((p: number) => Math.max(0, p - 1))} disabled={ply === 0}>
              <ChevronLeft size={18} />
            </Button>
            <Button variant="secondary" onClick={() => setPly((p: number) => Math.min(n, p + 1))} disabled={ply === n}>
              <ChevronRight size={18} />
            </Button>
            <Button variant="secondary" onClick={() => setPly(n)} disabled={ply === n}>
              <ChevronsRight size={18} />
            </Button>
            <Button
              variant="secondary"
              onClick={() => setOrientation((o: Color) => (o === 'w' ? 'b' : 'w'))}
            >
              <ArrowUpDown size={18} />
            </Button>
          </div>

          <Card>
            <h2 className="mb-2 text-xl font-semibold">Grafik evaluasi</h2>
            <svg
              viewBox={`0 0 ${GW} ${GH}`}
              className="h-24 w-full touch-none rounded-lg bg-charcoal"
              onPointerDown={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setPly(pickIndex(e.clientX - r.left, r.width, series.length));
              }}
              onPointerMove={(e) => {
                if (e.buttons !== 1) return;
                const r = e.currentTarget.getBoundingClientRect();
                setPly(pickIndex(e.clientX - r.left, r.width, series.length));
              }}
            >
              <line
                x1="0"
                x2={GW}
                y1={GH / 2}
                y2={GH / 2}
                stroke="#96958A"
                strokeOpacity="0.4"
                strokeDasharray="3 3"
              />
              <path d={graph.area} fill="#F3EFE5" fillOpacity="0.12" />
              <path d={graph.line} fill="none" stroke="#C5A46D" strokeWidth="1.5" />
              {rows
                .filter((r: ReviewRow) => r.cls.kind === 'mistake' || r.cls.kind === 'blunder')
                .map((r: ReviewRow) => {
                  const p = graph.points[r.i + 1];
                  return p ? (
                    <circle key={r.i} cx={p.x} cy={p.y} r="3" fill={KIND_COLOR[r.cls.kind]} />
                  ) : null;
                })}
              <line
                x1={xOf(ply, series.length, GW)}
                x2={xOf(ply, series.length, GW)}
                y1="0"
                y2={GH}
                stroke="#F3EFE5"
                strokeWidth="1"
              />
            </svg>
            <p className="mt-2 text-[11px] text-stone">
              Naik = Putih unggul. Titik jingga/merah menandai kesalahan dan blunder.
              Sentuh atau geser grafik untuk pindah posisi.
            </p>
          </Card>

          <Card>
            {ply === 0 || !cur ? (
              <p className="text-sm text-stone">
                {ply === 0
                  ? 'Posisi awal. Tekan ▶ atau pilih langkah di bawah untuk menelusuri game.'
                  : 'Langkah ini belum selesai dianalisis…'}
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge kind={cur.cls.kind} />
                  <span className="font-serif text-lg">
                    {moveNo(cur.i)} {cur.move.san}
                  </span>
                  <span className="text-xs text-stone">
                    ({COLOR_NAME[cur.move.color]} · {KIND_LABEL[cur.cls.kind]} · kehilangan{' '}
                    {cur.cls.loss.toFixed(1)}% peluang)
                  </span>
                </div>
                <p className="text-sm leading-relaxed">
                  {explainMove({
                    fenBefore: cur.fenBefore,
                    fenAfter: cur.fenAfter,
                    move: cur.move,
                    kind: cur.cls.kind,
                    loss: cur.cls.loss,
                    before: cur.eb.score,
                    after: cur.ea.score,
                    best: cur.eb.best,
                    replyBest: cur.ea.best,
                  })}
                </p>
                {pvSan.length > 0 && (
                  <p className="text-xs text-stone">
                    Garis terbaik dari posisi sebelum langkah: {pvSan.join(' ')} · kedalaman{' '}
                    {cur.eb.depth}
                  </p>
                )}
              </div>
            )}
          </Card>

          {rows.length > 0 && (
            <Card>
              <h2 className="mb-3 text-xl font-semibold">Ringkasan</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {(['w', 'b'] as const).map((c) => {
                  const acc = c === 'w' ? summary.accW : summary.accB;
                  return (
                    <div key={c} className="rounded-lg border border-gold/20 p-3">
                      <p className="font-medium">{who(c)}</p>
                      <p className="mt-1 font-serif text-2xl font-semibold">
                        {acc === null ? '-' : acc.toFixed(0) + '%'}
                      </p>
                      <p className="mb-2 text-stone">akurasi</p>
                      {KINDS.filter((k: MoveKind) => k !== 'book').map((k: MoveKind) => (
                        <p key={k} className="flex items-center gap-1.5 text-stone">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: KIND_COLOR[k] }}
                          />
                          {KIND_LABEL[k]}: {summary.counts[c][k] ?? 0}
                        </p>
                      ))}
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-[11px] text-stone">
                Akurasi = rata-rata sederhana per langkah dengan rumus Lichess. Bukan angka
                resmi platform mana pun. Penilaian bergantung pada kedalaman mesin di
                perangkat ini. Klasifikasi “Buku” belum ada karena database pembukaan belum
                dipasang.
              </p>
            </Card>
          )}

          {moments.length > 0 && (
            <Card>
              <h2 className="mb-3 text-xl font-semibold">Momen penting</h2>
              <div className="flex flex-wrap gap-2">
                {moments.map((r: ReviewRow) => (
                  <button
                    key={r.i}
                    type="button"
                    onClick={() => setPly(r.i + 1)}
                    className="flex items-center gap-1.5 rounded-md border border-gold/30 px-2.5 py-1.5 text-xs"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: KIND_COLOR[r.cls.kind] }}
                    />
                    {moveNo(r.i)} {r.move.san} · {KIND_LABEL[r.cls.kind]} (−
                    {r.cls.loss.toFixed(0)}%)
                  </button>
                ))}
              </div>
            </Card>
          )}

          <Card>
            <h2 className="mb-3 text-xl font-semibold">Semua langkah</h2>
            <div className="flex flex-wrap gap-1.5">
              {history.map((m: Move, i: number) => {
                const r = rows.find((x: ReviewRow) => x.i === i);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPly(i + 1)}
                    className={
                      'flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs ' +
                      (ply === i + 1 ? 'border-gold bg-forest' : 'border-gold/20')
                    }
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: r ? KIND_COLOR[r.cls.kind] : '#96958A' }}
                    />
                    {moveNo(i)} {m.san}
                  </button>
                );
              })}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
