import React, { useEffect, useState } from 'react';
import { User, PublicOrganization } from '../types';
import {
  ArrowRight,
  Loader2,
  Eye,
  EyeOff,
  Sparkles,
  ChevronLeft,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useToast } from '../hooks/useToast';
import { Button, Input, Label } from '../components/ui';
import { Logo } from '../components/Logo';
import { CpnsAnalysis } from './CpnsAnalysis';

interface LoginProps {
  onLogin: (user: User) => void;
}

type Mode = 'signin' | 'signup' | 'explore';

export function Login({ onLogin: _onLogin }: LoginProps) {
  const [mode, setMode] = useState<Mode>('signin');
  const [viewingCpnsAnalysis, setViewingCpnsAnalysis] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'admin' | 'student'>('admin');
  const [organizationName, setOrganizationName] = useState('');
  const [organizationCode, setOrganizationCode] = useState('');
  const [isCodeEdited, setIsCodeEdited] = useState(false);
  const [joinCode, setJoinCode] = useState('');

  // Catalog onboarding: when explore → click public org → fill auth in same form
  const [pickedOrg, setPickedOrg] = useState<PublicOrganization | null>(null);
  const [publicOrgs, setPublicOrgs] = useState<PublicOrganization[]>([]);
  const [orgsLoading, setOrgsLoading] = useState(false);

  const { toast } = useToast();

  const slugify = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^\w ]+/g, '')
      .replace(/ +/g, '-');

  // Fetch the catalog of public orgs whenever we enter explore mode.
  useEffect(() => {
    if (mode !== 'explore' || publicOrgs.length > 0) return;
    const load = async () => {
      setOrgsLoading(true);
      try {
        const { data, error } = await supabase
          .from('organizations')
          .select('id, name, code, type, settings')
          .eq('visibility', 'public')
          .order('created_at', { ascending: false });
        if (error) throw error;
        setPublicOrgs(
          (data || []).map((o: any) => ({
            id: o.id,
            name: o.name,
            code: o.code,
            type: o.type,
            description: o.settings?.description ?? '',
          })),
        );
      } catch (err: any) {
        toast({
          type: 'error',
          title: 'Failed to load catalog',
          description: err.message,
        });
      } finally {
        setOrgsLoading(false);
      }
    };
    load();
  }, [mode, publicOrgs.length, toast]);

  const handleSignIn = async () => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const handleSignUp = async () => {
    // Build the metadata once. The DB trigger reads either the canonical or
    // legacy keys, so we just send what's relevant for this signup path.
    const metadata: Record<string, any> = {
      full_name: fullName,
      role: role,
    };

    if (pickedOrg) {
      // Catalog signup → join the picked public org as a member (role=student)
      metadata.role = 'student';
      metadata.join_code = pickedOrg.code;
    } else if (role === 'admin') {
      metadata.organization_name = organizationName;
      metadata.organization_code = organizationCode;
    } else {
      metadata.join_code = joinCode;
    }

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { 
        data: metadata,
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) throw error;

    toast({
      type: 'success',
      title: 'Account created',
      description: pickedOrg
        ? `Welcome to ${pickedOrg.name}! Check your email for confirmation.`
        : 'Check your email for the verification link.',
    });
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'signin') {
        await handleSignIn();
      } else {
        await handleSignUp();
      }
    } catch (error: any) {
      toast({
        type: 'error',
        title: mode === 'signin' ? 'Sign in failed' : 'Sign up failed',
        description: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  if (viewingCpnsAnalysis) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] font-sans p-6 md:p-10 flex flex-col items-center w-full">
        <div className="max-w-4xl w-full space-y-6">
          <button
            onClick={() => setViewingCpnsAnalysis(false)}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors cursor-pointer mb-2"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Kembali ke Pilihan Tryout
          </button>
          <CpnsAnalysis />
        </div>
      </div>
    );
  }

  // ─── Explore (public org listing) ─────────────────────────────
  if (mode === 'explore' && !pickedOrg) {
    return (
      <Shell>
        <BackLink onClick={() => setMode('signin')}>Back to sign in</BackLink>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]">
            <Sparkles className="w-3 h-3 text-[var(--color-warning)]" />
            <span className="text-[10px] font-medium text-[var(--color-text-muted)] uppercase tracking-wide">
              Public catalog
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-text)] mt-2">
            Pick a tryout
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">
            Sign up free and start practicing CPNS, BUMN, BPS and more.
          </p>
        </div>

        {orgsLoading ? (
          <div className="space-y-2">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-20 surface animate-pulse"
              />
            ))}
          </div>
        ) : publicOrgs.length === 0 ? (
          <div className="surface p-8 text-center">
            <p className="text-sm text-[var(--color-text-muted)]">
              Belum ada katalog publik tersedia.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {publicOrgs.map((org) => (
              <button
                key={org.id}
                onClick={() => setPickedOrg(org)}
                className="surface-interactive w-full text-left p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--color-text)]">
                      {org.name}
                    </p>
                    {org.description && (
                      <p className="text-xs text-[var(--color-text-muted)] mt-0.5 line-clamp-2">
                        {org.description}
                      </p>
                    )}
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--color-text-dim)] shrink-0" />
                </div>
              </button>
            ))}

            {/* Dedicated CPNS Analysis & 2026 Formations Option below Career Prep */}
            <button
              type="button"
              onClick={() => setViewingCpnsAnalysis(true)}
              className="surface-interactive w-full text-left p-4 border-[var(--color-border-strong)] cursor-pointer"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--color-text)]">
                    CPNS — Formasi 2026, Simulator & Data 2024
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5 line-clamp-2">
                    Pemetaan & simpan formasi CPNS 2026 lintas instansi, simulator ambang batas SKD, serta arsip data & roster kelulusan BKN 2024.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--color-text-dim)] shrink-0" />
              </div>
            </button>
          </div>
        )}
      </Shell>
    );
  }

  // ─── Auth form (signin / signup / catalog signup) ─────────────
  const isSignUp = mode === 'signup' || pickedOrg !== null;
  const isCatalogSignup = pickedOrg !== null;

  return (
    <Shell>
      {/* Back affordance for catalog flow */}
      {isCatalogSignup && (
        <BackLink
          onClick={() => {
            setPickedOrg(null);
            setMode('explore');
          }}
        >
          Back to catalog
        </BackLink>
      )}

      {/* Brand + heading */}
      <div className="space-y-3">
        <Logo />
        <div className="space-y-1">
          {isCatalogSignup ? (
            <>
              <p className="text-xs text-[var(--color-text-dim)] uppercase tracking-wide">
                Sign up to
              </p>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-text)]">
                {pickedOrg?.name}
              </h1>
              <p className="text-sm text-[var(--color-text-muted)]">
                Create an account to start working on tryouts.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-text)]">
                {isSignUp ? 'Create an account' : 'Sign in to your account'}
              </h1>
              <p className="text-sm text-[var(--color-text-muted)]">
                {isSignUp
                  ? 'Set up a new workspace or join an existing one.'
                  : 'Welcome back. Continue to your workspace.'}
              </p>
            </>
          )}
        </div>
      </div>

      <form onSubmit={handleAuth} className="space-y-4">
        {isSignUp && (
          <div>
            <Label htmlFor="fullname">Full name</Label>
            <Input
              id="fullname"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
            />
          </div>
        )}

        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <Label htmlFor="password" className="mb-0">
              Password
            </Label>
            {!isSignUp && (
              <button
                type="button"
                className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
              >
                Forgot?
              </button>
            )}
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[var(--color-text-dim)] hover:text-[var(--color-text)] transition-colors"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {isSignUp && !isCatalogSignup && (
          <>
            <div>
              <Label>I am a</Label>
              <div className="grid grid-cols-2 gap-2">
                <RoleOption
                  selected={role === 'admin'}
                  onClick={() => setRole('admin')}
                  label="Teacher / Admin"
                  helper="Manage a workspace"
                />
                <RoleOption
                  selected={role === 'student'}
                  onClick={() => setRole('student')}
                  label="Student"
                  helper="Join a workspace"
                />
              </div>
            </div>

            {role === 'admin' ? (
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <Label htmlFor="org-name">Organization name</Label>
                  <Input
                    id="org-name"
                    type="text"
                    required
                    value={organizationName}
                    onChange={(e) => {
                      const name = e.target.value;
                      setOrganizationName(name);
                      if (!isCodeEdited) {
                        const slug = slugify(name);
                        if (slug) {
                          const suffix = Math.random().toString(36).substring(2, 6);
                          setOrganizationCode(`${slug}-${suffix}`);
                        } else {
                          setOrganizationCode('');
                        }
                      }
                    }}
                    placeholder="SMK Negeri 1 Jakarta"
                  />
                </div>
                <div>
                  <Label htmlFor="org-code">Workspace code</Label>
                  <Input
                    id="org-code"
                    type="text"
                    required
                    value={organizationCode}
                    onChange={(e) => {
                      setOrganizationCode(e.target.value);
                      setIsCodeEdited(true);
                    }}
                    placeholder="smkn-1-jakarta"
                    className="font-mono text-sm"
                  />
                  <p className="text-xs text-[var(--color-text-dim)] mt-1.5">
                    Share this code so others can join your workspace.
                  </p>
                </div>
              </div>
            ) : (
              <div>
                <Label htmlFor="join-code">Workspace code</Label>
                <Input
                  id="join-code"
                  type="text"
                  required
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Code dari guru atau admin"
                  className="font-mono text-sm"
                />
              </div>
            )}
          </>
        )}

        <Button type="submit" className="w-full mt-2" disabled={loading} size="lg">
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              {isSignUp ? 'Create account' : 'Sign in'}
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </Button>
      </form>

      {/* Mode switchers */}
      {!isCatalogSignup && (
        <div className="pt-4 border-t border-[var(--color-border)] space-y-2 text-center">
          <button
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
            className="block w-full text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            {mode === 'signin' ? (
              <>
                New to Snaptest?{' '}
                <span className="text-[var(--color-text)] font-medium">
                  Create an account
                </span>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <span className="text-[var(--color-text)] font-medium">Sign in</span>
              </>
            )}
          </button>

          <button
            onClick={() => {
              setPickedOrg(null);
              setMode('explore');
            }}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-dim)] hover:text-[var(--color-text)] transition-colors"
          >
            <Sparkles className="w-3 h-3" />
            Looking for CPNS or BUMN tryouts? Browse catalog
          </button>
        </div>
      )}

      <p className="text-xs text-[var(--color-text-subtle)] text-center">
        © 2026 Snaptest
      </p>
    </Shell>
  );
}

// ─── Layout shell ─────────────────────────────────────────────
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center p-4">
      <div className="w-full max-w-[400px] space-y-8">{children}</div>
    </div>
  );
}

function BackLink({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
    >
      <ChevronLeft className="w-3.5 h-3.5" />
      {children}
    </button>
  );
}

function RoleOption({
  selected,
  onClick,
  label,
  helper,
}: {
  selected: boolean;
  onClick: () => void;
  label: string;
  helper: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left px-3 py-2.5 rounded-md border transition-colors ${
        selected
          ? 'bg-[var(--color-surface-2)] border-[var(--color-border-strong)] text-[var(--color-text)]'
          : 'bg-[var(--color-surface-1)] border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text)]'
      }`}
    >
      <div className="text-sm font-medium leading-none">{label}</div>
      <div className="text-xs text-[var(--color-text-dim)] mt-1">{helper}</div>
    </button>
  );
}
