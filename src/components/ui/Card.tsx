import type { HTMLAttributes } from 'react';
import { cn } from '../../utils/cn';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: 'ivory' | 'olive';
}

export function Card({ tone = 'olive', className, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl p-5 shadow-lg shadow-black/20',
        tone === 'ivory' && 'bg-ivory text-charcoal',
        tone === 'olive' && 'border border-gold/10 bg-olive text-ivory',
        className,
      )}
      {...rest}
    />
  );
}
