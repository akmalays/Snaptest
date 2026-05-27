import React from 'react';

/**
 * Snaptest brand mark.
 *
 * Visual concept: a chevron whose tail terminates in a check tick.
 * Reads as "next step" + "verified" — fitting for a quick-assessment app.
 *
 * Renders as a self-contained SVG with `currentColor`, so callers control
 * size and color via `className` (e.g. `text-[var(--color-text)] w-4 h-4`).
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className ?? 'w-4 h-4'}
      aria-hidden="true"
    >
      {/* Outer chevron, opens to the right */}
      <path
        d="M5 4 L13 12 L5 20"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Inner check tick, sits inside the chevron */}
      <path
        d="M11 14 L14 17 L20 9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.55"
      />
    </svg>
  );
}

/**
 * Combined wordmark: brand mark + "Snaptest" text. Default sizing matches
 * the existing 13-14px sidebar header.
 */
export function Logo({
  className,
  textSize = 'sm',
}: {
  className?: string;
  textSize?: 'xs' | 'sm' | 'base' | 'lg';
}) {
  const text = {
    xs: 'text-[11px]',
    sm: 'text-[13px]',
    base: 'text-base',
    lg: 'text-lg',
  }[textSize];

  return (
    <div className={`inline-flex items-center gap-1.5 ${className ?? ''}`}>
      <LogoMark className="w-3.5 h-3.5 text-[var(--color-text)]" />
      <span
        className={`${text} font-semibold tracking-tight text-[var(--color-text)]`}
      >
        Snaptest
      </span>
    </div>
  );
}
