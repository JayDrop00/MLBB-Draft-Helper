import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from '@/components/icons';
import { HeroAvatar } from '../HeroAvatar';
import { LaneIconRow } from '../LaneIcon';
import { cn, matchesHeroQuery } from '@/lib/utils';
import type { HeroRecord } from '@shared/types';

export interface HeroComboboxProps {
  heroes: HeroRecord[];
  value: string;
  onChange: (slug: string) => void;
  label: string;
  placeholder?: string;
  excludeSlugs?: string[];
  className?: string;
  id?: string;
}

const MAX_VISIBLE_OPTIONS = 60;

export function HeroCombobox({
  heroes,
  value,
  onChange,
  label,
  placeholder = 'Search hero...',
  excludeSlugs = [],
  className,
  id,
}: HeroComboboxProps) {
  const generatedId = useId();
  const baseId = id ?? generatedId;
  const listboxId = `${baseId}-listbox`;

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const excludedSet = useMemo(() => new Set(excludeSlugs), [excludeSlugs]);

  const availableHeroes = useMemo(
    () => heroes.filter((h) => !excludedSet.has(h.slug)),
    [heroes, excludedSet]
  );

  // Only resolve selectedHero from availableHeroes so excluded values never display as selected
  const selectedHero = useMemo(
    () => availableHeroes.find((h) => h.slug === value) ?? null,
    [availableHeroes, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return availableHeroes;
    return availableHeroes.filter(
      (h) =>
        matchesHeroQuery(h, q) ||
        h.roles.some((r) => r.toLowerCase().includes(q)) ||
        h.lanes.some((l) => l.toLowerCase().includes(q))
    );
  }, [availableHeroes, query]);

  const visibleOptions = useMemo(
    () => filtered.slice(0, MAX_VISIBLE_OPTIONS),
    [filtered]
  );

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  function selectHero(slug: string) {
    onChange(slug);
    setQuery('');
    setIsOpen(false);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setIsOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((idx) =>
        visibleOptions.length > 0 ? (idx + 1) % visibleOptions.length : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((idx) =>
        visibleOptions.length > 0
          ? (idx - 1 + visibleOptions.length) % visibleOptions.length
          : 0
      );
    } else if (e.key === 'Enter' && isOpen && visibleOptions[highlightedIndex]) {
      e.preventDefault();
      selectHero(visibleOptions[highlightedIndex].slug);
    } else if (e.key === 'Escape' && isOpen) {
      e.stopPropagation();
      setIsOpen(false);
      setQuery('');
    }
  }

  const displayValue = isOpen ? query : selectedHero?.name ?? '';
  const activeOptionId =
    isOpen && visibleOptions[highlightedIndex]
      ? `${baseId}-option-${visibleOptions[highlightedIndex].slug}`
      : undefined;

  return (
    <div ref={containerRef} className={cn('relative w-full sm:w-64', className)}>
      {/* Synchronized native select preserves accessible label & direct change compatibility */}
      <select
        aria-label={label}
        value={selectedHero ? selectedHero.slug : ''}
        onChange={(e) => onChange(e.target.value)}
        tabIndex={-1}
        className="sr-only"
      >
        {!selectedHero && <option value="">Choose hero...</option>}
        {availableHeroes.map((h) => (
          <option key={h.slug} value={h.slug}>
            {h.name} ({h.lanes.join('/')})
          </option>
        ))}
      </select>

      <div
        className={cn(
          'flex h-8 items-center gap-1.5 rounded-md border bg-canvas px-2 text-xs transition-colors duration-150',
          isOpen
            ? 'border-ally ring-2 ring-ally/30'
            : 'border-tactical-border hover:border-ally/50'
        )}
      >
        {selectedHero && !isOpen ? (
          <HeroAvatar hero={selectedHero} size="sm" className="h-5 w-5 rounded" />
        ) : (
          <Search className="h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
        )}

        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-label={placeholder}
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          aria-autocomplete="list"
          value={displayValue}
          onFocus={() => {
            setIsOpen(true);
            setQuery('');
          }}
          onChange={(e) => {
            setIsOpen(true);
            setQuery(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent text-xs text-ink-primary placeholder:text-ink-secondary/65 focus:outline-none"
        />

        {isOpen && query ? (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => {
              e.preventDefault();
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Clear hero filter"
            className="cursor-pointer rounded p-0.5 text-ink-secondary hover:text-ink-primary"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => {
              e.preventDefault();
              setIsOpen((v) => {
                const next = !v;
                if (next) inputRef.current?.focus();
                return next;
              });
            }}
            aria-label="Toggle hero list"
            className="cursor-pointer rounded p-0.5 text-ink-secondary hover:text-ink-primary"
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-40 mt-1 max-h-60 overflow-y-auto rounded-lg border border-tactical-border bg-panel p-1 shadow-2xl"
        >
          {visibleOptions.length === 0 ? (
            <div className="px-2.5 py-4 text-center text-xs text-ink-secondary">
              {query.trim() ? `No heroes match "${query}".` : 'No heroes available.'}
            </div>
          ) : (
            visibleOptions.map((hero, idx) => {
              const isSelected = hero.slug === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <div
                  key={hero.slug}
                  id={`${baseId}-option-${hero.slug}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectHero(hero.slug);
                  }}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={cn(
                    'flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs transition-colors',
                    isHighlighted
                      ? 'bg-elevated text-ink-primary'
                      : isSelected
                        ? 'bg-ally/15 text-ally'
                        : 'text-ink-primary/90 hover:bg-elevated/70'
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <HeroAvatar hero={hero} size="sm" className="h-6 w-6 rounded" />
                    <div className="min-w-0">
                      <span className="block truncate font-semibold">{hero.name}</span>
                      <span className="block truncate text-[10px] text-ink-secondary">
                        {hero.roles.join(' / ')}
                      </span>
                    </div>
                  </div>
                  <LaneIconRow lanes={hero.lanes.slice(0, 2)} size={12} />
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
