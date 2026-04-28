import React from 'react';
import { User } from '../types';
import { LayoutGrid, Mail, Lock, ArrowRight } from 'lucide-react';

interface LoginProps {
  onLogin: (user: User) => void;
}

export function Login({ onLogin }: LoginProps) {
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
            <h1 className="text-2xl font-bold tracking-tight text-white">Slate & Cobalt</h1>
            <p className="text-[var(--color-text-secondary)] text-sm">Welcome back to your academic workspace.</p>
          </div>

          <div className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-medium text-[var(--color-text-secondary)] uppercase tracking-wider ml-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                  <input 
                    type="email" 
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
                    placeholder="••••••••" 
                    className="input-field pl-11 bg-white/5 border-white/10"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs px-1">
              <label className="flex items-center gap-2 cursor-pointer text-[var(--color-text-secondary)] hover:text-white transition-colors">
                <input type="checkbox" className="w-4 h-4 rounded border-white/10 bg-white/5 text-[var(--color-accent-blue)] focus:ring-[var(--color-accent-blue)]" />
                <span>Remember me</span>
              </label>
              <a href="#" className="text-[var(--color-accent-blue)] hover:underline font-medium">Forgot password?</a>
            </div>

            <button 
              onClick={() => onLogin({ id: 'admin1', name: 'Admin User', role: 'admin' })}
              className="btn-primary w-full py-3 group"
            >
              Sign In
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

          <div className="text-center pt-2">
            <p className="text-xs text-[var(--color-text-dim)]">
              Don't have an account? <a href="#" className="text-white hover:underline font-medium">Contact your administrator.</a>
            </p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-6 text-[10px] uppercase tracking-[0.2em] text-[var(--color-text-dim)] font-medium">
          <span>Secure Protocol v4.2</span>
          <span className="w-1 h-1 bg-[var(--color-border-bright)] rounded-full" />
          <span>AES-256 Encrypted</span>
        </div>
      </div>
    </div>
  );
}
