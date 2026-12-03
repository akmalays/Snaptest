import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Check, Search, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export interface SelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  className?: string;
  disabled?: boolean;
  placeholder?: string;
  size?: 'sm' | 'md' | 'lg';
  searchable?: boolean;
  searchPlaceholder?: string;
}

export function Select({
  value,
  onChange,
  options,
  className = '',
  disabled = false,
  placeholder = 'Select option',
  size = 'md',
  searchable = false,
  searchPlaceholder = 'Cari...',
}: SelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && searchable) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 20);
      return () => clearTimeout(timer);
    }
    if (!isOpen && query) {
      setQuery('');
    }
  }, [isOpen, searchable, query]);

  const filteredOptions = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    const q = query.trim().toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, searchable, query]);

  const selectedOption = options.find((o) => o.value === value);

  const sizeClasses = {
    sm: 'h-7 px-2 text-[10px]',
    md: 'h-9 px-3 text-sm',
    lg: 'h-10 px-3 text-sm',
  };

  const optionSizeClasses = {
    sm: 'px-2 py-1 text-[10px]',
    md: 'px-3 py-1.5 text-sm',
    lg: 'px-3 py-2 text-sm',
  };

  const checkIconSize = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';
  const chevronIconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between gap-2 rounded-md bg-[var(--color-surface-1)] border border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-border-strong)] transition-colors disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none ${sizeClasses[size]}`}
      >
        <span className="flex items-center gap-1.5 truncate">
          {selectedOption?.icon}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`text-[var(--color-text-dim)] transition-transform duration-150 shrink-0 ${chevronIconSize} ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.1 }}
            className="absolute left-0 right-0 mt-1 z-50 bg-[var(--color-surface-2)] border border-[var(--color-border-strong)] rounded-md shadow-xl overflow-hidden flex flex-col max-h-72"
          >
            {searchable && (
              <div className="p-2 border-b border-[var(--color-border)] bg-[var(--color-surface-2)] shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--color-text-dim)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full h-7 pl-7 pr-6 rounded bg-[var(--color-surface-1)] border border-[var(--color-border)] text-xs text-[var(--color-text)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-strong)]"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--color-text-dim)] hover:text-[var(--color-text)]"
                      aria-label="Hapus pencarian"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="py-1 overflow-y-auto">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-3 text-xs text-center text-[var(--color-text-dim)]">
                  Tidak ada pilihan yang cocok
                </div>
              ) : (
                filteredOptions.map((option) => {
                  const isSelected = option.value === value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        onChange(option.value);
                        setIsOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 text-left transition-colors hover:bg-[var(--color-surface-3)] ${optionSizeClasses[size]} ${
                        isSelected
                          ? 'text-[var(--color-text)] bg-[var(--color-surface-1)] font-medium'
                          : 'text-[var(--color-text-muted)]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {option.icon}
                        <span className="truncate">{option.label}</span>
                      </span>
                      {isSelected && (
                        <Check className={`text-[var(--color-text)] shrink-0 ml-2 ${checkIconSize}`} />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

