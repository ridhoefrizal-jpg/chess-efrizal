import { Fragment, useEffect, useRef } from 'react';

export function MoveList({ moves }: { moves: string[] }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [moves.length]);

  if (moves.length === 0) {
    return <p className="text-sm text-stone">Belum ada langkah.</p>;
  }

  const rows: { n: number; w: string; b?: string }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({ n: i / 2 + 1, w: moves[i], b: moves[i + 1] });
  }

  return (
    <div ref={ref} className="max-h-40 overflow-y-auto">
      <div className="grid grid-cols-[2rem_1fr_1fr] gap-x-2 gap-y-1 text-sm">
        {rows.map((r) => (
          <Fragment key={r.n}>
            <span className="text-stone">{r.n}.</span>
            <span>{r.w}</span>
            <span>{r.b ?? ''}</span>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
