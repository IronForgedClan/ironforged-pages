/**
 * Delve client (lib/delve): API errors, board load and task saves, the task CSV parser, setup
 * helpers and board staleness.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DelveApiError,
  delvePoints,
  fetchDelveBoard,
  saveDelveTask,
  submitDelveClaim,
} from '@/lib/delve';

afterEach(() => vi.unstubAllGlobals());

describe('delve client', () => {
  it('surfaces the API error and status', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ error: 'Tile is locked' }), { status: 409 }),
        ),
    );
    const err = await submitDelveClaim('t1', new File(['x'], 'a.png', { type: 'image/png' })).catch(
      (e) => e,
    );
    expect(err).toBeInstanceOf(DelveApiError);
    expect(err).toMatchObject({ message: 'Tile is locked', status: 409 });
  });

  it('returns the board and routes saves by id', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(new Response(JSON.stringify({ state: 'no_team' }))),
      );
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchDelveBoard()).toEqual({ state: 'no_team' });
    await saveDelveTask({ id: 'a b', row_index: 1, title: 'T' });
    expect(fetchMock.mock.calls[1][0]).toMatch(/delve\/tasks\/a%20b$/);
    expect(fetchMock.mock.calls[1][1].method).toBe('PUT');
  });
});

describe('parseDelveTaskCsv', () => {
  it('reads rows, skips header, blanks and comments, keeps quoted commas', async () => {
    const { parseDelveTaskCsv } = await import('./delve');
    const r = parseDelveTaskCsv(
      'row,title,description,proof_hint\n\n# note\n1,"Kill, then loot",,Screenshot\n9,Last one,,,4',
    );
    expect(r.errors).toEqual([]);
    expect(r.tasks).toEqual([
      {
        row_index: 1,
        title: 'Kill, then loot',
        description: null,
        proof_hint: 'Screenshot',
        required_count: 1,
        item_id: null,
      },
      {
        row_index: 9,
        title: 'Last one',
        description: null,
        proof_hint: null,
        required_count: 4,
        item_id: null,
      },
    ]);
  });

  it('reports bad rows and missing titles by line', async () => {
    const { parseDelveTaskCsv } = await import('./delve');
    expect(parseDelveTaskCsv('﻿row,title\n1,FEFF stays').tasks[0].title).toBe('FEFF stays');
    expect(parseDelveTaskCsv('10,Too deep\n2,\n3,Zero,,,0').errors).toEqual([
      'line 1: row must be 1-9',
      'line 2: title is required',
      'line 3: count must be 1-50',
    ]);
  });
});

describe('setup helpers', () => {
  it('row-mode paste from Sheets (tabs, CRLF, trailing blank) lands in that row', async () => {
    const { parseDelveTaskCsv } = await import('./delve');
    const r = parseDelveTaskCsv('Title\tDescription\nKill mole\tdesc\tKill msg\t2\r\n\r\n', {
      row: 3,
    });
    expect(r.errors).toEqual([]);
    expect(r.tasks).toEqual([
      {
        row_index: 3,
        title: 'Kill mole',
        description: 'desc',
        proof_hint: 'Kill msg',
        required_count: 2,
        item_id: null,
      },
    ]);
  });

  it('isStarted treats an unparseable start as started', async () => {
    const { isStarted } = await import('./delve');
    expect(isStarted('not-a-date')).toBe(true);
    expect(isStarted(new Date(Date.now() + 60_000).toISOString())).toBe(false);
  });

  it('delveBoardState: none, current, stale after a new task, stale when a team has no board', async () => {
    const { delveBoardState } = await import('./delve');
    const tasks = [
      {
        id: 'a',
        row_index: 1,
        title: 'A',
        description: null,
        proof_hint: null,
        required_count: 1,
        item_id: null,
      },
      {
        id: 'b',
        row_index: 2,
        title: 'B',
        description: null,
        proof_hint: null,
        required_count: 1,
        item_id: null,
      },
    ];
    const tile = (row: number, id: string) => ({
      row,
      col: 0,
      state: 'open' as const,
      task: { id, title: id, description: null, proof_hint: null, required_count: 1 },
    });
    const team = (slot: number, tiles: ReturnType<typeof tile>[]) => ({
      slot,
      name: null,
      color: null,
      completed_count: 0,
      deepest_row: 0,
      pending_count: 0,
      tiles,
    });
    expect(delveBoardState(tasks, [team(1, [])]).kind).toBe('none');
    expect(delveBoardState(tasks, [team(1, [tile(1, 'a'), tile(2, 'b')])]).kind).toBe('current');
    expect(
      delveBoardState([...tasks, { ...tasks[0], id: 'c' }], [team(1, [tile(1, 'a'), tile(2, 'b')])])
        .kind,
    ).toBe('stale');
    expect(delveBoardState(tasks, [team(1, [tile(1, 'a'), tile(2, 'b')]), team(2, [])])).toEqual({
      kind: 'stale',
      teams: 2,
      missing: 1,
    });
  });
});

describe('delveBoardState fixed rows', () => {
  it('a fixed row whose board order differs from the task order is stale', async () => {
    const { delveBoardState } = await import('./delve');
    const t = (id: string) => ({
      id,
      row_index: 1,
      title: id,
      description: null,
      proof_hint: null,
      required_count: 1,
    });
    const tile = (col: number, id: string) => ({
      row: 1,
      col,
      state: 'open' as const,
      task: { id, title: id, description: null, proof_hint: null, required_count: 1 },
    });
    const team = {
      slot: 1,
      name: null,
      color: null,
      completed_count: 0,
      deepest_row: 0,
      pending_count: 0,
      tiles: [tile(0, 'a'), tile(1, 'b')],
    };
    expect(delveBoardState([t('a'), t('b')], [team], [1]).kind).toBe('current');
    expect(delveBoardState([t('b'), t('a')], [team], [1]).kind).toBe('stale');
    expect(delveBoardState([t('b'), t('a')], [team], []).kind).toBe('current');
  });
});

describe('item_id column', () => {
  it('reads an optional item id after count, and rejects junk', async () => {
    const { parseDelveTaskCsv } = await import('./delve');
    expect(parseDelveTaskCsv('1,Shear a sheep,,Wool,1,1737').tasks[0].item_id).toBe(1737);
    expect(parseDelveTaskCsv('Shear\t\t\t1\t1737', { row: 2 }).tasks[0]).toMatchObject({
      row_index: 2,
      item_id: 1737,
    });
    expect(parseDelveTaskCsv('1,Bad,,,1,wool').errors).toEqual([
      'line 1: item_id must be a number',
    ]);
  });
});

describe('DELVE_TASK_CSV_TEMPLATE', () => {
  it('imports cleanly as-is', async () => {
    const { DELVE_TASK_CSV_TEMPLATE, parseDelveTaskCsv } = await import('./delve');
    const r = parseDelveTaskCsv(DELVE_TASK_CSV_TEMPLATE, { maxRow: 9 });
    expect(r.errors).toEqual([]);
    expect(r.tasks.map((t) => t.row_index)).toEqual([1, 1, 2]);
    expect(r.tasks[1]).toMatchObject({ required_count: 3, item_id: 1965 });
  });
});

describe('Delve tile pieces text', () => {
  it('reads "a + 2x b" into pieces with counts, and writes them back the same way', async () => {
    const { parseDelveParts, formatDelveParts } = await import('@/lib/delve');
    const parts = parseDelveParts("Skull of Vet'ion + 2x Zombie axe +  3 x Shark paint ");
    expect(parts).toEqual([
      { name: "Skull of Vet'ion", count: 1 },
      { name: 'Zombie axe', count: 2 },
      { name: 'Shark paint', count: 3 },
    ]);
    expect(formatDelveParts(parts)).toBe("Skull of Vet'ion + 2x Zombie axe + 3x Shark paint");
    expect(parseDelveParts('  ')).toEqual([]);
    expect(formatDelveParts(null)).toBe('');
  });

  it('"|" splits the pieces into alternatives, and they write back the same way', async () => {
    const { parseDelveParts, formatDelveParts } = await import('@/lib/delve');
    const parts = parseDelveParts("Zealot's helm + Zealot's boots | 25x Amulet of the damned");
    expect(parts).toEqual([
      { name: "Zealot's helm", count: 1, option: 0 },
      { name: "Zealot's boots", count: 1, option: 0 },
      { name: 'Amulet of the damned', count: 25, option: 1 },
    ]);
    expect(formatDelveParts(parts)).toBe(
      "Zealot's helm + Zealot's boots | 25x Amulet of the damned",
    );
    // An empty side is ignored, so a stray "|" doesn't add an alternative.
    expect(parseDelveParts('a + b |')).toEqual([
      { name: 'a', count: 1 },
      { name: 'b', count: 1 },
    ]);
  });
});

describe('delvePoints', () => {
  it('adds the row points of completed tiles only', () => {
    expect(
      delvePoints([
        { row: 1, state: 'completed' },
        { row: 5, state: 'completed' },
        { row: 2, state: 'pending' },
        { row: 3, state: 'open' },
        { row: 9, state: 'completed' },
      ]),
    ).toBe(7);
  });
});
