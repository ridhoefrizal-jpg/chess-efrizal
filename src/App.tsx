import { useState } from 'react';
import { AppShell, type PageId } from './components/layout/AppShell';
import { Button } from './components/ui/Button';
import { Card } from './components/ui/Card';
import { Badge, type MoveClass } from './components/ui/Badge';
import { Toggle } from './components/ui/Toggle';
import { Modal } from './components/ui/Modal';
import { PlayHub } from './pages/PlayHub';
import { DashboardPage } from './pages/DashboardPage';

const SWATCHES = [
  { name: 'Forest', hex: '#14251E' },
  { name: 'Olive', hex: '#26392E' },
  { name: 'Ivory', hex: '#F3EFE5' },
  { name: 'Gold', hex: '#C5A46D' },
  { name: 'Charcoal', hex: '#242820' },
  { name: 'Stone', hex: '#96958A' },
];

const CLASSES: MoveClass[] = [
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'blunder',
];

const COMING: Record<Exclude<PageId, 'play'>, string> = {
  dashboard: 'Dashboard hadir di Phase 7.',
  puzzles: 'Puzzle hadir di Phase 7.',
  settings: 'Pengaturan lengkap hadir bertahap.',
};

function DesignSystem() {
  const [sound, setSound] = useState(true);
  const [open, setOpen] = useState(false);

  return (
    <div className="animate-rise space-y-6">
      <section>
        <p className="text-xs uppercase tracking-[0.25em] text-gold">
          Design System
        </p>
        <h1 className="mt-2 text-4xl font-semibold md:text-5xl">
          Grandmaster Chess
        </h1>
        <p className="mt-3 max-w-xl text-sm text-stone">
          Fondasi visual Old Money: hijau hutan, ivory, dan emas champagne.
        </p>
      </section>

      <Card>
        <h2 className="mb-4 text-2xl font-semibold">Palet warna</h2>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {SWATCHES.map((s) => (
            <div key={s.hex}>
              <div
                className="aspect-square rounded-lg border border-white/10"
                style={{ backgroundColor: s.hex }}
              />
              <p className="mt-2 text-xs">{s.name}</p>
              <p className="text-[11px] text-stone">{s.hex}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="mb-4 text-2xl font-semibold">Tombol</h2>
        <div className="flex flex-wrap gap-3">
          <Button>Mulai Main</Button>
          <Button variant="secondary">Review Game</Button>
          <Button variant="ghost">Batal</Button>
          <Button disabled>Nonaktif</Button>
        </div>
      </Card>

      <Card>
        <h2 className="mb-4 text-2xl font-semibold">Klasifikasi langkah</h2>
        <div className="flex flex-wrap gap-2">
          {CLASSES.map((c) => (
            <Badge key={c} kind={c} />
          ))}
        </div>
      </Card>

      <Card tone="ivory">
        <h2 className="mb-2 text-2xl font-semibold">Kartu ivory</h2>
        <p className="text-sm text-charcoal/80">
          Permukaan terang untuk panel informasi dan hasil analisis.
        </p>
      </Card>

      <Card>
        <h2 className="mb-2 text-2xl font-semibold">Kontrol</h2>
        <Toggle checked={sound} onChange={setSound} label="Suara" />
        <div className="mt-3">
          <Button variant="secondary" onClick={() => setOpen(true)}>
            Buka dialog
          </Button>
        </div>
      </Card>

      <Modal open={open} title="Dialog contoh" onClose={() => setOpen(false)}>
        Dialog ini nanti dipakai untuk promosi bidak, tawaran remis, dan
        konfirmasi menyerah.
      </Modal>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState<PageId>('play');

  return (
    <AppShell page={page} onNavigate={setPage}>
      {page === 'play' ? (
        <PlayHub />
      ) : page === 'dashboard' ? (
        <DashboardPage />
      ) : page === 'settings' ? (
        <DesignSystem />
      ) : (
        <Card>
          <p className="text-sm text-stone">{COMING[page]}</p>
        </Card>
      )}
    </AppShell>
  );
}
