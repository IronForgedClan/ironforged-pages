/** Pure rules for the Seasonal console header: event phase and the "ready to open" checklist. */
import type { DelveBoardStateKind, DelveTask } from '@/lib/delve';

type EventPhase = 'none' | 'not_started' | 'live' | 'ended';

/** Not started / live / ended from the event's dates; unparseable dates count as not started yet. */
export function eventPhase(
  event: { starts_at?: string; ends_at?: string } | null | undefined,
  now = Date.now(),
): EventPhase {
  if (!event) return 'none';
  const start = Date.parse(String(event.starts_at ?? ''));
  const end = Date.parse(String(event.ends_at ?? ''));
  if (Number.isFinite(end) && now >= end) return 'ended';
  if (Number.isFinite(start) && now >= start) return 'live';
  return 'not_started';
}

type ReadyKey = 'dated' | 'teams' | 'tasks' | 'boards' | 'open';

interface ReadyItem {
  key: ReadyKey;
  label: string;
  /** null when the data behind it couldn't be loaded. */
  ok: boolean | null;
}

/**
 * The "ready to open" checklist. Delve-only checks (tasks, boards) are left out for other event types.
 * A source passed as null (failed to load) makes its check unknown rather than failed.
 */
export function readiness(input: {
  event: { event_type?: string; starts_at?: string; ends_at?: string } | null;
  teams: Array<{ members: string[] }> | null;
  tasks: DelveTask[] | null;
  rows: number;
  cols: number;
  board: { kind: DelveBoardStateKind } | null;
  visibility: 'member' | 'admiral' | null;
}): ReadyItem[] {
  const { event } = input;
  const start = Date.parse(String(event?.starts_at ?? ''));
  const end = Date.parse(String(event?.ends_at ?? ''));
  const items: ReadyItem[] = [
    {
      key: 'dated',
      label: 'Event has start and end dates',
      ok: Boolean(event) && Number.isFinite(start) && Number.isFinite(end) && end > start,
    },
    {
      key: 'teams',
      label: 'Teams have members',
      ok:
        input.teams === null
          ? null
          : input.teams.length > 0 && input.teams.every((t) => t.members.length > 0),
    },
  ];
  if (event?.event_type === 'delve') {
    const counts = new Map<number, number>();
    for (const t of input.tasks ?? []) counts.set(t.row_index, (counts.get(t.row_index) ?? 0) + 1);
    items.push(
      {
        key: 'tasks',
        label: `Every row has ${input.cols} tasks`,
        ok:
          input.tasks === null
            ? null
            : Array.from({ length: input.rows }, (_, i) => counts.get(i + 1) === input.cols).every(
                Boolean,
              ),
      },
      {
        key: 'boards',
        label: 'Boards are up to date',
        ok: input.board === null ? null : input.board.kind === 'current',
      },
    );
  }
  items.push({
    key: 'open',
    label: 'Open to members',
    ok: input.visibility === null ? null : input.visibility === 'member',
  });
  return items;
}
