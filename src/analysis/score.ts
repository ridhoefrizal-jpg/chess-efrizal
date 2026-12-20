// Logika murni analisis: peluang menang, klasifikasi langkah, akurasi.
// Semua Score di sini dari sudut pandang pihak yang SEDANG JALAN di posisi itu.

export interface Score {
  cp: number | null
  mate: number | null
}

export type MoveKind =
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'

/** Nilai pengganti untuk posisi skakmat (pihak yang jalan sudah kalah). */
export const MATED: Score = { cp: -10000, mate: null }
export const DRAWN: Score = { cp: 0, mate: null }

export function negate(s: Score): Score {
  return {
    cp: s.cp === null ? null : -s.cp,
    mate: s.mate === null ? null : -s.mate,
  }
}

/** Peluang menang 0-100 (rumus logistik Lichess). */
export function winPercent(s: Score): number {
  if (s.mate !== null) return s.mate > 0 ? 100 : 0
  const cp = s.cp ?? 0
  if (cp <= -10000) return 0
  if (cp >= 10000) return 100
  const c = Math.max(-1000, Math.min(1000, cp))
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1)
}

/** Teks skor, mis. "+0.35", "-1.20", "M3". */
export function formatScore(s: Score): string {
  if (s.mate !== null) return (s.mate > 0 ? 'M' : '-M') + Math.abs(s.mate)
  const cp = s.cp ?? 0
  if (cp <= -10000) return '0-1'
  if (cp >= 10000) return '1-0'
  const v = (cp / 100).toFixed(2)
  return cp > 0 ? '+' + v : v
}

/** Ubah skor "pihak jalan" jadi sudut pandang Putih. */
export function toWhite(s: Score, turn: 'w' | 'b'): Score {
  return turn === 'w' ? s : negate(s)
}

export interface Classified {
  kind: MoveKind
  /** Kehilangan peluang menang (poin persen), >= 0. */
  loss: number
  beforeWin: number
  afterWin: number
}

/**
 * Menilai satu langkah.
 * before  = skor posisi sebelum langkah (sudut pandang yang melangkah)
 * after   = skor posisi sesudah langkah (sudut pandang lawan, yang kini jalan)
 * played / best = langkah dalam format UCI
 */
export function classifyMove(
  before: Score,
  after: Score,
  played: string,
  best: string | null,
): Classified {
  const beforeWin = winPercent(before)
  const afterWin = winPercent(negate(after))
  const loss = Math.max(0, beforeWin - afterWin)
  let kind: MoveKind
  if (best !== null && played === best) kind = 'best'
  else if (loss < 2) kind = 'excellent'
  else if (loss < 5) kind = 'good'
  else if (loss < 10) kind = 'inaccuracy'
  else if (loss < 20) kind = 'mistake'
  else kind = 'blunder'
  return { kind, loss, beforeWin, afterWin }
}

/** Akurasi satu langkah (rumus Lichess, 0-100) dari kehilangan peluang menang. */
export function moveAccuracy(loss: number): number {
  const a = 103.1668 * Math.exp(-0.04354 * loss) - 3.1669
  return Math.max(0, Math.min(100, a))
}

export function averageAccuracy(losses: number[]): number | null {
  if (losses.length === 0) return null
  const sum = losses.reduce((t, l) => t + moveAccuracy(l), 0)
  return sum / losses.length
}

export const KIND_LABEL: Record<MoveKind, string> = {
  best: 'Terbaik',
  excellent: 'Sangat baik',
  good: 'Baik',
  book: 'Buku',
  inaccuracy: 'Kurang akurat',
  mistake: 'Kesalahan',
  blunder: 'Blunder',
}
