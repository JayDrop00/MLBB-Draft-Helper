import { useMemo, useState } from 'react';
import { Crosshair, Plus, Search, Trash2, X } from '@/components/icons';
import { HeroAvatar } from './HeroAvatar';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { ALL_ROLES, type CounterEdge, type HeroRecord, type HeroRole } from '@shared/types';
import { cn, matchesHeroQuery, normalizeSearchText } from '@/lib/utils';
import { LaneIconRow } from './LaneIcon';
import type { CounterSaveInput } from '../api';

export interface HeroCounterManagerProps {
  heroes: HeroRecord[];
  counters: CounterEdge[];
  onSaveCounter: (input: CounterSaveInput) => Promise<void>;
  onDeleteCounter: (heroSlug: string, counterHeroSlug: string) => Promise<void>;
}

type RelationMode = 'counteredBy' | 'beats';

interface EdgeRowProps {
  edge: CounterEdge;
  otherSlug: string;
  heroMap: Record<string, HeroRecord>;
  nameOf: (slug: string) => string;
  onSelectHero: (slug: string) => void;
  onDeleteEdge: (heroSlug: string, counterHeroSlug: string) => void;
}

function EdgeRow({ edge, otherSlug, heroMap, nameOf, onSelectHero, onDeleteEdge }: EdgeRowProps) {
  return (
    <div className="flex items-center gap-2 rounded border border-[#1E2D4A] bg-[#060B16] px-2 py-1.5">
      <button
        type="button"
        onClick={() => onSelectHero(otherSlug)}
        title={`View ${nameOf(otherSlug)}`}
        className="group flex min-w-0 cursor-pointer items-center gap-2 text-left"
      >
        <HeroAvatar hero={heroMap[otherSlug]} size="sm" />
        <span className="truncate text-xs font-semibold text-[#F8FAFC] group-hover:text-[#7DD3FC]">
          {nameOf(otherSlug)}
        </span>
      </button>
      <Badge variant={edge.source === 'coach' ? 'positive' : 'ally'} className="font-mono-num">
        {edge.score.toFixed(1)}
      </Badge>
      {edge.note && (
        <span className="min-w-0 flex-1 truncate text-[11px] text-[#94A3B8]" title={edge.note}>
          {edge.note}
        </span>
      )}
      <button
        type="button"
        onClick={() => onDeleteEdge(edge.heroSlug, edge.counterHeroSlug)}
        title="Remove this counter edge"
        className="ml-auto shrink-0 cursor-pointer rounded p-1 text-[#64748B] transition-colors hover:bg-[#E11D48]/15 hover:text-[#FDA4AF]"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function HeroCounterManager({
  heroes,
  counters,
  onSaveCounter,
  onDeleteCounter,
}: HeroCounterManagerProps) {
  const [selectedSlug, setSelectedSlug] = useState('');
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<HeroRole | 'ALL'>('ALL');
  const [mode, setMode] = useState<RelationMode>('counteredBy');
  const [opponentSlug, setOpponentSlug] = useState('');
  const [score, setScore] = useState('5.0');
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [listQuery, setListQuery] = useState('');
  const [listSource, setListSource] = useState<'ALL' | 'coach' | 'api'>('ALL');

  const heroMap = useMemo(() => Object.fromEntries(heroes.map((h) => [h.slug, h])), [heroes]);
  const selected = useMemo(() => heroes.find((h) => h.slug === selectedSlug) ?? null, [heroes, selectedSlug]);

  const nameOf = (slug: string) => heroMap[slug]?.name ?? slug;

  // heroSlug = the hero that gets beaten, counterHeroSlug = the hero that wins the matchup
  const disadvantageEdges = useMemo(
    () => (selected ? counters.filter((e) => e.heroSlug === selected.slug) : []),
    [counters, selected]
  );
  const advantageEdges = useMemo(
    () => (selected ? counters.filter((e) => e.counterHeroSlug === selected.slug) : []),
    [counters, selected]
  );

  const pickerHeroes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return heroes.filter((h) => {
      if (roleFilter !== 'ALL' && !h.roles.includes(roleFilter)) return false;
      if (q && !matchesHeroQuery(h, q)) return false;
      return true;
    });
  }, [heroes, query, roleFilter]);

  const opponents = useMemo(
    () => heroes.filter((h) => h.slug !== selectedSlug),
    [heroes, selectedSlug]
  );

  const filteredList = useMemo(() => {
    const q = normalizeSearchText(listQuery);
    return counters.filter((e) => {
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
    });
    // nameOf depends on heroMap which is stable per heroes list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counters, listQuery, listSource, heroMap]);

  async function handleAdd() {
    if (!selected || !opponentSlug || isSaving) return;
    const parsed = Number(score);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 10) return;
    setIsSaving(true);
    try {
      const input: CounterSaveInput =
        mode === 'counteredBy'
          ? {
              heroSlug: selected.slug,
              counterHeroSlug: opponentSlug,
              score: parsed,
              note: note.trim() || undefined,
            }
          : {
              heroSlug: opponentSlug,
              counterHeroSlug: selected.slug,
              score: parsed,
              note: note.trim() || undefined,
            };
      await onSaveCounter(input);
      setNote('');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="mx-auto flex max-w-[1600px] flex-col gap-4 p-4">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Crosshair className="h-4 w-4 text-[#F43F5E]" aria-hidden="true" />
              <CardTitle>Hero Counter Matrix</CardTitle>
              <Badge variant="enemy" className="font-mono-num">
                {counters.length} Counter Edges
              </Badge>
            </div>
            <span className="text-xs text-[#94A3B8]">
              Pick a hero → see who it beats (Advantage) and who beats it (Disadvantage). Edits save to
              your local store and feed the draft engine.
            </span>
          </div>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_1fr]">
        {/* Hero picker */}
        <Card className="h-fit">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Select Hero</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#64748B]"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search heroes..."
                className="pl-8"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {(['ALL', ...ALL_ROLES] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setRoleFilter(role)}
                  className={cn(
                    'cursor-pointer rounded border px-2 py-0.5 text-[10px] font-medium',
                    roleFilter === role
                      ? 'border-[#38BDF8] bg-[#0284C7]/25 text-[#7DD3FC]'
                      : 'border-[#1E2D4A] bg-[#060B16] text-[#94A3B8] hover:text-[#F8FAFC]'
                  )}
                >
                  {role === 'ALL' ? 'All' : role}
                </button>
              ))}
            </div>

            <div
              data-testid="hero-picker"
              className="flex max-h-[520px] flex-col gap-1 overflow-y-auto pr-1"
            >
              {pickerHeroes.map((hero) => (
                <button
                  key={hero.slug}
                  type="button"
                  onClick={() => setSelectedSlug(hero.slug)}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded border px-2 py-1.5 text-left transition-colors',
                    hero.slug === selectedSlug
                      ? 'border-[#38BDF8] bg-[#0284C7]/20'
                      : 'border-[#1E2D4A] bg-[#060B16] hover:border-[#334155]'
                  )}
                >
                  <HeroAvatar hero={hero} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-[#F8FAFC]">
                      {hero.name}
                    </span>
                    <span className="block truncate text-[10px] text-[#94A3B8]">
                      <LaneIconRow lanes={hero.lanes} size={11} />
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] text-[#64748B]">
                    {counters.filter((e) => e.heroSlug === hero.slug || e.counterHeroSlug === hero.slug).length}
                  </span>
                </button>
              ))}
              {pickerHeroes.length === 0 && (
                <p className="py-6 text-center text-xs text-[#64748B]">No heroes match.</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Workspace */}
        <div className="flex flex-col gap-4">
          {!selected ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-[#94A3B8]">
                Select a hero on the left to inspect its advantages and disadvantages.
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Advantage | Selected hero | Disadvantage */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_230px_1fr]">
                {/* Advantage: heroes the selected hero beats */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-[#6EE7B7]">
                      Advantage · {selected.name} beats
                    </CardTitle>
                  </CardHeader>
                  <CardContent data-testid="advantage-panel" className="flex flex-col gap-1.5">
                    {advantageEdges.length === 0 && (
                      <p className="py-4 text-center text-xs text-[#64748B]">
                        No recorded prey yet — add one below.
                      </p>
                    )}
                    {advantageEdges.map((edge) => (
                      <EdgeRow
                        key={`${edge.heroSlug}::${edge.counterHeroSlug}`}
                        edge={edge}
                        otherSlug={edge.heroSlug}
                        heroMap={heroMap}
                        nameOf={nameOf}
                        onSelectHero={setSelectedSlug}
                        onDeleteEdge={onDeleteCounter}
                      />
                    ))}
                  </CardContent>
                </Card>

                {/* Selected hero */}
                <Card className="flex flex-col items-center justify-center bg-[#0E1628]">
                  <CardContent className="flex flex-col items-center gap-2 py-5 text-center">
                    <HeroAvatar hero={selected} size="lg" />
                    <h4 className="font-display text-sm font-bold text-[#F8FAFC]">{selected.name}</h4>
                    <span className="text-[11px] text-[#94A3B8]">{selected.roles.join(' / ')}</span>
                    <LaneIconRow lanes={selected.lanes} size={13} />
                    {selected.winRate !== undefined && (
                      <Badge variant="positive" className="font-mono-num">
                        {selected.winRate.toFixed(1)}% WR
                      </Badge>
                    )}
                    <span className="mt-1 text-[10px] text-[#64748B]">
                      Click a hero in any panel to navigate
                    </span>
                  </CardContent>
                </Card>

                {/* Disadvantage: heroes that beat the selected hero */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-[#FDA4AF]">
                      Disadvantage · beats {selected.name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent data-testid="disadvantage-panel" className="flex flex-col gap-1.5">
                    {disadvantageEdges.length === 0 && (
                      <p className="py-4 text-center text-xs text-[#64748B]">
                        Nothing recorded — {selected.name} is open field.
                      </p>
                    )}
                    {disadvantageEdges.map((edge) => (
                      <EdgeRow
                        key={`${edge.heroSlug}::${edge.counterHeroSlug}`}
                        edge={edge}
                        otherSlug={edge.counterHeroSlug}
                        heroMap={heroMap}
                        nameOf={nameOf}
                        onSelectHero={setSelectedSlug}
                        onDeleteEdge={onDeleteCounter}
                      />
                    ))}
                  </CardContent>
                </Card>
              </div>

              {/* Add counter form */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Add Counter</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap items-end gap-3">
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                      Relation
                    </span>
                    <div className="flex overflow-hidden rounded border border-[#1E2D4A]">
                      <button
                        type="button"
                        onClick={() => setMode('counteredBy')}
                        className={cn(
                          'cursor-pointer px-2.5 py-1.5 text-[11px] font-medium',
                          mode === 'counteredBy'
                            ? 'bg-[#E11D48]/25 text-[#FDA4AF]'
                            : 'bg-[#060B16] text-[#94A3B8] hover:text-[#F8FAFC]'
                        )}
                      >
                        {selected.name} is countered by
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode('beats')}
                        className={cn(
                          'cursor-pointer px-2.5 py-1.5 text-[11px] font-medium',
                          mode === 'beats'
                            ? 'bg-[#10B981]/25 text-[#6EE7B7]'
                            : 'bg-[#060B16] text-[#94A3B8] hover:text-[#F8FAFC]'
                        )}
                      >
                        {selected.name} beats
                      </button>
                    </div>
                  </div>

                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                      Opponent
                    </span>
                    <select
                      value={opponentSlug}
                      onChange={(e) => setOpponentSlug(e.target.value)}
                      className="h-9 min-w-[170px] cursor-pointer rounded-md border border-[#1E2D4A] bg-[#060B16] px-2 text-xs text-[#F8FAFC]"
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
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                      Score (0.1–10)
                    </span>
                    <Input
                      type="number"
                      min={0.1}
                      max={10}
                      step={0.1}
                      value={score}
                      onChange={(e) => setScore(e.target.value)}
                      className="w-24"
                    />
                  </label>

                  <label className="flex min-w-[200px] flex-1 flex-col gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                      Note (optional)
                    </span>
                    <Input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="e.g. Bouncing Ball interrupts cables"
                    />
                  </label>

                  <Button
                    variant="default"
                    size="sm"
                    onClick={handleAdd}
                    disabled={isSaving || !opponentSlug}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isSaving ? 'Saving...' : 'Add Counter'}</span>
                  </Button>
                </CardContent>
              </Card>
            </>
          )}

          {/* Full list with filters */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle className="text-sm">Counter List with Filters</CardTitle>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#64748B]"
                      aria-hidden="true"
                    />
                    <Input
                      value={listQuery}
                      onChange={(e) => setListQuery(e.target.value)}
                      placeholder="Filter by hero name..."
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                  <div className="flex overflow-hidden rounded border border-[#1E2D4A]">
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
                          'cursor-pointer px-2 py-1 text-[11px] font-medium',
                          listSource === value
                            ? 'bg-[#162038] text-[#F8FAFC]'
                            : 'bg-[#060B16] text-[#94A3B8] hover:text-[#F8FAFC]'
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent
              data-testid="counter-list"
              className="flex max-h-[420px] flex-col gap-1.5 overflow-y-auto pr-1"
            >
              {filteredList.map((edge) => (
                <div
                  key={`${edge.heroSlug}::${edge.counterHeroSlug}`}
                  className="flex items-center gap-2 rounded border border-[#1E2D4A] bg-[#060B16] px-2.5 py-1.5"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedSlug(edge.heroSlug)}
                    className="cursor-pointer text-xs font-semibold text-[#F8FAFC] hover:text-[#7DD3FC]"
                  >
                    {nameOf(edge.heroSlug)}
                  </button>
                  <span className="text-[11px] text-[#F43F5E]">countered by</span>
                  <button
                    type="button"
                    onClick={() => setSelectedSlug(edge.counterHeroSlug)}
                    className="cursor-pointer text-xs font-semibold text-[#F8FAFC] hover:text-[#7DD3FC]"
                  >
                    {nameOf(edge.counterHeroSlug)}
                  </button>
                  <Badge variant={edge.source === 'coach' ? 'positive' : 'ally'} className="font-mono-num">
                    {edge.score.toFixed(1)}
                  </Badge>
                  {edge.note && (
                    <span className="min-w-0 flex-1 truncate text-[11px] text-[#94A3B8]" title={edge.note}>
                      {edge.note}
                    </span>
                  )}
                  <Badge variant="outline" className="ml-auto">
                    {edge.source === 'coach' ? 'COACH' : 'API'}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => onDeleteCounter(edge.heroSlug, edge.counterHeroSlug)}
                    title="Remove this counter edge"
                    className="shrink-0 cursor-pointer rounded p-1 text-[#64748B] transition-colors hover:bg-[#E11D48]/15 hover:text-[#FDA4AF]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
              {filteredList.length === 0 && (
                <p className="py-6 text-center text-xs text-[#64748B]">No counter edges match.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
