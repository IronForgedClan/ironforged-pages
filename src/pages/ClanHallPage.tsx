/**
 * /hall and /hall/:room: prototype clan hall drawn as an in-game interface.
 * Public (site.home); not linked from navigation.
 */
import { useNavigate, useParams, Link } from 'react-router-dom';

import { CLAN_TABS, tabBySlug, type ClanTab } from '@/components/clan/clanTabs';
import { PixelButton, PixelTag } from '@/components/pixel/Pixel';
import '@/styles/pixel.css';

/** Stand-ins until each pane is wired to its live source. */
const BROADCASTS = [
  { who: 'Faal Kun', what: 'received a drop: Venator shard', worth: '12,410,404', when: '17m' },
  { who: 'ok cody', what: 'received a drop: Burning claw', worth: '1,870,175', when: '24m' },
  { who: 'Bizoro', what: 'has reached level 99 Fishing', worth: '', when: '1h' },
  { who: 'GIM NoArN', what: 'has completed Swan Song', worth: '', when: '2h' },
  {
    who: 'Im Stupid',
    what: "has completed a master task: Better get movin'",
    worth: '',
    when: '3h',
  },
];

const MEMBERS = [
  { rsn: 'Faal Kun', rank: 'dragon', seen: 'now' },
  { rsn: 'ok cody', rank: 'legend', seen: '12m' },
  { rsn: 'Bizoro', rank: 'myth', seen: '1h' },
  { rsn: 'GIM NoArN', rank: 'adamant', seen: '3h' },
  { rsn: 'Wars IM', rank: 'mithril', seen: 'yesterday' },
  { rsn: 'Frankyy', rank: 'iron', seen: '2 days' },
];

function Pane({ tab }: { tab: ClanTab }) {
  if (tab.id === 'broadcasts') {
    return (
      <div>
        {BROADCASTS.map((row, i) => (
          <p className="ui-broadcast" key={i}>
            <span className="px-label" style={{ color: 'var(--px-ember)' }}>
              ●
            </span>
            <span className="px-label" style={{ color: 'var(--px-gold)' }}>
              {row.who}
            </span>
            <span className="px-body" style={{ margin: 0, fontSize: 14 }}>
              {row.what}
            </span>
            {row.worth ? (
              <span className="px-data" style={{ color: 'var(--px-ink-2)' }}>
                {row.worth} gp
              </span>
            ) : null}
            <span className="px-data" style={{ marginLeft: 'auto', color: 'var(--px-ink-3)' }}>
              {row.when} ago
            </span>
          </p>
        ))}
      </div>
    );
  }

  if (tab.id === 'members') {
    return (
      <table className="px-table">
        <thead>
          <tr>
            <th scope="col">Rank</th>
            <th scope="col">Member</th>
            <th scope="col" style={{ textAlign: 'right' }}>
              Last seen
            </th>
          </tr>
        </thead>
        <tbody>
          {MEMBERS.map((m) => (
            <tr key={m.rsn}>
              <td>
                <img
                  className="px-icon"
                  src={`/rank-icons/${m.rank}.png`}
                  alt={m.rank}
                  width={22}
                  height={22}
                />
              </td>
              <td style={{ color: 'var(--px-ink)' }}>{m.rsn}</td>
              <td style={{ textAlign: 'right' }}>{m.seen}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <div>
      <p className="px-body" style={{ margin: '0 0 18px' }}>
        {tab.holds}.
      </p>
      {tab.page ? (
        <>
          <p className="px-body" style={{ margin: '0 0 18px', fontSize: 14 }}>
            This one is a place you work rather than something you glance at, so it keeps its own
            page.
          </p>
          <Link to={tab.page} className="px-btn px-btn--primary" style={{ textDecoration: 'none' }}>
            Open {tab.label.toLowerCase()}
          </Link>
        </>
      ) : (
        <p className="px-data" style={{ margin: 0 }}>
          Wiring to live data next.
        </p>
      )}
    </div>
  );
}

/**
 * The clan hall as the game's own interface rather than a drawing of a
 * building: a framed window with a rail of tabs, each one an element of the
 * Clan Hall, each one a route of its own.
 *
 * Not linked from navigation.
 */
export default function ClanHallPage() {
  const { room } = useParams();
  const navigate = useNavigate();
  const active = tabBySlug(room);
  // Staff tabs are hidden rather than disabled, which is what RBAC does today.
  const isStaff = false;
  const tabs = CLAN_TABS.filter((t) => !t.staffOnly || isStaff);

  return (
    <div className="px-surface" style={{ minHeight: '100svh', padding: '28px 16px 72px' }}>
      <div style={{ maxWidth: '64rem', margin: '0 auto' }}>
        <p className="px-label" style={{ margin: 0 }}>
          Iron Forged · clan hall
        </p>
        <h1 className="px-h1" style={{ margin: '6px 0 20px' }}>
          {active.label}
        </h1>

        <div className="ui-window">
          <div className="ui-title">
            <span>Iron Forged</span>
            <span className="px-label" style={{ fontSize: 16, color: 'var(--px-ink-3)' }}>
              {active.holds}
            </span>
          </div>

          <div className="ui-tabs" role="tablist" aria-label="Clan hall">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                className="ui-tab"
                aria-selected={tab.id === active.id}
                aria-label={`${tab.label} — ${tab.holds}`}
                title={`${tab.label} — ${tab.holds}`}
                onClick={() => navigate(tab.id === 'broadcasts' ? '/hall' : `/hall/${tab.id}`)}
              >
                <img src={tab.icon} alt="" width={30} height={30} />
              </button>
            ))}
          </div>

          <div className="ui-pane" role="tabpanel" aria-label={active.label}>
            <Pane tab={active} />
          </div>

          <div className="ui-status">
            <span>
              Coffer <b>412,880,104</b> gp
            </span>
            <span>
              Members <b>489</b>
            </span>
            <span>
              Season <b>War of the Titans</b>
            </span>
            <span style={{ marginLeft: 'auto' }}>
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
            </span>
          </div>
        </div>

        {/* Every tab is a link as well as a tab, so nothing depends on clicking
            an icon whose meaning you have to guess. */}
        <div style={{ marginTop: 22, display: 'grid', gap: 2 }}>
          <p className="px-label" style={{ margin: '0 0 6px' }}>
            EVERYTHING IN THE HALL
          </p>
          {CLAN_TABS.map((tab) => (
            <Link
              key={tab.id}
              to={tab.id === 'broadcasts' ? '/hall' : `/hall/${tab.id}`}
              className="hall-room-link"
              aria-current={tab.id === active.id ? 'true' : undefined}
            >
              <span className="px-label" style={{ color: 'var(--px-ink)' }}>
                {tab.label}
                {tab.staffOnly ? ' · staff' : ''}
              </span>
              <span className="px-data" style={{ fontSize: 12 }}>
                {tab.holds}
              </span>
            </Link>
          ))}
        </div>

        <div style={{ marginTop: 24 }}>
          <PixelButton onClick={() => navigate('/hall')}>Back to broadcasts</PixelButton>
        </div>
      </div>
    </div>
  );
}
