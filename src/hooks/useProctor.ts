import { useEffect, useRef, useState, useCallback } from 'react';

/**
 * Proctor event recorded during a test.
 * Severity is used to compute a weighted violation count.
 */
export interface ProctorEvent {
  type:
    | 'visibility-hidden'
    | 'window-blur'
    | 'fullscreen-exit'
    | 'page-hide'
    | 'copy'
    | 'paste'
    | 'context-menu'
    | 'devtools-shortcut'
    | 'orientation-change'
    | 'network-offline';
  at: string; // ISO timestamp
  severity: 'low' | 'medium' | 'high';
  meta?: Record<string, any>;
}

export interface UseProctorOptions {
  enabled: boolean;
  /** When weighted violation count >= threshold, onTerminate is called once. */
  threshold?: number;
  /** Called when threshold is exceeded — typically auto-submits the test. */
  onTerminate?: () => void;
  /** Called every time a violation happens — typically shows a toast. */
  onViolation?: (event: ProctorEvent, totalScore: number) => void;
  /** Disable detection of clipboard / context menu (less aggressive on mobile). */
  lenientClipboard?: boolean;
}

const SEVERITY_WEIGHT: Record<ProctorEvent['severity'], number> = {
  low: 1,
  medium: 2,
  high: 3,
};

export interface ProctorPlatform {
  isMobile: boolean;
  supportsFullscreen: boolean;
  isStandalone: boolean; // running as installed PWA
}

function detectPlatform(): ProctorPlatform {
  if (typeof window === 'undefined') {
    return { isMobile: false, supportsFullscreen: false, isStandalone: false };
  }

  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);

  // iOS Safari does not implement requestFullscreen on the document/element
  // in any reliable way. Treat the absence of the API as no-fullscreen.
  const docEl: any = document.documentElement;
  const supportsFullscreen = !!(
    docEl?.requestFullscreen ||
    docEl?.webkitRequestFullscreen ||
    docEl?.msRequestFullscreen
  );

  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as any).standalone === true;

  return { isMobile, supportsFullscreen, isStandalone };
}

export function getProctorPlatform(): ProctorPlatform {
  return detectPlatform();
}

/**
 * Centralized anti-cheat detection hook.
 *
 * Cross-platform behavior:
 *  - Tab switching, blur, page-hide, network-offline → reliable everywhere.
 *  - Fullscreen exit → desktop only (mobile has no equivalent).
 *  - Copy / paste / context-menu / devtools → desktop only by default.
 *  - Orientation change → mobile only, very low severity (informational).
 *
 * Output is the timeline of events plus a weighted score. The caller decides
 * what to display; the hook only fires onTerminate once when threshold is hit.
 */
export function useProctor({
  enabled,
  threshold = 3,
  onTerminate,
  onViolation,
  lenientClipboard,
}: UseProctorOptions) {
  const [events, setEvents] = useState<ProctorEvent[]>([]);
  const [score, setScore] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const platform = useRef<ProctorPlatform>(detectPlatform());
  const terminated = useRef(false);
  // refs avoid re-binding listeners every render
  const onTerminateRef = useRef(onTerminate);
  const onViolationRef = useRef(onViolation);
  const scoreRef = useRef(0);

  useEffect(() => {
    onTerminateRef.current = onTerminate;
    onViolationRef.current = onViolation;
  }, [onTerminate, onViolation]);

  const record = useCallback(
    (type: ProctorEvent['type'], severity: ProctorEvent['severity'], meta?: Record<string, any>) => {
      if (!enabled || terminated.current) return;
      const event: ProctorEvent = {
        type,
        severity,
        at: new Date().toISOString(),
        meta,
      };
      const weight = SEVERITY_WEIGHT[severity];
      scoreRef.current += weight;
      setEvents((prev) => [...prev, event]);
      setScore(scoreRef.current);
      onViolationRef.current?.(event, scoreRef.current);

      if (scoreRef.current >= threshold && !terminated.current) {
        terminated.current = true;
        onTerminateRef.current?.();
      }
    },
    [enabled, threshold],
  );

  // ── Visibility / focus tracking (works on every platform) ──────────────────
  useEffect(() => {
    if (!enabled) return;

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        record('visibility-hidden', 'high');
      }
    };
    const onBlur = () => {
      // Avoid double-counting when the OS fires visibility + blur together.
      if (document.visibilityState === 'hidden') return;
      record('window-blur', 'medium');
    };
    const onPageHide = () => record('page-hide', 'high');
    const onOffline = () => record('network-offline', 'low');

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('offline', onOffline);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('offline', onOffline);
    };
  }, [enabled, record]);

  // ── Desktop-specific detections ────────────────────────────────────────────
  useEffect(() => {
    if (!enabled || platform.current.isMobile || lenientClipboard) return;

    const onCopy = () => record('copy', 'low');
    const onPaste = () => record('paste', 'medium');
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      record('context-menu', 'low');
    };
    const onKeyDown = (e: KeyboardEvent) => {
      // Block & log common devtools / view-source shortcuts
      const k = e.key.toLowerCase();
      const isCmd = e.ctrlKey || e.metaKey;
      const isDevTools =
        e.key === 'F12' ||
        (isCmd && e.shiftKey && (k === 'i' || k === 'j' || k === 'c')) ||
        (isCmd && k === 'u');
      if (isDevTools) {
        e.preventDefault();
        record('devtools-shortcut', 'medium', { key: e.key });
      }
    };

    document.addEventListener('copy', onCopy);
    document.addEventListener('paste', onPaste);
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [enabled, lenientClipboard, record]);

  // ── Mobile-specific detections (informational) ─────────────────────────────
  useEffect(() => {
    if (!enabled || !platform.current.isMobile) return;
    const onOrientation = () => record('orientation-change', 'low');
    window.addEventListener('orientationchange', onOrientation);
    return () => window.removeEventListener('orientationchange', onOrientation);
  }, [enabled, record]);

  // ── Fullscreen state tracking ──────────────────────────────────────────────
  useEffect(() => {
    if (!enabled) return;
    const update = () => {
      const fs = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).msFullscreenElement
      );
      setIsFullscreen(fs);
    };
    update();
    document.addEventListener('fullscreenchange', update);
    document.addEventListener('webkitfullscreenchange', update);
    return () => {
      document.removeEventListener('fullscreenchange', update);
      document.removeEventListener('webkitfullscreenchange', update);
    };
  }, [enabled]);

  // Record an explicit fullscreen-exit event when leaving fullscreen mid-test.
  const wasFullscreen = useRef(false);
  useEffect(() => {
    if (!enabled) return;
    if (!platform.current.supportsFullscreen) return;
    if (wasFullscreen.current && !isFullscreen) {
      record('fullscreen-exit', 'high');
    }
    wasFullscreen.current = isFullscreen;
  }, [enabled, isFullscreen, record]);

  const requestFullscreen = useCallback(async () => {
    if (!platform.current.supportsFullscreen) return false;
    try {
      const el: any = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      else if (el.msRequestFullscreen) await el.msRequestFullscreen();
      return true;
    } catch {
      return false;
    }
  }, []);

  const reset = useCallback(() => {
    setEvents([]);
    setScore(0);
    scoreRef.current = 0;
    terminated.current = false;
  }, []);

  return {
    events,
    score,
    threshold,
    isFullscreen,
    platform: platform.current,
    requestFullscreen,
    record,
    reset,
  };
}
