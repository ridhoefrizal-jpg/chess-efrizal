import { useEffect, useRef } from 'react';
import { Chess } from 'chess.js';
import type { Color } from 'chess.js';
import type { MoveKind } from '../analysis/score';

// Riwayat game: penyimpanan di browser, penentu hasil, statistik, dan
// hook perekam. Semua data berasal dari game yang benar-benar dimainkan.

export type Mode = 'computer' | 'local' | 'online';
export type Winner = 'w' | 'b' | 'draw' | 'unknown';
export type Reason =
  | 'checkmate'
  | 'stalemate'
  | 'insufficient'
  | 'repetition'
  | 'fifty'
  | 'resign'
  | 'timeout'
  | 'unknown';

export interface ReviewSummary {
  at: number;
  accW: number | null;
  accB: number | null;
  counts: Record<Color, Partial<Record<MoveKind, number>>>;
}

export interface GameRecord {
  id: string;
  at: number;
  mode: Mode;
  moves: string[]; // SAN
  winner: Winner;
  reason: Reason;
  me: Color | null; // warna kita (null = main lokal, dua pemain)
  opponent: string;
  review?: ReviewSummary;
}

export type NewGame = Omit<GameRecord, 'id' | 'at' | 'review'>;

const KEY = 'efrizal-chess-history-v1';
const MAX_GAMES = 300;

const MODES: string[] = ['computer', 'local', 'online'];
const WINNERS: string[] = ['w', 'b', 'draw', 'unknown'];
const REASONS: string[] = [
  'checkmate',
  'stalemate',
  'insufficient',
  'repetition',
  'fifty',
  'resign',
  'timeout',
  'unknown',
];

function isNum(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x);
}

function cleanReview(x: unknown): ReviewSummary | undefined {
  if (!x || typeof x !== 'object') return undefined;
  const r = x as Record<string, unknown>;
  const acc = (v: unknown) => (v === null || isNum(v) ? (v as number | null) : null);
  const counts = r.counts as Record<string, unknown> | undefined;
  if (!isNum(r.at) || !counts || typeof counts !== 'object') return undefined;
  const side = (v: unknown): Partial<Record<MoveKind, number>> => {
    const out: Partial<Record<MoveKind, number>> = {};
    if (v && typeof v === 'object') {
      for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
        if (isNum(n)) out[k as MoveKind] = n;
      }
    }
    return out;
  };
  return { at: r.at, accW: acc(r.accW), accB: acc(r.accB), counts: { w: side(counts.w), b: side(counts.b) } };
}

function cleanRecord(x: unknown): GameRecord | null {
  if (!x || typeof x !== 'object') return null;
  const r = x as Record<string, unknown>;
  if (typeof r.id !== 'string' || !isNum(r.at)) return null;
  if (typeof r.mode !== 'string' || !MODES.includes(r.mode)) return null;
  if (!Array.isArray(r.moves) || !r.moves.every((m) => typeof m === 'string')) return null;
  if (typeof r.winner !== 'string' || !WINNERS.includes(r.winner)) return null;
  if (typeof r.reason !== 'string' || !REASONS.includes(r.reason)) return null;
  if (!(r.me === null || r.me === 'w' || r.me === 'b')) return null;
  if (typeof r.opponent !== 'string') return null;
  const rec: GameRecord = {
    id: r.id,
    at: r.at,
    mode: r.mode as Mode,
    moves: r.moves as string[],
    winner: r.winner as Winner,
    reason: r.reason as Reason,
    me: r.me as Color | null,
    opponent: r.opponent,
  };
  const review = cleanReview(r.review);
  if (review) rec.review = review;
  return rec;
}

function write(list: GameRecord[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_GAMES)));
    return true;
  } catch {
    return false;
  }
}

/** Semua game, terbaru dulu. Data rusak dibuang diam-diam. */
export function loadGames(): GameRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr: unknown = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const out: GameRecord[] = [];
    for (const x of arr) {
      const rec = cleanRecord(x);
      if (rec) out.push(rec);
    }
    return out.sort((a, b) => b.at - a.at);
  } catch {
    return [];
  }
}

export function getGame(id: string): GameRecord | null {
  return loadGames().find((g) => g.id === id) ?? null;
}

function signature(mode: string, moves: string[]): string {
  return mode + ':' + moves.join(' ');
}

/** Simpan game selesai. Mengembalikan null kalau duplikat atau gagal. */
export function saveGame(input: NewGame): GameRecord | null {
  const list = loadGames();
  const sig = signature(input.mode, input.moves);
  if (list.slice(0, 5).some((g) => signature(g.mode, g.moves) === sig)) return null;
  const now = Date.now();
  const rec: GameRecord = {
    ...input,
    id: now.toString(36) + Math.random().toString(36).slice(2, 7),
    at: now,
  };
  return write([rec, ...list]) ? rec : null;
}

export function updateReview(id: string, review: ReviewSummary): boolean {
  const list = loadGames();
  const rec = list.find((g) => g.id === id);
  if (!rec) return false;
  rec.review = review;
  return write(list);
}

export function deleteGame(id: string): boolean {
  return write(loadGames().filter((g) => g.id !== id));
}

export function clearGames(): boolean {
  try {
    localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}

export interface EndInfo {
  winner: Winner;
  reason: Reason;
}

export interface EndHints {
  /** Hasil dari server (game online), mis. "w-checkmate", "b-timeout". */
  serverResult?: string | null;
  timeoutLoser?: Color | null;
  /** Pihak yang menyerah, kalau papan sendiri tidak menunjukkan akhir game. */
  resignLoser?: Color | null;
  /** Pemenang menurut hasil dari hook papan (kalau ada). */
  winnerHint?: Color | null;
}

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

/** Baca pemenang dari objek hasil apa pun yang punya field `winner`. */
export function pickWinner(result: unknown): Color | null {
  if (result && typeof result === 'object') {
    const w = (result as { winner?: unknown }).winner;
    if (w === 'w' || w === 'white') return 'w';
    if (w === 'b' || w === 'black') return 'b';
  }
  return null;
}

function fromServer(r: string): EndInfo {
  const [head, ...rest] = r.split('-');
  const why = rest.join('-');
  if (head === 'draw') {
    const reason: Reason =
      why === 'stalemate'
        ? 'stalemate'
        : why === 'insufficient'
          ? 'insufficient'
          : why === 'repetition'
            ? 'repetition'
            : why === '50move'
              ? 'fifty'
              : 'unknown';
    return { winner: 'draw', reason };
  }
  if (head !== 'w' && head !== 'b') return { winner: 'unknown', reason: 'unknown' };
  const reason: Reason =
    why === 'resign' ? 'resign' : why === 'timeout' ? 'timeout' : why === 'checkmate' ? 'checkmate' : 'unknown';
  return { winner: head, reason };
}

/** Tentukan pemenang dan cara game berakhir. */
export function deriveEnd(moves: string[], h: EndHints = {}): EndInfo {
  if (h.serverResult) return fromServer(h.serverResult);
  const c = new Chess();
  try {
    for (const san of moves) c.move(san);
  } catch {
    return { winner: 'unknown', reason: 'unknown' };
  }
  if (c.isCheckmate()) return { winner: moves.length % 2 === 1 ? 'w' : 'b', reason: 'checkmate' };
  if (c.isStalemate()) return { winner: 'draw', reason: 'stalemate' };
  if (c.isInsufficientMaterial()) return { winner: 'draw', reason: 'insufficient' };
  if (c.isThreefoldRepetition()) return { winner: 'draw', reason: 'repetition' };
  if (c.isDraw()) return { winner: 'draw', reason: 'fifty' };
  if (h.timeoutLoser) return { winner: other(h.timeoutLoser), reason: 'timeout' };
  if (h.resignLoser) return { winner: other(h.resignLoser), reason: 'resign' };
  if (h.winnerHint) return { winner: h.winnerHint, reason: 'resign' };
  return { winner: 'unknown', reason: 'unknown' };
}

export interface Tally {
  w: number;
  d: number;
  l: number;
}

export interface Stats {
  total: number;
  byMode: Record<Mode, number>;
  mine: Tally; // game dengan warna kita dan hasil yang jelas
  asWhite: Tally;
  asBlack: Tally;
  computer: Tally;
  online: Tally;
  byOpponent: { name: string; t: Tally }[];
  reasons: Record<string, number>;
  avgMoves: number | null; // langkah penuh per game
  recent: ('w' | 'd' | 'l')[]; // terbaru dulu, maks 10
  reviewed: number;
  avgAccuracy: number | null;
  trend: { at: number; acc: number }[]; // terlama -> terbaru
}

const tally = (): Tally => ({ w: 0, d: 0, l: 0 });

export function tallyTotal(t: Tally): number {
  return t.w + t.d + t.l;
}

/** Hasil game dari sudut pandang kita, atau null kalau tidak bisa ditentukan. */
export function myResult(g: GameRecord): 'w' | 'd' | 'l' | null {
  if (g.me === null || g.winner === 'unknown') return null;
  if (g.winner === 'draw') return 'd';
  return g.winner === g.me ? 'w' : 'l';
}

export function computeStats(games: GameRecord[]): Stats {
  const s: Stats = {
    total: games.length,
    byMode: { computer: 0, local: 0, online: 0 },
    mine: tally(),
    asWhite: tally(),
    asBlack: tally(),
    computer: tally(),
    online: tally(),
    byOpponent: [],
    reasons: {},
    avgMoves: null,
    recent: [],
    reviewed: 0,
    avgAccuracy: null,
    trend: [],
  };
  const opp = new Map<string, Tally>();
  let plies = 0;
  const accs: number[] = [];

  // terbaru dulu
  const sorted = [...games].sort((a, b) => b.at - a.at);
  for (const g of sorted) {
    s.byMode[g.mode]++;
    plies += g.moves.length;
    s.reasons[g.reason] = (s.reasons[g.reason] ?? 0) + 1;
    const r = myResult(g);
    if (r) {
      s.mine[r]++;
      (g.me === 'w' ? s.asWhite : s.asBlack)[r]++;
      if (g.mode === 'computer') {
        s.computer[r]++;
        const t = opp.get(g.opponent) ?? tally();
        t[r]++;
        opp.set(g.opponent, t);
      }
      if (g.mode === 'online') s.online[r]++;
      if (s.recent.length < 10) s.recent.push(r);
    }
    if (g.review && g.me) {
      const acc = g.me === 'w' ? g.review.accW : g.review.accB;
      if (acc !== null) {
        s.reviewed++;
        accs.push(acc);
        s.trend.push({ at: g.at, acc });
      }
    }
  }
  s.byOpponent = [...opp.entries()]
    .map(([name, t]) => ({ name, t }))
    .sort((a, b) => tallyTotal(b.t) - tallyTotal(a.t) || a.name.localeCompare(b.name));
  s.avgMoves = games.length ? plies / games.length / 2 : null;
  s.avgAccuracy = accs.length ? accs.reduce((t, a) => t + a, 0) / accs.length : null;
  s.trend.reverse();
  return s;
}

export const MODE_LABEL: Record<Mode, string> = {
  computer: 'Lawan Komputer',
  local: 'Lokal',
  online: 'Online',
};

export const REASON_LABEL: Record<Reason, string> = {
  checkmate: 'Skakmat',
  stalemate: 'Pat',
  insufficient: 'Materi tidak cukup',
  repetition: 'Posisi berulang',
  fifty: 'Aturan 50 langkah',
  resign: 'Menyerah',
  timeout: 'Waktu habis',
  unknown: 'Tidak diketahui',
};

/** Label hasil singkat dari sudut pandang kita (atau netral untuk main lokal). */
export function resultLabel(g: GameRecord): string {
  const r = myResult(g);
  if (r === 'w') return 'Menang';
  if (r === 'l') return 'Kalah';
  if (r === 'd') return 'Remis';
  if (g.winner === 'draw') return 'Remis';
  if (g.winner === 'w') return 'Putih menang';
  if (g.winner === 'b') return 'Hitam menang';
  return 'Tidak diketahui';
}

export function formatDate(at: number): string {
  try {
    return new Date(at).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function fullMoves(g: GameRecord): number {
  return Math.ceil(g.moves.length / 2);
}

export interface RecorderArgs {
  mode: Mode;
  moves: string[]; // SAN
  ended: boolean;
  me: Color | null;
  opponent: string;
  hints?: EndHints;
}

/** Menyimpan game ke riwayat tepat satu kali saat game selesai. */
export function useGameRecorder(a: RecorderArgs) {
  const recorded = useRef(false);
  const movesKey = a.moves.join(' ');
  useEffect(() => {
    if (!a.ended) {
      recorded.current = false;
      return;
    }
    if (recorded.current || a.moves.length === 0) return;
    recorded.current = true;
    const end = deriveEnd(a.moves, a.hints);
    saveGame({
      mode: a.mode,
      moves: a.moves,
      winner: end.winner,
      reason: end.reason,
      me: a.me,
      opponent: a.opponent,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.ended, movesKey]);
}
