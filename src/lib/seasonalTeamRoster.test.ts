/** seasonalTeamRoster: duplicate RSNs, free slots, and the roster CSV round trip. */

import { describe, expect, it } from 'vitest';
import {
  buildSeasonalTeamCsv,
  findDuplicateRsns,
  nextFreeSlot,
  parseSeasonalTeamCsv,
  unknownRsns,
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
  it('exports team_name,rsn only and round-trips names and members', () => {
    const csv = buildSeasonalTeamCsv([
      { slot: 1, name: 'Copper', color: '#e24f12', members: ['Zezima', 'Woox'] },
      { slot: 2, name: 'Steel', members: ['Iron, Man'] },
    ]);
    expect(csv).toBe('team_name,rsn\nCopper,Zezima\nCopper,Woox\nSteel,"Iron, Man"\n');
    expect(parseSeasonalTeamCsv(csv).teams).toEqual([
      { slot: 1, name: 'Copper', members: ['Zezima', 'Woox'] },
      { slot: 2, name: 'Steel', members: ['Iron, Man'] },
    ]);
  });

  it('exports an empty team as a name-only row and names unnamed teams', () => {
    const csv = buildSeasonalTeamCsv([
      { slot: 1, name: 'Empty', members: [] },
      { slot: 3, members: ['Solo'] },
    ]);
    expect(csv).toBe('team_name,rsn\nEmpty,\nTeam 3,Solo\n');
  });

  it('writes example rows when the roster is empty', () => {
    const csv = buildSeasonalTeamCsv([]);
    expect(csv.split('\n')[0]).toBe('team_name,rsn');
    const parsed = parseSeasonalTeamCsv(csv);
    expect(parsed.errors).toEqual([]);
    expect(parsed.teams).toHaveLength(2);
  });

  it('numbers teams 1..N in order of first appearance', () => {
    const parsed = parseSeasonalTeamCsv(['team_name,rsn', 'Zed,A', 'Alpha,B', 'Zed,C'].join('\n'));
    expect(parsed.teams).toEqual([
      { slot: 1, name: 'Zed', members: ['A', 'C'] },
      { slot: 2, name: 'Alpha', members: ['B'] },
    ]);
  });

  it('still imports the old 4-column format', () => {
    const parsed = parseSeasonalTeamCsv(
      ['# note', 'slot,team_name,color,rsn', '2,Steel,#3d7eff,Bob', '1,Copper,#e24f12,Alice'].join(
        '\n',
      ),
    );
    expect(parsed.errors).toEqual([]);
    expect(parsed.teams).toEqual([
      { slot: 1, name: 'Copper', color: '#e24f12', members: ['Alice'] },
      { slot: 2, name: 'Steel', color: '#3d7eff', members: ['Bob'] },
    ]);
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

  it('dedupes the same RSN inside one team', () => {
    const parsed = parseSeasonalTeamCsv(['team_name,rsn', 'A,Zezima', 'A,zezima'].join('\n'));
    expect(parsed.errors).toEqual([]);
    expect(parsed.teams[0].members).toEqual(['Zezima']);
  });

  it('errors on an RSN in two teams, naming both, and imports nothing', () => {
    const parsed = parseSeasonalTeamCsv(['team_name,rsn', 'Red,Zezima', 'Blue,zezima'].join('\n'));
    expect(parsed.teams).toEqual([]);
    expect(parsed.errors).toHaveLength(1);
    expect(parsed.errors[0]).toMatch(/zezima/i);
    expect(parsed.errors[0]).toMatch(/Red/);
    expect(parsed.errors[0]).toMatch(/Blue/);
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

describe('unknownRsns', () => {
  it('lists drafted RSNs that are not clan members, case-insensitively', () => {
    const teams = [{ slot: 1, members: ['Alice', 'ghost', 'Bob'] }];
    expect(unknownRsns(teams, [{ rsn: 'alice' }, { rsn: 'Bob' }])).toEqual(['ghost']);
  });
});
