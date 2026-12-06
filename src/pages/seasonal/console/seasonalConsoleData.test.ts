/** Tests for the Seasonal console rules: event phase and the readiness checklist. */
import { describe, expect, it } from 'vitest';
import { eventPhase, readiness } from './seasonalConsoleData';

const H = 3600e3;
const now = Date.parse('2026-11-13T12:00:00Z');
const at = (ms: number) => new Date(now + ms).toISOString();
const task = (row: number, i: number) => ({
  id: `t${row}-${i}`,
  row_index: row,
  title: 't',
  description: null,
  proof_hint: null,
  required_count: 1,
});
const fullTasks = (rows: number, cols: number) =>
  Array.from({ length: rows * cols }, (_, i) => task(Math.floor(i / cols) + 1, i % cols));

describe('eventPhase', () => {
  it('none without an event, else by start and end', () => {
    expect(eventPhase(null, now)).toBe('none');
    expect(eventPhase({ starts_at: at(H), ends_at: at(2 * H) }, now)).toBe('not_started');
    expect(eventPhase({ starts_at: at(0), ends_at: at(H) }, now)).toBe('live');
    expect(eventPhase({ starts_at: at(-2 * H), ends_at: at(0) }, now)).toBe('ended');
  });
});

describe('readiness', () => {
  const base = {
    event: { event_type: 'delve', starts_at: at(H), ends_at: at(9 * H) },
    teams: [{ members: ['Alpha'] }],
    tasks: fullTasks(3, 5),
    rows: 3,
    cols: 5,
    board: { kind: 'current' as const },
    visibility: 'member' as const,
  };
  const ok = (r: ReturnType<typeof readiness>) => Object.fromEntries(r.map((x) => [x.key, x.ok]));

  it('all five ready', () => {
    expect(ok(readiness(base))).toEqual({
      dated: true,
      teams: true,
      tasks: true,
      boards: true,
      open: true,
    });
  });

  it('each condition can fail on its own', () => {
    expect(ok(readiness({ ...base, event: { ...base.event, ends_at: 'nope' } })).dated).toBe(false);
    expect(ok(readiness({ ...base, teams: [{ members: [] }] })).teams).toBe(false);
    expect(ok(readiness({ ...base, tasks: base.tasks.slice(1) })).tasks).toBe(false);
    expect(ok(readiness({ ...base, board: { kind: 'stale' } })).boards).toBe(false);
    expect(ok(readiness({ ...base, visibility: 'admiral' })).open).toBe(false);
  });

  it('a source that failed to load is unknown, not false', () => {
    expect(ok(readiness({ ...base, teams: null, board: null, visibility: null }))).toMatchObject({
      teams: null,
      boards: null,
      open: null,
    });
  });

  it('a Titan event has no task or board checks', () => {
    const r = readiness({ ...base, event: { ...base.event, event_type: 'titan' } });
    expect(r.map((x) => x.key)).toEqual(['dated', 'teams', 'open']);
  });
});
