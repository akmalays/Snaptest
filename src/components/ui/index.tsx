import React from 'react';

export function Button({ 
  className = '', 
  variant = 'primary', 
  size = 'default', 
  ...props 
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { 
  variant?: 'primary' | 'secondary' | 'danger' | 'outline', 
  size?: 'default' | 'sm' | 'lg' 
}) {
  const base = 'inline-flex items-center justify-center transition-all duration-200 font-semibold disabled:opacity-50 disabled:pointer-events-none rounded-lg';
  
  const variants = {
    primary: 'bg-[var(--color-accent-blue)] text-white hover:bg-blue-600 shadow-[0_0_15px_rgba(59,130,246,0.3)]',
    secondary: 'bg-white/5 text-[var(--color-text-primary)] border border-[var(--color-border-bright)] hover:bg-white/10',
    danger: 'bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20',
    outline: 'border border-[var(--color-border-bright)] text-[var(--color-text-primary)] bg-transparent hover:border-[var(--color-accent-blue)] hover:bg-[var(--color-accent-blue)]/5'
  };
  
  const sizes = {
    default: 'px-6 py-2.5 text-sm',
    sm: 'px-4 py-1.5 text-xs',
    lg: 'px-8 py-3 text-base'
  };
  
  return (
    <button 
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} 
      {...props} 
    />
  );
}

export function Card({ 
  className = '', 
  variant = 'default',
  ...props 
}: React.HTMLAttributes<HTMLDivElement> & { variant?: 'default' | 'feature' }) {
  const base = 'glass-card';
  
  const variants = {
    default: 'p-6',
    feature: 'p-10 bg-white/[0.02] backdrop-blur-xl'
  };

  return <div className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

export function Input({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input 
      className={`input-field ${className}`} 
      {...props} 
    />
  );
}

export function Label({ className = '', ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label 
      className={`text-xs font-medium text-[var(--color-text-secondary)] uppercase tracking-wider mb-2 block ml-1 ${className}`} 
      {...props} 
    />
  );
}

export function Textarea({ className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea 
      className={`input-field min-h-[120px] resize-none ${className}`} 
      {...props} 
    />
  );
}

export function Badge({ 
  children, 
  className = '', 
  variant = 'secondary' 
}: { 
  children: React.ReactNode, 
  className?: string,
  variant?: 'secondary' | 'outline' | 'emerald'
}) {
  const variants = {
    secondary: 'bg-white/5 border-white/10 text-[var(--color-text-secondary)]',
    outline: 'bg-transparent border-white/10 text-[var(--color-text-dim)]',
    emerald: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
}
