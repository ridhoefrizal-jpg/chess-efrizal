import { Chess } from 'chess.js'
import type { Move } from 'chess.js'
import { formatScore, toWhite } from './score'
import type { MoveKind, Score } from './score'

const PIECE: Record<string, string> = {
  p: 'pion',
  n: 'kuda',
  b: 'gajah',
  r: 'benteng',
  q: 'menteri',
  k: 'raja',
}

/** Ubah langkah UCI jadi objek langkah chess.js pada FEN tertentu (atau null). */
export function uciToMove(fen: string, uci: string): Move | null {
  try {
    const c = new Chess(fen)
    return c.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length === 5 ? uci[4] : undefined,
    })
  } catch {
    return null
  }
}

/** Ubah garis UCI jadi daftar SAN mulai dari FEN. Berhenti di langkah ilegal. */
export function pvToSan(fen: string, pv: string[], max = 6): string[] {
  const c = new Chess(fen)
  const out: string[] = []
  for (const uci of pv.slice(0, max)) {
    try {
      const m = c.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length === 5 ? uci[4] : undefined,
      })
      out.push(m.san)
    } catch {
      break
    }
  }
  return out
}

export interface ExplainInput {
  fenBefore: string
  fenAfter: string
  move: Move
  kind: MoveKind
  loss: number
  before: Score // posisi sebelum langkah, sudut pandang yang melangkah
  after: Score // posisi sesudah langkah, sudut pandang lawan
  best: string | null // langkah terbaik (UCI) dari posisi sebelum
  replyBest: string | null // balasan terbaik lawan (UCI) dari posisi sesudah
}

const OPENING: Record<MoveKind, string> = {
  best: 'Ini langkah terbaik menurut mesin.',
  excellent: 'Langkah sangat baik, nyaris setara dengan yang terbaik.',
  good: 'Langkah baik, ada pilihan yang sedikit lebih kuat.',
  book: 'Langkah buku pembukaan.',
  inaccuracy: 'Kurang akurat, kamu melepas sebagian keunggulan.',
  mistake: 'Kesalahan, posisimu memburuk cukup jelas.',
  blunder: 'Blunder, posisimu memburuk drastis.',
}

/** Penjelasan yang hanya memakai fakta dari posisi nyata + hasil mesin. */
export function explainMove(x: ExplainInput): string {
  const parts: string[] = [OPENING[x.kind]]
  const mover = x.move.color

  // Mat yang terlewat atau diberikan.
  if (x.before.mate !== null && x.before.mate > 0 && x.kind !== 'best') {
    const bm = x.best ? uciToMove(x.fenBefore, x.best) : null
    parts.push(
      `Kamu melewatkan mat dalam ${x.before.mate} langkah${bm ? ' dengan ' + bm.san : ''}.`,
    )
  } else if (x.after.mate !== null && x.after.mate > 0) {
    parts.push(`Langkah ini membuka jalan mat bagi lawan dalam ${x.after.mate} langkah.`)
  }

  if (x.kind !== 'best' && x.kind !== 'book' && x.best) {
    const bm = uciToMove(x.fenBefore, x.best)
    if (bm) {
      const ev = formatScore(toWhite(x.before, mover))
      parts.push(`Langkah terbaik: ${bm.san} (evaluasi ${ev} dari sisi Putih).`)
      // Tangkapan yang dilewatkan.
      if (bm.captured && !x.move.captured) {
        parts.push(`${bm.san} menangkap ${PIECE[bm.captured]} lawan, tapi tidak kamu ambil.`)
      }
    }
  }

  // Balasan lawan yang menghukum.
  if (
    (x.kind === 'inaccuracy' || x.kind === 'mistake' || x.kind === 'blunder') &&
    x.replyBest
  ) {
    const rm = uciToMove(x.fenAfter, x.replyBest)
    if (rm) {
      if (rm.captured) {
        parts.push(
          `Lawan bisa membalas ${rm.san} dan menangkap ${PIECE[rm.captured]} di ${rm.to}.`,
        )
      } else if (rm.san.includes('#')) {
        parts.push(`Lawan bisa membalas ${rm.san} (skakmat).`)
      } else {
        parts.push(`Balasan terbaik lawan: ${rm.san}.`)
      }
    }
  }

  if (x.kind === 'best' && x.move.captured) {
    parts.push(`Kamu menangkap ${PIECE[x.move.captured]} lawan di ${x.move.to}.`)
  }
  return parts.join(' ')
}
