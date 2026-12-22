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
  const listboxId = `${id ?? generatedId}-listbox`;

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);

  const excludedSet = useMemo(() => new Set(excludeSlugs), [excludeSlugs]);

  const availableHeroes = useMemo(
    () => heroes.filter((h) => !excludedSet.has(h.slug)),
    [heroes, excludedSet]
  );

  const selectedHero = useMemo(
    () => heroes.find((h) => h.slug === value) ?? null,
    [heroes, value]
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
      setHighlightedIndex((idx) => (filtered.length > 0 ? (idx + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((idx) =>
        filtered.length > 0 ? (idx - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter' && isOpen && filtered[highlightedIndex]) {
      e.preventDefault();
      selectHero(filtered[highlightedIndex].slug);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setIsOpen(false);
      setQuery('');
    }
  }

  const displayValue = isOpen ? query : selectedHero?.name ?? '';

  return (
    <div ref={containerRef} className={cn('relative w-full sm:w-64', className)}>
      {/* Synchronized native select preserves accessible label & direct change compatibility */}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        tabIndex={-1}
        className="sr-only"
      >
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
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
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
              setIsOpen((v) => !v);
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
          {filtered.length === 0 ? (
            <div className="px-2.5 py-4 text-center text-xs text-ink-secondary">
              No heroes match "{query}".
            </div>
          ) : (
            filtered.slice(0, 60).map((hero, idx) => {
              const isSelected = hero.slug === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <div
                  key={hero.slug}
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
