/**
 * /pixel: the pixel design kit on its own, so the look can be judged.
 * Public (site.home); not linked from navigation.
 */
import { useState } from 'react';

import {
  PixelButton,
  PixelDialog,
  PixelField,
  PixelMeter,
  PixelPanel,
  PixelTag,
} from '@/components/pixel/Pixel';
import '@/styles/pixel.css';

const PALETTE: Array<[string, string]> = [
  ['void', '--px-void'],
  ['ground', '--px-ground'],
  ['panel', '--px-panel'],
  ['panel-2', '--px-panel-2'],
  ['line', '--px-line'],
  ['line-2', '--px-line-2'],
  ['ink', '--px-ink'],
  ['ink-2', '--px-ink-2'],
  ['ink-3', '--px-ink-3'],
  ['ember', '--px-ember'],
  ['ember-2', '--px-ember-2'],
  ['gold', '--px-gold'],
  ['gold-2', '--px-gold-2'],
  ['good', '--px-good'],
  ['bad', '--px-bad'],
  ['cool', '--px-cool'],
];

const RANKS = ['iron', 'mithril', 'adamant', 'dragon', 'legend', 'myth', 'prospect'];

const LEADERS = [
  { rsn: 'Faal Kun', rank: 'dragon', skill: 'Slayer', xp: 1_284_502 },
  { rsn: 'ok cody', rank: 'legend', skill: 'Farming', xp: 1_102_880 },
  { rsn: 'Bizoro', rank: 'myth', skill: 'Fishing', xp: 964_310 },
  { rsn: 'GIM NoArN', rank: 'adamant', skill: 'Runecraft', xp: 812_044 },
  { rsn: 'Im Stupid', rank: 'mithril', skill: 'Construction', xp: 640_190 },
];

const Section = ({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) => (
  <section style={{ marginBottom: 56 }}>
    <h2 className="px-h2" style={{ margin: '0 0 8px' }}>
      {title}
    </h2>
    {note ? (
      <p className="px-body" style={{ margin: '0 0 20px' }}>
        {note}
      </p>
    ) : null}
    {children}
  </section>
);

/**
 * Phase 1 of the clan hall plan: the pixel design layer on its own, before any
 * hall exists, so the look can be judged and killed cheaply.
 *
 * Not linked from navigation.
 */
export default function PixelKitPage() {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div className="px-surface" style={{ minHeight: '100svh', padding: '48px 20px 96px' }}>
      <div style={{ maxWidth: '72rem', margin: '0 auto' }}>
        <p className="px-label" style={{ margin: 0 }}>
          Iron Forged · pixel kit
        </p>
        <h1 className="px-h1" style={{ margin: '8px 0 12px' }}>
          The site, in pixels
        </h1>
        <p className="px-body" style={{ marginBottom: 48 }}>
          Every piece the site is built from, in the new look. No hall yet — this exists so the look
          can be judged on its own. Headings, labels and buttons use the RuneScape bitmap faces
          already in the repo; anything you read in paragraphs, like this, stays on a normal face,
          because bitmap type at this size is hard work to read.
        </p>

        <Section
          title="What the chrome becomes"
          note="The navbar above this page is the old site, and the clash is the whole argument for doing this everywhere rather than only in the hall. Here is the same bar in the new look."
        >
          <div className="px-panel" style={{ padding: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 20,
                padding: '10px 14px',
                background: 'var(--px-panel-2)',
                borderBottom: '2px solid var(--px-line)',
                flexWrap: 'wrap',
              }}
            >
              <span className="px-h2" style={{ fontSize: 20, color: 'var(--px-gold)' }}>
                Iron Forged
              </span>
              <nav style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {['Hall', 'Events', 'Leaders', 'Vault', 'News'].map((room, i) => (
                  <span
                    key={room}
                    className="px-tag"
                    style={
                      i === 0
                        ? { borderColor: 'var(--px-ember)', color: 'var(--px-gold)' }
                        : undefined
                    }
                  >
                    {room}
                  </span>
                ))}
              </nav>
              <span style={{ flex: 1 }} />
              <PixelTag tone="gold">
                <img
                  className="px-icon"
                  src="/rank-icons/dragon.png"
                  alt=""
                  width={16}
                  height={16}
                />
                yume
              </PixelTag>
            </div>
            <div style={{ padding: 14 }}>
              <p className="px-body" style={{ margin: 0, fontSize: 14 }}>
                Room names instead of page names, your rank on your own badge, and the whole thing
                two pixels thick. This is the bar that survives into the hall as its HUD.
              </p>
            </div>
          </div>
        </Section>

        <Section
          title="Before and after"
          note="The same content, in today's look and the new one. This is the comparison worth arguing with."
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(20rem, 1fr))',
              gap: 20,
            }}
          >
            <div>
              <p className="px-label" style={{ margin: '0 0 10px' }}>
                NOW
              </p>
              <div className="rounded-lg border border-stone-800 bg-stone-900/60 p-5 shadow-lg shadow-black/30">
                <div className="mb-3 flex items-center gap-3">
                  <img src="/rank-icons/dragon.png" alt="" className="h-6 w-6 rounded" />
                  <span className="font-mono text-xs uppercase tracking-widest text-stone-400">
                    Boss of the week
                  </span>
                </div>
                <p className="mb-1 text-xl font-semibold text-stone-100">Faal Kun</p>
                <p className="mb-4 font-mono text-sm text-amber-400">1,284,502 xp · 42 kc</p>
                <button className="rounded-md bg-amber-500 px-4 py-2 text-sm font-medium text-stone-950 transition hover:bg-amber-400">
                  View profile
                </button>
              </div>
            </div>
            <div>
              <p className="px-label" style={{ margin: '0 0 10px' }}>
                PIXEL
              </p>
              <PixelPanel title="Boss of the week">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                  <img
                    className="px-icon"
                    src="/rank-icons/dragon.png"
                    alt=""
                    width={32}
                    height={32}
                  />
                  <span className="px-h2" style={{ margin: 0 }}>
                    Faal Kun
                  </span>
                </div>
                <p className="px-data" style={{ margin: '0 0 18px', color: 'var(--px-gold)' }}>
                  1,284,502 xp · 42 kc
                </p>
                <PixelButton variant="primary">View profile</PixelButton>
              </PixelPanel>
            </div>
          </div>
        </Section>

        <Section
          title="Sixteen colours"
          note="One palette for the whole site, replacing the twenty-six hard-coded greys currently scattered through it."
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(8rem, 1fr))',
              gap: 8,
            }}
          >
            {PALETTE.map(([name, token]) => (
              <div key={token} className="px-panel" style={{ padding: 0 }}>
                <div style={{ height: 52, background: `var(${token})` }} />
                <div style={{ padding: 8 }}>
                  <span className="px-label">{name}</span>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section
          title="Type"
          note="Bitmap faces sit on whole-pixel sizes — 32, 24, 16 — because scaling them between those makes them mush."
        >
          <PixelPanel>
            <p className="px-h1" style={{ margin: '0 0 12px' }}>
              Iron Forged
            </p>
            <p className="px-h2" style={{ margin: '0 0 12px' }}>
              Boss of the week
            </p>
            <p className="px-label" style={{ margin: '0 0 16px' }}>
              MEMBERS ONLINE
            </p>
            <p className="px-body" style={{ margin: '0 0 12px' }}>
              Body copy stays on IBM Plex Sans. It is the one place the pixel look is not worth
              having: a bitmap face at fifteen pixels is slow to read for everyone and genuinely
              hard for anyone dyslexic or low-vision. Nobody notices the join; everybody notices
              unreadable paragraphs.
            </p>
            <p className="px-data" style={{ margin: 0 }}>
              1,284,502 xp · 42 kc · 6h ago
            </p>
          </PixelPanel>
        </Section>

        <Section
          title="Panels"
          note="Raised plates are lit from the top-left and drop a hard shadow. Sunken ones invert it."
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(18rem, 1fr))',
              gap: 20,
            }}
          >
            <PixelPanel title="Next event">
              <p className="px-h2" style={{ margin: '0 0 6px' }}>
                Sepulchre
              </p>
              <p className="px-data" style={{ margin: '0 0 16px' }}>
                Sunday 20:00 · 14 signed up
              </p>
              <PixelButton variant="primary">Sign up</PixelButton>
            </PixelPanel>
            <PixelPanel title="Skill race">
              <p className="px-label" style={{ margin: '0 0 10px' }}>
                FARMING — 62%
              </p>
              <PixelMeter value={0.62} label="Farming skill race progress" />
              <p className="px-body" style={{ margin: '14px 0 0', fontSize: 14 }}>
                The meter fills in whole cells, so it is never caught mid-pixel.
              </p>
            </PixelPanel>
            <PixelPanel sunken>
              <p className="px-label" style={{ margin: '0 0 8px' }}>
                SUNKEN
              </p>
              <p className="px-body" style={{ margin: 0, fontSize: 14 }}>
                For anything set into the page: inputs, logs, the activity feed.
              </p>
            </PixelPanel>
          </div>
        </Section>

        <Section
          title="Controls"
          note="Buttons snap rather than ease, and a pressed button moves down-right by exactly the depth of its own shadow."
        >
          <PixelPanel>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
              <PixelButton variant="primary">Submit drop</PixelButton>
              <PixelButton>Cancel</PixelButton>
              <PixelButton variant="danger">Remove</PixelButton>
              <PixelButton disabled>Closed</PixelButton>
              <PixelButton onClick={() => setDialogOpen(true)}>Open a room panel</PixelButton>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(14rem, 1fr))',
                gap: 16,
              }}
            >
              <PixelField id="rsn" label="RSN" placeholder="Faal Kun" defaultValue="" />
              <PixelField id="kc" label="KILL COUNT" placeholder="0" inputMode="numeric" />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 24 }}>
              <PixelTag tone="gold">Dragon</PixelTag>
              <PixelTag tone="good">Approved</PixelTag>
              <PixelTag tone="bad">Rejected</PixelTag>
              <PixelTag>Pending</PixelTag>
            </div>
          </PixelPanel>
        </Section>

        <Section
          title="Your own icons, finally at home"
          note="These are the rank badges already in public/rank-icons, rendered with smoothing off at 1x, 2x and 3x. They are pixel art, and the current rounded, soft-shadowed interface has been fighting them."
        >
          <PixelPanel>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                gap: 22,
                flexWrap: 'wrap',
                marginBottom: 26,
              }}
            >
              {RANKS.map((rank) => (
                <div key={rank} style={{ textAlign: 'center' }}>
                  <img
                    className="px-icon"
                    src={`/rank-icons/${rank}.png`}
                    alt=""
                    width={48}
                    height={48}
                  />
                  <span className="px-label" style={{ fontSize: 16 }}>
                    {rank}
                  </span>
                </div>
              ))}
            </div>

            <table className="px-table">
              <thead>
                <tr>
                  <th scope="col">Rank</th>
                  <th scope="col">Member</th>
                  <th scope="col">Skill</th>
                  <th scope="col" style={{ textAlign: 'right' }}>
                    XP
                  </th>
                </tr>
              </thead>
              <tbody>
                {LEADERS.map((row) => (
                  <tr key={row.rsn}>
                    <td>
                      <img
                        className="px-icon"
                        src={`/rank-icons/${row.rank}.png`}
                        alt={row.rank}
                        width={24}
                        height={24}
                      />
                    </td>
                    <td style={{ color: 'var(--px-ink)' }}>{row.rsn}</td>
                    <td>{row.skill}</td>
                    <td style={{ textAlign: 'right', color: 'var(--px-gold)' }}>
                      {row.xp.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </PixelPanel>
        </Section>

        <Section
          title="A room panel"
          note="What opening the news board will feel like: content over the hall, Escape to close, and in the real thing a URL of its own so it can be linked and backed out of."
        >
          <PixelButton variant="primary" onClick={() => setDialogOpen(true)}>
            Read the notice board
          </PixelButton>
        </Section>
      </div>

      {dialogOpen ? (
        <PixelDialog title="Notice board" onClose={() => setDialogOpen(false)}>
          <p className="px-h2" style={{ margin: '0 0 6px' }}>
            September newsletter
          </p>
          <p className="px-data" style={{ margin: '0 0 18px' }}>
            Posted 2026-09-14 by yume
          </p>
          <p className="px-body" style={{ margin: '0 0 14px' }}>
            This is what a room panel holds: the thing you came for, over the hall you were standing
            in, without a page change. In the built version this has its own address, so it can be
            linked, shared and closed with the back button.
          </p>
          <p className="px-body" style={{ margin: '0 0 22px' }}>
            Anything you work in rather than read — staff tools, the seasonal event, clan skills —
            still gets a full page. You read in a panel, you work on a page.
          </p>
          <PixelButton onClick={() => setDialogOpen(false)}>Close</PixelButton>
        </PixelDialog>
      ) : null}
    </div>
  );
}
