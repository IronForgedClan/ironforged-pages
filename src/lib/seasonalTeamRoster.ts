/**
 * Seasonal team roster helpers shared by the staff editor.
 *
 * The API side is ironforged-services `/clan/seasonal-event/teams`; the RuneLite plugin reads the
 * same roster from `/plugins/seasonal/teams`.
 */

/** A seasonal team slot as stored by the API. */
export interface SeasonalTeam {
  slot: number;
  key?: string;
  name?: string;
  color?: string;
  members: string[];
}

/** An active clan member offered by the picker. */
export interface ClanMemberOption {
  rsn: string;
  display_name?: string;
  discord_id?: string;
  rank?: string;
}

/**
 * Plugin hard cap, mirroring `EventTeamService.MAX_TEAMS` in the RuneLite plugin and
 * `MAX_TEAMS` in the API's `seasonalTeams.js`. Slots past this never render for a player and
 * the API rejects the write, so the UI refuses to create them in the first place.
 */
export const MAX_TEAMS = 10;

/**
 * Case-insensitive comparison key for an RSN.
 *
 * @param rsn - Raw RSN string.
 * @returns Normalized key for duplicate comparisons.
 */
export function rsnKey(rsn: string): string {
  return rsn.trim().toLowerCase();
}

/**
 * Finds RSNs assigned to more than one team.
 *
 * The API deliberately preserves cross-team duplicates and the plugin resolves them
 * first-team-wins while showing a conflict warning, so this is surfaced as a warning and never
 * blocks saving.
 *
 * @param teams - Current roster draft.
 * @returns Lower-cased RSNs that appear in two or more teams.
 */
export function findDuplicateRsns(teams: SeasonalTeam[]): Set<string> {
  const counts = new Map<string, number>();
  for (const team of teams) {
    // Dedupe within the team first, so one team listing a name twice is not a cross-team clash.
    for (const key of new Set(team.members.map(rsnKey))) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key));
}

/**
 * Picks the lowest unused slot number, or null when the roster is already at the cap.
 *
 * @param teams - Current roster draft.
 * @param reserved - Slots that must not be reused (e.g. they still own a Delve board).
 * @returns A free slot in 1..MAX_TEAMS, or null.
 */
export function nextFreeSlot(
  teams: SeasonalTeam[],
  reserved: ReadonlySet<number> = new Set(),
): number | null {
  const used = new Set([...teams.map((team) => team.slot), ...reserved]);
  for (let slot = 1; slot <= MAX_TEAMS; slot += 1) {
    if (!used.has(slot)) return slot;
  }
  return null;
}

/** CSV columns for the staff roster template (one row per player). */
const ROSTER_CSV_HEADER = 'team_name,rsn';

const COLOR_RE = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/;

/**
 * Normalizes a team colour to `#RRGGBB`, or null when empty / invalid.
 *
 * @param value - Raw colour cell.
 * @returns Canonical hex, or null.
 */
function normalizeTeamColor(value: string | undefined): string | null {
  const raw = (value || '').trim();
  if (!raw) return null;
  if (!COLOR_RE.test(raw)) return null;
  if (raw.length === 4) {
    const [, r, g, b] = raw;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return raw.toLowerCase();
}

/**
 * Escapes one CSV field (quotes only when needed).
 *
 * @param value - Raw cell.
 * @returns CSV-safe cell.
 */
export function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

/**
 * Splits a CSV document into rows of cells. Understands quoted commas and `""` escapes.
 *
 * @param text - Raw CSV (BOM and `#` comments are stripped later).
 * @returns Rows, including blanks.
 */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let cell = '';
  let row: string[] = [];
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
      continue;
    }
    if (ch === ',') {
      row.push(cell);
      cell = '';
      continue;
    }
    if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      continue;
    }
    if (ch === '\r') continue;
    cell += ch;
  }
  if (quoted || cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/**
 * Builds a fillable `team_name,rsn` CSV. Empty rosters get example rows; otherwise the draft.
 * Colours and slots are not exported: import numbers teams by order and names/colours are edited
 * on the page.
 *
 * @param teams - Current editor draft.
 * @returns CSV text without a BOM (the download path adds one for Excel).
 */
export function buildSeasonalTeamCsv(teams: SeasonalTeam[]): string {
  const source: SeasonalTeam[] =
    teams.length > 0
      ? teams
      : [
          { slot: 1, name: 'Copper', members: ['ExampleOne', 'ExampleTwo'] },
          { slot: 2, name: 'Steel', members: ['ExampleThree'] },
        ];

  const lines = [ROSTER_CSV_HEADER];
  for (const team of [...source].sort((a, b) => a.slot - b.slot)) {
    // An unnamed team needs a name or its rows could not be grouped on re-import.
    const name = team.name?.trim() || `Team ${team.slot}`;
    const members = team.members.length ? team.members : [''];
    for (const member of members) lines.push(`${csvEscape(name)},${csvEscape(member)}`);
  }
  return `${lines.join('\n')}\n`;
}

/**
 * RSNs in a draft that are not in the known clan member list (case-insensitive).
 *
 * @param teams - Roster draft.
 * @param known - Clan members the page loaded.
 * @returns Unknown RSNs, first-seen spelling, de-duplicated.
 */
export function unknownRsns(teams: SeasonalTeam[], known: Array<{ rsn: string }>): string[] {
  const knownKeys = new Set(known.map((member) => rsnKey(member.rsn)));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const rsn of teams.flatMap((team) => team.members)) {
    const key = rsnKey(rsn);
    if (!knownKeys.has(key) && !seen.has(key)) {
      seen.add(key);
      out.push(rsn);
    }
  }
  return out;
}

interface SeasonalTeamCsvResult {
  teams: SeasonalTeam[];
  errors: string[];
  warnings: string[];
}

/**
 * Parses a populated roster template into editor teams.
 *
 * Rows group by slot when present, otherwise by team name (first-seen order gets the next
 * free slot, so `team_name,rsn` files number teams 1..N). An RSN in two teams, or more than
 * {@link MAX_TEAMS} distinct teams, is an error and yields no teams.
 *
 * @param text - CSV contents (comments and a header row are optional).
 * @returns Teams plus row-level errors/warnings.
 */
export function parseSeasonalTeamCsv(text: string): SeasonalTeamCsvResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const stripped = text.replace(/^\uFEFF/, '');
  const rawRows = parseCsvRows(stripped);

  type Col = 'slot' | 'name' | 'color' | 'rsn';
  let columns: Record<Col, number> = { slot: 0, name: 1, color: 2, rsn: 3 };
  let started = false;

  type Bucket = {
    slot: number | null;
    name: string;
    color?: string;
    members: string[];
    memberKeys: Set<string>;
    order: number;
  };
  const byKey = new Map<string, Bucket>();
  let order = 0;

  const headerAliases: Record<string, Col> = {
    slot: 'slot',
    team: 'name',
    team_name: 'name',
    name: 'name',
    color: 'color',
    colour: 'color',
    rsn: 'rsn',
    member: 'rsn',
    members: 'rsn',
    player: 'rsn',
  };

  function cell(row: string[], col: Col): string {
    return (row[columns[col]] ?? '').trim();
  }

  for (let index = 0; index < rawRows.length; index += 1) {
    const row = rawRows[index].map((value) => value.trim());
    const lineNo = index + 1;
    if (row.every((value) => value === '') || (row[0] || '').startsWith('#')) continue;

    if (!started) {
      const mapped = row.map((value) => headerAliases[value.toLowerCase().replace(/\s+/g, '_')]);
      if (mapped.some(Boolean)) {
        columns = { slot: -1, name: -1, color: -1, rsn: -1 };
        mapped.forEach((col, i) => {
          if (col) columns[col] = i;
        });
        started = true;
        continue;
      }
      started = true;
    }

    const slotRaw = cell(row, 'slot');
    const name = cell(row, 'name');
    const colorRaw = cell(row, 'color');
    const rsn = cell(row, 'rsn');

    if (!slotRaw && !name && !rsn) continue;

    let slot: number | null = null;
    if (slotRaw) {
      const parsed = Number(slotRaw);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_TEAMS) {
        errors.push(`Row ${lineNo}: slot must be an integer 1-${MAX_TEAMS} (got ${slotRaw}).`);
        continue;
      }
      slot = parsed;
    } else if (!name) {
      errors.push(`Row ${lineNo}: needs a slot or a team_name.`);
      continue;
    }

    let color: string | undefined;
    if (colorRaw) {
      const normalized = normalizeTeamColor(colorRaw);
      if (!normalized) {
        errors.push(`Row ${lineNo}: color must be #RGB or #RRGGBB (got ${colorRaw}).`);
      } else {
        color = normalized;
      }
    }

    const key = slot !== null ? `slot:${slot}` : `name:${rsnKey(name)}`;
    let bucket = byKey.get(key);
    if (!bucket) {
      bucket = { slot, name, color, members: [], memberKeys: new Set(), order: order++ };
      byKey.set(key, bucket);
    } else {
      if (name && bucket.name && rsnKey(name) !== rsnKey(bucket.name)) {
        warnings.push(
          `Row ${lineNo}: team name "${name}" does not match "${bucket.name}" for this slot — keeping the first name.`,
        );
      } else if (name && !bucket.name) {
        bucket.name = name;
      }
      if (color && bucket.color && color !== bucket.color) {
        warnings.push(
          `Row ${lineNo}: color ${colorRaw} does not match the first color for this team — keeping the first.`,
        );
      } else if (color && !bucket.color) {
        bucket.color = color;
      }
    }

    if (rsn) {
      const keyForMember = rsnKey(rsn);
      if (!bucket.memberKeys.has(keyForMember)) {
        bucket.memberKeys.add(keyForMember);
        bucket.members.push(rsn);
      }
    }
  }

  const buckets = [...byKey.values()].sort((a, b) => {
    if (a.slot !== null && b.slot !== null) return a.slot - b.slot;
    if (a.slot !== null) return -1;
    if (b.slot !== null) return 1;
    return a.order - b.order;
  });

  if (buckets.length > MAX_TEAMS) {
    errors.push(`Import has ${buckets.length} teams; the plugin cap is ${MAX_TEAMS}.`);
    return { teams: [], errors, warnings };
  }

  const owner = new Map<string, string>();
  let clashes = 0;
  for (const bucket of buckets) {
    const label = bucket.name || `slot ${bucket.slot ?? '?'}`;
    for (const member of bucket.members) {
      const first = owner.get(rsnKey(member));
      if (first !== undefined && first !== label) {
        clashes += 1;
        errors.push(
          `${member} is in two teams: "${first}" and "${label}". Fix the file and import again.`,
        );
      } else owner.set(rsnKey(member), label);
    }
  }
  if (clashes) return { teams: [], errors, warnings };

  const used = new Set(
    buckets.map((bucket) => bucket.slot).filter((slot): slot is number => slot !== null),
  );
  const teams: SeasonalTeam[] = [];
  for (const bucket of buckets) {
    let slot = bucket.slot;
    if (slot === null) {
      for (let candidate = 1; candidate <= MAX_TEAMS; candidate += 1) {
        if (!used.has(candidate)) {
          slot = candidate;
          used.add(candidate);
          break;
        }
      }
    }
    if (slot === null) {
      errors.push(`Could not assign a free slot for team "${bucket.name || 'unnamed'}".`);
      continue;
    }
    const team: SeasonalTeam = { slot, members: bucket.members };
    if (bucket.name) team.name = bucket.name;
    if (bucket.color) team.color = bucket.color;
    teams.push(team);
  }

  teams.sort((a, b) => a.slot - b.slot);
  return { teams, errors, warnings };
}
