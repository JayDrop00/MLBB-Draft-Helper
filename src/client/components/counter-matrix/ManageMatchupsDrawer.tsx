import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Pencil, Plus, Search, Trash2, X } from '@/components/icons';
import { HeroAvatar } from '../HeroAvatar';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { cn, normalizeSearchText } from '@/lib/utils';
import type { CounterEdge, HeroRecord } from '@shared/types';
import type { CounterSaveInput } from '../../api';

export type RelationMode = 'counteredBy' | 'beats';

export interface ManageMatchupsDrawerProps {
  open: boolean;
  onClose: () => void;
  heroes: HeroRecord[];
  counters: CounterEdge[];
  defaultBaseSlug: string;
  editingEdge: CounterEdge | null;
  onClearEditingEdge: () => void;
  onSelectHero: (slug: string) => void;
  onSaveCounter: (input: CounterSaveInput) => Promise<void>;
  onDeleteCounter: (heroSlug: string, counterHeroSlug: string) => Promise<void>;
}

export function ManageMatchupsDrawer({
  open,
  onClose,
  heroes,
  counters,
  defaultBaseSlug,
  editingEdge,
  onClearEditingEdge,
  onSelectHero,
  onSaveCounter,
  onDeleteCounter,
}: ManageMatchupsDrawerProps) {
  const [baseSlug, setBaseSlug] = useState(defaultBaseSlug);
  const [mode, setMode] = useState<RelationMode>('counteredBy');
  const [opponentSlug, setOpponentSlug] = useState('');
  const [score, setScore] = useState('5.0');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [listQuery, setListQuery] = useState('');
  const [listSource, setListSource] = useState<'ALL' | 'coach' | 'api'>('ALL');

  const heroMap = useMemo(() => Object.fromEntries(heroes.map((h) => [h.slug, h])), [heroes]);
  const nameOf = (slug: string) => heroMap[slug]?.name ?? slug;

  // Sync form when opening for a specific hero or editing an existing edge
  useEffect(() => {
    if (!open) return;
    if (editingEdge) {
      if (editingEdge.counterHeroSlug === defaultBaseSlug) {
        setBaseSlug(defaultBaseSlug);
        setMode('beats');
        setOpponentSlug(editingEdge.heroSlug);
      } else {
        setBaseSlug(editingEdge.heroSlug);
        setMode('counteredBy');
        setOpponentSlug(editingEdge.counterHeroSlug);
      }
      setScore(editingEdge.score.toFixed(1));
      setNote(editingEdge.note ?? '');
      setFormError(null);
    } else if (defaultBaseSlug) {
      setBaseSlug(defaultBaseSlug);
      setOpponentSlug('');
      setScore('5.0');
      setNote('');
      setFormError(null);
    }
  }, [open, editingEdge, defaultBaseSlug]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const opponents = useMemo(
    () => heroes.filter((h) => h.slug !== baseSlug),
    [heroes, baseSlug]
  );

  const filteredList = useMemo(() => {
    const q = normalizeSearchText(listQuery);
    return counters
      .filter((e) => {
        if (listSource === 'coach' && e.source !== 'coach') return false;
        if (listSource === 'api' && e.source === 'coach') return false;
        if (
          q &&
          !normalizeSearchText(nameOf(e.heroSlug)).includes(q) &&
          !normalizeSearchText(nameOf(e.counterHeroSlug)).includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.score - a.score);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counters, listQuery, listSource, heroMap]);

  if (!open) return null;

  const baseName = baseSlug ? nameOf(baseSlug) : 'Selected Hero';
  const opponentName = opponentSlug ? nameOf(opponentSlug) : 'Opponent';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!baseSlug || !opponentSlug || isSaving) return;
    const parsed = Number(score);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 10) {
      setFormError('Score must be between 0.1 and 10.0.');
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      const input: CounterSaveInput =
        mode === 'counteredBy'
          ? {
              heroSlug: baseSlug,
              counterHeroSlug: opponentSlug,
              score: parsed,
              note: note.trim() || undefined,
            }
          : {
              heroSlug: opponentSlug,
              counterHeroSlug: baseSlug,
              score: parsed,
              note: note.trim() || undefined,
            };
      await onSaveCounter(input);
      setNote('');
      onClearEditingEdge();
    } finally {
      setIsSaving(false);
    }
  }

  function handleEditFromList(edge: CounterEdge) {
    setBaseSlug(edge.heroSlug);
    setMode('counteredBy');
    setOpponentSlug(edge.counterHeroSlug);
    setScore(edge.score.toFixed(1));
    setNote(edge.note ?? '');
    setFormError(null);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manage Matchups"
      className="fixed inset-0 z-50 flex justify-end bg-[#0A1220]/75 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#2C405C] bg-[#0A1220] text-[#EAF1FA] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#2C405C] bg-[#121E32] px-5 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#EAF1FA]">
              Manage Matchups
            </h2>
            <p className="text-xs text-[#91A4BC]">
              Add, edit, or filter recorded counter relationships. Changes feed directly into the
              draft engine.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Manage Matchups"
            className="cursor-pointer rounded-md p-1.5 text-[#91A4BC] hover:bg-[#1B2C44] hover:text-[#EAF1FA]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
          {/* Section 1: Add / Edit Counter Form */}
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-3.5 rounded-xl border border-[#2C405C] bg-[#121E32] p-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#EAF1FA]">
                {editingEdge ? 'Edit Matchup Relationship' : 'Add Counter Relationship'}
              </h3>
              {editingEdge && (
                <button
                  type="button"
                  onClick={onClearEditingEdge}
                  className="cursor-pointer text-xs text-[#91A4BC] hover:text-[#EAF1FA]"
                >
                  Cancel edit
                </button>
              )}
            </div>

            {/* Relationship Direction Picker (Mistake-Proof) */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode('beats')}
                className={cn(
                  'cursor-pointer rounded-lg border px-3 py-2 text-left transition-colors',
                  mode === 'beats'
                    ? 'border-[#39C48B] bg-[#39C48B]/15 text-[#EAF1FA]'
                    : 'border-[#2C405C] bg-[#0A1220] text-[#91A4BC] hover:border-[#39C48B]/50'
                )}
              >
                <span className="block text-xs font-semibold text-[#39C48B]">
                  {baseName} beats
                </span>
                <span className="block text-[11px] text-[#91A4BC]">
                  This hero beats the opponent
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMode('counteredBy')}
                className={cn(
                  'cursor-pointer rounded-lg border px-3 py-2 text-left transition-colors',
                  mode === 'counteredBy'
                    ? 'border-[#ED6879] bg-[#ED6879]/15 text-[#EAF1FA]'
                    : 'border-[#2C405C] bg-[#0A1220] text-[#91A4BC] hover:border-[#ED6879]/50'
                )}
              >
                <span className="block text-xs font-semibold text-[#ED6879]">
                  {baseName} is countered by
                </span>
                <span className="block text-[11px] text-[#91A4BC]">
                  This hero is countered by the opponent
                </span>
              </button>
            </div>

            {/* Hero Selectors + Score */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#91A4BC]">Hero</span>
                <select
                  aria-label="Hero"
                  value={baseSlug}
                  onChange={(e) => setBaseSlug(e.target.value)}
                  className="h-9 cursor-pointer rounded-md border border-[#2C405C] bg-[#0A1220] px-2.5 text-xs text-[#EAF1FA]"
                >
                  <option value="">Choose hero...</option>
                  {heroes.map((h) => (
                    <option key={h.slug} value={h.slug}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#91A4BC]">Opponent</span>
                <select
                  aria-label="Opponent"
                  value={opponentSlug}
                  onChange={(e) => setOpponentSlug(e.target.value)}
                  className="h-9 cursor-pointer rounded-md border border-[#2C405C] bg-[#0A1220] px-2.5 text-xs text-[#EAF1FA]"
                >
                  <option value="">Choose hero...</option>
                  {opponents.map((h) => (
                    <option key={h.slug} value={h.slug}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#91A4BC]">Score (0.1–10)</span>
                <Input
                  type="number"
                  min={0.1}
                  max={10}
                  step={0.1}
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  className="h-9 border-[#2C405C] bg-[#0A1220] font-mono-num text-[#EAF1FA]"
                />
              </label>
            </div>

            {/* Strategic Note */}
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#91A4BC]">
                Strategic Explanation (optional)
              </span>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Bouncing Ball interrupts cables"
                className="h-9 border-[#2C405C] bg-[#0A1220] text-[#EAF1FA] placeholder:text-[#91A4BC]/65"
              />
            </label>

            {/* Clear Direction Summary + Save CTA */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5 text-xs text-[#91A4BC]">
                <ArrowLeftRight className="h-3.5 w-3.5 text-[#36BCEB]" aria-hidden="true" />
                {mode === 'beats' ? (
                  <span>
                    <strong className="text-[#39C48B]">{baseName}</strong> counters{' '}
                    <strong className="text-[#EAF1FA]">{opponentName}</strong>
                  </span>
                ) : (
                  <span>
                    <strong className="text-[#ED6879]">{opponentName}</strong> counters{' '}
                    <strong className="text-[#EAF1FA]">{baseName}</strong>
                  </span>
                )}
              </div>

              <Button
                type="submit"
                variant="default"
                size="sm"
                disabled={isSaving || !baseSlug || !opponentSlug}
                className="bg-[#36BCEB] text-[#0A1220] font-semibold hover:bg-[#36BCEB]/90 border-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isSaving ? 'Saving...' : 'Add Counter'}</span>
              </Button>
            </div>

            {formError && (
              <p role="alert" className="text-xs text-[#ED6879]">
                {formError}
              </p>
            )}
          </form>

          {/* Section 2: Filterable Counter Records List */}
          <div className="flex flex-col gap-3 rounded-xl border border-[#2C405C] bg-[#121E32] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h3 className="font-display text-sm font-semibold text-[#EAF1FA]">
                Recorded Matchups ({filteredList.length})
              </h3>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#91A4BC]"
                    aria-hidden="true"
                  />
                  <Input
                    value={listQuery}
                    onChange={(e) => setListQuery(e.target.value)}
                    placeholder="Filter by hero name..."
                    className="h-8 w-44 border-[#2C405C] bg-[#0A1220] pl-8 text-xs text-[#EAF1FA]"
                  />
                </div>

                <div className="flex overflow-hidden rounded-md border border-[#2C405C]">
                  {(
                    [
                      ['ALL', 'All'],
                      ['coach', 'Coach'],
                      ['api', 'API/Seed'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setListSource(value)}
                      className={cn(
                        'cursor-pointer px-2.5 py-1 text-[11px] font-medium transition-colors',
                        listSource === value
                          ? 'bg-[#36BCEB]/20 text-[#36BCEB]'
                          : 'bg-[#0A1220] text-[#91A4BC] hover:text-[#EAF1FA]'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div
              data-testid="counter-list"
              className="flex max-h-[380px] flex-col gap-2 overflow-y-auto pr-1"
            >
              {filteredList.map((edge) => (
                <div
                  key={`${edge.heroSlug}::${edge.counterHeroSlug}`}
                  className="flex items-center gap-2.5 rounded-lg border border-[#2C405C]/80 bg-[#1B2C44]/70 px-3 py-2"
                >
                  <HeroAvatar hero={heroMap[edge.heroSlug]} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectHero(edge.heroSlug);
                          onClose();
                        }}
                        className="cursor-pointer font-semibold text-[#EAF1FA] hover:text-[#36BCEB]"
                      >
                        {nameOf(edge.heroSlug)}
                      </button>
                      <span className="text-[11px] text-[#ED6879]">countered by</span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectHero(edge.counterHeroSlug);
                          onClose();
                        }}
                        className="cursor-pointer font-semibold text-[#EAF1FA] hover:text-[#36BCEB]"
                      >
                        {nameOf(edge.counterHeroSlug)}
                      </button>
                    </div>
                    {edge.note && (
                      <p className="mt-0.5 truncate text-[11px] text-[#91A4BC]" title={edge.note}>
                        {edge.note}
                      </p>
                    )}
                  </div>

                  <span
                    className={cn(
                      'font-mono-num shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold',
                      edge.source === 'coach'
                        ? 'bg-[#39C48B]/15 text-[#39C48B]'
                        : 'bg-[#36BCEB]/15 text-[#36BCEB]'
                    )}
                  >
                    {edge.score.toFixed(1)}
                  </span>

                  <span className="shrink-0 rounded bg-[#0A1220] px-1.5 py-0.5 text-[10px] font-medium uppercase text-[#91A4BC]">
                    {edge.source === 'coach' ? 'Coach' : 'API/Seed'}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleEditFromList(edge)}
                    title="Edit this matchup"
                    aria-label={`Edit ${nameOf(edge.heroSlug)} vs ${nameOf(edge.counterHeroSlug)}`}
                    className="shrink-0 cursor-pointer rounded p-1 text-[#91A4BC] hover:bg-[#0A1220] hover:text-[#36BCEB]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteCounter(edge.heroSlug, edge.counterHeroSlug)}
                    title="Remove this counter edge"
                    aria-label={`Delete ${nameOf(edge.heroSlug)} vs ${nameOf(edge.counterHeroSlug)}`}
                    className="shrink-0 cursor-pointer rounded p-1 text-[#91A4BC] hover:bg-[#ED6879]/15 hover:text-[#ED6879]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}

              {filteredList.length === 0 && (
                <p className="py-8 text-center text-xs text-[#91A4BC]">
                  No counter records match your filters.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
