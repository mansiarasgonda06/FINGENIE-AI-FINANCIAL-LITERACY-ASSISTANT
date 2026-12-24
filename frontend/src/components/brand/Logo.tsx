import React from 'react';
import { cn } from '@/utils/format';

export function Logo({ dark = false, compact = false }: { dark?: boolean; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="30"
        height="30"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="10" fill={dark ? '#C6A66A' : '#123C32'} />
        <path
          d="M11 24.5V12.5C11 11.9477 11.4477 11.5 12 11.5H24"
          stroke={dark ? '#151B19' : '#F8F7F3'}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M11 18H20.5"
          stroke={dark ? '#151B19' : '#C6A66A'}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="24" cy="23.5" r="2.6" fill={dark ? '#151B19' : '#C6A66A'} />
      </svg>
      {!compact && (
        <span className={cn('font-heading font-bold text-lg tracking-tight', dark ? 'text-white' : 'text-charcoal')}>
          Fin<span className={dark ? 'text-gold' : 'text-forest'}>Genie</span>
        </span>
      )}
    </span>
  );
}
