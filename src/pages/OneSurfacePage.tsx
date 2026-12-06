/**
 * /one: prototype of the public site as one staged surface in front of the forge.
 * Public (site.home).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { IronForgedMark } from '@/components/brand/IronForgedMark';
import { StaffForgeCanvas } from '@/components/staff/StaffForgeCanvas';
import { ClanActivityRow, formatRelativeTime } from '@/components/ClanActivityFeedShared';
import { fetchClanActivityFeed, type RuneProfileActivity } from '@/lib/runeprofile';
import { API_URLS, IRONFORGED_WOM_GROUP_ID } from '@/lib/api-config';

/**
 * One public surface, staged rather than scrolled.
 *
 * The furnace is the room: it holds still because nothing moves past it. What
 * changes is what has been brought in front of it — one chapter at a time,
 * swapped by the dial, the arrow keys, a wheel flick or a swipe, crossfaded
 * with the browser's own view transition where there is one.
 *
 * Everything the clan publishes is here: activity, events, the weekly
 * competition, the seasonal slot, John Ironforged and newsletters.
 */

type SeshEvent = {
  id?: string;
  name?: string;
  title?: string;
  start?: string;
  startsAt?: string;
  host?: string;
};

type WomRow = { displayName?: string; player?: { displayName?: string }; gained?: number };

type BotwSotw = {
  sotw?: { metric?: string; rows?: WomRow[] };
  botw?: { metric?: string; rows?: WomRow[] };
};

/** Each chapter sets how the fire behaves while it holds the room. */
const CHAPTERS = [
  { id: 'now', label: 'The log', tag: 'what just happened', mood: 1.05, embers: 1.1 },
  { id: 'events', label: 'Events', tag: 'what is on', mood: 1.3, embers: 1.5 },
  { id: 'compete', label: 'Compete', tag: 'skill and boss of the week', mood: 1.6, embers: 1.95 },
  { id: 'seasonal', label: 'Seasonal', tag: 'two teams, one boss', mood: 0.9, embers: 0.8 },
  { id: 'john', label: 'John', tag: 'the clan as one account', mood: 1.15, embers: 1.2 },
  { id: 'read', label: 'Read', tag: 'newsletters', mood: 0.6, embers: 0.42 },
] as const;

type Chapter = (typeof CHAPTERS)[number];

function rowName(row: WomRow): string {
  return row.player?.displayName || row.displayName || 'unknown';
}

/**
 * Swap chapters through a view transition when the browser has one, so the
 * crossfade is the browser's own and costs no library.
 */
function withTransition(change: () => void) {
  const doc = document as Document & {
    startViewTransition?: (callback: () => void) => unknown;
  };
  if (
    typeof doc.startViewTransition !== 'function' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    change();
    return;
  }
  doc.startViewTransition(change);
}

export default function OneSurfacePage() {
  const [activity, setActivity] = useState<RuneProfileActivity[]>([]);
  const [events, setEvents] = useState<SeshEvent[]>([]);
  const [compete, setCompete] = useState<BotwSotw | null>(null);
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const wheelLock = useRef(0);
  const touchStart = useRef<number | null>(null);

  const chapter: Chapter = CHAPTERS[index];

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  useEffect(() => {
    let alive = true;

    fetchClanActivityFeed({ limit: 40 })
      .then((feed: { activities?: RuneProfileActivity[] } | null) => {
        if (alive) setActivity(feed?.activities ?? []);
      })
      .catch(() => undefined);

    fetch(`${API_URLS.SESH}/events`)
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (!alive || !body) return;
        const list: SeshEvent[] = Array.isArray(body) ? body : (body.events ?? []);
        setEvents(list.slice(0, 4));
      })
      .catch(() => undefined);

    fetch(`${API_URLS.API}/osrs/wom/group/botw-sotw?id=${IRONFORGED_WOM_GROUP_ID}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (alive && body) setCompete(body);
      })
      .catch(() => undefined);

    return () => {
      alive = false;
    };
  }, []);

  const go = useCallback((next: number) => {
    const bounded = Math.max(0, Math.min(CHAPTERS.length - 1, next));
    if (bounded === indexRef.current) return;
    withTransition(() => setIndex(bounded));
  }, []);

  const step = useCallback(
    (delta: number) => {
      go(indexRef.current + delta);
    },
    [go],
  );

  // Keyboard is the primary control: arrows, page keys, home and end.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;

      if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'PageDown') {
        event.preventDefault();
        step(1);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === 'PageUp') {
        event.preventDefault();
        step(-1);
      } else if (event.key === 'Home') {
        go(0);
      } else if (event.key === 'End') {
        go(CHAPTERS.length - 1);
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, step]);

  // A wheel flick moves one chapter, then locks briefly so a trackpad glide
  // does not skate through the whole clan in a single gesture.
  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 18) return;
      const now = Date.now();
      if (now < wheelLock.current) return;
      wheelLock.current = now + 700;
      step(event.deltaY > 0 ? 1 : -1);
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, [step]);

  const onTouchStart = useCallback((event: React.TouchEvent) => {
    touchStart.current = event.touches[0]?.clientY ?? null;
  }, []);

  const onTouchEnd = useCallback(
    (event: React.TouchEvent) => {
      const start = touchStart.current;
      touchStart.current = null;
      if (start == null) return;
      const delta = start - (event.changedTouches[0]?.clientY ?? start);
      if (Math.abs(delta) > 60) step(delta > 0 ? 1 : -1);
    },
    [step],
  );

  const ticker = useMemo(
    () =>
      activity
        .slice(0, 6)
        .map((row) => ({ who: row.accountUsername ?? 'Someone', what: row.description })),
    [activity],
  );

  const sotwRows = compete?.sotw?.rows?.slice(0, 5) ?? [];
  const botwRows = compete?.botw?.rows?.slice(0, 5) ?? [];

  return (
    <div
      className="stage-root relative h-[100svh] overflow-hidden bg-[#060504] text-[#f4ece1]"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* the room: one fire, holding still because nothing scrolls past it */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <StaffForgeCanvas
          fit={0.82}
          mood={chapter.mood}
          emberScale={chapter.embers}
          className="public-forge"
        />
        <div className="stage-veil" />
      </div>

      {/* live bar */}
      <div className="absolute inset-x-0 top-0 z-40 flex items-center gap-8 overflow-hidden whitespace-nowrap border-b border-white/10 bg-black/55 px-5 py-2 font-mono text-[11px] text-white/45 backdrop-blur-md">
        <IronForgedMark size={22} heat={chapter.mood} title="Iron Forged" />
        {ticker.length === 0 ? (
          <span>listening to the clan…</span>
        ) : (
          ticker.map((line, key) => (
            <span key={key}>
              <span className="text-[#ffc663]">{line.who}</span> {line.what}
            </span>
          ))
        )}
      </div>

      {/* what is in the room right now */}
      <main className="stage-copy absolute inset-x-0 bottom-0 top-10 z-10 overflow-y-auto overscroll-contain">
        <div className="flex min-h-full items-center">
          <div className="mx-auto w-full max-w-[82rem] pb-24 pl-16 pr-5 pt-8 sm:pl-24 sm:pr-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-[#ffc663]">
              {chapter.tag}
            </p>

            {chapter.id === 'now' && (
              <>
                <h1 className="mt-3 max-w-[14ch] text-5xl font-black leading-[0.92] tracking-tight sm:text-6xl lg:text-7xl">
                  Everything here was earned alone.
                </h1>
                <div className="mt-8 max-w-[38rem] border border-white/10 bg-black/50 backdrop-blur-sm">
                  {activity.length === 0 ? (
                    <p className="p-4 text-sm text-white/50">Reading the clan feed…</p>
                  ) : (
                    activity
                      .slice(0, 5)
                      .map((row) => <ClanActivityRow key={row.id} activity={row} />)
                  )}
                </div>
              </>
            )}

            {chapter.id === 'events' && (
              <>
                <h2 className="mt-3 max-w-[12ch] text-4xl font-black leading-[0.95] tracking-tight sm:text-5xl lg:text-6xl">
                  We run it together.
                </h2>
                <div className="mt-8 grid max-w-[54rem] gap-px bg-white/10 sm:grid-cols-2">
                  {events.length === 0 ? (
                    <p className="bg-black/55 p-4 text-sm text-white/50">No events loaded.</p>
                  ) : (
                    events.map((event, key) => (
                      <div key={event.id ?? key} className="bg-black/55 p-4 backdrop-blur-sm">
                        <p className="font-mono text-[11px] text-[#ff5c1a]">
                          {formatRelativeTime(
                            Date.parse(event.start ?? event.startsAt ?? '') || null,
                          ) || 'soon'}
                        </p>
                        <p className="mt-1 text-xl">{event.name ?? event.title ?? 'Clan event'}</p>
                        {event.host ? (
                          <p className="text-sm text-white/50">with {event.host}</p>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </>
            )}

            {chapter.id === 'compete' && (
              <>
                <h2 className="mt-3 max-w-[13ch] text-4xl font-black leading-[0.95] tracking-tight sm:text-5xl lg:text-6xl">
                  Someone is always ahead of you.
                </h2>
                <div className="mt-8 grid max-w-[60rem] gap-6 lg:grid-cols-2">
                  {[
                    { title: compete?.sotw?.metric ?? 'skill of the week', rows: sotwRows },
                    { title: compete?.botw?.metric ?? 'boss of the week', rows: botwRows },
                  ].map((board) => (
                    <div
                      key={board.title}
                      className="border border-white/10 bg-black/50 backdrop-blur-sm"
                    >
                      <p className="border-b border-white/10 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.2em] text-white/45">
                        {board.title}
                      </p>
                      {board.rows.length === 0 ? (
                        <p className="p-4 text-sm text-white/50">Nothing running.</p>
                      ) : (
                        board.rows.map((row, key) => (
                          <div
                            key={rowName(row)}
                            className="flex items-baseline justify-between gap-4 px-4 py-2"
                          >
                            <span className={key === 0 ? 'text-xl text-[#ffc663]' : ''}>
                              <span className="mr-3 font-mono text-xs text-white/35">
                                {key + 1}
                              </span>
                              {rowName(row)}
                            </span>
                            <span className="font-mono text-sm tabular-nums text-white/60">
                              {(row.gained ?? 0).toLocaleString()}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            {chapter.id === 'seasonal' && (
              <>
                <h2 className="mt-3 max-w-[12ch] text-4xl font-black leading-[0.95] tracking-tight sm:text-5xl lg:text-6xl">
                  Two teams, one boss.
                </h2>
                <p className="mt-5 max-w-[42ch] text-white/60">
                  Out of season right now. When it runs, the teams, the damage tug and every
                  submitted drop appear here.
                </p>
                <Link
                  to="/seasonal-event"
                  className="mt-8 inline-block border border-white/20 bg-black/40 px-5 py-3 text-sm backdrop-blur-sm transition-colors hover:border-[#ff5c1a]"
                >
                  Last season&rsquo;s results
                </Link>
              </>
            )}

            {chapter.id === 'john' && (
              <>
                <h2 className="mt-3 max-w-[15ch] text-4xl font-black leading-[0.95] tracking-tight sm:text-5xl lg:text-6xl">
                  Four hundred accounts, one set of skills.
                </h2>
                <p className="mt-5 max-w-[42ch] text-white/60">
                  Every member&rsquo;s xp poured into one imaginary ironman, chasing 99s nobody
                  could reach alone.
                </p>
                <Link
                  to="/clan-skills"
                  className="mt-8 inline-block border border-white/20 bg-black/40 px-5 py-3 text-sm backdrop-blur-sm transition-colors hover:border-[#ff5c1a]"
                >
                  Open the skill board
                </Link>
              </>
            )}

            {chapter.id === 'read' && (
              <>
                <h2 className="mt-3 max-w-[12ch] text-4xl font-black leading-[0.95] tracking-tight sm:text-5xl lg:text-6xl">
                  Three years of this.
                </h2>
                <p className="mt-5 max-w-[42ch] text-white/60">
                  Clan updates and recaps, written by the team. The latest issue reads here in full
                  when one is published.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    to="/news"
                    className="border border-white/20 bg-black/40 px-5 py-3 text-sm backdrop-blur-sm transition-colors hover:border-[#ff5c1a]"
                  >
                    Past issues
                  </Link>
                  <Link
                    to="/staff"
                    className="border border-white/10 px-5 py-3 text-sm text-white/50 transition-colors hover:text-white"
                  >
                    Staff
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {/* the ladder: ticks on the left, each naming itself on hover or focus */}
      <nav
        className="absolute left-3 top-1/2 z-40 flex -translate-y-1/2 flex-col gap-4 sm:left-6"
        aria-label="Chapters"
      >
        {CHAPTERS.map((entry, key) => (
          <button
            key={entry.id}
            type="button"
            aria-label={entry.label}
            aria-current={key === index ? 'true' : undefined}
            onClick={() => go(key)}
            className="group flex items-center gap-3 py-1"
          >
            <span
              className={`block h-px transition-all duration-300 ${
                key === index
                  ? 'w-10 bg-[#ffc663]'
                  : 'w-5 bg-white/30 group-hover:w-8 group-hover:bg-white/70 group-focus-visible:w-8'
              }`}
            />
            <span
              className={`whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.2em] transition-opacity duration-300 ${
                key === index
                  ? 'text-[#ffc663] opacity-100'
                  : 'text-white/70 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
              }`}
            >
              {entry.label}
            </span>
          </button>
        ))}
      </nav>
    </div>
  );
}
