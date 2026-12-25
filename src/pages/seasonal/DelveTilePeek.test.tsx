/** Hover summary for a Delve tile: what it is, how far along, and who sent claims. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DelveTilePeek } from './DelveTilePeek';
import type { DelveSubmission } from '@/lib/delve';

const rect = { top: 300, bottom: 340, left: 100, right: 140, width: 40, height: 40 } as DOMRect;
const sub = (
  id: string,
  rsn: string,
  status: 'pending' | 'approved' | 'rejected',
): DelveSubmission => ({
  id,
  task_id: 'm',
  title: 'Four',
  row: 2,
  rsn,
  status,
  pet: false,
  submitted_at: '2026-12-24T10:00:00Z',
  image_url: null,
});
const tile = {
  row: 2,
  col: 0,
  state: 'open' as const,
  progress: { approved: 1, pending: 3, required: 4, pet: null },
  task: { id: 'm', title: 'Four kills', description: null, proof_hint: null, required_count: 4 },
};

describe('DelveTilePeek', () => {
  it('shows the task, row points, progress and the latest three senders', () => {
    const subs = [
      sub('a', 'Alpha', 'pending'),
      sub('b', 'Bravo', 'pending'),
      sub('c', 'Lynx Titan', 'approved'),
      sub('d', 'Zezima', 'pending'),
    ];
    render(<DelveTilePeek tile={tile} submissions={subs} rect={rect} />);
    const card = screen.getByRole('tooltip');
    expect(card.textContent).toContain('Four kills');
    expect(card.textContent).toContain('Row 2 · 2 pts');
    expect(card.textContent).toContain('1/4 approved · 3 waiting');
    expect(card.textContent).toContain('Alpha');
    expect(card.textContent).toContain('Lynx Titan');
    expect(card.textContent).not.toContain('Zezima');
    expect(card.textContent).toContain('+1 more');
    expect(card.textContent).toContain('Click to claim');
  });

  it('leaves rejected claims out of the senders and counts them instead', () => {
    const subs = [sub('a', 'Alpha', 'rejected'), sub('b', 'Bravo', 'pending')];
    render(<DelveTilePeek tile={tile} submissions={subs} rect={rect} />);
    const card = screen.getByRole('tooltip');
    expect(card.textContent).not.toContain('Alpha');
    expect(card.textContent).toContain('Bravo');
    expect(card.textContent).toContain('1 rejected');
  });

  it('a tile with pieces lists each piece and whether it is approved, waiting or still needed', () => {
    const parts = [
      { name: 'Skull', count: 1 },
      { name: 'Fangs', count: 1 },
      { name: 'Claws', count: 1 },
    ];
    const subs = [
      { ...sub('a', 'Alpha', 'approved'), part: 'Skull' },
      { ...sub('b', 'Bravo', 'pending'), part: 'Fangs' },
    ];
    render(
      <DelveTilePeek
        tile={{ ...tile, task: { ...tile.task, required_count: 3, parts } }}
        submissions={subs}
        rect={rect}
      />,
    );
    const text = screen.getByRole('tooltip').textContent ?? '';
    expect(text).toMatch(/Skull.*approved/);
    expect(text).toMatch(/Fangs.*waiting/);
    expect(text).toMatch(/Claws.*needed/);
  });

  it('a locked tile says how it opens and shows no task', () => {
    render(
      <DelveTilePeek tile={{ row: 3, col: 0, state: 'locked' }} submissions={[]} rect={rect} />,
    );
    const card = screen.getByRole('tooltip');
    expect(card.textContent).toContain('Locked');
    expect(card.textContent).toContain('Row 3 · 3 pts');
    expect(card.textContent).toMatch(/beside it/);
  });
});
