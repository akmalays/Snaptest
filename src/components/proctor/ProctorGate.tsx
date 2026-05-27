import React from 'react';
import { ShieldAlert, Eye, Smartphone, Monitor, AlertTriangle } from 'lucide-react';
import { Button } from '../ui';
import type { ProctorPlatform } from '../../hooks/useProctor';

interface Props {
  platform: ProctorPlatform;
  threshold: number;
  onAccept: () => void;
  onCancel: () => void;
}

/**
 * Pre-test consent screen. Tells the student exactly what proctor mode does,
 * adapted to whether they're on desktop or mobile/PWA. Honesty here matters
 * because the student must opt in for the test to start.
 */
export function ProctorGate({ platform, threshold, onAccept, onCancel }: Props) {
  const { isMobile, supportsFullscreen, isStandalone } = platform;

  const desktopRules: { icon: React.ElementType; text: string }[] = [
    { icon: Eye, text: 'Switching tabs or windows is logged.' },
    { icon: Eye, text: 'Leaving fullscreen mode is logged.' },
    { icon: Eye, text: 'Right-click, copy, paste, and devtools shortcuts are blocked.' },
  ];

  const mobileRules: { icon: React.ElementType; text: string }[] = [
    { icon: Eye, text: 'Switching to another app is logged.' },
    { icon: Eye, text: 'Locking your screen or receiving a call is logged.' },
    {
      icon: Eye,
      text: isStandalone
        ? 'Notifications and split-screen multitasking are tracked.'
        : 'For the smoothest experience, install Snaptest as an app first.',
    },
  ];

  const rules = isMobile ? mobileRules : desktopRules;

  return (
    <div className="max-w-xl mx-auto py-8 fade-in space-y-6">
      <div className="surface p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-md bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/30 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4 h-4 text-[var(--color-warning)]" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)] tracking-tight">
              Proctor mode is on
            </h2>
            <p className="text-sm text-[var(--color-text-muted)] mt-1 leading-relaxed">
              This test monitors your activity. You&apos;ll get warnings, and the test
              auto-submits after {threshold} violation
              {threshold === 1 ? '' : 's'}.
            </p>
          </div>
        </div>

        <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/40 px-3 py-2 flex items-center gap-2">
          {isMobile ? (
            <Smartphone className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
          ) : (
            <Monitor className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
          )}
          <p className="text-xs text-[var(--color-text-muted)]">
            Detected:{' '}
            <span className="font-medium text-[var(--color-text)]">
              {isMobile ? 'Mobile' : 'Desktop'}
              {isStandalone ? ' · PWA' : ''}
            </span>
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-[var(--color-text-muted)] mb-2">
            What we track
          </p>
          <ul className="space-y-1.5">
            {rules.map((r, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <r.icon className="w-3.5 h-3.5 text-[var(--color-text-dim)] mt-0.5 shrink-0" />
                <span className="text-sm text-[var(--color-text-muted)] leading-relaxed">
                  {r.text}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {!isMobile && supportsFullscreen && (
          <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/40 p-3 flex items-start gap-2.5">
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--color-warning)] mt-0.5 shrink-0" />
            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
              The test starts in fullscreen. Pressing <kbd className="kbd">Esc</kbd> or
              exiting fullscreen counts as a violation.
            </p>
          </div>
        )}

        {isMobile && !isStandalone && (
          <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/40 p-3 flex items-start gap-2.5">
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--color-warning)] mt-0.5 shrink-0" />
            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
              You&apos;re using the browser version. Notifications and tab switches may
              cause unintended violations. Install the app from your browser menu for a
              smoother experience.
            </p>
          </div>
        )}

        <div className="pt-1 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
          <Button variant="secondary" onClick={onCancel} className="sm:w-auto w-full">
            Cancel
          </Button>
          <Button onClick={onAccept} className="sm:w-auto w-full">
            I understand, start test
          </Button>
        </div>
      </div>
    </div>
  );
}
