import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronsUpDown,
  Check,
  Plus,
  Sparkles,
  Building2,
  GraduationCap,
  Loader2,
} from 'lucide-react';
import { Modal } from './modal/Modal';
import { Button, Input, Label } from './ui';
import type { Membership, OrganizationType } from '../types';

interface Props {
  memberships: Membership[];
  activeMembershipId?: string;
  onSwitch: (membershipId: string) => Promise<void> | void;
  onJoin: (code: string, role?: 'admin' | 'student') => Promise<boolean> | boolean;
}

/**
 * Workspace switcher shown above the sidebar nav.
 *
 * Behaviour:
 *  - Click → dropdown lists every workspace the user belongs to
 *  - Selecting one calls onSwitch (which flips is_default on the membership)
 *  - "Join workspace" opens a modal to add another membership by code
 */
export function WorkspaceSwitcher({
  memberships,
  activeMembershipId,
  onSwitch,
  onJoin,
}: Props) {
  const [open, setOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const active = memberships.find((m) => m.id === activeMembershipId);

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

  return (
    <>
      <div className="relative" ref={ref}>
        <button
          onClick={() => setOpen((v) => !v)}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)] hover:border-[var(--color-border-strong)] transition-colors text-left"
          aria-haspopup="listbox"
          aria-expanded={open}
        >
          <OrgIcon type={active?.organizationType} className="w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-[11px] text-[var(--color-text-dim)] leading-none mb-0.5">
              Workspace
            </p>
            <p className="text-xs font-medium text-[var(--color-text)] truncate leading-tight">
              {active?.organizationName ?? 'No workspace'}
            </p>
          </div>
          <ChevronsUpDown className="w-3 h-3 text-[var(--color-text-dim)] shrink-0" />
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
              <div className="py-1 max-h-64 overflow-y-auto">
                {memberships.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-[var(--color-text-dim)]">
                    You don&apos;t belong to any workspace yet.
                  </p>
                ) : (
                  memberships.map((m) => {
                    const isActive = m.id === activeMembershipId;
                    return (
                      <button
                        key={m.id}
                        onClick={async () => {
                          setOpen(false);
                          if (!isActive) await onSwitch(m.id);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                          isActive
                            ? 'bg-[var(--color-surface-2)]'
                            : 'hover:bg-[var(--color-surface-2)]'
                        }`}
                        role="option"
                        aria-selected={isActive}
                      >
                        <OrgIcon
                          type={m.organizationType}
                          className="w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-[var(--color-text)] truncate leading-tight">
                            {m.organizationName}
                          </p>
                          <p className="text-[10px] text-[var(--color-text-dim)] capitalize">
                            {m.role} · {m.organizationType}
                          </p>
                        </div>
                        {isActive && (
                          <Check className="w-3 h-3 text-[var(--color-success)] shrink-0" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              <div className="border-t border-[var(--color-border)] py-1">
                <button
                  onClick={() => {
                    setOpen(false);
                    setJoinOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--color-surface-2)] transition-colors text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-xs">Join another workspace</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <JoinWorkspaceModal
        isOpen={joinOpen}
        onClose={() => setJoinOpen(false)}
        onJoin={onJoin}
      />
    </>
  );
}

function OrgIcon({
  type,
  className,
}: {
  type?: OrganizationType;
  className?: string;
}) {
  if (type === 'public') return <Sparkles className={className} />;
  if (type === 'corporate') return <Building2 className={className} />;
  return <GraduationCap className={className} />;
}

// ─── Join modal ─────────────────────────────────────────────────
function JoinWorkspaceModal({
  isOpen,
  onClose,
  onJoin,
}: {
  isOpen: boolean;
  onClose: () => void;
  onJoin: (code: string, role?: 'admin' | 'student') => Promise<boolean> | boolean;
}) {
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCode('');
      setSubmitting(false);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setSubmitting(true);
    const ok = await onJoin(code.trim(), 'student');
    setSubmitting(false);
    if (ok) onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Join a workspace"
      description="Enter the code shared by an admin or pick a public catalog like 'cpns'."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="join-code-input">Workspace code</Label>
          <Input
            id="join-code-input"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. smkn-1-jakarta or cpns"
            className="font-mono text-sm"
            autoFocus
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!code.trim() || submitting}>
            {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Join
          </Button>
        </div>
      </form>
    </Modal>
  );
}
