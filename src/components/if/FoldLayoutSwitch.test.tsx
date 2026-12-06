/** Tests FoldLayoutSwitch: when it shows and how it stores the Auto / On / Off override. */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { FoldLayoutSwitch } from './FoldLayoutSwitch';
import type { FoldState } from '@/lib/foldable/classify';

let fold: FoldState | null = null;
vi.mock('@/hooks/useFoldable', () => ({ useFoldable: () => fold }));

const state = (display: FoldState['display']): FoldState => ({
  display,
  posture: 'unknown',
  confidence: display === 'none' ? 'none' : 'shape',
  width: 951,
  height: 585,
  widthClass: 'expanded',
  orientation: 'landscape',
});

describe('FoldLayoutSwitch', () => {
  beforeEach(() => localStorage.clear());

  it('stays out of the way on ordinary devices', () => {
    fold = state('none');
    const { container } = render(<FoldLayoutSwitch onlyOnFoldables />);
    expect(container.textContent).toBe('');
  });

  it('shows on a foldable, and saves the choice', () => {
    fold = state('inner');
    render(<FoldLayoutSwitch onlyOnFoldables />);
    fireEvent.click(screen.getByRole('button', { name: 'Off' }));
    expect(localStorage.getItem('if:fold-override')).toBe('off');
    expect(screen.getByRole('button', { name: 'Off' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('keeps showing once overridden, so Off can be undone', () => {
    fold = state('none');
    localStorage.setItem('if:fold-override', 'off');
    render(<FoldLayoutSwitch onlyOnFoldables />);
    expect(screen.getByRole('group', { name: 'Fold layout' })).toBeTruthy();
  });
});
