/**
 * Homepage side-panel Seasonal tab, with two views: Sign-ups (window, your sign-up, party and invites) and Event
 * overview (a Delve shaft marking your team's deepest row once live; own team only). The phase is always the
 * server's (sign-up window, board state), never the device clock.
 */
import { useEffect, useState } from 'react';
import { StoneLink } from '@/components/if/Stone';
import { useSiteAccess } from '@/hooks/useSiteAccess';
import { fetchSignupMe, type SignupMe } from '@/lib/seasonalSignups';
import { fetchDelveBoard, type DelveBoard } from '@/lib/delve';
import { SIGNUPS_ENABLED } from '@/lib/features';
import { deepestReached, rockShade } from '@/pages/seasonal/delveBoardView';
import { DelveMokiCanvas } from '@/pages/seasonal/DelveMokiCanvas';

type Live = Extract<DelveBoard, { state: 'live' }>;
type View = 'signups' | 'overview';

const when = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : 'not set';

/** "3d 4h" / "5h 20m" / "12m" until `iso`; display only. */
function timeLeft(iso: string | null): string | null {
  const ms = Date.parse(iso ?? '') - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m % 60}m` : `${m}m`;
}

function Line({
  color,
  ui,
  children,
}: {
  color?: string;
  ui?: boolean;
  children: React.ReactNode;
}) {
  return (
    <p
      className="if-small"
      style={{ margin: 0, color, fontFamily: ui ? 'var(--if-font-ui)' : undefined }}
    >
      {children}
    </p>
  );
}

const MUTED = 'var(--if-text-muted)';

/** The shaft: rows of rock darkening with depth, the Doom waiting at the bottom. */
function Shaft({ rows, deepest, color }: { rows: number; deepest: number | null; color: string }) {
  return (
    <div
      className="flex w-14 flex-none flex-col self-start border-2 border-black"
      style={{ background: 'var(--if-stone-lo)' }}
      {...(deepest !== null
        ? { role: 'img', 'aria-label': `Your team is at row ${deepest} of ${rows}` }
        : { 'aria-hidden': true })}
    >
      {Array.from({ length: rows }, (_, i) => {
        const row = i + 1;
        const dug = deepest !== null && row <= deepest;
        return (
          <div
            key={row}
            className="border-b border-black/60 last:border-b-0"
            style={{
              height: 22,
              background: dug ? color : 'var(--if-stone)',
              opacity: dug && row !== deepest ? 0.45 : 1,
              // Your row gets a yellow frame; undug rock darkens with depth (all of it before the event).
              boxShadow:
                row === deepest
                  ? 'inset 0 0 0 2px var(--if-osrs-yellow)'
                  : dug
                    ? undefined
                    : `inset 0 0 0 999px rgba(0,0,0,${rockShade(row, deepest ?? 0)})`,
            }}
          />
        );
      })}
    </div>
  );
}

/** A label / value pair in the details column. */
function Stat({ label, value, color }: { label: string; value: React.ReactNode; color?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-black/40 pb-1">
      <span className="if-small" style={{ color: MUTED }}>
        {label}
      </span>
      <span className="if-small" style={{ color, fontFamily: 'var(--if-font-ui)' }}>
        {value}
      </span>
    </div>
  );
}

const DOT: Record<string, string> = {
  leader: 'var(--if-osrs-yellow)',
  accepted: 'var(--if-quest-done)',
  pending: 'var(--if-osrs-orange)',
  not_signed_up: 'var(--if-osrs-orange)',
  declined: 'var(--if-quest-none)',
};

export function SeasonalTile() {
  const { canAccessRoute } = useSiteAccess();
  const boardAllowed = canAccessRoute('site.seasonal-event');
  const [me, setMe] = useState<SignupMe | null>(null);
  const [board, setBoard] = useState<DelveBoard | null>(null);
  const [gone, setGone] = useState<'signed_out' | 'none' | null>(null);
  const [tab, setTab] = useState<View | null>(null);

  useEffect(() => {
    let live = true;
    fetchSignupMe()
      .then((m) => live && setMe(m))
      .catch(
        (e: { status?: number }) => live && setGone(e?.status === 401 ? 'signed_out' : 'none'),
      );
    return () => {
      live = false;
    };
  }, []);

  // The board is asked for when the overview is (or opens as) the view, and only when the event is visible to
  // this viewer. Sign-ups can still be open while the event is live, so the board's own state decides.
  const wantBoard =
    boardAllowed &&
    !!me?.event &&
    (!SIGNUPS_ENABLED || tab === 'overview' || (tab === null && me.window === 'closed'));
  useEffect(() => {
    if (!wantBoard || board) return;
    let live = true;
    fetchDelveBoard()
      .then((b) => live && setBoard(b))
      .catch(() => live && setBoard(null));
    return () => {
      live = false;
    };
  }, [wantBoard, board]);

  if (gone === 'signed_out') return <Line>Sign in to see the seasonal event</Line>;
  if (gone === 'none' || (me && !me.event)) return <Line>No seasonal event right now.</Line>;
  if (!me?.event || !me.status) return <Line>Loading…</Line>;

  const { event, status } = me;
  const liveBoard: Live | null = board?.state === 'live' ? board : null;
  const color = liveBoard?.team.color || 'var(--if-osrs-orange)';
  const signedUp = !!status.signed_up_at;
  const confirmed = status.group
    ? status.group.members.filter((m) => m.state === 'leader' || m.state === 'accepted').length
    : 1;
  // Opens on Sign-ups until they close (or are switched off), then on the overview.
  const view: View = SIGNUPS_ENABLED
    ? (tab ?? (me.window === 'closed' ? 'overview' : 'signups'))
    : 'overview';
  const left = me.window === 'open' ? timeLeft(event.signups_close_at) : null;
  const invites = status.invites.length;

  const signups = (
    <>
      <div className="flex flex-col gap-1">
        {me.window === 'before' && (
          <Line color="var(--if-osrs-yellow)">
            {event.signups_open_at
              ? `Sign-ups open ${when(event.signups_open_at)}`
              : 'Sign-up dates are not set yet'}
          </Line>
        )}
        {left && <Line color="var(--if-quest-done)">{`Sign-ups close in ${left}`}</Line>}
        {me.window === 'closed' && <Line color="var(--if-quest-none)">Sign-ups are closed</Line>}
        <Line color={MUTED}>{`Entry ${event.cost.toLocaleString()} ingots`}</Line>
      </div>
      <div className="flex flex-col gap-1">
        <Line>
          {signedUp
            ? me.window === 'closed'
              ? "You're signed up"
              : `Signed up · party ${confirmed}/5`
            : 'Not signed up yet'}
        </Line>
        {me.window === 'open' && invites ? (
          <Line color="var(--if-osrs-orange)">{`${invites} invite${invites === 1 ? '' : 's'} waiting`}</Line>
        ) : null}
      </div>
      {signedUp && status.group && (
        <ul
          aria-label="Your party"
          className="flex flex-col gap-1 border-2 border-black p-2"
          style={{ background: 'var(--if-void)' }}
        >
          {status.group.members.map((m) => (
            <li key={m.rsn} className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden
                className="h-2.5 w-2.5 flex-none"
                style={{ background: DOT[m.state] }}
              />
              <span className="if-small min-w-0 truncate">{m.rsn}</span>
            </li>
          ))}
        </ul>
      )}
      {signedUp && status.ingots !== null && (
        <div className="flex flex-col gap-1">
          <div
            className="h-3 w-full border-2 border-black"
            style={{ background: 'var(--if-void)' }}
            aria-hidden
          >
            <div
              className="h-full"
              style={{
                width: `${Math.min(100, (status.ingots / Math.max(1, status.cost)) * 100)}%`,
                background:
                  status.ingots >= status.cost ? 'var(--if-quest-done)' : 'var(--if-quest-none)',
              }}
            />
          </div>
          <Line
            color={status.ingots >= status.cost ? 'var(--if-quest-done)' : 'var(--if-quest-none)'}
          >
            {`${status.ingots.toLocaleString()} / ${status.cost.toLocaleString()} ingots`}
          </Line>
        </div>
      )}
      <StoneLink href="/seasonal-signup" className="if-sidebody__go">
        {me.window === 'open' ? 'Go to sign-ups' : 'See sign-ups'}
      </StoneLink>
    </>
  );

  const rows = liveBoard?.rows ?? 6;
  const deepest = liveBoard ? deepestReached(liveBoard.tiles) : null;
  let details: React.ReactNode;
  if (liveBoard && deepest !== null) {
    const pending = liveBoard.tiles.filter((t) => t.state === 'pending').length;
    const toDoom = rows - deepest;
    const total = (liveBoard.rows ?? 0) * (liveBoard.cols ?? 0) || liveBoard.tiles.length;
    details = (
      <>
        <p
          className="min-w-0 break-words text-lg"
          style={{ margin: 0, color, fontFamily: 'var(--if-font-ui)' }}
        >
          {liveBoard.team.name ?? 'Your team'}
        </p>
        <Stat label="Depth" value={`Row ${deepest} of ${rows}`} color="var(--if-osrs-yellow)" />
        <Stat label="Tiles done" value={liveBoard.completed_count} />
        <Stat
          label="Tiles left"
          value={`${Math.max(0, total - liveBoard.completed_count)} of ${total}`}
        />
        <Stat
          label="Waiting review"
          value={pending}
          color={pending ? 'var(--if-osrs-orange)' : undefined}
        />
        <Stat
          label="To deepest delve"
          value={toDoom ? `${toDoom} row${toDoom === 1 ? '' : 's'}` : 'Reached'}
          color={toDoom ? undefined : 'var(--if-quest-none)'}
        />
      </>
    );
  } else if (board?.state === 'ended') {
    details = <Line color={MUTED}>Event over.</Line>;
  } else if (board?.state === 'no_team') {
    details = <Line color={MUTED}>You're not on a team for this event.</Line>;
  } else {
    details = (
      <>
        <Line>{`Event starts ${when(event.starts_at)}`}</Line>
        <Line color={MUTED}>Your team's depth shows here once it starts.</Line>
      </>
    );
  }
  const overview = (
    <>
      <div className="flex flex-none gap-3">
        <Shaft rows={rows} deepest={deepest} color={color} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">{details}</div>
      </div>
      {/* What waits at the bottom of the shaft; stirs harder the deeper the team gets. */}
      <DelveMokiCanvas
        mood={0.55 + ((deepest ?? 0) / rows) * 0.9}
        className="h-36 w-full flex-none"
      />
      {liveBoard || board?.state === 'ended' ? (
        <StoneLink href="/seasonal-event" className="if-sidebody__go">
          {liveBoard ? 'Open your board' : 'Open seasonal event'}
        </StoneLink>
      ) : null}
    </>
  );

  const tabBtn = (id: View, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={view === id}
      disabled={id === 'signups' && !SIGNUPS_ENABLED}
      onClick={() => setTab(id)}
      className="min-h-[36px] flex-1 border-2 border-black px-2 text-sm disabled:cursor-not-allowed disabled:opacity-45"
      style={{
        fontFamily: 'var(--if-font-ui)',
        background: view === id ? 'var(--if-stone-hi)' : 'var(--if-void)',
        color: view === id ? 'var(--if-osrs-yellow)' : 'var(--if-osrs-orange)',
      }}
    >
      {label}
    </button>
  );

  return (
    <>
      <p className="if-title" style={{ margin: 0, fontSize: 20 }}>
        {event.name}
      </p>
      <div role="tablist" aria-label="Seasonal views" className="flex gap-1">
        {tabBtn('signups', 'Sign-ups')}
        {tabBtn('overview', 'Event overview')}
      </div>
      {/* The side panel has a fixed height; the view scrolls inside it on short screens. */}
      <div role="tabpanel" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
        {view === 'signups' ? signups : overview}
      </div>
    </>
  );
}
