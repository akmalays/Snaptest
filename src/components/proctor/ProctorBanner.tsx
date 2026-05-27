import React from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';

interface Props {
  score: number;
  threshold: number;
  remainingChances: number;
}

/**
 * Compact status pill shown in the test header while proctor mode is active.
 * Mirrors the visual language of the timer pill so it doesn't feel grafted on.
 */
export function ProctorBanner({ score, threshold, remainingChances }: Props) {
  const danger = remainingChances <= 1;
  const triggered = score > 0;

  return (
    <div
      className={`hidden sm:flex items-center gap-2 px-3 h-9 rounded-md border transition-colors ${
        danger
          ? 'border-[var(--color-danger)]/40 text-[var(--color-danger)]'
          : triggered
          ? 'border-[var(--color-warning)]/40 text-[var(--color-warning)]'
          : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
      }`}
      title={`Proctor mode active · ${score}/${threshold} violations`}
    >
      {triggered ? (
        <ShieldAlert className={`w-3.5 h-3.5 ${danger ? 'animate-pulse' : ''}`} />
      ) : (
        <ShieldCheck className="w-3.5 h-3.5" />
      )}
      <span className="text-xs font-medium tabular-nums">
        {score}/{threshold}
      </span>
    </div>
  );
}
