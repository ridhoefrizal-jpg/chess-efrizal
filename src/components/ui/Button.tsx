import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../utils/cn';

type Variant = 'primary' | 'secondary' | 'ghost';
type Size = 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-sans font-medium tracking-wide',
        'select-none touch-manipulation transition-colors duration-200',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
        'disabled:pointer-events-none disabled:opacity-40',
        size === 'md' && 'min-h-[44px] px-5 text-sm',
        size === 'lg' && 'min-h-[52px] px-7 text-base',
        variant === 'primary' &&
          'bg-gold text-forest hover:bg-[#d3b681] active:bg-[#b8975f]',
        variant === 'secondary' &&
          'border border-gold/50 text-ivory hover:bg-olive active:bg-olive/70',
        variant === 'ghost' &&
          'text-stone hover:bg-olive/60 hover:text-ivory',
        className,
      )}
      {...rest}
    />
  );
}
