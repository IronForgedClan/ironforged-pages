/** Homepage panels: clan feed, competitions, heat orb, clan events and RuneProfile feed. Used by HomeThemePage, sideTabs and ForgeHeat. */
import { useEffect, useState } from 'react';

import { relativeTo, type Competition, type FeedItem } from '@/data/homepage.mock';
import { feedLine } from '@/lib/clanFeed';
import { IRONFORGED_WOM_GROUP_ID } from '@/lib/api-config';
import { useCached } from '@/lib/panelCache';
import { eventState, fetchSeshEvents, type SeshEvent } from '@/lib/seshEvents';
import { EventDetailDialog } from './EventsCalendar';
import { itemIcon, skillIcon } from '@/lib/osrsIcons';
import { StonePanel } from './Stone';

const MAP = '/osrs-assets/map';

/**
 * The little icon in front of a feed line. Item icons come from the wiki via
 * the mapping the rest of the site already uses; the rest are local.
 */
function feedIcon(item: FeedItem): string {
  switch (item.type) {
    case 'drop':
    case 'collectionLog':
      return itemIcon(item.item);
    case 'level':
    case 'xpMilestone':
      return skillIcon(item.skill);
    case 'maxed':
    case 'diary':
      return `${MAP}/Map_icon_-_Trophy.png`;
    case 'combatTask':
    case 'combatTier':
      return `${MAP}/Combat_achievements_detail.png`;
    case 'quest':
      return `${MAP}/Quest_start_icon.png`;
  }
}

/* ---- clan feed --------------------------------------------------------- */

const FILTERS = ['All', 'Drops', 'Achievements'] as const;
type Filter = (typeof FILTERS)[number];

const isDrop = (i: FeedItem) => i.type === 'drop' || i.type === 'collectionLog';

/**
 * How many lines the chat renders. The box shows about eight and clips the
 * rest, but every drop line pulls an item icon, so rendering the whole feed
 * would cost dozens of image requests nobody could see.
 */
const FEED_LINES = 20;

export function ClanFeed({ items, error }: { items: FeedItem[]; error?: boolean }) {
  const [filter, setFilter] = useState<Filter>('All');
  const shown = items
    .filter((i) => (filter === 'All' ? true : filter === 'Drops' ? isDrop(i) : !isDrop(i)))
    .slice(-FEED_LINES);

  return (
    <StonePanel variant="chat" className="if-feed">
      <div className="if-feed__lines">
        {shown.length === 0 ? (
          <p className="if-feed__empty">
            {error
              ? "Couldn't load."
              : items.length === 0
                ? 'No recent activity.'
                : 'Nothing here yet.'}
          </p>
        ) : (
          shown.map((item) => {
            const { text, colour } = feedLine(item);
            return (
              <p key={item.id} className="if-feed__line">
                <img
                  className="if-ico"
                  src={feedIcon(item)}
                  alt=""
                  width={20}
                  height={20}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    // A wiki item name that does not resolve should not leave a
                    // broken-image glyph in the middle of the chat.
                    (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
                  }}
                />
                {/* One inline run, so the line wraps as a sentence. As
                    separate flex items each span wrapped on its own and
                    "[Iron Forged]" could break across two lines. */}
                <span className="if-feed__text">
                  <span className="if-feed__tag">[Iron Forged]</span>{' '}
                  <span style={{ color: 'var(--if-osrs-white)' }}>{item.rsn}</span>
                  <span style={{ color: colour }}>{text}</span>
                </span>
              </p>
            );
          })
        )}
      </div>
      <div className="if-feed__tabs" role="group" aria-label="Filter the feed">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            className="if-feed__tab"
            aria-pressed={f === filter}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>
    </StonePanel>
  );
}

/* ---- competitions ------------------------------------------------------ */

const RANK_COLOUR = ['var(--if-osrs-yellow)', 'var(--if-osrs-orange)', 'var(--if-ember)'];

export function CompetitionsPanel({
  competitions,
  error,
}: {
  competitions: Competition[];
  error?: boolean;
}) {
  const [page, setPage] = useState(0);

  // Hold the open competition across refreshes while it still exists.
  const [heldId, setHeldId] = useState<string | null>(null);
  useEffect(() => {
    if (!competitions.length) return;
    const at = heldId ? competitions.findIndex((c) => c.id === heldId) : -1;
    const next = at >= 0 ? at : 0;
    setPage(next);
    setHeldId(competitions[next].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competitions]);

  const comp = competitions[page];
  const many = competitions.length > 1;
  const go = (next: number) => {
    const at = (next + competitions.length) % competitions.length;
    setPage(at);
    setHeldId(competitions[at].id);
  };

  return (
    <StonePanel className="if-comp">
      <header className="if-comp__head">
        <h2 className="if-title">Competitions</h2>
        {many ? (
          <div className="if-comp__pager">
            <button
              type="button"
              className="if-pager if-hover-glow"
              aria-label="Previous competition"
              onClick={() => go(page - 1)}
            >
              ‹
            </button>
            <span className="if-comp__count" aria-live="polite">
              {page + 1} / {competitions.length}
            </span>
            <button
              type="button"
              className="if-pager if-hover-glow"
              aria-label="Next competition"
              onClick={() => go(page + 1)}
            >
              ›
            </button>
          </div>
        ) : null}
      </header>

      {!comp ? (
        <div className="if-comp__body">
          <p className="if-small">{error ? "Couldn't load." : 'No competitions running.'}</p>
          <a
            className="if-link if-small"
            href={`https://wiseoldman.net/groups/${IRONFORGED_WOM_GROUP_ID}/competitions`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Full standings
          </a>
        </div>
      ) : (
        <div className="if-comp__body">
          <div className="if-comp__target">
            <span className="if-comp__slot">
              {comp.iconUrl ? <img src={comp.iconUrl} alt="" width={40} height={40} /> : null}
            </span>
            <span>
              <span className="if-small" style={{ display: 'block' }}>
                {comp.kind === 'botw' ? 'Boss of the week' : 'Skill of the week'}
              </span>
              <span className="if-comp__name" title={comp.target}>
                {comp.target}
              </span>
              <span style={{ display: 'block', color: 'var(--if-osrs-yellow)', fontSize: 15 }}>
                Ends {relativeTo(comp.endsAt)}
              </span>
            </span>
          </div>

          <ol className="if-comp__standings">
            {comp.standings.slice(0, 3).map((row, i) => (
              <li key={row.rsn} className="if-comp__row">
                <span style={{ color: RANK_COLOUR[i], width: 18 }}>{i + 1}</span>
                <span style={{ color: 'var(--if-osrs-white)', flex: 1 }}>{row.rsn}</span>
                <span style={{ color: 'var(--if-osrs-yellow)' }}>{row.value.toLocaleString()}</span>
              </li>
            ))}
          </ol>

          <a
            className="if-link if-small"
            href={comp.standingsUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Full standings
          </a>
        </div>
      )}
    </StonePanel>
  );
}

/* ---- heat orb and events ----------------------------------------------- */

/** Where each stage begins, drawn on the gauge so the bands are visible. */
const HEAT_STAGES = [
  { at: 25, name: 'Smoldering' },
  { at: 55, name: 'Working heat' },
  { at: 85, name: 'White hot' },
];

/**
 * The forge gauge: a stone crucible with the metal rising in it.
 *
 * A flat bar would not say "forge". The fill carries a bright surface line at
 * the melt, embers drift up off it once there is real heat in the clan, and
 * the whole thing glows harder as the number climbs — so the panel reads at a
 * glance from across the room, before anybody parses the digits.
 */
export function HeatOrb({ value }: { value: number | null }) {
  const pct = value == null ? 0 : Math.max(0, Math.min(100, value));
  const lit = value != null && pct > 0;

  return (
    <div
      className="if-forge"
      role="meter"
      aria-label="Forge Heat"
      aria-valuenow={value ?? undefined}
      aria-valuemin={0}
      aria-valuemax={100}
      data-lit={lit ? '' : undefined}
      style={{ ['--heat' as string]: `${pct}%`, ['--heat-n' as string]: pct }}
    >
      <span className="if-forge__well">
        <span className="if-forge__fill" style={{ clipPath: `inset(${100 - pct}% 0 0 0)` }} />
        {lit ? <span className="if-forge__melt" style={{ bottom: `${pct}%` }} /> : null}

        {/* Embers only once the forge is actually working. */}
        {pct >= 25
          ? [0, 1, 2, 3].map((i) => (
              <span key={i} className="if-forge__ember" data-i={i} aria-hidden="true" />
            ))
          : null}

        {HEAT_STAGES.map((stage) => (
          <span
            key={stage.name}
            className="if-forge__tick"
            style={{ bottom: `${stage.at}%` }}
            data-passed={pct >= stage.at ? '' : undefined}
            aria-hidden="true"
          />
        ))}
      </span>

      <span className="if-forge__num">{value == null ? '–' : value}</span>
    </div>
  );
}

/**
 * The clan events tab. Same source as the /events calendar, so the panel and
 * the calendar dialog can never disagree.
 */
export function ClanEventsList() {
  const { value: events, error, loading } = useCached<SeshEvent[]>('clan-events', fetchSeshEvents);
  const [open, setOpen] = useState<SeshEvent | null>(null);

  if (loading) return <p className="if-small">Loading events…</p>;
  if (error || !events) return <p className="if-small">Couldn&apos;t load the calendar.</p>;

  // Running first, then upcoming by start time, then the most recent finished.
  const shown = [...events]
    .sort((a, b) => {
      const sa = eventState(a);
      const sb = eventState(b);
      if (sa.order !== sb.order) return sa.order - sb.order;
      const d = Date.parse(a.startTime) - Date.parse(b.startTime);
      return sa.order === 3 ? -d : d;
    })
    .slice(0, 12);

  if (shown.length === 0) return <p className="if-small">Nothing on the calendar.</p>;

  return (
    <>
      <ul className="if-events">
        {shown.map((e) => {
          const state = eventState(e);
          return (
            <li key={`${e.title}-${e.startTime}`}>
              <button
                type="button"
                className="if-events__row if-hover-row"
                onClick={() => setOpen(e)}
              >
                <span className="if-events__name">{e.title}</span>
                <span
                  className="if-small"
                  style={{ fontSize: 14, color: state.colour, flex: 'none' }}
                >
                  {state.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {open ? <EventDetailDialog event={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

/**
 * Every RuneProfile achievement and drop, scrolling. The homepage chat shows
 * the newest handful; this is the whole list behind it.
 */
export function RuneProfileFeed({ items, error }: { items: FeedItem[]; error?: boolean }) {
  if (error) return <p className="if-small">Couldn&apos;t load the clan log.</p>;
  if (items.length === 0) return <p className="if-small">No recent activity.</p>;

  return (
    <ul className="if-log">
      {/* Newest first, and capped: each row pulls an item icon from the wiki,
          so rendering the whole feed is a hundred external requests. */}
      {[...items]
        .reverse()
        .slice(0, 50)
        .map((item) => {
          const { text, colour } = feedLine(item);
          return (
            <li key={item.id} className="if-log__row">
              <img
                className="if-ico"
                src={feedIcon(item)}
                alt=""
                width={20}
                height={20}
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
                }}
              />
              <span className="if-log__text">
                <span style={{ color: 'var(--if-osrs-white)' }}>{item.rsn}</span>
                <span style={{ color: colour }}>{text}</span>
              </span>
            </li>
          );
        })}
    </ul>
  );
}
