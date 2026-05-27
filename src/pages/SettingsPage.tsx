import React, { useState } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Button, Input, Label } from '../components/ui';
import { supabase } from '../lib/supabase';
import { Save, Loader2, Copy, ShieldCheck, Check } from 'lucide-react';

export function SettingsPage({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser, refreshProfile } = store;
  const { toast } = useToast();

  const [fullName, setFullName] = useState(currentUser?.name || '');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const [copied, setCopied] = useState(false);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setIsUpdatingProfile(true);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: fullName })
        .eq('id', currentUser.id);
      if (error) throw error;
      await refreshProfile();
      toast({ type: 'success', title: 'Profile updated' });
    } catch (err: any) {
      toast({ type: 'error', title: 'Update failed', description: err.message });
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({
        type: 'error',
        title: 'Passwords don\u2019t match',
      });
      return;
    }
    if (newPassword.length < 6) {
      toast({
        type: 'error',
        title: 'Password too short',
        description: 'Use at least 6 characters.',
      });
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      toast({ type: 'success', title: 'Password changed' });
    } catch (err: any) {
      toast({ type: 'error', title: 'Update failed', description: err.message });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const copyOrganizationCode = () => {
    const code = currentUser?.organizationCode || currentUser?.organizationId;
    if (code) {
      navigator.clipboard.writeText(code);
      setCopied(true);
      toast({ type: 'success', title: 'Code copied' });
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div className="max-w-2xl space-y-8 fade-in">
      {/* Header */}
      <div className="border-b border-[var(--color-border)] pb-5">
        <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
          Settings
        </h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1">
          Manage your profile and account security.
        </p>
      </div>

      {/* Profile */}
      <Section title="Profile" description="Your name and email shown across Snaptest.">
        <form onSubmit={handleUpdateProfile} className="space-y-4">
          <div>
            <Label htmlFor="fullname">Full name</Label>
            <Input
              id="fullname"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
            />
          </div>

          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              value={currentUser?.email || ''}
              disabled
              className="font-mono text-xs"
            />
            <p className="text-xs text-[var(--color-text-dim)] mt-1.5">
              Contact support to change your email.
            </p>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isUpdatingProfile}>
              {isUpdatingProfile ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              Save
            </Button>
          </div>
        </form>
      </Section>

      {/* Workspace */}
      <Section
        title="Workspace"
        description={
          currentUser?.role === 'admin'
            ? 'Share this code so others can join your workspace.'
            : 'You belong to this workspace.'
        }
      >
        <div className="space-y-4">
          <div>
            <Label>Organization</Label>
            <Input
              value={currentUser?.organizationName || 'Not affiliated'}
              disabled
            />
          </div>

          <div>
            <Label>Join code</Label>
            <div className="flex gap-2">
              <Input
                value={
                  currentUser?.organizationCode || currentUser?.organizationId || ''
                }
                disabled
                className="font-mono text-xs"
              />
              <Button
                variant="secondary"
                onClick={copyOrganizationCode}
                type="button"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[var(--color-success)]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
              </Button>
            </div>
          </div>
        </div>
      </Section>

      {/* Security */}
      <Section title="Password" description="Change your sign-in password.">
        <form onSubmit={handleUpdatePassword} className="space-y-4">
          <div>
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
            />
          </div>

          <div>
            <Label htmlFor="confirm-password">Confirm password</Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat the password"
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isUpdatingPassword}>
              {isUpdatingPassword ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              Change password
            </Button>
          </div>
        </form>
      </Section>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-[var(--color-text)]">{title}</h2>
        {description && (
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{description}</p>
        )}
      </div>
      <div className="surface p-5">{children}</div>
    </section>
  );
}
