import React, { useState } from 'react';
import { User } from '../types';
import { ArrowRight, Loader2, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useToast } from '../hooks/useToast';
import { Button, Input, Label } from '../components/ui';

interface LoginProps {
  onLogin: (user: User) => void;
}

export function Login({ onLogin }: LoginProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'admin' | 'student'>('admin');
  const [schoolName, setSchoolName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [isShortCodeEdited, setIsShortCodeEdited] = useState(false);
  const [schoolCode, setSchoolCode] = useState('');
  const { toast } = useToast();

  const slugify = (text: string) =>
    text.toLowerCase().replace(/[^\w ]+/g, '').replace(/ +/g, '-');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              role: role,
              school_name: role === 'admin' ? schoolName : null,
              school_id: role === 'student' ? schoolCode : null,
              short_code: role === 'admin' ? shortCode : null,
            },
          },
        });
        if (error) throw error;
        toast({
          type: 'success',
          title: 'Account created',
          description: 'Check your email for the verification link.',
        });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error: any) {
      toast({ type: 'error', title: 'Sign in failed', description: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center p-4">
      <div className="w-full max-w-[400px] space-y-8">
        {/* Brand */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-text)]" />
            <span className="text-[13px] font-semibold tracking-tight text-[var(--color-text)]">
              Snaptest
            </span>
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-text)]">
              {isSignUp ? 'Create an account' : 'Sign in to your account'}
            </h1>
            <p className="text-sm text-[var(--color-text-muted)]">
              {isSignUp
                ? 'Set up your school workspace or join an existing one.'
                : 'Welcome back. Continue to your workspace.'}
            </p>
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
              placeholder="you@school.edu"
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

          {isSignUp && (
            <>
              <div>
                <Label>I am a</Label>
                <div className="grid grid-cols-2 gap-2">
                  <RoleOption
                    selected={role === 'admin'}
                    onClick={() => setRole('admin')}
                    label="Teacher"
                    helper="Manage a school"
                  />
                  <RoleOption
                    selected={role === 'student'}
                    onClick={() => setRole('student')}
                    label="Student"
                    helper="Join a school"
                  />
                </div>
              </div>

              {role === 'admin' ? (
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <Label htmlFor="school-name">School name</Label>
                    <Input
                      id="school-name"
                      type="text"
                      required
                      value={schoolName}
                      onChange={(e) => {
                        const name = e.target.value;
                        setSchoolName(name);
                        if (!isShortCodeEdited) {
                          const slug = slugify(name);
                          if (slug) {
                            const suffix = Math.random().toString(36).substring(2, 6);
                            setShortCode(`${slug}-${suffix}`);
                          } else {
                            setShortCode('');
                          }
                        }
                      }}
                      placeholder="SMK Negeri 1 Jakarta"
                    />
                  </div>
                  <div>
                    <Label htmlFor="short-code">School code</Label>
                    <Input
                      id="short-code"
                      type="text"
                      required
                      value={shortCode}
                      onChange={(e) => {
                        setShortCode(e.target.value);
                        setIsShortCodeEdited(true);
                      }}
                      placeholder="smkn-1-jakarta"
                      className="font-mono text-sm"
                    />
                    <p className="text-xs text-[var(--color-text-dim)] mt-1.5">
                      Share this code with students so they can join.
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <Label htmlFor="school-code">School code</Label>
                  <Input
                    id="school-code"
                    type="text"
                    required
                    value={schoolCode}
                    onChange={(e) => setSchoolCode(e.target.value)}
                    placeholder="Enter the code from your teacher"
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

        <div className="pt-4 border-t border-[var(--color-border)] text-center">
          <button
            onClick={() => setIsSignUp(!isSignUp)}
            className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
          >
            {isSignUp ? (
              <>
                Already have an account?{' '}
                <span className="text-[var(--color-text)] font-medium">Sign in</span>
              </>
            ) : (
              <>
                New to Snaptest?{' '}
                <span className="text-[var(--color-text)] font-medium">Create an account</span>
              </>
            )}
          </button>
        </div>

        <p className="text-xs text-[var(--color-text-subtle)] text-center">
          © 2026 Snaptest
        </p>
      </div>
    </div>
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
