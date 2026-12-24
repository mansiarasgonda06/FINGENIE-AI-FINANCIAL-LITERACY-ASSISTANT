import React from 'react';
import { cn } from '@/utils/format';

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('surface-card p-5 sm:p-6', className)} {...props}>
      {children}
    </div>
  );
}

export function Badge({
  variant = 'neutral',
  className,
  children,
}: {
  variant?: 'neutral' | 'forest' | 'gold' | 'success' | 'warning' | 'danger';
  className?: string;
  children: React.ReactNode;
}) {
  const styles: Record<string, string> = {
    neutral: 'bg-ivory text-muted border-line',
    forest: 'bg-forest-subtle text-forest border-forest/15',
    gold: 'bg-gold-subtle text-gold-dark border-gold/30',
    success: 'bg-success-subtle text-success border-success/20',
    warning: 'bg-warning-subtle text-warning border-warning/20',
    danger: 'bg-danger-subtle text-danger border-danger/20',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 border border-dashed border-line rounded-card bg-white/60">
      <div className="w-12 h-12 rounded-2xl bg-forest-subtle text-forest flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="font-heading font-semibold text-base text-charcoal">{title}</h3>
      <p className="text-sm text-muted max-w-md mt-1.5 leading-relaxed">{description}</p>
      {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse bg-line/70 rounded-lg', className)} />;
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="font-heading text-2xl sm:text-[26px] font-bold text-charcoal tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-muted mt-1">{subtitle}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2.5">{action}</div>}
    </div>
  );
}

export function ProgressBar({ value, className, barClassName }: { value: number; className?: string; barClassName?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={cn('w-full h-2 bg-ivory rounded-full overflow-hidden border border-line/70', className)}>
      <div
        className={cn('h-full rounded-full bg-forest transition-all duration-300', barClassName)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian/50 backdrop-blur-[2px]">
      <div
        className="w-full max-w-lg bg-white rounded-card border border-line shadow-elevated overflow-hidden max-h-[90vh] flex flex-col"
        role="dialog"
        aria-modal="true"
      >
        <div className="px-6 py-4 border-b border-line flex items-start justify-between gap-4">
          <div>
            <h2 className="font-heading font-semibold text-lg text-charcoal">{title}</h2>
            {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-charcoal text-lg leading-none px-1"
            aria-label="Close modal"
          >
            &times;
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function SetupNotice({ title = 'Gemini AI setup required', description }: { title?: string; description?: string }) {
  return (
    <div className="rounded-control border border-gold/40 bg-gold-subtle/70 px-4 py-3 text-sm text-charcoal">
      <p className="font-semibold text-gold-dark">{title}</p>
      <p className="text-xs text-charcoal/80 mt-1 leading-relaxed">
        {description ||
          'Add GEMINI_API_KEY in backend/.env and restart the FastAPI server to unlock live AI responses.'}
      </p>
    </div>
  );
}
