/**
 * Member view of the Delve Bingo board, styled as a shaft: rows go down, the deepest reached row is marked,
 * and the rock below gets darker with depth. Open tiles glow; clicking one opens the task panel.
 * /seasonal-event while the active event is a Delve event. Signed-in users; while the event is
 * admiral-scoped, admiral+ or the seasonal team (site.seasonal-event).
 */
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Check, PawPrint } from 'lucide-react';
import { StoneButton, StonePanel } from '@/components/if/Stone';
import { delvePoints, fetchDelveBoard, type DelveBoard, type DelveTile as Tile } from '@/lib/delve';
import { DelveTile } from './DelveTile';
import { DelveClaimDialog } from './DelveClaimDialog';
import { DelveTilePeek } from './DelveTilePeek';
import { DelveTeamLog } from './DelveTeamLog';
import { DelveMokiCanvas } from './DelveMokiCanvas';
import { StaffForgeCanvas } from '@/components/staff/StaffForgeCanvas';
import { SeasonalFrame } from '@/components/seasonal/SeasonalFrame';
import { deepestReached, rockShade } from './delveBoardView';

const BOARD_REFRESH_MS = 30_000;

const LINES: Record<string, string> = {
  not_ready: "Your team's board isn't ready yet.",
  no_team: "You're not on a team for this event.",
  ended: 'The event has ended.',
  not_started: "The event hasn't started yet.",
};

function Legend() {
  const item = (state: string, glyph: React.ReactNode, text: string) => (
    <li className="flex items-center gap-1.5">
      <span aria-hidden className={`if-delve-tile is-${state}`} style={{ width: 18 }}>
        {glyph}
      </span>
      {text}
    </li>
  );
  return (
    <ul
      aria-label="Tile states"
      className="flex flex-wrap gap-x-4 gap-y-1 text-base"
      style={{ color: 'var(--if-text-muted)' }}
    >
      {item('locked', null, 'Locked')}
      {item('open', null, 'Open')}
      {item('pending', null, 'Waiting on review')}
      {item(
        'completed',
        <Check
          aria-hidden
          strokeWidth={4}
          className="h-3 w-3"
          style={{ color: 'var(--if-quest-done)' }}
        />,
        'Done',
      )}
      <li className="flex items-center gap-1.5">
        <PawPrint aria-hidden className="h-4 w-4" style={{ color: 'var(--if-osrs-yellow)' }} />
        Pet used in row
      </li>
    </ul>
  );
}

/**
 * @param team With a slot, staff see that team's board as its members do: read-only, no seasonal tabs.
 * @returns The member board page for the active Delve event.
 */
export function DelveBoardPage({ team }: { team?: number } = {}) {
  const [board, setBoard] = useState<DelveBoard | null>(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState<Tile | null>(null);
  const [peek, setPeek] = useState<{ tile: Tile; rect: DOMRect } | null>(null);
  const shaft = useRef<HTMLDivElement>(null);

  const load = useCallback(
    async (background = false) => {
      try {
        setBoard(await fetchDelveBoard(team));
        setError('');
      } catch (e) {
        // A failed background refresh keeps the board already on screen.
        if (!background) setError(e instanceof Error ? e.message : 'Could not load the board.');
      }
    },
    [team],
  );
  useEffect(() => {
    void load();
  }, [load]);

  // Teammates' claims and staff reviews change the board; re-read it while the tab is in view.
  useEffect(() => {
    const refresh = () => void load(true);
    let timer = window.setInterval(refresh, BOARD_REFRESH_MS);
    const onVisible = () => {
      window.clearInterval(timer);
      if (document.visibilityState !== 'visible') return;
      refresh();
      timer = window.setInterval(refresh, BOARD_REFRESH_MS);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  // The card is placed from the tile's box when shown; any scroll would leave it floating elsewhere.
  useEffect(() => {
    if (!peek) return;
    const hide = () => setPeek(null);
    window.addEventListener('scroll', hide, true);
    return () => window.removeEventListener('scroll', hide, true);
  }, [peek]);

  const live = board?.state === 'live' ? board : null;
  const rows = live?.rows ?? 9;
  const cols = live?.cols ?? 15;
  const byPos = new Map(live ? live.tiles.map((t) => [`${t.row}:${t.col}`, t] as const) : []);
  const deepest = live ? deepestReached(live.tiles) : 1;
  const points = live ? delvePoints(live.tiles) : 0;
  // Pending pet claims count too: the API refuses a second pet in the row while one waits.
  const petRows = new Set(live?.pet_rows_used ?? []);
  const subsFor = (t: Tile) => (live?.submissions ?? []).filter((s) => s.task_id === t.task?.id);
  const tileFor = (taskId: string) =>
    live?.tiles.find((t) => t.task?.id === taskId && t.state !== 'locked');
  const rejectedOn = (t: Tile | undefined) =>
    t?.task ? subsFor(t).filter((s) => s.status === 'rejected').length : 0;
  const onPeek = (t: Tile, el: HTMLElement | null) =>
    setPeek(el ? { tile: t, rect: el.getBoundingClientRect() } : null);

  /** On narrow screens the board scrolls inside its box; bring the first open tile into view. */
  const jumpToOpen = () =>
    shaft.current
      ?.querySelector('button[aria-label*=", open"]')
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });

  const Frame = team == null ? SeasonalFrame : Fragment;
  return (
    <div className={team == null ? 'min-h-screen bg-transparent py-8' : 'if-theme'}>
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 min-[1440px]:max-w-none">
        <Frame>
          {error && (
            <p role="alert" style={{ color: 'var(--if-quest-none)' }}>
              {error}
            </p>
          )}
          {board && !live && (
            <StonePanel className="mx-auto max-w-xl px-6 py-8 text-center text-lg">
              {LINES[board.state]}
            </StonePanel>
          )}
          {live && (
            // Forge | board | Doom from 1440px, where the board leaves room either side; narrower, the two
            // flank pieces drop below the board (side by side from sm, stacked on phones).
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 min-[1440px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[1440px]:items-center">
              {/* mirrored so the forge mouth faces the board */}
              <div className="relative order-2 h-44 -scale-x-100 sm:h-64 min-[1440px]:order-1 min-[1440px]:h-[30rem]">
                <StaffForgeCanvas fit={0.9} className="public-forge" />
              </div>
              <StonePanel className="order-1 col-span-full mx-auto flex w-full max-w-max flex-col items-center gap-3 p-3 sm:p-4 min-[1440px]:order-2 min-[1440px]:col-span-1">
                <header className="flex w-full max-w-max flex-col gap-2 self-center">
                  <div className="flex items-start gap-3">
                    <div className="flex min-w-0 flex-1 flex-wrap items-end justify-between gap-x-8 gap-y-1">
                      <h1 className="if-title flex min-w-0 items-center gap-2 text-2xl">
                        <span
                          aria-hidden
                          className="h-4 w-4 shrink-0 border-2 border-black"
                          style={{ background: live.team.color ?? undefined }}
                        />
                        <span className="min-w-0 truncate">
                          {live.team.name ?? `Team ${live.team.slot}`}
                        </span>
                      </h1>
                      <p className="if-title text-2xl" style={{ color: 'var(--if-osrs-yellow)' }}>
                        {`${points} ${points === 1 ? 'point' : 'points'}`}
                      </p>
                      <p className="text-lg">
                        <span
                          style={{ color: 'var(--if-osrs-yellow)' }}
                        >{`Depth ${deepest} of ${rows}`}</span>
                        {` · ${live.completed_count} / ${rows * cols} tiles`}
                      </p>
                    </div>
                    <DelveTeamLog
                      submissions={live.submissions ?? []}
                      canOpen={(id) => tileFor(id) !== undefined}
                      onOpenTile={(id) => setActive(tileFor(id) ?? null)}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Legend />
                    <StoneButton onClick={jumpToOpen} className="lg:hidden">
                      Jump to open tiles
                    </StoneButton>
                  </div>
                </header>

                {/* The board scrolls sideways inside this box only; the page never does. */}
                <div ref={shaft} className="w-full max-w-full overflow-x-auto pb-2">
                  <div
                    role="grid"
                    aria-label="Delve board"
                    className="if-delve-grid"
                    style={{ gridTemplateColumns: `2.75rem repeat(${cols}, auto)` }}
                  >
                    {Array.from({ length: rows }, (_, i) => i + 1).map((r) => {
                      const shade = rockShade(r, deepest);
                      return (
                        <Fragment key={r}>
                          <div
                            role="rowheader"
                            className="if-delve-row"
                            style={{ opacity: 1 - shade * 0.6 }}
                          >
                            <span className="sr-only">
                              {petRows.has(r) ? `Row ${r}, pet used` : `Row ${r}`}
                            </span>
                            <span aria-hidden className="inline-flex items-center gap-0.5">
                              {r}
                              {petRows.has(r) ? (
                                <PawPrint
                                  className="h-3.5 w-3.5"
                                  style={{ color: 'var(--if-osrs-yellow)' }}
                                />
                              ) : null}
                            </span>
                          </div>
                          {Array.from({ length: cols }, (_, c) => (
                            <div
                              key={c}
                              className="relative"
                              style={shade ? { filter: `brightness(${1 - shade})` } : undefined}
                            >
                              <DelveTile
                                tile={byPos.get(`${r}:${c}`) ?? { row: r, col: c, state: 'locked' }}
                                onOpen={(t) => {
                                  setPeek(null);
                                  setActive(t);
                                }}
                                onPeek={live ? onPeek : undefined}
                                rejected={rejectedOn(byPos.get(`${r}:${c}`))}
                                selected={active?.row === r && active?.col === c}
                              />
                            </div>
                          ))}
                          {r === deepest && r < rows ? (
                            <div className="if-delve-divider">Deepest reached</div>
                          ) : null}
                        </Fragment>
                      );
                    })}
                  </div>
                </div>
              </StonePanel>
              {/* What waits at the bottom of the shaft; stirs harder the deeper the team gets. */}
              <DelveMokiCanvas
                mood={0.55 + (deepest / rows) * 0.9}
                className="order-3 h-48 sm:h-64 min-[1440px]:h-[30rem]"
              />
            </div>
          )}
        </Frame>
        {peek && !active ? (
          <DelveTilePeek tile={peek.tile} submissions={subsFor(peek.tile)} rect={peek.rect} />
        ) : null}
        {active && (
          <DelveClaimDialog
            key={`${active.row}:${active.col}`}
            tile={active}
            petAvailable={live !== null && !petRows.has(active.row)}
            readOnly={team != null}
            members={live?.team.members ?? []}
            submissions={subsFor(active)}
            onClose={() => setActive(null)}
            onDone={() => {
              setActive(null);
              void load();
            }}
          />
        )}
      </div>
    </div>
  );
}
