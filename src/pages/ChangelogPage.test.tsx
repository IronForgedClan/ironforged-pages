/** Tests for the changelog: preamble stripping in releaseNotes and the pending section toggle. */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { releaseNotes } from '@/lib/changelog';
import { ChangelogPage } from './ChangelogPage';

describe('releaseNotes', () => {
  it('drops the maintainer preamble above the first rule', () => {
    expect(releaseNotes('# Changelog\n\nfor maintainers\n\n---\n\n## 1.0.0\n\n- x\n')).toBe(
      '\n## 1.0.0\n\n- x\n',
    );
  });
  it('keeps everything when there is no rule', () => {
    expect(releaseNotes('## 1.0.0\n- x')).toBe('## 1.0.0\n- x');
  });
});

describe('ChangelogPage', () => {
  it('shows released versions but the pending section only when asked', () => {
    const { unmount } = render(<ChangelogPage />);
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: /pending/i })).toBeNull();
    unmount();
    render(<ChangelogPage showPending />);
    expect(screen.getByRole('heading', { name: /pending/i })).toBeTruthy();
  });
});
