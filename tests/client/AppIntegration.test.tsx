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

  it('starts on Draft Landing setup, hides header in Match Focus Mode after START DRAFT, and confirms Exit Match back to landing', async () => {
    render(<App />);

    // App boots onto the Pre-Match Draft Setup landing page (not directly into live board)
    await waitFor(() => {
      expect(screen.getByTestId('draft-landing-page')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('expanding-workspace-layout')).not.toBeInTheDocument();

    // Switch to Pre-Match Scouting tab and inspect loaded opponent notes
    fireEvent.click(screen.getByRole('button', { name: /Pre-Match Scouting/i }));
    expect(screen.getByDisplayValue('Watch assassin invade')).toBeInTheDocument();

    // Add a new priority target ban ('chip') in Pre-Match Scouting, return to Live Draft landing
    const banSelect = screen.getByLabelText(/Select priority ban hero/i);
    fireEvent.change(banSelect, { target: { value: 'chip' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Target Ban/i }));
    fireEvent.click(screen.getByRole('button', { name: /Live Draft/i }));

    // Select Pre-Scouted opponent 'Team Liquid' -> enables Data Priority checkbox -> check it -> START DRAFT
    const opponentSelect = screen.getByLabelText(/Opponent matchup/i);
    fireEvent.change(opponentSelect, { target: { value: 'enemy-default' } });
    const priorityCheckbox = screen.getByLabelText(/Prioritize pre-scouted data/i);
    expect(priorityCheckbox).not.toBeDisabled();
    fireEvent.click(priorityCheckbox);
    fireEvent.click(screen.getByTestId('start-draft-btn'));

    // Match Focus Mode: global TopCommandBar headers are completely removed; only minimal Undo + Exit Match remain
    expect(screen.queryByText(/MLBB DRAFT HQ/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pre-Match Scouting/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('match-focus-controls')).toBeInTheDocument();
    expect(screen.getByTestId('exit-match-btn')).toBeInTheDocument();

    // Both scouted target bans ('Fanny' and newly added 'Chip') surface in Bucket 1
    expect(screen.getByTestId('suggestion-bucket-hardCounter')).toHaveTextContent('Fanny');
    expect(screen.getByTestId('suggestion-bucket-hardCounter')).toHaveTextContent('Chip');

    // Double-click Fanny card to lock Turn 1 ban
    const fannyCard = screen.getByTestId('suggested-hero-hardCounter-fanny');
    fireEvent.click(fannyCard);
    fireEvent.click(screen.getByTestId('suggested-hero-hardCounter-fanny'));
    expect(screen.getByTestId('left-ban-slot-0')).toHaveTextContent(/Fanny|FA/);

    // Clicking Exit Match mid-draft asks for confirmation first (never drops match on 1 mis-click)
    fireEvent.click(screen.getByTestId('exit-match-btn'));
    expect(screen.getByTestId('left-ban-slot-0')).toHaveTextContent(/Fanny|FA/);
    fireEvent.click(screen.getByTestId('confirm-exit-match-btn'));

    // Back on Landing Page with header restored -> navigate to Hero Traits tab
    expect(screen.getByTestId('draft-landing-page')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Hero Traits/i }));
    expect(screen.getByPlaceholderText(/Search heroes to edit traits/i)).toBeInTheDocument();
  });

  it('surfaces visible error alert banner when MLBBDex sync returns an upstream error (Important #6)', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByTestId('draft-landing-page')).toBeInTheDocument();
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
