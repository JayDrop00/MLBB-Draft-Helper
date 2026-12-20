// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { App } from '../../src/client/App';
import { SEED_COUNTERS, SEED_HEROES } from '../../src/server/seed/heroes.seed';

describe('Full App coaching workflow integration', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/api/bootstrap')) {
          return new Response(
            JSON.stringify({
              heroes: SEED_HEROES,
              counters: SEED_COUNTERS,
              profiles: [
                {
                  id: 'our-default',
                  name: 'Aurora Gaming',
                  isOurTeam: true,
                  generalNotes: 'Play around objective zone',
                  priorityBans: [],
                  comfortPicks: [
                    {
                      heroSlug: 'ruby',
                      lanes: ['EXP', 'Roam'],
                      isFlex: true,
                      playerOrNote: 'Edward flex',
                    },
                  ],
                  customCounters: [],
                  updatedAt: '2026-12-20T00:00:00Z',
                },
                {
                  id: 'enemy-default',
                  name: 'Team Liquid',
                  isOurTeam: false,
                  generalNotes: 'Watch assassin invade',
                  priorityBans: ['fanny'],
                  comfortPicks: [
                    {
                      heroSlug: 'fanny',
                      lanes: ['Jungle'],
                      isFlex: false,
                      playerOrNote: 'Must ban',
                    },
                  ],
                  customCounters: [],
                  updatedAt: '2026-12-20T00:00:00Z',
                },
              ],
              draftLogs: [],
              syncStatus: {
                source: 'cache',
                lastSyncedAt: '2026-12-20T12:00:00Z',
                heroCount: SEED_HEROES.length,
              },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        if (url.includes('/counters')) {
          return new Response(JSON.stringify({ counters: [] }), { status: 200 });
        }
        return new Response(init?.body ? String(init.body) : '{}', { status: 200 });
      })
    );
  });

  it('loads pre-match scouting profiles, surfaces enemy target ban in Phase 1 Banning, and navigates across Scouting & Hero Traits views', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Phase 1/i)).toBeInTheDocument();
    });

    // Scouted enemy priority ban 'Fanny' surfaces immediately in Bucket 1
    expect(screen.getAllByText('Fanny').length).toBeGreaterThan(0);

    // Switch to Pre-Match Scouting tab and inspect loaded opponent notes
    fireEvent.click(screen.getByRole('button', { name: /Pre-Match Scouting/i }));
    expect(screen.getByDisplayValue('Watch assassin invade')).toBeInTheDocument();

    // Switch to Hero Traits tab and verify 6-trait editor renders
    fireEvent.click(screen.getByRole('button', { name: /Hero Traits/i }));
    expect(screen.getByPlaceholderText(/Search heroes to edit traits/i)).toBeInTheDocument();
  });
});
