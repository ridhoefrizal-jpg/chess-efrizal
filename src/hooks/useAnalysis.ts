import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import type { Move } from 'chess.js'
import { UciEngine } from '../engine/uci'
import { DRAWN, MATED } from '../analysis/score'
import type { Score } from '../analysis/score'

export interface PosEval {
  fen: string
  score: Score // sudut pandang pihak yang jalan di posisi itu
  best: string | null // UCI
  pv: string[] // UCI
  depth: number
}

export type AnalysisStatus = 'off' | 'loading' | 'ready' | 'error'

function terminalEval(fen: string): PosEval | null {
  const c = new Chess(fen)
  if (c.isCheckmate()) return { fen, score: MATED, best: null, pv: [], depth: 0 }
  if (c.isGameOver()) return { fen, score: DRAWN, best: null, pv: [], depth: 0 }
  return null
}

/**
 * Menganalisis semua posisi dalam sebuah permainan memakai Stockfish
 * (mesin terpisah dari lawan komputer). Posisi terbaru dianalisis lebih dulu.
 */
export function useAnalysis(history: Move[], enabled: boolean) {
  const fens = useMemo(() => {
    const c = new Chess()
    const out = [c.fen()]
    for (const m of history) {
      c.move(m.san)
      out.push(c.fen())
    }
    return out
  }, [history])

  const [evals, setEvals] = useState<Record<string, PosEval>>({})
  const [status, setStatus] = useState<AnalysisStatus>('off')
  const [error, setError] = useState('')

  const engineRef = useRef<UciEngine | null>(null)
  const wantedRef = useRef<string[]>([])
  const evalsRef = useRef<Record<string, PosEval>>({})
  const runningRef = useRef(false)
  const aliveRef = useRef(false)

  const pump = useCallback(async () => {
    if (runningRef.current) return
    const eng = engineRef.current
    if (!eng) return
    runningRef.current = true
    try {
      for (;;) {
        if (!aliveRef.current || engineRef.current !== eng) break
        const fen = [...wantedRef.current]
          .reverse()
          .find((f: string) => !evalsRef.current[f])
        if (!fen) break
        let ev = terminalEval(fen)
        if (!ev) {
          const r = await eng.analyse(fen, { movetime: 600, depth: 16 })
          if (!aliveRef.current || engineRef.current !== eng) break
          ev = {
            fen,
            score: { cp: r.cp ?? (r.mate === null ? 0 : null), mate: r.mate },
            best: r.best,
            pv: r.pv,
            depth: r.depth,
          }
        }
        evalsRef.current = { ...evalsRef.current, [fen]: ev }
        setEvals(evalsRef.current)
      }
    } catch (e) {
      if (aliveRef.current) {
        setError(e instanceof Error ? e.message : String(e))
        setStatus('error')
      }
    } finally {
      if (engineRef.current === eng) runningRef.current = false
    }
  }, [])

  // Nyalakan / matikan mesin analisis.
  useEffect(() => {
    if (!enabled) return
    aliveRef.current = true
    const eng = new UciEngine()
    engineRef.current = eng
    setStatus('loading')
    setError('')
    eng.ready
      .then(() => {
        if (engineRef.current !== eng) return
        setStatus('ready')
        void pump()
      })
      .catch((e: unknown) => {
        if (engineRef.current !== eng) return
        setError(e instanceof Error ? e.message : String(e))
        setStatus('error')
      })
    return () => {
      aliveRef.current = false
      runningRef.current = false
      eng.terminate()
      engineRef.current = null
      setStatus('off')
    }
  }, [enabled, pump])

  // Posisi baru -> lanjutkan analisis.
  useEffect(() => {
    wantedRef.current = fens
    if (status === 'ready') void pump()
  }, [fens, status, pump])

  const done = fens.filter((f: string) => evals[f]).length
  return { fens, evals, status, error, done, total: fens.length }
}
