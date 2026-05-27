import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Landmark,
  Building2,
  BarChart3,
  GraduationCap,
  MessageSquare,
  Briefcase,
  Award,
  BookOpen,
  Brain,
  Calculator,
  Clipboard,
  Code,
  Compass,
  FileText,
  Flag,
  FlaskConical,
  Globe,
  Hammer,
  Heart,
  Languages,
  Library,
  Microscope,
  Rocket,
  Scale,
  School,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Target,
  Trophy,
  Users,
  ChevronDown,
  Check,
  X as XIcon,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/**
 * Curated set of icons that fit Career Prep / education / job-prep contexts.
 * Order matters — the most common picks for typical tracks come first.
 */
export const ICON_CHOICES: { name: string; icon: LucideIcon }[] = [
  { name: 'Landmark', icon: Landmark },
  { name: 'Building2', icon: Building2 },
  { name: 'BarChart3', icon: BarChart3 },
  { name: 'GraduationCap', icon: GraduationCap },
  { name: 'MessageSquare', icon: MessageSquare },
  { name: 'Briefcase', icon: Briefcase },
  { name: 'Award', icon: Award },
  { name: 'BookOpen', icon: BookOpen },
  { name: 'Brain', icon: Brain },
  { name: 'Calculator', icon: Calculator },
  { name: 'Clipboard', icon: Clipboard },
  { name: 'Code', icon: Code },
  { name: 'Compass', icon: Compass },
  { name: 'FileText', icon: FileText },
  { name: 'Flag', icon: Flag },
  { name: 'FlaskConical', icon: FlaskConical },
  { name: 'Globe', icon: Globe },
  { name: 'Hammer', icon: Hammer },
  { name: 'Heart', icon: Heart },
  { name: 'Languages', icon: Languages },
  { name: 'Library', icon: Library },
  { name: 'Microscope', icon: Microscope },
  { name: 'Rocket', icon: Rocket },
  { name: 'Scale', icon: Scale },
  { name: 'School', icon: School },
  { name: 'ShieldCheck', icon: ShieldCheck },
  { name: 'Sparkles', icon: Sparkles },
  { name: 'Stethoscope', icon: Stethoscope },
  { name: 'Target', icon: Target },
  { name: 'Trophy', icon: Trophy },
  { name: 'Users', icon: Users },
];

const ICON_BY_NAME: Record<string, LucideIcon> = ICON_CHOICES.reduce(
  (acc, c) => ({ ...acc, [c.name]: c.icon }),
  {} as Record<string, LucideIcon>,
);

/**
 * Renders whatever the admin saved as a track icon:
 *  - empty / undefined → nothing
 *  - a known lucide name → the SVG icon component
 *  - anything else (emoji, single character) → text as-is
 */
export function TrackIcon({
  value,
  className,
  color,
}: {
  value?: string;
  className?: string;
  color?: string;
}) {
  if (!value) return null;
  const Lucide = ICON_BY_NAME[value];
  if (Lucide) {
    return (
      <Lucide
        className={className ?? 'w-4 h-4'}
        style={color ? { color } : undefined}
      />
    );
  }
  // Emoji or any other text — render as inline text. Keep it tight so it
  // visually aligns with the lucide icons next to it.
  return (
    <span
      className={className ?? 'inline-flex items-center justify-center text-base leading-none'}
      style={color ? { color } : undefined}
    >
      {value}
    </span>
  );
}

/**
 * Form control: pick one of the curated icons or paste an emoji.
 * Designed to live inside a modal — opens a dropdown panel below the trigger.
 */
export function IconPicker({
  value,
  onChange,
  color,
}: {
  value?: string;
  onChange: (next: string) => void;
  color?: string;
}) {
  const [open, setOpen] = useState(false);
  const [emojiInput, setEmojiInput] = useState('');
  const [emojiMode, setEmojiMode] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const isLucide = !!value && !!ICON_BY_NAME[value];
  const isEmoji = !!value && !ICON_BY_NAME[value];

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const handlePick = (name: string) => {
    onChange(name);
    setOpen(false);
  };

  const handleSubmitEmoji = (e: React.FormEvent) => {
    e.preventDefault();
    const v = emojiInput.trim();
    if (!v) return;
    onChange(v);
    setEmojiInput('');
    setEmojiMode(false);
    setOpen(false);
  };

  // Filter to a clean set when in icon mode (no search needed for ~30 items)
  const visible = useMemo(() => ICON_CHOICES, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-2)] transition-colors text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <div className="w-7 h-7 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
          {value ? (
            <TrackIcon value={value} color={color} className="w-3.5 h-3.5" />
          ) : (
            <span className="text-[var(--color-text-dim)] text-xs">?</span>
          )}
        </div>
        <span className="flex-1 text-sm text-[var(--color-text-muted)] truncate">
          {isLucide ? value : isEmoji ? `Emoji: ${value}` : 'Pick an icon'}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-[var(--color-text-dim)] shrink-0" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -2, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -2, scale: 0.99 }}
            transition={{ duration: 0.12 }}
            className="absolute top-full left-0 right-0 mt-1.5 z-50 bg-[var(--color-surface-1)] border border-[var(--color-border)] rounded-md shadow-2xl overflow-hidden"
            role="listbox"
          >
            {/* Tabs */}
            <div className="flex border-b border-[var(--color-border)]">
              <button
                type="button"
                onClick={() => setEmojiMode(false)}
                className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${
                  !emojiMode
                    ? 'text-[var(--color-text)] bg-[var(--color-surface-2)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                Icons
              </button>
              <button
                type="button"
                onClick={() => setEmojiMode(true)}
                className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${
                  emojiMode
                    ? 'text-[var(--color-text)] bg-[var(--color-surface-2)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                Emoji
              </button>
            </div>

            {emojiMode ? (
              <form onSubmit={handleSubmitEmoji} className="p-3 space-y-2">
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  Paste any emoji. Tip: use your OS picker (⌃⌘Space on Mac,
                  Win+. on Windows).
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={emojiInput}
                    onChange={(e) => setEmojiInput(e.target.value)}
                    placeholder="📚"
                    maxLength={4}
                    className="flex-1 h-9 px-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-sm text-[var(--color-text)] focus:outline-none focus:border-[var(--color-border-strong)]"
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={!emojiInput.trim()}
                    className="inline-flex items-center justify-center h-9 px-3 rounded-md bg-[var(--color-text)] text-[var(--color-bg)] text-xs font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
                {value && isEmoji && (
                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--color-border)]">
                    <span className="text-xs text-[var(--color-text-dim)]">
                      Current: {value}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChange('')}
                      className="ml-auto inline-flex items-center gap-1 text-xs text-[var(--color-text-dim)] hover:text-[var(--color-danger)] transition-colors"
                    >
                      <XIcon className="w-3 h-3" />
                      Clear
                    </button>
                  </div>
                )}
              </form>
            ) : (
              <div className="p-2 max-h-64 overflow-y-auto">
                <div className="grid grid-cols-6 gap-1">
                  {visible.map(({ name, icon: Icon }) => {
                    const isSelected = value === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => handlePick(name)}
                        title={name}
                        className={`aspect-square flex items-center justify-center rounded-md border transition-colors ${
                          isSelected
                            ? 'bg-[var(--color-surface-2)] border-[var(--color-border-strong)] text-[var(--color-text)]'
                            : 'bg-transparent border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>
                {value && (
                  <div className="flex items-center gap-2 pt-2 mt-2 border-t border-[var(--color-border)]">
                    <span className="text-xs text-[var(--color-text-dim)] truncate">
                      Current: {value}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChange('')}
                      className="ml-auto inline-flex items-center gap-1 text-xs text-[var(--color-text-dim)] hover:text-[var(--color-danger)] transition-colors"
                    >
                      <XIcon className="w-3 h-3" />
                      Clear
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
