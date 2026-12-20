import { useMemo, useState } from 'react'
import type { Move } from 'chess.js'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Badge } from '../ui/Badge'
import { COLOR_NAME } from '../../chess/result'
import { useAnalysis } from '../../hooks/useAnalysis'
import type { PosEval } from '../../hooks/useAnalysis'
import {
  KIND_LABEL,
  averageAccuracy,
  classifyMove,
  formatScore,
  toWhite,
  winPercent,
} from '../../analysis/score'
import type { Classified } from '../../analysis/score'
import { explainMove, pvToSan } from '../../analysis/explain'

const KIND_COLOR: Record<string, string> = {
  best: '#7FA650',
  excellent: '#96BC4B',
  good: '#8FA37E',
  book: '#B08F5C',
  inaccuracy: '#E6B84C',
  mistake: '#E58F2A',
  blunder: '#CA3431',
}

interface Row {
  i: number
  move: Move
  fenBefore: string
  fenAfter: string
  eb: PosEval
  ea: PosEval
  cls: Classified
}

export function AnalysisPanel({ history }: { history: Move[] }) {
  const [enabled, setEnabled] = useState(false)
  const [picked, setPicked] = useState<number | null>(null)
  const { fens, evals, status, error, done, total } = useAnalysis(history, enabled)

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = []
    history.forEach((move, i) => {
      const fenBefore = fens[i]
      const fenAfter = fens[i + 1]
      const eb = evals[fenBefore]
      const ea = evals[fenAfter]
      if (!eb || !ea) return
      const played = move.from + move.to + (move.promotion ?? '')
      out.push({
        i,
        move,
        fenBefore,
        fenAfter,
        eb,
        ea,
        cls: classifyMove(eb.score, ea.score, played, eb.best),
      })
    })
    return out
  }, [history, fens, evals])

  const selRow =
    (picked !== null ? rows.find((r: Row) => r.i === picked) : undefined) ??
    rows[rows.length - 1]

  const stats = (color: 'w' | 'b') => {
    const mine = rows.filter((r: Row) => r.move.color === color)
    const count = (k: string) => mine.filter((r: Row) => r.cls.kind === k).length
    return {
      acc: averageAccuracy(mine.map((r: Row) => r.cls.loss)),
      inacc: count('inaccuracy'),
      mistake: count('mistake'),
      blunder: count('blunder'),
      n: mine.length,
    }
  }

  if (!enabled) {
    return (
      <Card>
        <h2 className="mb-2 text-xl font-semibold">Analisis langkah</h2>
        <p className="text-sm text-stone">
          Mesin menilai tiap langkah: terbaik, kurang akurat, kesalahan, atau
          blunder. Memakai CPU perangkat, jadi dimatikan secara default.
        </p>
        <div className="mt-4">
          <Button onClick={() => setEnabled(true)}>Aktifkan analisis</Button>
        </div>
      </Card>
    )
  }

  const turnAfter = selRow ? (selRow.move.color === 'w' ? 'b' : 'w') : 'w'
  const whiteScore = selRow ? toWhite(selRow.ea.score, turnAfter) : null
  const whiteWin = whiteScore ? winPercent(whiteScore) : 50
  const pvSan = selRow ? pvToSan(selRow.fenBefore, selRow.eb.pv, 6) : []
  const sw = stats('w')
  const sb = stats('b')

  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Analisis langkah</h2>
        <Button variant="ghost" onClick={() => setEnabled(false)}>
          Matikan
        </Button>
      </div>

      {status === 'loading' && (
        <p className="mt-3 text-sm text-stone">Memuat mesin analisis…</p>
      )}
      {status === 'error' && (
        <p className="mt-3 break-words text-sm text-ivory">
          Mesin analisis gagal: {error}
        </p>
      )}
      {status === 'ready' && done < total && (
        <p className="mt-3 text-xs text-stone">
          Menganalisis posisi {done}/{total}…
        </p>
      )}

      {history.length === 0 && (
        <p className="mt-3 text-sm text-stone">
          Mainkan satu langkah, lalu penilaiannya muncul di sini.
        </p>
      )}

      {selRow && whiteScore && (
        <div className="mt-4 space-y-3">
          <div>
            <div className="mb-1 flex justify-between text-xs text-stone">
              <span>Putih {whiteWin.toFixed(0)}%</span>
              <span>Evaluasi {formatScore(whiteScore)}</span>
              <span>Hitam {(100 - whiteWin).toFixed(0)}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-charcoal">
              <div
                className="h-full bg-ivory transition-all duration-500"
                style={{ width: `${whiteWin}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge kind={selRow.cls.kind} />
            <span className="font-serif text-lg">
              {Math.floor(selRow.i / 2) + 1}
              {selRow.i % 2 === 0 ? '.' : '…'} {selRow.move.san}
            </span>
            <span className="text-xs text-stone">
              ({COLOR_NAME[selRow.move.color]} · {KIND_LABEL[selRow.cls.kind]} ·
              kehilangan {selRow.cls.loss.toFixed(1)}% peluang)
            </span>
          </div>

          <p className="text-sm leading-relaxed">
            {explainMove({
              fenBefore: selRow.fenBefore,
              fenAfter: selRow.fenAfter,
              move: selRow.move,
              kind: selRow.cls.kind,
              loss: selRow.cls.loss,
              before: selRow.eb.score,
              after: selRow.ea.score,
              best: selRow.eb.best,
              replyBest: selRow.ea.best,
            })}
          </p>

          {pvSan.length > 0 && (
            <p className="text-xs text-stone">
              Garis terbaik dari posisi sebelum langkah: {pvSan.join(' ')} · kedalaman{' '}
              {selRow.eb.depth}
            </p>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs uppercase tracking-widest text-gold">Semua langkah</p>
          <div className="flex flex-wrap gap-1.5">
            {rows.map((r: Row) => (
              <button
                key={r.i}
                type="button"
                onClick={() => setPicked(r.i)}
                className={
                  'flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs ' +
                  (selRow && selRow.i === r.i
                    ? 'border-gold bg-forest'
                    : 'border-gold/20')
                }
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: KIND_COLOR[r.cls.kind] }}
                />
                {Math.floor(r.i / 2) + 1}
                {r.i % 2 === 0 ? '.' : '…'} {r.move.san}
              </button>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            {[
              { c: 'w' as const, s: sw },
              { c: 'b' as const, s: sb },
            ].map(({ c, s }) => (
              <div key={c} className="rounded-lg border border-gold/20 p-3">
                <p className="font-medium">{COLOR_NAME[c]}</p>
                <p className="mt-1 text-stone">
                  Akurasi {s.acc === null ? '-' : s.acc.toFixed(0) + '%'}
                </p>
                <p className="text-stone">
                  Kurang akurat {s.inacc} · Kesalahan {s.mistake} · Blunder {s.blunder}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-stone">
            Akurasi = rata-rata sederhana per langkah dengan rumus Lichess. Bukan
            angka resmi platform mana pun. Penilaian bergantung pada kedalaman
            mesin di perangkat ini.
          </p>
        </div>
      )}
    </Card>
  )
}
