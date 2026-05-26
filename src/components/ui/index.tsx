import React from 'react';

/*
 * Snaptest UI primitives
 *
 * All components are flat, low-key dark-mode building blocks.
 * No glow shadows, no opacity-stacked surfaces, no gradient noise.
 * One accent (white) for primary actions, semantic colors only
 * where they communicate real state.
 */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg';

export function Button({
  className = '',
  variant = 'primary',
  size = 'md',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize | 'default';
}) {
  const sizeKey: ButtonSize = size === 'default' ? 'md' : size;

  const base =
    'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-[var(--color-accent)] text-[var(--color-accent-fg)] hover:bg-zinc-200',
    secondary:
      'bg-[var(--color-surface-1)] text-[var(--color-text)] border border-[var(--color-border)] hover:bg-[var(--color-surface-2)] hover:border-[var(--color-border-strong)]',
    ghost:
      'bg-transparent text-[var(--color-text-muted)] hover:bg-[var(--color-surface-1)] hover:text-[var(--color-text)]',
    outline:
      'bg-transparent text-[var(--color-text)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-1)]',
    danger:
      'bg-transparent text-[var(--color-danger)] border border-[var(--color-border)] hover:bg-[var(--color-danger)]/10 hover:border-[var(--color-danger)]/40',
  };

  const sizes: Record<ButtonSize, string> = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-9 px-4 text-sm',
    lg: 'h-11 px-6 text-sm',
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[sizeKey]} ${className}`}
      {...props}
    />
  );
}

export function Card({
  className = '',
  variant = 'default',
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { variant?: 'default' | 'feature' | 'flat' }) {
  const variants = {
    default: 'surface p-6',
    feature: 'surface p-8',
    flat: 'surface p-0',
  };

  return <div className={`${variants[variant]} ${className}`} {...props} />;
}

export function Input({
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`input-field ${className}`} {...props} />;
}

export function Textarea({
  className = '',
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`input-field min-h-[120px] resize-none leading-relaxed ${className}`}
      {...props}
    />
  );
}

export function Label({
  className = '',
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={`block text-xs font-medium text-[var(--color-text-muted)] mb-1.5 ${className}`}
      {...props}
    />
  );
}

type BadgeVariant = 'default' | 'muted' | 'outline' | 'success' | 'warning' | 'danger' | 'info';

export function Badge({
  children,
  className = '',
  variant = 'default',
}: {
  children: React.ReactNode;
  className?: string;
  /** "secondary" and "emerald" remain as legacy aliases. */
  variant?: BadgeVariant | 'secondary' | 'emerald';
}) {
  // map legacy names
  const v: BadgeVariant =
    variant === 'secondary' ? 'muted' : variant === 'emerald' ? 'success' : (variant as BadgeVariant);

  const variants: Record<BadgeVariant, string> = {
    default:
      'bg-[var(--color-surface-2)] text-[var(--color-text)] border border-[var(--color-border)]',
    muted:
      'bg-transparent text-[var(--color-text-muted)] border border-[var(--color-border)]',
    outline:
      'bg-transparent text-[var(--color-text-dim)] border border-[var(--color-border)]',
    success:
      'bg-transparent text-[var(--color-success)] border border-[var(--color-success)]/30',
    warning:
      'bg-transparent text-[var(--color-warning)] border border-[var(--color-warning)]/30',
    danger:
      'bg-transparent text-[var(--color-danger)] border border-[var(--color-danger)]/30',
    info:
      'bg-transparent text-[var(--color-accent-blue)] border border-[var(--color-accent-blue)]/30',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 h-6 px-2 rounded text-[11px] font-medium leading-none ${variants[v]} ${className}`}
    >
      {children}
    </span>
  );
}

export * from './Select';
