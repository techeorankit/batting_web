'use client';

import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

const GradientButton = forwardRef(
  ({ className, variant = 'primary', size = 'md', children, ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center gap-2 rounded-2xl font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed';

    const variants = {
      primary:
        'gradient-purple text-white hover:shadow-lg hover:shadow-purple-primary-from-30 hover:scale-[1.02] active:scale-[0.98]',
      secondary: 'glass text-white hover:bg-white/10',
      danger: 'bg-accent-error text-white hover:bg-accent-error/90',
      white: 'bg-white text-[var(--project-purple-from)] hover:bg-white/90',
      black: 'bg-black text-white hover:bg-black/90',
      gray: 'bg-gray-500 text-white hover:bg-gray-500/90',
      blue: 'bg-blue-500 text-white hover:bg-blue-500/90',
      green: 'bg-green-500 text-white hover:bg-green-500/90',
      red: 'bg-red-500 text-white hover:bg-red-500/90',
      yellow: 'bg-yellow-500 text-white hover:bg-yellow-500/90',
      purple: 'bg-purple-500 text-white hover:bg-purple-500/90',
    };

    const sizes = {
      sm: 'px-4 h-[36px] text-sm',
      md: 'px-5 h-[40px] text-sm',
      lg: 'px-6 h-[44px] lg:h-[48px] text-base',
    };

    return (
      <button
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {children}
      </button>
    );
  }
);

GradientButton.displayName = 'GradientButton';

export { GradientButton };
