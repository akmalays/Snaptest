import React, { useState } from 'react';
import { User } from '../types';
import { Zap, Mail, Lock, ArrowRight, Loader2, User as UserIcon, Eye, EyeOff } from 'lucide-react';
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
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'admin' | 'student'>('admin');
  const [schoolName, setSchoolName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [isShortCodeEdited, setIsShortCodeEdited] = useState(false);
  const [schoolCode, setSchoolCode] = useState('');
  const { toast } = useToast();

  const slugify = (text: string) => {
    return text
      .toLowerCase()
      .replace(/[^\w ]+/g, '')
      .replace(/ +/g, '-');
  };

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
              short_code: role === 'admin' ? shortCode : null
            }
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
    <div className="min-h-screen bg-[var(--color-bg-deep)] flex items-center justify-center p-6 relative overflow-hidden font-sans">
      {/* Decorative background elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-[var(--color-accent-blue)]/5 blur-[120px] rounded-full" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-[var(--color-accent-blue)]/5 blur-[120px] rounded-full" />
      
      <div className="w-full max-w-md space-y-8 relative z-10">
        <div className="glass-card p-8 md:p-10 space-y-8 border-white/5 bg-white/[0.02] backdrop-blur-xl rounded-[2rem]">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-14 h-14 bg-[var(--color-accent-blue)] rounded-2xl flex items-center justify-center mb-2 shadow-2xl shadow-[var(--color-accent-blue)]/30">
              <Zap className="w-8 h-8 text-white fill-current" />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white font-heading">Snaptest</h1>
            <p className="text-[var(--color-text-secondary)] text-sm font-medium">
              {isSignUp ? 'Create your professional account.' : 'Welcome back to your evaluation workspace.'}
            </p>
          </div>

          <form onSubmit={handleAuth} className="space-y-6">
            <div className="space-y-4">
              {isSignUp && (
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-white/60 ml-1">Full Name</label>
                  <div className="relative">
                    <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                    <input 
                      type="text" 
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="John Doe" 
                      className="input-field pl-11 bg-white/5 border-white/10 rounded-xl h-12"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-semibold text-white/60 ml-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                  <input 
                    type="email" 
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@institution.edu" 
                    className="input-field pl-11 bg-white/5 border-white/10 rounded-xl h-12"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between ml-1">
                  <label className="text-sm font-semibold text-white/60">Password</label>
                  {!isSignUp && (
                    <button type="button" className="text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors">
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                  <input 
                    type={showPassword ? 'text' : 'password'} 
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••" 
                    className="input-field pl-11 pr-11 bg-white/5 border-white/10 rounded-xl h-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-dim)] hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {isSignUp && (
              <div className="space-y-4 pt-2">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-white/60 ml-1">I am a...</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setRole('admin')}
                      className={`py-2.5 rounded-xl border text-sm font-bold transition-all ${
                        role === 'admin' 
                          ? 'bg-[var(--color-accent-blue)]/10 border-[var(--color-accent-blue)] text-white' 
                          : 'bg-white/5 border-white/10 text-[var(--color-text-dim)] hover:bg-white/10'
                      }`}
                    >
                      Teacher / Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('student')}
                      className={`py-2.5 rounded-xl border text-sm font-bold transition-all ${
                        role === 'student' 
                          ? 'bg-[var(--color-accent-blue)]/10 border-[var(--color-accent-blue)] text-white' 
                          : 'bg-white/5 border-white/10 text-[var(--color-text-dim)] hover:bg-white/10'
                      }`}
                    >
                      Student
                    </button>
                  </div>
                </div>

                {role === 'admin' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-white/60 ml-1">School Name</label>
                      <div className="relative">
                        <Zap className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                        <input 
                          type="text" 
                          required
                          value={schoolName}
                          onChange={(e) => {
                            const name = e.target.value;
                            setSchoolName(name);
                            if (!isShortCodeEdited) {
                              const slug = slugify(name);
                              if (slug) {
                                const randomSuffix = Math.random().toString(36).substring(2, 6);
                                setShortCode(`${slug}-${randomSuffix}`);
                              } else {
                                setShortCode('');
                              }
                            }
                          }}
                          placeholder="SMK Negeri 1 Jakarta" 
                          className="input-field pl-11 bg-white/5 border-white/10 rounded-xl h-12"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-white/60 ml-1">School Short Code</label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                        <input 
                          type="text" 
                          required
                          value={shortCode}
                          onChange={(e) => {
                            setShortCode(e.target.value);
                            setIsShortCodeEdited(true);
                          }}
                          placeholder="e.g. 1-smkn1tumpang" 
                          className="input-field pl-11 bg-white/5 border-white/10 rounded-xl h-12"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-white/60 ml-1">School Code</label>
                    <div className="relative">
                      <Zap className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                      <input 
                        type="text" 
                        required
                        value={schoolCode}
                        onChange={(e) => setSchoolCode(e.target.value)}
                        placeholder="Enter your school code" 
                        className="input-field pl-11 bg-white/5 border-white/10 rounded-xl h-12"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <Button 
              type="submit" 
              className="w-full h-14 text-base font-bold rounded-2xl shadow-xl shadow-blue-500/20"
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  {isSignUp ? 'Create Account' : 'Sign In'}
                  <ArrowRight className="ml-2 w-5 h-5" />
                </>
              )}
            </Button>
          </form>

          <div className="text-center">
            <button 
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-sm font-semibold text-[var(--color-text-secondary)] hover:text-white transition-colors"
            >
              {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
            </button>
          </div>
        </div>

        {/* Footer Tagline */}
        <div className="text-center space-y-1 opacity-40">
          <p className="text-[18px] font-bold text-white/60">
            Your work evaluation buddy
          </p>
          <p className="text-[11px] font-medium text-[var(--color-text-dim)]">
            © 2026 Snaptest Inc. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}

function Button({ className, children, ...props }: any) {
  return (
    <button 
      {...props}
      className={`btn-primary ${className}`}
    >
      {children}
    </button>
  );
}
