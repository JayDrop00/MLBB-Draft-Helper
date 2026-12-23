// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import {
  DraftLandingPage,
  type DraftLandingPageProps,
} from '../../src/client/components/DraftLandingPage';
import type { TeamScoutingProfile } from '../../src/shared/types';

const PROFILES: TeamScoutingProfile[] = [
  {
    id: 'our-1',
    name: 'Aurora Gaming',
    isOurTeam: true,
    generalNotes: '',
    priorityBans: [],
    comfortPicks: [],
    customCounters: [],
    updatedAt: '2026-12-24T00:00:00Z',
  },
  {
    id: 'enemy-1',
    name: 'Team Liquid',
    isOurTeam: false,
    generalNotes: 'Heavy invade',
    priorityBans: ['fanny'],
    comfortPicks: [{ heroSlug: 'harith', lanes: ['Gold'], isFlex: false }],
    customCounters: [],
    updatedAt: '2026-12-24T00:00:00Z',
  },
];

function renderLanding(overrides: Partial<DraftLandingPageProps> = {}) {
  const props: DraftLandingPageProps = {
    profiles: PROFILES,
    ourProfileId: 'our-1',
    enemyProfileId: '',
    firstPickSide: 'left',
    dataPriority: 'meta-first',
    metaHeroCount: 12,
    onSelectOurProfile: vi.fn(),
    onSelectEnemyProfile: vi.fn(),
    onSetFirstPickSide: vi.fn(),
    onSetDataPriority: vi.fn(),
    onStartDraft: vi.fn(),
    ...overrides,
  };
  return { ...render(<DraftLandingPage {...props} />), props };
}

describe('DraftLandingPage — Pre-Match Draft Setup', () => {
  it('renders START DRAFT button, Opponent dropdown (Default Unknown Team vs Pre-Scouted), and First/Second Pick toggle', () => {
    const { props } = renderLanding();

    const startBtn = screen.getByTestId('start-draft-btn');
    expect(startBtn).toHaveTextContent(/START DRAFT/i);
    fireEvent.click(startBtn);
    expect(props.onStartDraft).toHaveBeenCalledTimes(1);

    const opponentSelect = screen.getByLabelText(/Opponent matchup/i) as HTMLSelectElement;
    expect(opponentSelect.value).toBe('');
    expect(opponentSelect).toHaveTextContent(/Default Setup/i);
    expect(opponentSelect).toHaveTextContent(/Team Liquid/i);

    fireEvent.change(opponentSelect, { target: { value: 'enemy-1' } });
    expect(props.onSelectEnemyProfile).toHaveBeenCalledWith('enemy-1');

    fireEvent.click(screen.getByRole('button', { name: /2nd Pick/i }));
    expect(props.onSetFirstPickSide).toHaveBeenCalledWith('right');
  });

  it('disables data priority checkbox on Default Setup (Unknown Team) and enables toggling it only for Pre-Scouted matchups', () => {
    const { rerender, props } = renderLanding({ enemyProfileId: '' });

    const checkbox = screen.getByLabelText(/Prioritize pre-scouted data/i) as HTMLInputElement;
    expect(checkbox).toBeDisabled();
    expect(screen.getByText(/only available/i)).toBeInTheDocument();

    rerender(<DraftLandingPage {...props} enemyProfileId="enemy-1" dataPriority="meta-first" />);
    const enabledCheckbox = screen.getByLabelText(/Prioritize pre-scouted data/i) as HTMLInputElement;
    expect(enabledCheckbox).not.toBeDisabled();
    expect(enabledCheckbox.checked).toBe(false);

    fireEvent.click(enabledCheckbox);
    expect(props.onSetDataPriority).toHaveBeenCalledWith('scouted-first');
  });
});
