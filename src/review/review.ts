import type { Move } from 'chess.js';
import { averageAccuracy, classifyMove, toWhite, winPercent } from '../analysis/score';
import type { Classified, MoveKind } from '../analysis/score';
import type { PosEval } from '../hooks/useAnalysis';
import type { ReviewSummary } from '../history/history';

// Logika murni Game Review: baris per langkah, deret evaluasi, ringkasan, grafik.

export interface ReviewRow {
  i: number; // indeks langkah (0 = langkah pertama Putih)
  move: Move;
  fenBefore: string;
  fenAfter: string;
  eb: PosEval;
  ea: PosEval;
  cls: Classified;
}

export const KINDS: MoveKind[] = [
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'blunder',
];

/** Gabungkan langkah dengan evaluasi sebelum/sesudahnya. Hanya yang datanya sudah lengkap. */
export function buildRows(
  history: Move[],
  fens: string[],
  evals: Record<string, PosEval>,
): ReviewRow[] {
  const out: ReviewRow[] = [];
  history.forEach((move, i) => {
    const fenBefore = fens[i];
    const fenAfter = fens[i + 1];
    const eb = evals[fenBefore];
    const ea = evals[fenAfter];
    if (!eb || !ea) return;
    const played = move.from + move.to + (move.promotion ?? '');
    out.push({
      i,
      move,
      fenBefore,
      fenAfter,
      eb,
      ea,
      cls: classifyMove(eb.score, ea.score, played, eb.best),
    });
  });
  return out;
}

/** Peluang menang Putih (0-100) di tiap posisi; null kalau belum dianalisis. */
export function whiteSeries(fens: string[], evals: Record<string, PosEval>): (number | null)[] {
  return fens.map((fen) => {
    const ev = evals[fen];
    if (!ev) return null;
    const turn = fen.split(' ')[1] === 'b' ? 'b' : 'w';
    return winPercent(toWhite(ev.score, turn));
  });
}

export function summarize(rows: ReviewRow[], at: number): ReviewSummary {
  const side = (c: 'w' | 'b') => {
    const mine = rows.filter((r) => r.move.color === c);
    const counts: Partial<Record<MoveKind, number>> = {};
    for (const k of KINDS) counts[k] = mine.filter((r) => r.cls.kind === k).length;
    return { acc: averageAccuracy(mine.map((r) => r.cls.loss)), counts };
  };
  const w = side('w');
  const b = side('b');
  return { at, accW: w.acc, accB: b.acc, counts: { w: w.counts, b: b.counts } };
}

export interface Pt {
  x: number;
  y: number;
}

export interface Graph {
  line: string; // garis (path SVG)
  area: string; // area di bawah garis
  points: (Pt | null)[]; // posisi tiap data (null = belum ada)
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function xOf(i: number, n: number, width: number): number {
  return n <= 1 ? 0 : (i / (n - 1)) * width;
}

export function yOf(v: number, height: number): number {
  const c = Math.max(0, Math.min(100, v));
  return height - (c / 100) * height;
}

/** Ubah deret nilai 0-100 jadi path SVG. Nilai null memutus garis. */
export function buildGraph(series: (number | null)[], width: number, height: number): Graph {
  const n = series.length;
  const points: (Pt | null)[] = series.map((v, i) =>
    v === null ? null : { x: r2(xOf(i, n, width)), y: r2(yOf(v, height)) },
  );
  let line = '';
  let area = '';
  let run: Pt[] = [];
  const flush = () => {
    if (run.length === 0) return;
    line += 'M' + run.map((p) => `${p.x} ${p.y}`).join(' L');
    const first = run[0];
    const last = run[run.length - 1];
    area +=
      `M${first.x} ${height} L` +
      run.map((p) => `${p.x} ${p.y}`).join(' L') +
      ` L${last.x} ${height} Z`;
    run = [];
  };
  for (const p of points) {
    if (p === null) flush();
    else run.push(p);
  }
  flush();
  return { line, area, points };
}

/** Posisi sentuh (px dari kiri) -> indeks data terdekat. */
export function pickIndex(px: number, boxWidth: number, n: number): number {
  if (n <= 1 || boxWidth <= 0) return 0;
  const i = Math.round((px / boxWidth) * (n - 1));
  return Math.max(0, Math.min(n - 1, i));
}
