import type { Level } from '../chess/levels'

export interface EngineMove {
  from: string
  to: string
  promotion?: 'q' | 'r' | 'b' | 'n'
}

type Waiter = (line: string) => boolean // true = selesai, lepas listener

/** Hasil analisis satu posisi. Skor dari sudut pandang pihak yang jalan. */
export interface AnalysisResult {
  depth: number
  cp: number | null
  mate: number | null
  best: string | null // langkah terbaik, format UCI (mis. e2e4)
  pv: string[] // garis terbaik, format UCI
}

/** Ambil depth/score/pv dari satu baris "info ...". null bila bukan baris pv utama. */
export function parseInfo(line: string): Omit<AnalysisResult, 'best'> | null {
  if (!line.startsWith('info ') || !line.includes(' pv ')) return null
  if (line.includes(' lowerbound') || line.includes(' upperbound')) return null
  const t = line.split(/\s+/)
  const mpv = t.indexOf('multipv')
  if (mpv >= 0 && t[mpv + 1] !== '1') return null
  const d = t.indexOf('depth')
  const sc = t.indexOf('score')
  const pi = t.indexOf('pv')
  if (d < 0 || sc < 0 || pi < 0) return null
  const kind = t[sc + 1]
  const val = parseInt(t[sc + 2], 10)
  if (Number.isNaN(val) || (kind !== 'cp' && kind !== 'mate')) return null
  return {
    depth: parseInt(t[d + 1], 10) || 0,
    cp: kind === 'cp' ? val : null,
    mate: kind === 'mate' ? val : null,
    pv: t.slice(pi + 1),
  }
}

/** Pembungkus UCI di atas Web Worker Stockfish (single-thread, aman untuk iOS). */
export class UciEngine {
  private worker: Worker | null = null
  private waiters: Waiter[] = []
  private chain: Promise<unknown> = Promise.resolve()
  private searching = false
  private infoListener: ((line: string) => void) | null = null
  ready: Promise<void>

  constructor(private url = '/stockfish/engine.js') {
    this.ready = this.boot()
  }

  private boot(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      let w: Worker
      try {
        w = new Worker(this.url)
      } catch (e) {
        reject(new Error('Worker tidak bisa dibuat: ' + String(e)))
        return
      }
      this.worker = w
      const timer = setTimeout(() => reject(new Error('Mesin tidak merespons (timeout 20 detik).')), 20000)
      w.onerror = (ev) => {
        clearTimeout(timer)
        reject(new Error('Mesin gagal dimuat: ' + (ev.message || 'berkas engine.js/engine.wasm tidak ditemukan')))
      }
      w.onmessage = (ev: MessageEvent) => {
        const line = typeof ev.data === 'string' ? ev.data : String(ev.data)
        this.infoListener?.(line)
        this.waiters = this.waiters.filter((fn) => !fn(line))
      }
      this.waitFor((l) => l === 'uciok').then(() => {
        this.send('isready')
        return this.waitFor((l) => l === 'readyok')
      }).then(() => {
        clearTimeout(timer)
        resolve()
      })
      this.send('uci')
    })
  }

  private send(cmd: string) {
    this.worker?.postMessage(cmd)
  }

  private waitFor(match: (line: string) => boolean): Promise<string> {
    return new Promise((resolve) => {
      this.waiters.push((line) => {
        if (match(line)) {
          resolve(line)
          return true
        }
        return false
      })
    })
  }

  private async configure(level: Level) {
    this.send('setoption name Skill Level value ' + level.skill)
    if (level.limitElo) {
      this.send('setoption name UCI_LimitStrength value true')
      this.send('setoption name UCI_Elo value ' + level.limitElo)
    } else {
      this.send('setoption name UCI_LimitStrength value false')
    }
    this.send('isready')
    await this.waitFor((l) => l === 'readyok')
  }

  /** Cari langkah terbaik sesuai level. Panggilan berurutan diantrikan. */
  bestMove(fen: string, level: Level): Promise<EngineMove | null> {
    const run = async () => {
      await this.ready
      await this.configure(level)
      this.send('ucinewgame')
      this.send('position fen ' + fen)
      this.searching = true
      const go = level.depth
        ? `go depth ${level.depth} movetime ${level.movetime}`
        : `go movetime ${level.movetime}`
      this.send(go)
      const line = await this.waitFor((l) => l.startsWith('bestmove'))
      this.searching = false
      const mv = line.split(/\s+/)[1]
      if (!mv || mv === '(none)' || mv.length < 4) return null
      const out: EngineMove = { from: mv.slice(0, 2), to: mv.slice(2, 4) }
      if (mv.length === 5) out.promotion = mv[4] as EngineMove['promotion']
      return out
    }
    const p = this.chain.then(run, run) as Promise<EngineMove | null>
    this.chain = p.catch(() => undefined)
    return p
  }

  /** Analisis satu posisi pada kekuatan penuh. Diantrikan bersama bestMove. */
  analyse(fen: string, opts: { movetime: number; depth?: number }): Promise<AnalysisResult> {
    const run = async (): Promise<AnalysisResult> => {
      await this.ready
      this.send('setoption name Skill Level value 20')
      this.send('setoption name UCI_LimitStrength value false')
      this.send('isready')
      await this.waitFor((l) => l === 'readyok')
      this.send('position fen ' + fen)
      let last: Omit<AnalysisResult, 'best'> | null = null
      this.infoListener = (line) => {
        const p = parseInfo(line)
        if (p) last = p
      }
      this.searching = true
      const go = opts.depth
        ? `go depth ${opts.depth} movetime ${opts.movetime}`
        : `go movetime ${opts.movetime}`
      this.send(go)
      const line = await this.waitFor((l) => l.startsWith('bestmove'))
      this.searching = false
      this.infoListener = null
      const mv = line.split(/\s+/)[1]
      const best = !mv || mv === '(none)' ? null : mv
      const r = last as Omit<AnalysisResult, 'best'> | null
      return { depth: r?.depth ?? 0, cp: r?.cp ?? null, mate: r?.mate ?? null, best, pv: r?.pv ?? [] }
    }
    const p = this.chain.then(run, run) as Promise<AnalysisResult>
    this.chain = p.catch(() => undefined)
    return p
  }

  /** Hentikan pencarian yang sedang jalan (hasilnya tetap dikirim mesin & dibuang). */
  stop() {
    if (this.searching) this.send('stop')
  }

  terminate() {
    this.worker?.terminate()
    this.worker = null
    this.waiters = []
  }
}
