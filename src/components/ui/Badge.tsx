import { cn } from '../../utils/cn';

export type MoveClass =
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

const LABEL: Record<MoveClass, string> = {
  best: 'Best Move',
  excellent: 'Excellent',
  good: 'Good',
  book: 'Book',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
  blunder: 'Blunder',
};

const COLOR: Record<MoveClass, string> = {
  best: 'bg-move-best',
  excellent: 'bg-move-excellent',
  good: 'bg-move-good',
  book: 'bg-move-book',
  inaccuracy: 'bg-move-inaccuracy',
  mistake: 'bg-move-mistake',
  blunder: 'bg-move-blunder',
};

export function Badge({ kind }: { kind: MoveClass }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-forest/60 px-3 py-1 text-xs font-medium text-ivory">
      <span className={cn('h-2 w-2 rounded-full', COLOR[kind])} />
      {LABEL[kind]}
    </span>
  );
}
