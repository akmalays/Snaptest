import React, { useState } from 'react';
import { User } from '../types';
import { LayoutGrid, Mail, Lock, ArrowRight, Loader2, User as UserIcon } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useToast } from '../hooks/useToast';

interface LoginProps {
  onLogin: (user: User) => void;
}

export function Login({ onLogin }: LoginProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const { toast } = useToast();

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName }
          }
        });
        if (error) throw error;
        toast({ 
          type: 'success', 
          title: 'Account Created', 
          description: 'Please check your email for the verification link.' 
        });
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      }
    } catch (error: any) {
      toast({ type: 'error', title: 'Auth Failed', description: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg-deep)] flex items-center justify-center p-6 relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-[var(--color-accent-blue)]/5 blur-[120px] rounded-full" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-[var(--color-accent-blue)]/5 blur-[120px] rounded-full" />
      
      <div className="w-full max-w-md space-y-8 relative z-10">
        <div className="glass-card p-8 md:p-10 space-y-8 border-white/5 bg-white/[0.02] backdrop-blur-xl">
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-12 h-12 bg-[var(--color-accent-blue)]/10 rounded-xl flex items-center justify-center mb-4 border border-[var(--color-accent-blue)]/20 shadow-[0_0_20px_rgba(59,130,246,0.1)]">
              <LayoutGrid className="w-6 h-6 text-[var(--color-accent-blue)]" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Snaptest AI</h1>
            <p className="text-[var(--color-text-secondary)] text-sm">
              {isSignUp ? 'Create your educational account.' : 'Welcome back to your academic workspace.'}
            </p>
          </div>

          <form onSubmit={handleAuth} className="space-y-6">
            <div className="space-y-4">
              {isSignUp && (
                <div className="space-y-2">
                  <label className="text-xs font-medium text-[var(--color-text-secondary)] uppercase tracking-wider ml-1">Full Name</label>
                  <div className="relative">
                    <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                    <input 
                      type="text" 
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="John Doe" 
                      className="input-field pl-11 bg-white/5 border-white/10"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-medium text-[var(--color-text-secondary)] uppercase tracking-wider ml-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                  <input 
                    type="email" 
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@institution.edu" 
                    className="input-field pl-11 bg-white/5 border-white/10"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-[var(--color-text-secondary)] uppercase tracking-wider ml-1">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                  <input 
                    type="password" 
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••" 
                    className="input-field pl-11 bg-white/5 border-white/10"
                  />
                </div>
              </div>
            </div>

            {!isSignUp && (
              <div className="flex items-center justify-between text-xs px-1">
                <label className="flex items-center gap-2 cursor-pointer text-[var(--color-text-secondary)] hover:text-white transition-colors">
                  <input type="checkbox" className="w-4 h-4 rounded border-white/10 bg-white/5 text-[var(--color-accent-blue)] focus:ring-[var(--color-accent-blue)]" />
                  <span>Remember me</span>
                </label>
                <a href="#" className="text-[var(--color-accent-blue)] hover:underline font-medium">Forgot password?</a>
              </div>
            )}

            <button 
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3 group flex items-center justify-center"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                <>
                  {isSignUp ? 'Create Account' : 'Sign In'}
                  <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          <div className="text-center pt-2">
            <button 
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-xs text-[var(--color-text-dim)] hover:text-white transition-colors"
            >
              {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center gap-6 text-[10px] uppercase tracking-[0.2em] text-[var(--color-text-dim)] font-medium">
          <span>Secure Protocol v4.2</span>
          <span className="w-1 h-1 bg-[var(--color-border-bright)] rounded-full" />
          <span>Supabase Auth Protected</span>
        </div>
      </div>
    </div>
  );
}
