/** seasonalTeamRoster: duplicate RSNs, free slots, and the roster CSV round trip. */

import { describe, expect, it } from 'vitest';
import {
  buildSeasonalTeamCsv,
  findDuplicateRsns,
  nextFreeSlot,
  parseSeasonalTeamCsv,
} from '@/lib/seasonalTeamRoster';

describe('findDuplicateRsns', () => {
  it('flags cross-team duplicates case-insensitively', () => {
    const dupes = findDuplicateRsns([
      { slot: 1, members: ['Zezima', 'Woox'] },
      { slot: 2, members: ['zezima'] },
    ]);
    expect([...dupes]).toEqual(['zezima']);
  });

  it('does not flag a name repeated inside a single team', () => {
    const dupes = findDuplicateRsns([{ slot: 1, members: ['Zezima', 'Zezima'] }]);
    expect(dupes.size).toBe(0);
  });
});

describe('nextFreeSlot', () => {
  it('returns the lowest unused slot', () => {
    expect(
      nextFreeSlot([
        { slot: 1, members: [] },
        { slot: 3, members: [] },
      ]),
    ).toBe(2);
  });

  it('skips reserved slots', () => {
    expect(nextFreeSlot([{ slot: 1, members: [] }], new Set([2, 3]))).toBe(4);
    const all = new Set(Array.from({ length: 10 }, (_, i) => i + 1));
    expect(nextFreeSlot([], all)).toBeNull();
  });

  it('returns null at the cap', () => {
    const full = Array.from({ length: 10 }, (_, index) => ({ slot: index + 1, members: [] }));
    expect(nextFreeSlot(full)).toBeNull();
  });
});

describe('buildSeasonalTeamCsv / parseSeasonalTeamCsv', () => {
  it('round-trips a multi-team roster', () => {
    const csv = buildSeasonalTeamCsv([
      { slot: 1, name: 'Copper', color: '#e24f12', members: ['Zezima', 'Woox'] },
      { slot: 2, name: 'Steel', color: '#3d7eff', members: ['Settled'] },
    ]);
    const parsed = parseSeasonalTeamCsv(csv);
    expect(parsed.errors).toEqual([]);
    expect(parsed.teams).toEqual([
      { slot: 1, name: 'Copper', color: '#e24f12', members: ['Zezima', 'Woox'] },
      { slot: 2, name: 'Steel', color: '#3d7eff', members: ['Settled'] },
    ]);
  });

  it('writes example rows when the roster is empty', () => {
    const csv = buildSeasonalTeamCsv([]);
    expect(csv).toMatch(/slot,team_name,color,rsn/);
    expect(csv).toMatch(/ExampleRsn/);
    const parsed = parseSeasonalTeamCsv(csv);
    expect(parsed.errors).toEqual([]);
    expect(parsed.teams).toHaveLength(2);
    expect(parsed.teams[0].members).toEqual(['ExampleRsn']);
    expect(parsed.teams[1].members).toEqual([]);
  });

  it('groups name-only rows onto the next free slots', () => {
    const parsed = parseSeasonalTeamCsv(
      ['team_name,rsn', 'Molten,Alice', 'Molten,Bob', 'Frost,Carol'].join('\n'),
    );
    expect(parsed.errors).toEqual([]);
    expect(parsed.teams).toEqual([
      { slot: 1, name: 'Molten', members: ['Alice', 'Bob'] },
      { slot: 2, name: 'Frost', members: ['Carol'] },
    ]);
  });

  it('dedupes the same RSN inside one team and keeps cross-team duplicates', () => {
    const parsed = parseSeasonalTeamCsv(
      ['slot,rsn', '1,Zezima', '1,zezima', '2,Zezima'].join('\n'),
    );
    expect(parsed.errors).toEqual([]);
    expect(parsed.teams[0].members).toEqual(['Zezima']);
    expect(parsed.teams[1].members).toEqual(['Zezima']);
  });

  it('rejects more than 10 teams', () => {
    const rows = ['team_name,rsn', ...Array.from({ length: 11 }, (_, i) => `Team ${i + 1},P${i}`)];
    const parsed = parseSeasonalTeamCsv(rows.join('\n'));
    expect(parsed.teams).toEqual([]);
    expect(parsed.errors[0]).toMatch(/plugin cap is 10/);
  });

  it('reports a bad slot without discarding the rest', () => {
    const parsed = parseSeasonalTeamCsv(['slot,rsn', '99,Nope', '1,Alice'].join('\n'));
    expect(parsed.teams).toEqual([{ slot: 1, members: ['Alice'] }]);
    expect(parsed.errors[0]).toMatch(/Row 2: slot must be an integer/);
  });

  it('reads quoted RSNs and a UTF-8 BOM', () => {
    const parsed = parseSeasonalTeamCsv('\uFEFFslot,rsn\n1,"Iron, Man"\n');
    expect(parsed.errors).toEqual([]);
    expect(parsed.teams[0].members).toEqual(['Iron, Man']);
  });
});
