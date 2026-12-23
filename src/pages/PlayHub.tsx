import { useState } from 'react';
import { ArrowLeft, Bot, Globe, History as HistoryIcon, Users } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ComputerGame } from './ComputerGame';
import { HistoryPage } from './HistoryPage';
import { LocalGame } from './LocalGame';
import { OnlineGame } from './OnlineGame';
import { ReviewPage } from './ReviewPage';

type Mode = 'hub' | 'computer' | 'local' | 'online' | 'history' | 'review';

export function PlayHub() {
  const [mode, setMode] = useState<Mode>('hub');
  const [reviewId, setReviewId] = useState<string | null>(null);

  if (mode !== 'hub') {
    return (
      <div className="mx-auto max-w-xl space-y-3">
        <Button variant="ghost" onClick={() => setMode('hub')}>
          <ArrowLeft size={16} /> Mode lain
        </Button>
        {mode === 'computer' ? (
          <ComputerGame />
        ) : mode === 'online' ? (
          <OnlineGame />
        ) : mode === 'history' ? (
          <HistoryPage
            onReview={(id: string) => {
              setReviewId(id);
              setMode('review');
            }}
          />
        ) : mode === 'review' && reviewId ? (
          <ReviewPage id={reviewId} onBack={() => setMode('history')} />
        ) : (
          <LocalGame />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl animate-rise space-y-4">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-gold">Main</p>
        <h1 className="mt-1 text-3xl font-semibold">Pilih mode</h1>
      </div>

      <Card>
        <div className="flex items-center gap-3">
          <Bot className="text-gold" size={22} />
          <h2 className="text-xl font-semibold">Lawan Komputer</h2>
        </div>
        <p className="mt-2 text-sm text-stone">
          7 level, pilih warna dan waktu. Mesin Stockfish berjalan di perangkatmu.
        </p>
        <div className="mt-4">
          <Button onClick={() => setMode('computer')}>Mulai</Button>
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-3">
          <Globe className="text-gold" size={22} />
          <h2 className="text-xl font-semibold">Main Online</h2>
        </div>
        <p className="mt-2 text-sm text-stone">
          Buat room atau gabung pakai kode. Langkah dan jam diperiksa server.
        </p>
        <div className="mt-4">
          <Button variant="secondary" onClick={() => setMode('online')}>
            Mulai
          </Button>
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-3">
          <Users className="text-gold" size={22} />
          <h2 className="text-xl font-semibold">Local Multiplayer</h2>
        </div>
        <p className="mt-2 text-sm text-stone">Dua pemain, satu perangkat.</p>
        <div className="mt-4">
          <Button variant="secondary" onClick={() => setMode('local')}>
            Mulai
          </Button>
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-3">
          <HistoryIcon className="text-gold" size={22} />
          <h2 className="text-xl font-semibold">Riwayat dan statistik</h2>
        </div>
        <p className="mt-2 text-sm text-stone">
          Game yang sudah kamu mainkan, statistik, dan Game Review dengan analisis mesin.
        </p>
        <div className="mt-4">
          <Button variant="secondary" onClick={() => setMode('history')}>
            Buka
          </Button>
        </div>
      </Card>

      <p className="text-xs text-stone">
        Mesin: Stockfish.js (lisensi GPL-3.0) oleh Chess.com / nmrugg, berbasis
        Stockfish. Kode sumber: github.com/nmrugg/stockfish.js
      </p>
    </div>
  );
}
