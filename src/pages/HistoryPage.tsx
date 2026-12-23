import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import {
  MODE_LABEL,
  REASON_LABEL,
  clearGames,
  computeStats,
  deleteGame,
  formatDate,
  fullMoves,
  loadGames,
  myResult,
  resultLabel,
  tallyTotal,
} from '../history/history';
import type { GameRecord, Reason, Tally } from '../history/history';
import { buildGraph } from '../review/review';
import { cn } from '../utils/cn';

const GREEN = '#7FA650';
const RED = '#CA3431';

function TallyBar({ t }: { t: Tally }) {
  const n = tallyTotal(t);
  if (n === 0) return <p className="text-sm text-stone">Belum ada.</p>;
  const pct = (v: number) => `${(v / n) * 100}%`;
  return (
    <div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-charcoal">
        <div style={{ width: pct(t.w), backgroundColor: GREEN }} />
        <div className="bg-stone" style={{ width: pct(t.d) }} />
        <div style={{ width: pct(t.l), backgroundColor: RED }} />
      </div>
      <p className="mt-1.5 text-xs text-stone">
        Menang {t.w} · Remis {t.d} · Kalah {t.l}
      </p>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border border-gold/20 p-3">
      <p className="text-[11px] uppercase tracking-widest text-gold">{label}</p>
      <p className="mt-1 font-serif text-2xl font-semibold">{value}</p>
      {note && <p className="text-[11px] text-stone">{note}</p>}
    </div>
  );
}

type Confirm = { kind: 'one'; id: string } | { kind: 'all' } | null;

export function HistoryPage({ onReview }: { onReview: (id: string) => void }) {
  const [games, setGames] = useState<GameRecord[]>(() => loadGames());
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [shown, setShown] = useState(30);
  const st = useMemo(() => computeStats(games), [games]);

  const doConfirm = () => {
    if (confirm?.kind === 'one') deleteGame(confirm.id);
    if (confirm?.kind === 'all') clearGames();
    setGames(loadGames());
    setConfirm(null);
  };

  const mineTotal = tallyTotal(st.mine);
  const winRate = mineTotal > 0 ? Math.round((st.mine.w / mineTotal) * 100) : null;
  const trend = useMemo(
    () => buildGraph(st.trend.map((p) => p.acc), 300, 80),
    [st.trend],
  );

  if (games.length === 0) {
    return (
      <div className="mx-auto max-w-xl animate-rise space-y-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-gold">Dashboard</p>
          <h1 className="mt-1 text-3xl font-semibold">Riwayat dan statistik</h1>
        </div>
        <Card>
          <p className="text-sm text-stone">
            Belum ada game tersimpan. Selesaikan satu game (lawan komputer, lokal, atau
            online) dan hasilnya otomatis muncul di sini. Tidak ada angka bawaan: semua
            statistik dihitung dari game yang benar-benar kamu mainkan.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl animate-rise space-y-4">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-gold">Dashboard</p>
        <h1 className="mt-1 text-3xl font-semibold">Riwayat dan statistik</h1>
      </div>

      <Card>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Total game" value={String(st.total)} />
          <Stat label="Menang" value={String(st.mine.w)} />
          <Stat label="Remis" value={String(st.mine.d)} />
          <Stat label="Kalah" value={String(st.mine.l)} />
        </div>
        <div className="mt-4">
          <TallyBar t={st.mine} />
        </div>
        <p className="mt-2 text-xs text-stone">
          {winRate === null
            ? 'Menang, remis, dan kalah dihitung dari game lawan komputer dan online yang hasilnya jelas.'
            : `Persentase menang ${winRate}% dari ${mineTotal} game lawan komputer dan online yang hasilnya jelas. Main lokal tidak dihitung karena dua pemain memakai satu perangkat.`}
        </p>
        {st.recent.length > 0 && (
          <div className="mt-3 flex items-center gap-1.5">
            <span className="mr-1 text-xs text-stone">Terakhir:</span>
            {st.recent.map((r, i) => (
              <span
                key={i}
                className="flex h-6 w-6 items-center justify-center rounded text-[11px] font-semibold text-forest"
                style={{ backgroundColor: r === 'w' ? GREEN : r === 'l' ? RED : '#96958A' }}
              >
                {r === 'w' ? 'M' : r === 'l' ? 'K' : 'R'}
              </span>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-xl font-semibold">Rincian</h2>
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-sm font-medium">Sebagai Putih</p>
            <TallyBar t={st.asWhite} />
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium">Sebagai Hitam</p>
            <TallyBar t={st.asBlack} />
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium">Online</p>
            <TallyBar t={st.online} />
          </div>
          {st.byOpponent.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium">Lawan komputer, per level</p>
              <div className="space-y-3">
                {st.byOpponent.map((o) => (
                  <div key={o.name}>
                    <p className="mb-1 text-xs text-stone">{o.name}</p>
                    <TallyBar t={o.t} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 text-xl font-semibold">Akurasi</h2>
        {st.avgAccuracy === null ? (
          <p className="text-sm text-stone">
            Belum ada game yang direview. Tekan Review pada salah satu game di bawah, dan
            akurasimu dihitung dari analisis mesin.
          </p>
        ) : (
          <>
            <p className="font-serif text-3xl font-semibold">{st.avgAccuracy.toFixed(0)}%</p>
            <p className="text-xs text-stone">
              Rata-rata akurasi sisimu dari {st.reviewed} game yang sudah direview.
            </p>
            {st.trend.length >= 2 && (
              <svg viewBox="0 0 300 80" className="mt-3 h-20 w-full rounded-lg bg-charcoal">
                <path d={trend.area} fill="#F3EFE5" fillOpacity="0.1" />
                <path d={trend.line} fill="none" stroke="#C5A46D" strokeWidth="1.5" />
              </svg>
            )}
          </>
        )}
        <p className="mt-2 text-[11px] text-stone">
          Akurasi = rata-rata sederhana per langkah dengan rumus Lichess. Bukan angka resmi
          platform mana pun, dan bergantung pada kemampuan mesin di perangkat ini.
        </p>
      </Card>

      <Card>
        <h2 className="mb-3 text-xl font-semibold">Cara game berakhir</h2>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(st.reasons) as Reason[]).map((k) => (
            <span key={k} className="rounded-md border border-gold/20 px-2.5 py-1 text-xs">
              {REASON_LABEL[k]} · {st.reasons[k]}
            </span>
          ))}
        </div>
        {st.avgMoves !== null && (
          <p className="mt-3 text-xs text-stone">
            Rata-rata {st.avgMoves.toFixed(0)} langkah per game.
          </p>
        )}
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Semua game</h2>
          <Button variant="ghost" onClick={() => setConfirm({ kind: 'all' })}>
            Hapus semua
          </Button>
        </div>
        <div className="mt-3 space-y-2">
          {games.slice(0, shown).map((g) => {
            const r = myResult(g);
            const acc = g.review ? (g.me === 'b' ? g.review.accB : g.review.accW) : null;
            return (
              <div
                key={g.id}
                className="flex items-center gap-3 rounded-lg border border-gold/20 p-3"
              >
                <span
                  className={cn(
                    'w-16 shrink-0 rounded-md px-2 py-1 text-center text-[11px] font-semibold',
                    r === null && 'bg-olive text-ivory',
                  )}
                  style={
                    r === 'w'
                      ? { backgroundColor: GREEN, color: '#14251E' }
                      : r === 'l'
                        ? { backgroundColor: RED, color: '#F3EFE5' }
                        : r === 'd'
                          ? { backgroundColor: '#96958A', color: '#14251E' }
                          : undefined
                  }
                >
                  {resultLabel(g)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {MODE_LABEL[g.mode]} · {g.opponent}
                  </p>
                  <p className="text-xs text-stone">
                    {formatDate(g.at)} · {fullMoves(g)} langkah · {REASON_LABEL[g.reason]}
                    {g.me ? ` · kamu ${g.me === 'w' ? 'Putih' : 'Hitam'}` : ''}
                    {acc !== null ? ` · akurasi ${acc.toFixed(0)}%` : ''}
                  </p>
                </div>
                <Button variant="secondary" onClick={() => onReview(g.id)}>
                  Review
                </Button>
                <button
                  type="button"
                  aria-label="Hapus game"
                  onClick={() => setConfirm({ kind: 'one', id: g.id })}
                  className="p-1 text-stone"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })}
        </div>
        {games.length > shown && (
          <div className="mt-3">
            <Button variant="secondary" onClick={() => setShown((s) => s + 30)}>
              Tampilkan lebih banyak
            </Button>
          </div>
        )}
        <p className="mt-3 text-[11px] text-stone">
          Riwayat disimpan di browser ini saja (maksimal 300 game terbaru). Menghapus data
          browser menghapus riwayat, dan perangkat lain punya riwayatnya sendiri.
        </p>
      </Card>

      <Modal
        open={confirm !== null}
        title={confirm?.kind === 'all' ? 'Hapus semua riwayat?' : 'Hapus game ini?'}
        onClose={() => setConfirm(null)}
      >
        <p>
          {confirm?.kind === 'all'
            ? 'Semua game dan statistik di perangkat ini akan dihapus. Ini tidak bisa dibatalkan.'
            : 'Game ini dihapus dari riwayat dan statistik. Ini tidak bisa dibatalkan.'}
        </p>
        <div className="mt-5 flex gap-3">
          <Button onClick={doConfirm}>Hapus</Button>
          <Button variant="ghost" onClick={() => setConfirm(null)}>
            Batal
          </Button>
        </div>
      </Modal>
    </div>
  );
}
