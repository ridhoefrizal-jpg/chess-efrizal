import type { ReactNode } from 'react';
import { Crown, LayoutDashboard, Puzzle, Settings, Swords } from 'lucide-react';
import { cn } from '../../utils/cn';

export type PageId = 'play' | 'dashboard' | 'puzzles' | 'settings';

const NAV = [
  { id: 'play', label: 'Main', icon: Swords },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'puzzles', label: 'Puzzle', icon: Puzzle },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
] as const;

interface AppShellProps {
  page: PageId;
  onNavigate: (page: PageId) => void;
  children: ReactNode;
}

export function AppShell({ page, onNavigate, children }: AppShellProps) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-40 border-b border-gold/10 bg-forest/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <Crown size={22} className="text-gold" />
            <span className="font-serif text-xl font-semibold tracking-wide">
              Grandmaster
            </span>
          </div>
          <nav className="hidden gap-1 md:flex">
            {NAV.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={cn(
                  'min-h-[44px] rounded-lg px-4 text-sm transition-colors',
                  page === id
                    ? 'bg-olive text-gold'
                    : 'text-stone hover:text-ivory',
                )}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 md:pb-10">
        {children}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/10 bg-forest/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              className={cn(
                'flex min-h-[56px] touch-manipulation flex-col items-center justify-center gap-1 text-[11px] transition-colors',
                page === id ? 'text-gold' : 'text-stone',
              )}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
