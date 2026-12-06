/**
 * /staff (index): Staff Home, with the clan's Wise Old Man month stats.
 * Staff rank and up (staff.root).
 */
import { useEffect, useState } from 'react';
import { API_URLS, IRONFORGED_WOM_GROUP_ID } from '@/lib/api-config';
import { staffSurface } from '@/components/staff/staffTheme';
import { authHeaders } from '@/lib/apiClient';

type WomMonthStats = {
  memberCount: number | null;
  xpGained: number | null;
  ehbGained: number | null;
};

const WOM_MONTH_STATS_CACHE_KEY = 'ironforged_staff_wom_month_v1';
/** Match ironforged-services D1 TTL so staff home remounts skip the network while fresh. */
const WOM_MONTH_STATS_CLIENT_TTL_MS = 30 * 60 * 1000;

/**
 * @returns Fresh local WOM month stats, or null.
 */
function loadCachedWomMonthStats(): WomMonthStats | null {
  try {
    const raw = localStorage.getItem(WOM_MONTH_STATS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; data?: WomMonthStats };
    if (!parsed?.ts || Date.now() - parsed.ts > WOM_MONTH_STATS_CLIENT_TTL_MS) return null;
    if (!parsed.data || typeof parsed.data !== 'object') return null;
    return parsed.data;
  } catch {
    return null;
  }
}

/**
 * @param data - Stats payload to persist.
 */
function saveCachedWomMonthStats(data: WomMonthStats): void {
  try {
    localStorage.setItem(WOM_MONTH_STATS_CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    /* ignore */
  }
}

type DeskStat = {
  label: string;
  value: string;
  hint: string;
};

/**
 * Formats a whole-number WOM field.
 *
 * @param value - Numeric value, or null while loading / on error.
 */
function formatCount(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return Math.floor(value).toLocaleString('en-US');
}

/**
 * Formats large XP totals with a compact suffix when helpful.
 *
 * @param value - XP gained last month.
 */
function formatXp(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const n = Math.floor(value);
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  return n.toLocaleString('en-US');
}

/**
 * Formats EHB with one decimal place.
 *
 * @param value - EHB gained last month.
 */
function formatEhb(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });
}

/**
 * Staff landing — short duty-desk intro plus Iron Forged WOM month stats.
 */
export function StaffHomePage() {
  const [stats, setStats] = useState<WomMonthStats | null>(null);
  const [womError, setWomError] = useState(false);

  useEffect(() => {
    const cached = loadCachedWomMonthStats();
    if (cached) {
      setStats(cached);
      setWomError(false);
      return;
    }

    let alive = true;
    const load = async () => {
      try {
        const headers = authHeaders();

        const res = await fetch(
          `${API_URLS.API}/osrs/wom/group/month-stats?id=${IRONFORGED_WOM_GROUP_ID}`,
          { credentials: 'include', headers },
        );
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error('Failed to load WOM month stats');
        if (!alive) return;
        const next: WomMonthStats = {
          memberCount: Number.isFinite(Number(data?.memberCount)) ? Number(data.memberCount) : null,
          xpGained: Number.isFinite(Number(data?.xpGained)) ? Number(data.xpGained) : null,
          ehbGained: Number.isFinite(Number(data?.ehbGained)) ? Number(data.ehbGained) : null,
        };
        setStats(next);
        saveCachedWomMonthStats(next);
        setWomError(false);
      } catch {
        if (alive) {
          setStats(null);
          setWomError(true);
        }
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, []);

  const cards: DeskStat[] = [
    {
      label: 'Members',
      value: formatCount(stats?.memberCount),
      hint: 'On Wise Old Man',
    },
    {
      label: 'XP gained',
      value: formatXp(stats?.xpGained),
      hint: 'Total last month',
    },
    {
      label: 'EHB gained',
      value: formatEhb(stats?.ehbGained),
      hint: 'Total last month',
    },
  ];

  return (
    <div className={`${staffSurface.page} flex min-h-[calc(100dvh-12rem)] flex-col`}>
      <header className="border-b border-[#5c4037] pb-6">
        <p className="staff-section-code">staff.home</p>
        <h1 className="staff-serif mt-3 text-4xl leading-tight text-[#f3e8df] sm:text-5xl">
          Duty desk
        </h1>
        <p className={`mt-3 max-w-xl ${staffSurface.prose}`}>
          Internal tools for Iron Forged staff. Use the workspace menu above to jump teams, then the
          tool links beside it.
        </p>
      </header>

      <section className="space-y-3 pt-2">
        <p className="staff-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#7d6c60]">
          How to move
        </p>
        <ul className="forge-stagger space-y-2 text-sm text-[#b9a89a]">
          <li className="flex gap-2 border-b border-[#3a2a22] py-3">
            <span className="staff-mono font-bold text-[#e8a060]">01</span>
            <span>Open the workspace dropdown to switch teams (Events, Discord, …).</span>
          </li>
          <li className="flex gap-2 border-b border-[#3a2a22] py-3">
            <span className="staff-mono font-bold text-[#e8a060]">02</span>
            <span>Each team opens on Overview; tools are listed alphabetically beside it.</span>
          </li>
          <li className="flex gap-2 border-b border-[#3a2a22] py-3">
            <span className="staff-mono font-bold text-[#e8a060]">03</span>
            <span>Site-wide pages stay in the top nav — this desk is Staff only.</span>
          </li>
        </ul>
      </section>

      <section className="mt-auto flex flex-col items-center gap-2 pt-10 pb-2">
        <p className="staff-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#7d6c60]">
          Iron Forged · Wise Old Man · last month
        </p>
        <div className="grid w-full max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3">
          {cards.map((card) => (
            <article
              key={card.label}
              className="border border-[#5c4037] bg-[#12100e] px-4 py-5 text-center"
            >
              <p className="staff-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#7d6c60]">
                {card.label}
              </p>
              <p className="staff-serif mt-2 text-3xl tabular-nums text-[#f3e8df]">{card.value}</p>
              <p className="mt-1.5 text-xs text-[#b9a89a]">{card.hint}</p>
            </article>
          ))}
        </div>
        {womError ? (
          <p className="staff-mono text-[11px] text-[#7d6c60]">WOM stats unavailable right now</p>
        ) : null}
      </section>
    </div>
  );
}
