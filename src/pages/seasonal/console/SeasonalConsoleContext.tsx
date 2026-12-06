/**
 * Shared data for the Seasonal console header: the event, member visibility, roster, Delve tasks and
 * boards, and the pending Delve claim count. Each source loads on its own, so one failing API leaves only
 * its field null instead of blanking the console. Sections call `refresh()` after saving.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  type DelveBoardStateKind,
  type DelveLiveTeam,
  type DelveTask,
  delveBoardState,
} from '@/lib/delve';
import { apiFetchWithAuthFallback } from '@/lib/apiClient';

export interface ConsoleEvent {
  id: string;
  name: string;
  event_type: string;
  status: string;
  starts_at: string;
  ends_at: string;
  seasonal_visibility_scope?: string;
}

export interface SeasonalConsoleValue {
  loading: boolean;
  /** 'error' when the event config couldn't be loaded; `event` null with 'ok' means there is no event. */
  eventState: 'loading' | 'ok' | 'error';
  event: ConsoleEvent | null;
  visibility: 'member' | 'admiral' | null;
  teams: Array<{ slot: number; name: string | null; members: string[] }> | null;
  tasks: DelveTask[] | null;
  rows: number;
  cols: number;
  fixedRows: number[];
  live: DelveLiveTeam[] | null;
  board: { kind: DelveBoardStateKind; teams: number; missing: number } | null;
  pending: number | null;
  refresh: () => Promise<void>;
}

const Ctx = createContext<SeasonalConsoleValue | null>(null);

async function getJson<T>(path: string): Promise<T> {
  const res = await apiFetchWithAuthFallback(path);
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return (await res.json()) as T;
}

const value = <T,>(r: PromiseSettledResult<T>): T | null =>
  r.status === 'fulfilled' ? r.value : null;

type Loaded = Omit<SeasonalConsoleValue, 'refresh' | 'board' | 'loading'>;
const EMPTY: Loaded = {
  eventState: 'loading',
  event: null,
  visibility: null,
  teams: null,
  tasks: null,
  rows: 9,
  cols: 15,
  fixedRows: [],
  live: null,
  pending: null,
};

export function SeasonalConsoleProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Loaded>(EMPTY);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const [cfg, vis, roster] = await Promise.allSettled([
      getJson<{ event: ConsoleEvent | null }>('/clan/seasonal-event/config'),
      getJson<{ visibility_scope?: string }>('/clan/seasonal-event/visibility'),
      getJson<{ teams?: Array<{ slot: number; name: string | null; members?: string[] }> }>(
        '/clan/seasonal-event/teams',
      ),
    ]);
    const event = value(cfg)?.event ?? null;
    // The event row is uncached and saved together with visibility; the /visibility route is edge-cached
    // for a minute, so it only fills in when there is no event row to read.
    const scope = event?.seasonal_visibility_scope ?? value(vis)?.visibility_scope;
    const next: Loaded = {
      ...EMPTY,
      eventState: cfg.status === 'fulfilled' ? 'ok' : 'error',
      event,
      visibility: scope === 'member' || scope === 'admiral' ? scope : null,
      teams:
        value(roster)?.teams?.map((t) => ({
          slot: t.slot,
          name: t.name ?? null,
          members: t.members ?? [],
        })) ?? null,
    };
    if (event?.event_type === 'delve') {
      const [tasks, live, inbox] = await Promise.allSettled([
        getJson<{ tasks: DelveTask[]; fixed_rows?: number[]; rows?: number; cols?: number }>(
          '/clan/seasonal-event/delve/tasks',
        ),
        getJson<{ teams: DelveLiveTeam[] }>('/clan/seasonal-event/delve/live'),
        getJson<{ total?: number }>('/clan/drop-inbox?status=pending&source=delve&limit=1'),
      ]);
      const t = value(tasks);
      next.tasks = t?.tasks ?? null;
      next.rows = t?.rows ?? 9;
      next.cols = t?.cols ?? 15;
      next.fixedRows = t?.fixed_rows ?? [];
      next.live = value(live)?.teams ?? null;
      const total = value(inbox)?.total;
      next.pending = typeof total === 'number' ? total : null;
    }
    setData(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const ctx = useMemo<SeasonalConsoleValue>(
    () => ({
      ...data,
      loading,
      board:
        data.tasks && data.live ? delveBoardState(data.tasks, data.live, data.fixedRows) : null,
      refresh,
    }),
    [data, loading, refresh],
  );
  return <Ctx.Provider value={ctx}>{children}</Ctx.Provider>;
}

/** Console data. Throws outside the console; sections use useConsoleRefresh instead. */
export function useSeasonalConsole(): SeasonalConsoleValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSeasonalConsole outside SeasonalConsoleProvider');
  return v;
}

/** Refresh the console header if this section is inside it; a no-op elsewhere (e.g. tests). */
export function useConsoleRefresh(): () => void {
  const v = useContext(Ctx);
  return useCallback(() => void v?.refresh(), [v]);
}
