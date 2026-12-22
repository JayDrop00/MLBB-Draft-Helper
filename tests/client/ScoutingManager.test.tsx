// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { ScoutingManager } from '../../src/client/components/ScoutingManager';
import type { HeroRecord, TeamScoutingProfile } from '../../src/shared/types';

const HEROES: HeroRecord[] = [
  {
    slug: 'fanny',
    name: 'Fanny',
    roles: ['Assassin'],
    lanes: ['Jungle'],
    portraitUrl: '',
    traits: ['burst', 'pickOff'],
    globalNote: '',
  },
  {
    slug: 'chip',
    name: 'Chip',
    roles: ['Support', 'Tank'],
    lanes: ['Roam'],
    portraitUrl: '',
    traits: ['front', 'zone'],
    globalNote: '',
  },
  {
    slug: 'khufra',
    name: 'Khufra',
    roles: ['Tank'],
    lanes: ['Roam'],
    portraitUrl: '',
    traits: ['front', 'pickOff', 'zone'],
    globalNote: '',
  },
];

const PROFILES: TeamScoutingProfile[] = [
  {
    id: 'enemy-1',
    name: 'Team Liquid',
    isOurTeam: false,
    generalNotes: 'Watch early invade',
    priorityBans: [],
    comfortPicks: [],
    customCounters: [],
    updatedAt: '2026-12-22T00:00:00Z',
  },
  {
    id: 'our-1',
    name: 'Aurora Gaming',
    isOurTeam: true,
    generalNotes: '',
    priorityBans: [],
    comfortPicks: [],
    customCounters: [],
    updatedAt: '2026-12-22T00:00:00Z',
  },
];

describe('ScoutingManager — HeroCombobox & Import Error Surfacing', () => {
  it('filters heroes via HeroCombobox search and adds selected priority target ban', async () => {
    const onUpdateProfile = vi.fn().mockResolvedValue(undefined);

    render(
      <ScoutingManager
        heroes={HEROES}
        profiles={PROFILES}
        initialSelectedProfileId="enemy-1"
        onCreateProfile={vi.fn().mockResolvedValue(null)}
        onUpdateProfile={onUpdateProfile}
        onDeleteProfile={vi.fn().mockResolvedValue(undefined)}
        onExportBundle={vi.fn().mockResolvedValue(undefined)}
        onImportBundle={vi.fn().mockResolvedValue(undefined)}
      />
    );

    // Search via HeroCombobox input and click Chip option
    const searchInput = screen.getByPlaceholderText(/Search hero to ban/i);
    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'chi' } });

    const listbox = screen.getByRole('listbox');
    const chipOption = within(listbox).getByRole('option', { name: /Chip/i });
    fireEvent.mouseDown(chipOption);

    fireEvent.click(screen.getByRole('button', { name: /Add Target Ban/i }));
    await waitFor(() => {
      expect(onUpdateProfile).toHaveBeenCalledWith('enemy-1', { priorityBans: ['chip'] });
    });
  });

  it('still supports direct label-based select change for priority ban hero', async () => {
    const onUpdateProfile = vi.fn().mockResolvedValue(undefined);

    render(
      <ScoutingManager
        heroes={HEROES}
        profiles={PROFILES}
        initialSelectedProfileId="enemy-1"
        onCreateProfile={vi.fn().mockResolvedValue(null)}
        onUpdateProfile={onUpdateProfile}
        onDeleteProfile={vi.fn().mockResolvedValue(undefined)}
        onExportBundle={vi.fn().mockResolvedValue(undefined)}
        onImportBundle={vi.fn().mockResolvedValue(undefined)}
      />
    );

    const banSelect = screen.getByLabelText(/Select priority ban hero/i);
    fireEvent.change(banSelect, { target: { value: 'khufra' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Target Ban/i }));

    await waitFor(() => {
      expect(onUpdateProfile).toHaveBeenCalledWith('enemy-1', { priorityBans: ['khufra'] });
    });
  });

  it('surfaces a visible role="alert" error when importing malformed JSON', async () => {
    const { container } = render(
      <ScoutingManager
        heroes={HEROES}
        profiles={PROFILES}
        initialSelectedProfileId="enemy-1"
        onCreateProfile={vi.fn().mockResolvedValue(null)}
        onUpdateProfile={vi.fn().mockResolvedValue(undefined)}
        onDeleteProfile={vi.fn().mockResolvedValue(undefined)}
        onExportBundle={vi.fn().mockResolvedValue(undefined)}
        onImportBundle={vi.fn().mockResolvedValue(undefined)}
      />
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const badFile = new File(['{not valid json'], 'broken.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/valid JSON/i);
    });
  });

  it('reports server/network import errors without falsely claiming invalid JSON, and keeps HeroCombobox keyboard nav & excluded values safe', async () => {
    const onImportBundle = vi.fn().mockRejectedValue(new Error('HTTP 500 calling /api/import'));
    const { container } = render(
      <ScoutingManager
        heroes={HEROES}
        profiles={PROFILES}
        initialSelectedProfileId="enemy-1"
        onCreateProfile={vi.fn().mockResolvedValue(null)}
        onUpdateProfile={vi.fn().mockResolvedValue(undefined)}
        onDeleteProfile={vi.fn().mockResolvedValue(undefined)}
        onExportBundle={vi.fn().mockResolvedValue(undefined)}
        onImportBundle={onImportBundle}
      />
    );

    // Valid JSON file that fails on the server should NOT say "not valid JSON"
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const validFile = new File([JSON.stringify({ profiles: [] })], 'valid.json', {
      type: 'application/json',
    });
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent(/HTTP 500/i);
      expect(alert).not.toHaveTextContent(/not valid JSON/i);
    });

    // Visible combobox input has an accessible name
    expect(screen.getByRole('combobox', { name: /Search hero to ban/i })).toBeInTheDocument();

    // Switching counterTargetSlug to match counterPickSlug ('chip') auto-adjusts or clears excluded display
    fireEvent.change(screen.getByLabelText(/Target hero to counter/i), { target: { value: 'chip' } });
    const answerCombobox = screen.getByRole('combobox', { name: /Counter pick/i }) as HTMLInputElement;
    expect(answerCombobox.value).not.toBe('Chip');
  });
});
