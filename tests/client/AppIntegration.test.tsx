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

    // Add a new priority target ban ('chip') in Pre-Match Scouting and verify it surfaces live back on Live Draft!
    const banSelect = screen.getByLabelText(/Select priority ban hero/i);
    fireEvent.change(banSelect, { target: { value: 'chip' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Target Ban/i }));
    fireEvent.click(screen.getByRole('button', { name: /Live Draft/i }));
    expect(screen.getByTestId('suggestion-bucket-hardCounter')).toHaveTextContent('Chip');

    // Lock Turn 1 ban, then verify single-click Reset asks for confirmation instead of wiping immediately (Important #8)
    fireEvent.click(screen.getAllByTestId('assign-slot-0-fanny')[0]);
    fireEvent.click(screen.getByTestId('commit-turn-btn'));
    expect(screen.getByTestId('left-ban-slot-0')).toHaveTextContent(/Fanny|FA/);

    const resetBtn = screen.getByRole('button', { name: /Reset draft/i });
    fireEvent.click(resetBtn);
    // Still locked after 1 click — requires confirmation click!
    expect(screen.getByTestId('left-ban-slot-0')).toHaveTextContent(/Fanny|FA/);
    fireEvent.click(screen.getByRole('button', { name: /Confirm reset draft/i }));
    expect(screen.getByTestId('left-ban-slot-0')).toHaveTextContent(/ACTIVE/i);

    // Switch to Hero Traits tab and verify 6-trait editor renders
    fireEvent.click(screen.getByRole('button', { name: /Hero Traits/i }));
    expect(screen.getByPlaceholderText(/Search heroes to edit traits/i)).toBeInTheDocument();
  });

  it('surfaces visible error alert banner when MLBBDex sync returns an upstream error (Important #6)', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Phase 1/i)).toBeInTheDocument();
    });

    vi.mocked(fetch).mockImplementationOnce(async () =>
      new Response(
        JSON.stringify({
          heroes: SEED_HEROES,
          syncStatus: {
            source: 'cache',
            lastSyncedAt: '2026-12-20T12:00:00Z',
            heroCount: SEED_HEROES.length,
            error: 'MLBBDex HTTP 503 upstream unavailable',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    fireEvent.click(screen.getByTitle(/Source:/i));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/MLBBDex HTTP 503/i);
    });
  });
});
