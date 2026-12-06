/** Forge Heat well on the homepage: the heat orb, its reading and the explainer dialog. Used by HomeThemePage. */
import { useEffect, useState } from 'react';

import { API_URLS } from '@/lib/api-config';
import { HeatOrb } from './Panels';
import { StoneDialog } from './Stone';

/** The shape GET /forge-heat returns. */
type ForgeHeatResponse = {
  heat: number;
  stage: 'Cold iron' | 'Smoldering' | 'Working heat' | 'White hot';
  updatedAt: string;
  stale: boolean;
  components: { participation: number; effort: number; achievements: number };
  inputs: {
    activeMembers: number;
    runeProfileMembers: number;
    participants: number;
    cappedHours: number;
    cappedPoints: number;
  };
  sparks: { rsn: string; label: string; points: number; at: string }[];
  history: { date: string; heat: number }[];
};

const STAGE_COLOUR: Record<ForgeHeatResponse['stage'], string> = {
  'Cold iron': 'var(--if-text-muted)',
  Smoldering: 'var(--if-smolder)',
  'Working heat': 'var(--if-ember)',
  'White hot': 'var(--if-glow)',
};

/** The reading is recomputed hourly, so re-read on that cadence. */
const HEAT_REFRESH_MS = 60 * 60 * 1000;

/**
 * Reads the stored score. The endpoint never calculates on request, so a
 * failure here means no reading rather than a broken page: the orb shows "–".
 *
 * A tab left open all evening should not keep showing the reading it loaded
 * with, so it re-reads each hour and whenever the tab comes back into view.
 */
function useForgeHeat() {
  const [data, setData] = useState<ForgeHeatResponse | null>(null);

  useEffect(() => {
    let alive = true;

    const load = () =>
      fetch(`${API_URLS.API}/forge-heat`)
        .then((r) => (r.ok ? r.json() : null))
        .then((body) => {
          if (alive && body && typeof body.heat === 'number') setData(body);
        })
        .catch(() => undefined);

    load();

    let timer = window.setInterval(load, HEAT_REFRESH_MS);
    const onVisible = () => {
      window.clearInterval(timer);
      if (document.visibilityState !== 'visible') return;
      load();
      timer = window.setInterval(load, HEAT_REFRESH_MS);
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return data;
}

function relative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms)) return 'never';
  const hours = Math.round(ms / 36e5);
  if (hours < 1) return 'just now';
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

function Bar({ label, value }: { label: string; value: number }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className="if-heatbar">
      <span className="if-small if-heatbar__label">{label}</span>
      <span className="if-heatbar__track">
        <span className="if-heatbar__fill" style={{ width: `${pct}%` }} />
      </span>
      <span className="if-heatbar__pct">{pct}%</span>
    </div>
  );
}

export function ForgeHeatWell() {
  const data = useForgeHeat();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const stage = data?.stage ?? 'Cold iron';

  return (
    <div className="if-heat__wrap">
      <button
        type="button"
        className="if-heat__trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="if-heat__orbwrap">
          <HeatOrb value={data?.heat ?? null} />
          <span className="if-heat__info" aria-hidden="true">
            i
          </span>
        </span>
        <span className="if-small if-heat__label">Forge Heat</span>
      </button>

      {/* The orb alone left most of the panel empty. The same three components
          the info box explains are shown here, with the recent sparks under them. */}
      <div className="if-heat__side">
        <p className="if-heat__stage" style={{ color: STAGE_COLOUR[stage] }}>
          {stage}
        </p>
        <Bar label="Players" value={data?.components.participation ?? 0} />
        <Bar label="Effort" value={data?.components.effort ?? 0} />
        <Bar label="Achievements" value={data?.components.achievements ?? 0} />

        <ul className="if-heat__drops">
          {(data?.sparks ?? []).slice(0, 3).map((s, i) => (
            <li key={`${s.rsn}-${s.at}`} style={{ opacity: 1 - i * 0.25 }}>
              <span style={{ color: 'var(--if-osrs-yellow)' }}>+{s.points}</span>{' '}
              <span className="if-heat__spark">
                {s.rsn} — {s.label}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {open ? (
        <StoneDialog title="Forge Heat" onClose={close} className="if-heatbox">
          <p className="if-heatbox__stage" style={{ color: STAGE_COLOUR[stage] }}>
            {stage}
          </p>

          <div className="if-heatbox__copy">
            <p>
              <strong>The forge burns on what the clan does.</strong>
            </p>
            <p>Every day it&apos;s recalculated from the last seven days:</p>
            <p>
              <strong>Players</strong> — how many of us logged in and played. This counts the most.
            </p>
            <p>
              <strong>Effort</strong> — hours of efficient skilling and bossing (EHP + EHB, from
              Wise Old Man). Capped per person, so nobody can carry it alone.
            </p>
            <p>
              <strong>Achievements</strong> — collection log slots, quests, diaries, combat
              achievement tiers and 99s, from RuneProfile. Install the RuneProfile plugin so yours
              count.
            </p>
            <p>
              The forge cools on its own. A few quiet days and it drops; keep it fed and it climbs.
            </p>
            <p className="if-heatbox__stages">
              {(
                [
                  ['Cold iron', '0–24'],
                  ['Smoldering', '25–54'],
                  ['Working heat', '55–84'],
                  ['White hot', '85–100'],
                ] as Array<[ForgeHeatResponse['stage'], string]>
              ).map(([name, band], i) => (
                <span key={name}>
                  {i > 0 ? ' · ' : ''}
                  <span style={{ color: STAGE_COLOUR[name] }}>{name}</span> {band}
                </span>
              ))}
            </p>
          </div>

          <p className="if-heatbox__foot">
            {!data
              ? 'No reading yet.'
              : data.stale
                ? `Last update failed — showing ${new Date(data.updatedAt).toLocaleDateString()}`
                : `Updated ${relative(data.updatedAt)}`}
          </p>
        </StoneDialog>
      ) : null}
    </div>
  );
}
