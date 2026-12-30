/**
 * How to play / FAQ for the Delve seasonal event, as a bento grid: the board (with an unlock diagram) leads,
 * sign-ups, groups, claims, pets and the prize sit around it, then the pet wildcard list and the FAQ.
 * The rules mirror what the site enforces (ironforged-services src/lib/delve.js computeUnlocked, routes/delve.js claims).
 * Route /seasonal-how-to-play. Public (site.home).
 */
import { useState } from 'react';
import { StoneLink, StonePanel } from '@/components/if/Stone';
import { SeasonalFrame } from '@/components/seasonal/SeasonalFrame';
import { SIGNUPS_ENABLED } from '@/lib/features';
import { DELVE_ROW_POINTS } from '@/lib/delve';
import { DELVE_ALLOWED_PETS, DELVE_DENIED_PETS } from '@/data/seasonal/delvePets';
import { localSeasonalIcon, wikiItemFilePath } from '@/lib/seasonalIcons';

const UI = { fontFamily: 'var(--if-font-ui)' } as const;
const MUTED = { color: 'var(--if-text-muted)' } as const;
const GOLD = { ...UI, color: 'var(--if-osrs-yellow)' } as const;

function Tile({
  title,
  className = '',
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <StonePanel className={`flex min-w-0 flex-col gap-2 p-4 ${className}`}>
      <h2 className="if-title text-xl">{title}</h2>
      {children}
    </StonePanel>
  );
}

/**
 * A small board showing the unlock rule. The row 2 tile is done, so its neighbours open sideways even though
 * the tiles above them aren't done, and the tile below opens because its whole column above is done.
 */
function UnlockDiagram() {
  // d = done, o = open, < > = opened sideways, v = opened from above, l = locked,
  // x = still locked: the tile above was dug sideways but its column above isn't done
  const rows = ['odooo', '<dd>l', 'lvxll'];
  const done = {
    bg: 'var(--if-quest-done)',
    border: 'var(--if-quest-done)',
    mark: '✓',
    color: 'var(--if-void)',
  };
  const open = {
    bg: 'var(--if-void)',
    border: 'var(--if-osrs-orange)',
    mark: '',
    color: 'var(--if-osrs-orange)',
  };
  const look: Record<string, { bg: string; border: string; mark: string; color: string }> = {
    d: done,
    o: open,
    '<': { ...open, mark: '←' },
    '>': { ...open, mark: '→' },
    v: { ...open, mark: '↓' },
    l: { bg: 'var(--if-stone-lo)', border: 'rgba(0,0,0,0.6)', mark: '', color: 'var(--if-void)' },
    x: {
      bg: 'var(--if-stone-lo)',
      border: 'rgba(0,0,0,0.6)',
      mark: '✕',
      color: 'var(--if-text-muted)',
    },
  };
  return (
    <figure
      className="m-0 flex flex-col gap-2"
      aria-label="Example: a done tile in row 2 opens the tiles either side of it even though the tiles above them aren't done, and opens the tile below it because its column above is done. A tile dug sideways to the right is done, but the tile below it stays locked because the row 1 tile above it isn't done"
    >
      <div className="grid grid-cols-5 gap-1" aria-hidden>
        {rows.flatMap((r, ri) =>
          [...r].map((c, ci) => (
            <div
              key={`${ri}-${ci}`}
              className="flex aspect-square items-center justify-center border-2 text-sm"
              style={{
                background: look[c].bg,
                borderColor: look[c].border,
                color: look[c].color,
                ...UI,
              }}
            >
              {look[c].mark}
            </div>
          )),
        )}
      </div>
      <p className="m-0 text-sm" style={MUTED}>
        Row 2: one done tile opens both its neighbours (← →), even though the tiles above them
        aren’t done. The tile below it (↓) opens because its column is done all the way up. The tile
        dug to the right is done too, but the one below it stays locked (✕): the tile above it in
        row 1 isn’t done.
      </p>
      <figcaption className="flex flex-wrap gap-x-3 gap-y-1 text-sm" style={MUTED}>
        <span>
          <span style={{ color: 'var(--if-quest-done)' }}>■</span> Done
        </span>
        <span>
          <span style={{ color: 'var(--if-osrs-orange)' }}>□</span> Open
        </span>
        <span>
          <span style={{ color: 'var(--if-text-dim)' }}>■</span> Locked
        </span>
        <span>✕ Stays locked</span>
      </figcaption>
    </figure>
  );
}

/** Self-hosted icon first, the wiki's copy if that file doesn't exist. */
function PetIcon({
  name,
  wikiName,
  dim = false,
}: {
  name: string;
  wikiName?: string;
  dim?: boolean;
}) {
  const [src, setSrc] = useState(localSeasonalIcon(name));
  const wiki = wikiItemFilePath(wikiName ?? name);
  return (
    <img
      src={src || wiki}
      alt=""
      width={32}
      height={32}
      loading="lazy"
      className="h-8 w-8 flex-none object-contain"
      style={{
        imageRendering: 'pixelated',
        filter: dim ? 'grayscale(1) opacity(0.55)' : undefined,
      }}
      onError={() => setSrc((s) => (s === wiki ? s : wiki))}
    />
  );
}

/** Every allowed pet; any of them can complete a tile in any row. */
function AllowedPets() {
  return (
    <ul aria-label="Allowed pets" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {DELVE_ALLOWED_PETS.map((p) => (
        <li
          key={p.name}
          className="flex min-w-0 items-center gap-2 border-2 border-black bg-[var(--if-void)] p-2"
        >
          <PetIcon name={p.name} wikiName={p.wiki} />
          <span className="flex min-w-0 flex-col">
            <span className="break-words" style={UI}>
              {p.name}
            </span>
            <span className="text-sm" style={MUTED}>
              {p.source}
              {p.note ? ` · ${p.note}` : ''}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const FAQ: Array<[string, React.ReactNode]> = [
  [
    'Can I sign up with friends?',
    'Yes, up to 5 players in total. One player leads and invites up to 4 others by RSN; each of them accepts on the sign-up page. Talk to your friends first: you can only be in one group, and groups can’t be chained together. GIMs are not grouped automatically.',
  ],
  [
    'A friend says they’re already in another group. What now?',
    'The site refuses the invite and names the player, so you find out straight away. Sort it out between you: they can leave their group, or you can join theirs instead.',
  ],
  [
    'Can I change or leave my group?',
    'Yes, until sign-ups close. Members can leave; the leader can remove members or disband the group. Withdrawing from the event also removes you from your group, a leader withdrawing hands the group to the next member who accepted (or disbands it if nobody has), and anyone who leaves the clan during sign-ups is removed.',
  ],
  [
    'I don’t have 50k ingots yet.',
    'You can still sign up. The page shows how short you are. The entry cost is taken when sign-ups close, so earn the rest by then (clan events pay ingots). Without it you won’t be rostered.',
  ],
  [
    'I joined the clan after sign-ups opened.',
    'You can still sign up, as long as sign-ups haven’t closed. Once you’re on the clan roster, the sign-up page lets you in.',
  ],
  [
    'What counts as proof for a tile?',
    'A screenshot that clearly shows the drop, item or achievement the tile asks for. Each tile says what it wants under “Proof”. Staff check every claim.',
  ],
  [
    'One drop fits two tiles. Can we claim both?',
    'No. A drop can only count for one tile. Pick the tile you want it on; the other needs a different drop.',
  ],
  [
    'My claim is “waiting on review”. How long does that take?',
    'Until a staff member checks it. You can’t claim the same tile twice while one is waiting. If a claim is rejected, the tile opens again and you can submit a new one.',
  ],
  [
    'Why is a tile locked?',
    'You haven’t reached it yet. A tile opens when a tile beside it in the same row is done, or when every tile above it in its column is done. Row 1 is always open.',
  ],
  [
    'Which pets count, and for which rows?',
    'Only the pets in the Allowed pets list, and any of them works in any row. Your team gets one pet per row, so a pet completes one tile in that row.',
  ],
  [
    'How long do we have to use a pet, and on which tiles?',
    'Claim it within about 1 hour of getting it. It can only complete a tile that was already open when the pet dropped, so you can’t save it for a tile you open later.',
  ],
  [
    'We got the same pet twice. Can we use it again?',
    'No. Each pet can only be used once per team. A duplicate of a pet you already used doesn’t complete another tile.',
  ],
  [
    'How are points worked out?',
    'Each tile is worth the points of its row: 1, 2, 3, 4, 6, 8, 10 and 12 for rows 1 to 8. Tiles in the same row take about the same time, so no tile in a row is a shortcut.',
  ],
  [
    'Do I need the tile above before I can dig sideways?',
    'No. Once one tile in a row is done, the tiles beside it open whether or not the tiles above them are done. You can work along a whole row from one finished tile.',
  ],
  [
    'Can I see how other teams are doing?',
    'No. The board and the homepage only show your own team. Staff see every team.',
  ],
  [
    'Where do I see my team’s progress?',
    'On the Board tab, and on the homepage’s Seasonal panel under Event overview: your depth, tiles done, tiles left and anything waiting on review.',
  ],
];

/** @returns The How to play / FAQ page for the seasonal event. */
export default function SeasonalHowToPlayPage() {
  return (
    <div className="min-h-screen bg-transparent py-8">
      <div className="mx-auto w-full max-w-[1800px] px-4">
        <SeasonalFrame>
          <div className="mx-auto grid w-full max-w-6xl min-w-0 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6">
            <StonePanel className="flex flex-col gap-2 p-5 md:col-span-2 lg:col-span-6">
              <h1 className="if-title text-3xl">How to play</h1>
              <p className="text-lg" style={MUTED}>
                Dig down a grid of tasks as a team. Every finished tile opens the ones around and
                below it, and the deeper rows get harder. Skilling and PvM both count.
              </p>
            </StonePanel>

            <Tile title="The board" className="md:col-span-2 lg:col-span-4">
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
                <div className="flex flex-col gap-2">
                  <p>
                    Each team gets its own board: rows of tasks, easiest at the top. Dig as deep as
                    you can.
                  </p>
                  <ul className="flex list-disc flex-col gap-1 pl-5">
                    <li>Row 1 is open from the start.</li>
                    <li>
                      A tile opens when a tile beside it in the same row is done. The row wraps
                      around at its edges.
                    </li>
                    <li>A tile also opens when every tile above it in its column is done.</li>
                    <li>
                      Sideways digging doesn’t need the tile above: finish one tile in a row and you
                      can work along that row.
                    </li>
                  </ul>
                  <p>
                    Every tile in a row takes about the same time to finish, give or take. Deeper
                    rows take longer and are worth more points per tile:
                  </p>
                  <ol aria-label="Points per row" className="grid grid-cols-4 gap-1 sm:grid-cols-8">
                    {DELVE_ROW_POINTS.map((pts, i) => (
                      <li
                        key={i}
                        className="flex flex-col items-center border-2 border-black bg-[var(--if-void)] py-1"
                      >
                        <span className="text-xs" style={MUTED}>
                          Row {i + 1}
                        </span>
                        <span style={GOLD}>{pts}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <UnlockDiagram />
              </div>
            </Tile>

            <Tile title="Claiming a tile" className="lg:col-span-2">
              <p>Open a tile to see the task and the proof it needs, then upload a screenshot.</p>
              <p style={MUTED}>
                Staff review every claim. Some tiles need several; a rejected claim reopens the
                tile. Each drop counts for one tile only.
              </p>
            </Tile>

            <Tile title="Sign up" className="lg:col-span-2">
              {SIGNUPS_ENABLED ? (
                <>
                  <p>
                    Sign up while sign-ups are open. Join the clan any time before they close, as a
                    prospect or above.
                  </p>
                  <p>
                    Entry <span style={GOLD}>50,000 ingots</span>, taken when sign-ups close.
                  </p>
                  <StoneLink
                    href="/seasonal-signup"
                    className="mt-auto min-h-[44px] self-start px-4"
                  >
                    Go to sign-ups
                  </StoneLink>
                </>
              ) : (
                <>
                  <p>Sign-ups are closed. Staff are building teams from everyone who signed up.</p>
                  <p style={MUTED}>
                    Entry was <span style={GOLD}>50,000 ingots</span>, taken when sign-ups closed.
                  </p>
                </>
              )}
            </Tile>

            <Tile title="Group up" className="lg:col-span-2">
              <p>
                Groups of up to <span style={GOLD}>5</span>. One player invites the rest by RSN;
                each accepts on the sign-up page.
              </p>
              <p style={MUTED}>
                One group each, no chaining, GIMs aren’t grouped automatically. Staff build teams of
                25 to 30 and keep groups together.
              </p>
            </Tile>

            <div className="grid min-w-0 gap-4 md:col-span-2 md:grid-cols-2 lg:col-span-2 lg:grid-cols-1">
              <Tile title="Pets">
                <p className="text-2xl leading-none" style={GOLD}>
                  1 per row
                </p>
                <p className="text-sm" style={MUTED}>
                  An allowed pet completes a tile that was open when the pet dropped, in any row.
                  Claim it within about 1 hour and tick “Use our pet for this row”. Each pet counts
                  once: a duplicate of a pet your team already used can’t be used again.
                </p>
              </Tile>
              <Tile title="Prize">
                <p className="text-2xl leading-none" style={GOLD}>
                  1,000,000
                </p>
                <p className="text-sm" style={MUTED}>
                  ingots to every member of the winning team. Staff will share how the winner is
                  decided before the start.
                </p>
              </Tile>
            </div>

            <Tile
              title={`Allowed pets (${DELVE_ALLOWED_PETS.length})`}
              className="md:col-span-2 lg:col-span-4"
            >
              <p className="text-sm" style={MUTED}>
                Any of these completes a tile in any row that was open when it dropped. Claim it
                within about 1 hour and show the pet in your screenshot. Each pet works once per
                team; duplicates don’t count.
              </p>
              <AllowedPets />
            </Tile>

            <Tile title="Not allowed" className="self-start md:col-span-2 lg:col-span-2">
              <ul className="flex flex-col gap-2">
                {DELVE_DENIED_PETS.map((p) => (
                  <li
                    key={p.name}
                    className="flex min-w-0 items-center gap-2 border-2 border-black bg-[var(--if-void)] p-2"
                  >
                    <PetIcon name={p.name} wikiName={p.wiki} dim />
                    <span className="flex min-w-0 flex-col">
                      <span
                        className="break-words"
                        style={{ ...UI, color: 'var(--if-text-muted)' }}
                      >
                        {p.name}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </Tile>

            <StonePanel className="flex flex-col gap-3 p-4 md:col-span-2 lg:col-span-6">
              <h2 className="if-title text-xl">FAQ</h2>
              <div className="grid items-start gap-2 md:grid-cols-2">
                {FAQ.map(([q, a]) => (
                  <details key={q} className="border-2 border-black bg-[var(--if-void)] p-3">
                    <summary
                      className="cursor-pointer"
                      style={{ ...UI, color: 'var(--if-osrs-orange)' }}
                    >
                      {q}
                    </summary>
                    <p className="mt-2" style={MUTED}>
                      {a}
                    </p>
                  </details>
                ))}
              </div>
            </StonePanel>
          </div>
        </SeasonalFrame>
      </div>
    </div>
  );
}
