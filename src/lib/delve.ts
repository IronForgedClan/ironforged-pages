/**
 * Delve board client and helpers: types, the /clan/seasonal-event/delve API, the task CSV parser
 * and board-state checks. Used by the Delve board, the seasonal console and staff Delve setup.
 */

import { API_URLS } from '@/lib/api-config';
import { apiFetchWithAuthFallback } from '@/lib/apiClient';
import { parseCsvRows } from '@/lib/seasonalTeamRoster';

export type DelveTileState = 'locked' | 'open' | 'pending' | 'completed';

/** Points per tile for rows 1–8; set by staff from how long each row's tasks take. */
export const DELVE_ROW_POINTS = [1, 2, 3, 4, 6, 8, 10, 12];

/** @returns "1 pt" / "6 pts" for a board row, or '' past the known rows. */
export function delveRowPointsLabel(row: number): string {
  const pts = DELVE_ROW_POINTS[row - 1];
  return pts == null ? '' : `${pts} ${pts === 1 ? 'pt' : 'pts'}`;
}

/** @returns A team's points: the row points of each completed tile. */
export function delvePoints(tiles: { row: number; state: DelveTileState }[]): number {
  return tiles.reduce(
    (sum, t) => sum + (t.state === 'completed' ? (DELVE_ROW_POINTS[t.row - 1] ?? 0) : 0),
    0,
  );
}

/**
 * A named piece of a "one of each" tile; `count` is how many of it the tile takes. `option` (set only when
 * the tile has alternatives) says which alternative it belongs to: finishing any one finishes the tile.
 */
export interface DelvePart {
  name: string;
  count: number;
  option?: number;
}

/** Reads staff's "Skull of Vet'ion + 2x Zombie axe | 25x Amulet" into pieces; `|` starts an alternative. */
export function parseDelveParts(text: string): DelvePart[] {
  const options = text
    .split('|')
    .map((o) =>
      o
        .split('+')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => {
          const m = /^(\d+)\s*x\s+(.+)$/i.exec(s);
          return m ? { name: m[2].trim(), count: Number(m[1]) } : { name: s, count: 1 };
        }),
    )
    .filter((o) => o.length);
  return options.length > 1
    ? options.flatMap((o, option) => o.map((p) => ({ ...p, option })))
    : (options[0] ?? []);
}

/** The pieces grouped into their alternatives; one group when the tile has none. */
export function delvePartOptions<T extends DelvePart>(parts: T[]): T[][] {
  const groups = new Map<number, T[]>();
  for (const p of parts) groups.set(p.option ?? 0, [...(groups.get(p.option ?? 0) ?? []), p]);
  return [...groups.values()];
}

/** Writes pieces back as staff type them: count prefix only when above one, ` | ` between alternatives. */
export const formatDelveParts = (parts: DelvePart[] | null | undefined): string =>
  delvePartOptions(parts ?? [])
    .map((o) => o.map((p) => (p.count > 1 ? `${p.count}x ${p.name}` : p.name)).join(' + '))
    .join(' | ');

/** Per piece: how many approved and waiting (pet and rejected claims don't count), and who sent them. */
export function delvePartStatus(parts: DelvePart[], submissions: DelveSubmission[]) {
  return parts.map((p) => {
    const mine = submissions.filter((s) => !s.pet && s.status !== 'rejected' && s.part === p.name);
    const approved = mine.filter((s) => s.status === 'approved').length;
    return {
      ...p,
      approved,
      pending: mine.length - approved,
      senders: mine.map((s) => s.rsn),
      full: mine.length >= p.count,
    };
  });
}

export interface DelveTask {
  id: string;
  row_index: number;
  title: string;
  description: string | null;
  proof_hint: string | null;
  /** Screenshots the tile needs; each approved one counts once. */
  required_count: number;
  /** OSRS item whose icon the tile shows, or null. */
  item_id?: number | null;
  /** Claude may approve this tile's claims by itself (when the event switch is on). The API sends 1/0. */
  auto_approve?: boolean | 0 | 1;
  /** Named pieces; when set, required_count is their total. */
  parts?: DelvePart[] | null;
}

/** Whether a task allows auto-approval; absent means on, as on the API. */
export const allowsAutoApprove = (t: Pick<DelveTask, 'auto_approve'>): boolean =>
  t.auto_approve == null || Boolean(t.auto_approve);

/** Task as shown on a tile; absent on locked tiles in the member view. */
export interface DelveTileTask {
  id: string;
  title: string;
  description: string | null;
  proof_hint: string | null;
  required_count: number;
  item_id?: number | null;
  parts?: DelvePart[] | null;
}

export interface DelveTileProgress {
  approved: number;
  pending: number;
  required: number;
  /** A pet claim on this tile: waiting on review, or approved (which completes it). */
  pet: 'pending' | 'approved' | null;
}

export interface DelveTile {
  row: number;
  col: number;
  state: DelveTileState;
  task?: DelveTileTask;
  /** Absent on locked tiles in the member view. */
  progress?: DelveTileProgress;
}

export interface DelveTeamInfo {
  slot: number;
  name: string | null;
  color: string | null;
  /** The team's players (live board only), for submitting on a teammate's behalf. */
  members?: string[];
}

/** One of the team's claims, as teammates see it on the board. */
export interface DelveSubmission {
  id: string;
  task_id: string;
  title: string | null;
  row: number | null;
  /** Who the claim is for (a teammate may have sent it). */
  rsn: string;
  status: 'pending' | 'approved' | 'rejected';
  pet: boolean;
  submitted_at: string;
  image_url: string | null;
  /** Staff's reason, on rejected claims only. */
  review_note?: string | null;
  /** When it was rejected, on rejected claims only. */
  reviewed_at?: string | null;
  /** The piece it is for, on tiles with pieces. */
  part?: string | null;
}

export type DelveBoard =
  | { state: 'ended' }
  | { state: 'no_team' }
  | { state: 'not_started'; starts_at?: string }
  | { state: 'not_ready'; team: DelveTeamInfo }
  | {
      state: 'live';
      team: DelveTeamInfo;
      /** Board size; older API responses omit it (9 x 15). */
      rows?: number;
      cols?: number;
      completed_count: number;
      /** Rows where the team's one pet is already pending or approved. */
      pet_rows_used: number[];
      tiles: DelveTile[];
      /** Newest first; absent from older API responses. */
      submissions?: DelveSubmission[];
    };

export interface DelveLiveTeam extends DelveTeamInfo {
  completed_count: number;
  deepest_row: number;
  pending_count: number;
  tiles: DelveTile[];
}

interface DelveTaskInput {
  id?: string;
  row_index: number;
  title: string;
  description?: string | null;
  proof_hint?: string | null;
  required_count?: number;
  item_id?: number | null;
  auto_approve?: boolean;
  parts?: DelvePart[] | null;
}

/** Thrown for any non-2xx response; `message` is the API's `error` string. */
export class DelveApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'DelveApiError';
    this.status = status;
  }
}

const BASE = '/clan/seasonal-event/delve';

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiFetchWithAuthFallback(path, init);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new DelveApiError(body?.error || `Request failed (${res.status})`, res.status);
  return body as T;
}

export const jsonInit = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

/** The viewer's team board; with `team` (Delve staff only), that team's board as its members see it. */
export const fetchDelveBoard = (team?: number): Promise<DelveBoard> =>
  request(team == null ? `${BASE}/board` : `${BASE}/board?team=${team}`);

/** One published team: who is on it, never how far it has got. */
export interface DelveTeam {
  slot: number;
  name: string | null;
  color: string | null;
  members: string[];
}

/** Every team, plus the viewer's own slot (null when they aren't on one). */
export interface DelveTeams {
  teams: DelveTeam[];
  your_slot: number | null;
}

export const fetchDelveTeams = (): Promise<DelveTeams> => request<DelveTeams>(`${BASE}/teams`);

/**
 * `usePet` sends the claim as the row's pet, which completes the tile on approval. `forRsn` files it for a
 * teammate (the API checks they're on the team).
 */
export function submitDelveClaim(
  taskId: string,
  file: File,
  note = '',
  usePet = false,
  forRsn?: string,
  part?: string,
): Promise<{ id: string }> {
  const form = new FormData();
  form.append('task_id', taskId);
  form.append('screenshot', file);
  form.append('note', note);
  if (usePet) form.append('use_pet', '1');
  if (forRsn) form.append('for_rsn', forRsn);
  if (part) form.append('part', part);
  // Lets the API turn the overlay's local time into UTC to compare with when the tile opened.
  form.append('tz_offset', String(new Date().getTimezoneOffset()));
  return request(`${BASE}/claims`, { method: 'POST', body: form });
}

/** Task pools, the rows whose shuffle is off, and whether the event has started (the API's own lock). */
export const fetchDelveTasks = (): Promise<{
  tasks: DelveTask[];
  fixed_rows: number[];
  rows?: number;
  cols?: number;
  starts_at?: string;
  locked?: boolean;
  /** Staging only: the debug actions (Clear board history) are available. */
  debug?: boolean;
}> => request(`${BASE}/tasks`);

/** Staging only: drops every board, every tile claim, and tasks in rows past the board size. */
export const resetDelveEvent = (): Promise<{
  ok: true;
  boards: number;
  claims: number;
  tasks: number;
}> => request(`${BASE}/debug/reset`, jsonInit('POST'));

/** Turns a row's shuffle on or off; boards pick it up at the next Generate. */
export const setDelveRowShuffle = (
  row: number,
  shuffle: boolean,
): Promise<{ row_index: number; shuffle: boolean }> =>
  request(`${BASE}/rows/${row}`, jsonInit('PUT', { shuffle }));

/** Creates a task, or updates it when `input.id` is set. */
export const saveDelveTask = (input: DelveTaskInput): Promise<DelveTask> =>
  input.id
    ? request(`${BASE}/tasks/${encodeURIComponent(input.id)}`, jsonInit('PUT', input))
    : request(`${BASE}/tasks`, jsonInit('POST', input));

export const deleteDelveTask = (id: string): Promise<{ success: true }> =>
  request(`${BASE}/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const generateDelveBoards = (): Promise<{ generated: number[] }> =>
  request(`${BASE}/boards/generate`, jsonInit('POST'));

export const fetchDelveLive = async (): Promise<DelveLiveTeam[]> =>
  (await request<{ teams: DelveLiveTeam[] }>(`${BASE}/live`)).teams;

/** Adds many tasks at once; `replace` swaps every task (and drops boards). Refused after the start. */
export const bulkSaveDelveTasks = (
  tasks: DelveTaskInput[],
  replace = false,
): Promise<{ tasks: DelveTask[] }> =>
  request(`${BASE}/tasks/bulk`, jsonInit('POST', { tasks, replace }));

/** A starter CSV for "Import tasks for all rows": the header plus example lines that import cleanly. */
export const DELVE_TASK_CSV_TEMPLATE =
  [
    'row,title,description,proof_hint,count,item_id',
    '# Lines starting with # are ignored. Only row and title are required; count defaults to 1.',
    '1,Shear a sheep,Shear any sheep for wool.,Screenshot with the wool in your inventory,1,1737',
    '1,Pick cabbages,Pick cabbages from any field.,One screenshot per cabbage picked,3,1965',
    '2,"Bury bones, any kind",,Screenshot of the Prayer XP drop,,526',
  ].join('\n') + '\n';

/**
 * Parses `row,title,description,proof_hint,count,item_id` CSV (header optional; blank and `#` lines skipped;
 * count defaults to 1; item_id is optional). Bad rows, missing titles and counts outside 1-50 come back in `errors` by line.
 */
export function parseDelveTaskCsv(
  text: string,
  opts: { row?: number; maxRow?: number } = {},
): { tasks: DelveTaskInput[]; errors: string[] } {
  const tasks: DelveTaskInput[] = [];
  const errors: string[] = [];
  const body = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  // A paste from Google Sheets is tab-separated; anything else is read as CSV.
  const lines = body.includes('\t')
    ? body.split('\n').map((l) => l.replace(/\r$/, '').split('\t'))
    : parseCsvRows(body);
  lines.forEach((raw, i) => {
    const cells = raw.map((c) => c.trim());
    // `#` comments only in all-rows mode: in row mode the first cell is a title, which may start with '#'.
    if (!cells.some(Boolean) || (!opts.row && cells[0].startsWith('#'))) return;
    // With opts.row the row column is absent: title, description, proof hint, count.
    const [row = '', title = '', description = '', proof_hint = '', count = '', item = ''] =
      opts.row ? [String(opts.row), ...cells] : cells;
    if (i === 0 && (opts.row ? title.toLowerCase() === 'title' : row.toLowerCase() === 'row'))
      return;
    const n = Number(row);
    const maxRow = opts.maxRow ?? 9;
    if (!Number.isInteger(n) || n < 1 || n > maxRow)
      return void errors.push(`line ${i + 1}: row must be 1-${maxRow}`);
    if (!title) return void errors.push(`line ${i + 1}: title is required`);
    const need = count ? Number(count) : 1;
    if (!Number.isInteger(need) || need < 1 || need > 50)
      return void errors.push(`line ${i + 1}: count must be 1-50`);
    const itemId = item ? Number(item) : null;
    if (itemId !== null && (!Number.isInteger(itemId) || itemId < 0))
      return void errors.push(`line ${i + 1}: item_id must be a number`);
    tasks.push({
      row_index: n,
      title,
      description: description || null,
      proof_hint: proof_hint || null,
      required_count: need,
      item_id: itemId,
    });
  });
  return { tasks, errors };
}

/** Saves a row's task order (only matters when its shuffle is off). Refused after the start. */
export const reorderDelveRow = (
  row: number,
  taskIds: string[],
): Promise<{ row_index: number; task_ids: string[] }> =>
  request(`${BASE}/rows/${row}/order`, jsonInit('PUT', { task_ids: taskIds }));

/** Same rule as the API: a missing or unparseable start counts as started, so nothing reshuffles by accident. */
export function isStarted(startsAt: string | null | undefined, now = Date.now()): boolean {
  const t = Date.parse(String(startsAt ?? ''));
  return !Number.isFinite(t) || t <= now;
}

export type DelveBoardStateKind = 'none' | 'current' | 'stale';

/**
 * Whether generated boards match the current tasks. Boards point at task ids, so only adding, deleting or
 * moving a task between rows makes them stale; text and count edits don't. A team with no board is stale,
 * and so is a fixed-order row whose board order no longer matches the task order.
 */
export function delveBoardState(
  tasks: DelveTask[],
  teams: DelveLiveTeam[],
  fixedRows: number[] = [],
): { kind: DelveBoardStateKind; teams: number; missing: number } {
  const withBoard = teams.filter((t) => t.tiles.length > 0);
  const missing = teams.length - withBoard.length;
  if (!withBoard.length) return { kind: 'none', teams: teams.length, missing };
  const want = new Set(tasks.map((t) => `${t.row_index}:${t.id}`));
  // Fixed rows are laid out in task order, so a reorder (or turning shuffle off) also needs a Generate.
  const orderOf = (row: number) =>
    tasks
      .filter((t) => t.row_index === row)
      .map((t) => t.id)
      .join(',');
  const matches = (team: DelveLiveTeam) => {
    const have = new Set(team.tiles.map((x) => `${x.row}:${x.task?.id ?? ''}`));
    if (have.size !== want.size || ![...have].every((k) => want.has(k))) return false;
    return fixedRows.every(
      (row) =>
        team.tiles
          .filter((x) => x.row === row)
          .sort((a, b) => a.col - b.col)
          .map((x) => x.task?.id ?? '')
          .join(',') === orderOf(row),
    );
  };
  const stale = missing > 0 || !withBoard.every(matches);
  return { kind: stale ? 'stale' : 'current', teams: teams.length, missing };
}

/** Our cached copy of an OSRS item icon (the API fetches it from the Wiki once, then serves it from R2). */
export const delveIconUrl = (itemId: number): string => `${API_URLS.API}${BASE}/icon/${itemId}`;

/** Item name search for the icon picker (staff only). */
export const searchDelveItems = async (q: string): Promise<Array<{ id: number; name: string }>> =>
  (
    await request<{ items: Array<{ id: number; name: string }> }>(
      `${BASE}/items?q=${encodeURIComponent(q)}`,
    )
  ).items;
